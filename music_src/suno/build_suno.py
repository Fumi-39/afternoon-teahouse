"""把 Suno 的原曲剪成游戏里用的版本。

用法（用系统 Python，不要加 -I，要用到 numpy / scipy）：
    python music_src/suno/build_suno.py            # 按 edit_plan.json 全部重做
    python music_src/suno/build_suno.py biz_a      # 只做一首

输入：music_src/out/suno/<key>_src.wav（audio_inbox/ 里原曲的副本，原曲永远不改）
      同一首原曲可以剪出不止一个版本：计划里写 "source": "biz_a"，就读 biz_a_src.wav
计划：music_src/suno/edit_plan.json（每首歌从哪里剪、怎么接，时间都是原曲里的秒数）
输出：
    music_src/out/suno/<key>.wav          剪好的无损版（留着以后换码率）
    public/samples/music_suno_<key>.mp3   样张页试听用
    public/samples/music_suno_meta.json   每首歌的长度、换歌时间、循环点（播放器照着用）

两种做法（edit_plan.json 里的 mode）：
- "song"：有头有尾的一首。可以把中间跳掉一段（segments 里写几段，段和段之间在小节线上交叉过渡）。
          营业曲 A、B 用这种，轮流放。什么时候让下一首进来，由两个时间决定：
          downbeat   = 这首歌第一个「正拍」（第一小节线）在原曲里的时间
          handoff_at = 下一首的第一个正拍要落在哪里（按这首歌原曲里的时间算，可以写在这首歌结束之后）
          播放器算法：下一首开始的时间 = 这一首开始的时间 + 这一首的 handoff - 下一首的 lead_in
          现在的做法是「留一口气」：上一首的余音散了，下一首再进来（Gemini 盲听后定的，见 AGENT_LOG 卡 G3、G4）。
- "loop"：前奏放一次，之后在 loop_start～loop_end 之间一直循环。标题曲、商店曲、营业曲 A 的单独循环版用这种。

关于循环（loop）为什么这样做：
MP3 解码以后，开头可能多出或少掉几十毫秒（各家浏览器不一样），所以循环点不能要求「分毫不差」。
这里把循环终点前后各 SEAM_PAD 秒的声音，做成和循环起点前后一模一样（终点之前先把交叉过渡做完，
终点之后再抄一小段起点后面的声音）。这样播放器的循环点就算偏了几十毫秒，接上的还是同样的声音，听不出缝。
计划里可以写更长的 "seam_pad"（不能比 SEAM_PAD 短）：声音真正换掉的地方（接点）在循环点之前 seam_pad 秒，
写长了，接点就离循环点更远。营业曲 A 的单独循环版用到了：循环点写在小节线上，接点提前到弱起那一拍之前。
循环用的几个时间（start、loop_start、loop_end、xfade、seam_pad）都要写成整毫秒，过渡不能短于 5 毫秒。

响度：只做整体的音量增减（静态增益），不用会随时间变化的压缩或 loudnorm，否则循环的两头就不一样了。
MP3：用可变码率（VBR）。这一版 ffmpeg 里的固定码率 128k 会偷偷把音量调小 5%（0.45 dB），高音也糊一些；
      可变码率第 5 档文件差不多大，音量不再变，高音的损失也小了一半以上。
      meta 里写的 lufs / true_peak 是编码以后的 MP3 量出来的。
"""
import hashlib
import json
import os
import re
import subprocess
import sys
from pathlib import Path

import numpy as np
from scipy.io import wavfile

ROOT = Path(__file__).resolve().parents[2]
SRC_DIR = ROOT / "music_src" / "out" / "suno"
PLAN = Path(__file__).with_name("edit_plan.json")
PUBLIC = ROOT / "public" / "samples"

SR = 48000
TARGET_LUFS = -16.0      # 和之前的试听曲一样，按手机外放来定
MAX_TRUE_PEAK = -1.5     # dBTP，给 MP3 编码留余量
SEAM_PAD = 0.25          # 循环点前后各有多少秒是「一模一样」的
MIN_XFADE = 0.005        # 交叉过渡最短多少秒：再短就等于硬切，容易有咔哒声（检查工具也是从 5 毫秒起才试验过）
MP3_QUALITY = "5"        # 可变码率的档位（0 最好最大，9 最差最小）；第 5 档在这几首上是 125～142 kbps
LUFS_TOLERANCE = 0.3     # 编码以后的 MP3，响度离目标最多差多少
MP3_PEAK_LIMIT = -1.0    # 编码以后的 MP3，真峰值不能超过多少 dBTP


def find_ffmpeg() -> str:
    """复用旧脚本里找 ffmpeg 的办法"""
    sys.path.insert(0, str(ROOT / "music_src"))
    from demo_business import find_ffmpeg as _find
    return str(_find())


