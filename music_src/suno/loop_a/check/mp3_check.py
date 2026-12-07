"""压成 MP3 以后接缝还好不好（两位分析员都只量了无损的 WAV）。

对每个方案：照成品的做法做出整个文件 → 用成品同样的参数压成 MP3（-q:a 5）→ 再解码回来 →
模拟播放器「放到循环终点，跳回循环起点」，而且故意让播放器的时间偏 -50 / -25 / 0 / +25 / +50 毫秒
（各家浏览器解码 MP3 时开头会多出或少掉几十毫秒）。量：
- 跳的那一下前后两个采样点差多少，和附近相邻采样点平常的差比（有没有咔哒声）；
- 跳的前后 0.2 秒里，听到的声音和无损版差多少 dB，和离接缝很远的地方（纯粹是 MP3 压缩的误差）比；
- 跳的那一下多出来的起音 / 消失（和无损版比）。
另外，已经做好的成品 public/samples/music_suno_biz_a_loop.mp3 也照样量一遍。

临时文件都写在 music_src/out/suno/loop_a/check/ 里，量完就删。

用法：python music_src/suno/loop_a/check/mp3_check.py
"""
import json
import subprocess

import numpy as np
from scipy.io import wavfile

import common as c
import seamlib as sl

PLANS = [
    # （名字, start, t0, t1, xf, pad）
    ("a1_pickup_153（edit_plan 里的写法）", 0.85, 21.638, 175.238, 0.02, 0.613),
    ("R25_b34", 0.85, 81.63, 141.621, 0.25, c.PAD),
    ("K_C66_b7_db5", 0.85, 17.075, 158.675, 0.02, c.PAD),
    ("C66_b7", 0.85, 16.83, 158.43, 0.2, c.PAD),
    ("K_a1_pickup_141", 0.85, 21.275, 162.875, 0.02, c.PAD),
    ("K_C42_b7_pk", 0.85, 16.77, 100.77, 0.02, c.PAD),
]
OFFSETS_MS = [-50, -25, 0, 25, 50]


def decode(ffmpeg: str, mp3, wav) -> np.ndarray:
    subprocess.run([ffmpeg, "-hide_banner", "-loglevel", "error", "-y", "-i", str(mp3),
                    "-ar", str(c.SR), "-c:a", "pcm_s16le", str(wav)], check=True)
    sr, data = wavfile.read(wav)
    assert sr == c.SR
    return data.astype(np.float64) / 32768.0


def measure(dec: np.ndarray, ref: np.ndarray, ls: float, le: float, unit: float) -> list:
    """dec：解码回来的整个文件；ref：无损的整个文件（同样的音量）；ls / le：循环起点 / 终点（文件里的秒数）"""
    # 先对齐：解码器有没有把开头多出来的那一点去掉
    a = ref[c.n(30.0):c.n(32.0)].mean(axis=1)
    best, best_r = 0, -2.0
    for lag in range(-3000, 3001):
        b = dec[c.n(30.0) + lag:c.n(32.0) + lag].mean(axis=1)
        r = float(np.dot(a, b) / (np.linalg.norm(a) * np.linalg.norm(b) + 1e-12))
        if r > best_r:
            best, best_r = lag, r
    rows = []
    i0, i1 = c.n(ls), c.n(le)
    # 离接缝很远的地方：纯粹的 MP3 误差有多大
    far = slice(c.n(le - 6.0), c.n(le - 5.6))
    far_err = c.rms_db(dec[far.start + best:far.stop + best] - ref[far]) - c.rms_db(ref[far])
    for off in OFFSETS_MS:
        d = int(round(off * c.SR / 1000)) + best          # 播放器以为的时间和真正的声音差了这么多采样点
        j1, j0 = i1 + d, i0 + d
        w = c.n(0.2)
        heard = np.concatenate([dec[j1 - c.n(1.0):j1], dec[j0:j0 + c.n(1.0)]])
        # 无损版在同样偏移下听到的（它循环点前后是一模一样的，偏一点也连续）
        k1, k0 = i1 + d - best, i0 + d - best
        heard_ref = np.concatenate([ref[k1 - c.n(1.0):k1], ref[k0:k0 + c.n(1.0)]])
        z = c.n(1.0)
        err = c.rms_db((heard - heard_ref)[z - w:z + w]) - c.rms_db(heard_ref[z - w:z + w])
        jump = float(np.abs(heard[z] - heard[z - 1]).max())
        steps = np.abs(np.diff(heard[z - c.n(0.05):z + c.n(0.05)], axis=0)).max(axis=1)
        pct = float((steps <= jump).mean() * 100)
        p_h, p_r = c.bandspec(heard), c.bandspec(heard_ref)
        on_h, off_h = c.flux(p_h)
        on_r, off_r = c.flux(p_r)
        fps = c.SR / 96
        zone = slice(int((1.0 - 0.05) * fps), int((1.0 + 0.05) * fps))
        rows.append({"player_offset_ms": off, "decoder_lag_samples": best,
                     "err_vs_lossless_db": round(err, 1), "codec_err_far_db": round(far_err, 1),
                     "jump_sample_step": round(jump, 5), "jump_step_percentile": round(pct, 1),
                     "extra_onset": round(float(max(0.0, (on_h - on_r)[zone].max())) / unit, 3),
                     "extra_offset": round(float(max(0.0, (off_h - off_r)[zone].max())) / unit, 3)})
    return rows


