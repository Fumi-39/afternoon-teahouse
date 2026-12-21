"""
画眉叫声的「店里试听」：把 tools/make_sfx.py 做的画眉 A、B（public/samples/sfx/bird_a.mp3、bird_b.mp3）
混进一小段营业曲，听在店里是什么样子（2026-12-21，Fumi 说先做一版鸟叫试试，听过再决定要不要）。

用法：
  python tools/bird_demo.py

写：
  public/samples/sfx/bird_a_in_shop.mp3、bird_b_in_shop.mp3（约 24 秒，立体声，只给样张页，不进游戏）

怎么混（照游戏里会怎么放来算）：
  - 营业曲 A（src/assets/later/music/biz_a.mp3）从第 START 秒截 LENGTH 秒，开头结尾各淡入淡出 1 秒，
    乘玩家默认的音乐音量 0.6（src/systems/save/saveStore.ts）。
  - 鸟叫乘默认的音效音量 0.8，再乘 BIRD_GAIN（打算在游戏里放的音量：比别的音效轻 10 dB 左右，
    鸟在门外，只是远远的点缀），在 BIRD_AT 这几个时刻各叫一遍；稍微偏右（鸟笼挂在店里右边的门外）。
  - 第一版（BIRD_GAIN 0.5，第 3、14 秒各叫一遍）Gemini 听了说太响、太靠前，第 14 秒那遍正好撞上竹笛进来，
    所以音量再小一点，第二遍挪到竹笛进来以前。游戏里真要放的话，叫的时刻是随机的，撞上竹笛也难免，只能靠音量小。
同一份代码每次结果都一样。
"""
from __future__ import annotations

import subprocess
import sys
from pathlib import Path

import numpy as np
from scipy.io import wavfile

sys.path.insert(0, str(Path(__file__).resolve().parent))
from make_sfx import DEFAULT_SCRATCH, SR, decode, find_ffmpeg  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
MUSIC = ROOT / "src" / "assets" / "later" / "music" / "biz_a.mp3"
SAMPLE_DIR = ROOT / "public" / "samples" / "sfx"
SCRATCH = DEFAULT_SCRATCH  # 和 make_sfx 用同一个草稿目录（认环境变量 TEAHOUSE_SFX_SCRATCH）

START, LENGTH, FADE = 6.0, 24.0, 1.0
MUSIC_VOL = 0.6
SFX_VOL = 0.8
BIRD_GAIN = 0.32
BIRD_AT = (3.0, 10.0)
PAN = 0.3   # 0 正中，1 全在右边。注意：游戏现在的音效没有声像（playSfx 两边一样响），偏右只是设想；
# 这里用乘了 √2 的等功率声像，总响度和放正中一样。以后游戏里真要偏右，用 StereoPannerNode 会两边都轻约 3 dB，要把音量乘 √2 补回来


def decode_stereo(ffmpeg, path) -> np.ndarray:
    cmd = [ffmpeg, "-v", "error", "-i", str(path), "-f", "f32le", "-ac", "2", "-ar", str(SR), "-"]
    raw = subprocess.run(cmd, check=True, capture_output=True).stdout
    return np.frombuffer(raw, dtype="<f4").astype(float).reshape(-1, 2)


def main():
    ffmpeg = find_ffmpeg()
    music = decode_stereo(ffmpeg, MUSIC)
    a, b = int(START * SR), int((START + LENGTH) * SR)
    seg = music[a:b].copy() * MUSIC_VOL
    nf = int(FADE * SR)
    ramp = 0.5 * (1 - np.cos(np.pi * np.arange(nf) / nf))
    seg[:nf] *= ramp[:, None]
    seg[-nf:] *= ramp[::-1, None]
    # 等功率声像：偏右 PAN
    ang = (PAN + 1) * np.pi / 4
    gl, gr = np.cos(ang) * np.sqrt(2), np.sin(ang) * np.sqrt(2)
    SCRATCH.mkdir(parents=True, exist_ok=True)
    for sid in ("bird_a", "bird_b"):
        bird = decode(ffmpeg, SAMPLE_DIR / f"{sid}.mp3") * SFX_VOL * BIRD_GAIN
        out = seg.copy()
        for at in BIRD_AT:
            i = int(at * SR)
            n = min(len(bird), len(out) - i)
            out[i:i + n, 0] += gl * bird[:n]
            out[i:i + n, 1] += gr * bird[:n]
        peak = np.abs(out).max()
        if peak > 0.89:
            out *= 0.89 / peak
        wav = SCRATCH / f"{sid}_in_shop.wav"
        wavfile.write(wav, SR, out.astype(np.float32))
        mp3 = SAMPLE_DIR / f"{sid}_in_shop.mp3"
        subprocess.run([ffmpeg, "-hide_banner", "-loglevel", "error", "-y", "-i", str(wav), "-map_metadata", "-1",
                        "-c:a", "libmp3lame", "-b:a", "128k", "-id3v2_version", "0", "-write_id3v1", "0", str(mp3)], check=True)
        print(f"做好了 {mp3.relative_to(ROOT).as_posix()}  {len(out) / SR:.1f}s  {mp3.stat().st_size / 1024:.0f}KB  峰值 {20 * np.log10(np.abs(out).max()):.1f} dBFS")


if __name__ == "__main__":
    main()