def load(key: str) -> np.ndarray:
    """读原曲，转成 -1～1 的浮点双声道"""
    path = SRC_DIR / f"{key}_src.wav"
    assert path.exists(), f"找不到原曲 {path.name}（计划里的曲名或 \"source\" 是不是写错了？应该放在 music_src/out/suno/ 里）"
    sr, data = wavfile.read(path)
    assert sr == SR, f"{key}: 采样率 {sr}，应该是 {SR}"
    assert data.dtype == np.int16 and data.ndim == 2 and data.shape[1] == 2, f"{key}: 不是 16 位双声道"
    return data.astype(np.float64) / 32768.0


def n(t: float) -> int:
    """秒 → 采样点"""
    return int(round(t * SR))


def crossfade(out_part: np.ndarray, in_part: np.ndarray) -> np.ndarray:
    """交叉过渡：out_part 渐弱，in_part 渐强，两段一样长。

    两段声音越像（相关性高），直接相加越容易变响；越不像，越容易变轻。
    所以先量相关性 r，再把两条音量曲线一起缩放，让过渡中间的响度不鼓包也不塌下去。
    """
    assert out_part.shape == in_part.shape
    m = len(out_part)
    s = 0.5 - 0.5 * np.cos(np.pi * (np.arange(m) + 0.5) / m)   # 0→1 的平滑曲线
    a, b = out_part.mean(axis=1), in_part.mean(axis=1)
    denom = np.sqrt(np.sum(a * a) * np.sum(b * b))
    r = float(np.clip(np.sum(a * b) / denom, 0.0, 1.0)) if denom > 0 else 0.0
    norm = np.sqrt(s * s + (1 - s) * (1 - s) + 2 * r * s * (1 - s))
    w_in, w_out = s / norm, (1 - s) / norm
    return out_part * w_out[:, None] + in_part * w_in[:, None]


def splice(src: np.ndarray, segments: list, xfade: float) -> np.ndarray:
    """把原曲里的几段接起来。段和段之间的过渡在接点之前做完：
    接点之前 xfade 秒，上一段的结尾渐弱，同时下一段开头「之前」的那一小段渐强，
    到接点（小节线）时已经完全是下一段的声音，下一段第一拍的起音保持原样。"""
    for a, b in segments:
        assert 0 <= a < b and n(b) <= len(src), f"段落 {a}～{b} 秒超出了原曲（原曲 {len(src) / SR:.2f} 秒）"
    out = src[n(segments[0][0]):n(segments[0][1])].copy()
    for a, b in segments[1:]:
        m = n(xfade)
        assert 0 < m <= len(out) and n(a) - m >= 0, "段落之间的过渡（xfade）太长，或者下一段前面没有足够的声音"
        out[-m:] = crossfade(out[-m:], src[n(a) - m:n(a)])
        out = np.concatenate([out, src[n(a):n(b)]])
    return out


def fade_edges(x: np.ndarray, fade_in: float, fade_out: float) -> np.ndarray:
    """开头、结尾的淡入淡出（原曲本来就从静音开始时，只是防止咔哒声）"""
    x = x.copy()
    m_in, m_out = n(fade_in), n(fade_out)
    assert m_in + m_out <= len(x), "淡入加淡出比整段声音还长"
    if m_in > 0:
        x[:m_in] *= (0.5 - 0.5 * np.cos(np.pi * np.arange(m_in) / m_in))[:, None]
    if m_out > 0:
        # 用 (k+1)/m：最后一个采样点正好淡到 0
        x[-m_out:] *= (0.5 + 0.5 * np.cos(np.pi * (np.arange(m_out) + 1) / m_out))[:, None]
    return x


def src_to_out(t: float, segments: list) -> float:
    """原曲里的时间 → 剪好以后的时间（t 比最后一段的结尾还晚一点也可以，按最后一段往后推）"""
    pos = 0.0
    for i, (a, b) in enumerate(segments):
        if t <= b or i == len(segments) - 1:
            return pos + (t - a)
        pos += b - a
    raise AssertionError("segments 是空的")


def render_song(src: np.ndarray, plan: dict) -> tuple:
    segs = plan["segments"]
    x = splice(src, segs, plan.get("xfade", 0.08))
    x = fade_edges(x, plan.get("fade_in", 0.0), plan.get("fade_out", 0.0))
    dur = len(x) / SR
    meta = {"mode": "song", "duration": round(dur, 3),
            # lead_in：从文件开头到第一个正拍有多少秒（前面是弱起的几个音）
            "lead_in": round(src_to_out(plan["downbeat"], segs), 3),
            # handoff：从文件开头到「下一首的正拍该落下的地方」有多少秒
            "handoff": round(src_to_out(plan["handoff_at"], segs), 3)}
    assert 0 <= meta["lead_in"] < meta["duration"], "downbeat 不在这首歌里面"
    assert meta["handoff"] > meta["lead_in"], "handoff_at 比 downbeat 还早"
    assert meta["handoff"] <= meta["duration"] + 5, "handoff_at 比这首歌的结尾晚了 5 秒以上，多半是写错了"
    assert any(a <= plan["downbeat"] <= b for a, b in segs), "downbeat 落在被跳掉的那一段里了"
    return x, meta