def main() -> None:
    src = c.load_src()
    bs = c.bs_module()
    ffmpeg = bs.find_ffmpeg()
    unit = sl.grid_info()["unit"]
    c.OUT.mkdir(parents=True, exist_ok=True)
    tmp_wav, tmp_mp3, tmp_dec = c.OUT / "tmp_mp3_check.wav", c.OUT / "tmp_mp3_check.mp3", c.OUT / "tmp_mp3_check_dec.wav"
    result = {}
    try:
        for name, start, t0, t1, xf, pad in PLANS:
            x = c.render(src, start, t0, t1, xf, pad)
            x = x * 10 ** (1.0 / 20)                      # 和成品差不多的音量增减（成品是 +1 dB 上下）
            bs.write_wav(tmp_wav, x)
            ref = wavfile.read(tmp_wav)[1].astype(np.float64) / 32768.0
            subprocess.run([ffmpeg, "-hide_banner", "-loglevel", "error", "-y", "-i", str(tmp_wav),
                            "-q:a", bs.MP3_QUALITY, str(tmp_mp3)], check=True)
            dec = decode(ffmpeg, tmp_mp3, tmp_dec)
            rows = measure(dec, ref, t0 - start, t1 - start, unit)
            result[name] = rows
            print(f"\n{name}：解码器偏移 {rows[0]['decoder_lag_samples']} 个采样点；离接缝很远处 MP3 误差比声音轻 {-rows[0]['codec_err_far_db']:.1f} dB")
            print("  播放器偏移ms  接缝处误差比声音轻dB  跳的那一下采样点差(附近相邻差里的百分位)  多起音  多消失")
            for r in rows:
                print(f"  {r['player_offset_ms']:+5d}        {-r['err_vs_lossless_db']:6.1f}              "
                      f"{r['jump_sample_step']:.5f} ({r['jump_step_percentile']:5.1f}%)           "
                      f"{r['extra_onset']:.3f}  {r['extra_offset']:.3f}")

        # 已经做好的成品
        mp3 = c.ROOT / "public" / "samples" / "music_suno_biz_a_loop.mp3"
        meta_path = c.ROOT / "public" / "samples" / "music_suno_meta.json"
        wav = c.ROOT / "music_src" / "out" / "suno" / "biz_a_loop.wav"
        if mp3.exists() and meta_path.exists() and wav.exists():
            meta = json.loads(meta_path.read_text(encoding="utf-8")).get("biz_a_loop")
            if meta:
                dec = decode(ffmpeg, mp3, tmp_dec)
                ref = wavfile.read(wav)[1].astype(np.float64) / 32768.0
                rows = measure(dec, ref, meta["loop_start"], meta["loop_end"], unit)
                result["成品 music_suno_biz_a_loop.mp3"] = {"meta": meta, "rows": rows}
                print(f"\n成品 music_suno_biz_a_loop.mp3（说明文件：{meta}）")
                print(f"  解码器偏移 {rows[0]['decoder_lag_samples']} 个采样点；离接缝很远处 MP3 误差比声音轻 {-rows[0]['codec_err_far_db']:.1f} dB")
                for r in rows:
                    print(f"  {r['player_offset_ms']:+5d}        {-r['err_vs_lossless_db']:6.1f}              "
                          f"{r['jump_sample_step']:.5f} ({r['jump_step_percentile']:5.1f}%)           "
                          f"{r['extra_onset']:.3f}  {r['extra_offset']:.3f}")
    finally:
        for p in (tmp_wav, tmp_mp3, tmp_dec):
            p.unlink(missing_ok=True)
    c.save_json("mp3_check.json", result)


if __name__ == "__main__":
    main()