def render_loop(src: np.ndarray, plan: dict) -> tuple:
    start, t0, t1 = plan["start"], plan["loop_start"], plan["loop_end"]
    xf = plan.get("xfade", 0.5)
    # 一般用 SEAM_PAD。计划里可以写更长的 "seam_pad"：接点（过渡做完的地方）就离循环点更远。
    # 用在「接点要放在弱起前面」的时候：循环点仍然写在小节线上，接点提前到弱起那一拍之前（见 biz_a_loop）
    pad = plan.get("seam_pad", SEAM_PAD)
    assert pad >= SEAM_PAD, "seam_pad 不能比默认的还短（MP3 解码可能偏几十毫秒，要留够）"
    assert 0 <= start <= t0 - xf - pad, "循环起点前面要留够过渡用的声音"
    assert start + plan.get("fade_in", 0.0) <= t0 - pad, "开头的淡入不能伸进循环起点前面那一小段"
    assert t1 - t0 > xf + 2 * pad, "循环太短了"
    assert n(t1) <= len(src) and n(t0) + n(pad) + n(0.05) <= len(src), "循环终点超出了原曲"
    x = src[n(start):n(t1)].copy()
    # 过渡在循环终点之前 pad 秒就做完：[t1-pad-xf, t1-pad] 这一段，原来的结尾渐弱，
    # 循环起点之前的那一段渐强；之后的 pad 秒直接是起点之前 pad 秒的声音
    m, p = n(xf), n(pad)
    lead_in = src[n(t0) - p - m:n(t0)]          # 起点之前的 xf + pad 秒
    x[-(p + m):-p] = crossfade(x[-(p + m):-p], lead_in[:m])
    x[-p:] = lead_in[m:]
    # 终点之后再抄 pad 秒起点之后的声音，然后很快淡掉（正常播放时听不到这一段）
    tail = fade_edges(src[n(t0):n(t0) + p + n(0.05)], 0.0, 0.05)
    x = np.concatenate([x, tail])
    x = fade_edges(x, plan.get("fade_in", 0.0), 0.0)
    meta = {"mode": "loop", "duration": round(len(x) / SR, 3),
            "loop_start": round(t0 - start, 3), "loop_end": round(t1 - start, 3),
            "seam_pad": pad}
    return x, meta


def check_loop_plan(key: str, plan: dict) -> None:
    """正式剪之前，先看计划里循环用的几个数写得对不对（防呆）。

    放在这里、不放在 render_loop 里：检查工具的自测要用 render_loop 故意做出坏的剪法
    （比如把过渡写成 0），不能被这里拦住。正式的剪辑都从 make() 走，会先过这一关。
    """
    for name, default in (("start", None), ("loop_start", None), ("loop_end", None), ("xfade", 0.5), ("seam_pad", SEAM_PAD)):
        t = plan.get(name, default)
        assert isinstance(t, (int, float)) and not isinstance(t, bool), f"{key}: {name} 要写成数字（现在是 {t!r}）"
        # 整毫秒：48 kHz 下 1 毫秒正好 48 个采样点。不是整毫秒的话，文件长度和 meta 里四舍五入到毫秒的 duration、循环点对不上
        assert abs(t * 1000 - round(t * 1000)) < 1e-6, f"{key}: {name} 要写成整毫秒（现在是 {t}）"
    xf = plan.get("xfade", 0.5)
    assert xf >= MIN_XFADE, f"{key}: xfade 不能短于 {MIN_XFADE * 1000:g} 毫秒（现在是 {xf}；再短就等于硬切）"


def measure(ffmpeg: str, audio: Path) -> tuple:
    """用 ffmpeg 量整体响度（LUFS）和真峰值（dBTP）。WAV 和 MP3 都可以量"""
    p = subprocess.run([ffmpeg, "-hide_banner", "-nostats", "-i", str(audio),
                        "-af", "ebur128=peak=true", "-f", "null", "-"],
                       capture_output=True)
    text = p.stderr.decode("utf-8", "replace")
    assert p.returncode == 0, f"ffmpeg 量响度失败：{text[-400:]}"
    summary = text[text.rfind("Summary:"):]
    m_i = re.search(r"\bI:\s+(-?\d+(?:\.\d+)?)\s+LUFS", summary)
    m_p = re.search(r"True peak:\s+Peak:\s+(-?\d+(?:\.\d+)?)\s+dBFS", summary)
    assert m_i and m_p, f"{audio.name}：量不出响度（是不是整段都没有声音？）"
    return float(m_i.group(1)), float(m_p.group(1))


def write_wav(path: Path, x: np.ndarray) -> None:
    wavfile.write(path, SR, np.clip(np.round(x * 32767.0), -32768, 32767).astype(np.int16))


def make(key: str, plan: dict, ffmpeg: str, name: str = "") -> tuple:
    """剪好一首并调到目标响度。返回（声音数据，说明）。无损版写到 music_src/out/suno/<name>.wav"""
    # 计划里写了 "source" 的，表示它是另一首原曲的另一种剪法（例如 biz_a_loop 用的是 biz_a 的原曲）
    src = load(plan.get("source", key))
    if plan["mode"] == "loop":
        check_loop_plan(key, plan)
    x, meta = (render_song if plan["mode"] == "song" else render_loop)(src, plan)
    wav = SRC_DIR / f"{name or key}.wav"
    write_wav(wav, x)
    # 整体调到目标响度；如果峰值会超，就少加一点（只做静态增益）
    lufs, peak = measure(ffmpeg, wav)
    gain_db = min(plan.get("lufs", TARGET_LUFS) - lufs, MAX_TRUE_PEAK - peak)
    x = x * 10 ** (gain_db / 20)
    write_wav(wav, x)
    meta["gain_db"] = round(gain_db, 2)
    return x, meta


def encode_mp3(ffmpeg: str, wav: Path, mp3: Path) -> None:
    subprocess.run([ffmpeg, "-hide_banner", "-loglevel", "error", "-y", "-i", str(wav),
                    "-q:a", MP3_QUALITY, str(mp3)], check=True)


def build(key: str, plan: dict, ffmpeg: str) -> dict:
    _, meta = make(key, plan, ffmpeg)
    mp3 = PUBLIC / f"music_suno_{key}.mp3"
    # 先编到旁边的临时文件，量过、确认没问题，再换掉正式的那个：
    # 万一量出来不对，样张页上的 MP3 和说明文件还是原来那一对，不会一新一旧
    new = SRC_DIR / f"{key}_new.mp3"
    try:
        encode_mp3(ffmpeg, SRC_DIR / f"{key}.wav", new)
        # 量的是编码以后的 MP3，也就是玩家真正听到的文件
        lufs, peak = measure(ffmpeg, new)
        target = plan.get("lufs", TARGET_LUFS)
        # 读数只有一位小数，加一点点余量，免得「正好差 0.3」因为小数误差过不了
        assert abs(lufs - target) <= LUFS_TOLERANCE + 1e-9, f"{key}: MP3 的响度 {lufs}，离目标 {target} 太远"
        assert peak <= MP3_PEAK_LIMIT, f"{key}: MP3 的真峰值 {peak} dBTP，超过 {MP3_PEAK_LIMIT}"
        os.replace(new, mp3)
    finally:
        new.unlink(missing_ok=True)
    # hash：文件内容的指纹。播放器把它拼在网址后面，文件一换，手机就不会再用旧的缓存
    meta = {"file": mp3.name, **meta, "lufs": lufs, "true_peak": peak, "bytes": mp3.stat().st_size,
            "hash": hashlib.sha1(mp3.read_bytes()).hexdigest()[:8]}
    print(f"{key}: {meta}")
    return meta


def main() -> int:
    plans = {k: v for k, v in json.loads(PLAN.read_text(encoding="utf-8")).items() if not k.startswith("_")}
    keys = sys.argv[1:] or list(plans)
    unknown = [k for k in keys if k not in plans]
    assert not unknown, f"edit_plan.json 里没有：{unknown}"
    ffmpeg = find_ffmpeg()
    meta_path = PUBLIC / "music_suno_meta.json"
    meta = json.loads(meta_path.read_text(encoding="utf-8")) if meta_path.exists() else {}
    meta = {k: v for k, v in meta.items() if k in plans}      # 计划里已经删掉的曲子，不留在说明里
    for old in sorted(PUBLIC.glob("music_suno_*.mp3")):
        if old.stem[len("music_suno_"):] not in plans:
            print(f"提醒：{old.name} 已经不在计划里了，文件还留在 public/samples/，不用的话请删掉")
    for key in keys:
        meta[key] = build(key, plans[key], ffmpeg)
        # 每做完一首就写一次：万一后面的出错，已经换掉的 MP3 和说明文件也对得上
        meta_path.write_text(json.dumps(meta, ensure_ascii=False, indent=2) + "\n",
                             encoding="utf-8", newline="\n")
    return 0


if __name__ == "__main__":
    sys.exit(main())
