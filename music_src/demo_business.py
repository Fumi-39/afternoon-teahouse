"""
营业曲 · 30 秒试听（小克作曲）
D 宫五声音阶（D E F# A B），每分钟 100 拍，4/4 拍，12 小节加一个收尾。
笛（主旋律）+ 古筝（分解和弦和刮奏）+ 弦乐拨弦（低音）+ 很轻的弦乐铺底 + 木鱼、沙锤、碰铃。
音色库里没有真正的古筝和竹笛：古筝用「筝」(Koto)，竹笛用「长笛」(Flute) 代替。

用法：python music_src/demo_business.py   → music_src/out/business_demo.mid、.wav、.mp3
"""
from __future__ import annotations

import os
import random
import subprocess
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from smf import Song  # noqa: E402

HERE = Path(__file__).resolve().parent
OUT = HERE / "out"
TOOLS = Path(r"F:\teahouse-tools")  # 2026-12-04 从 LOCALAPPDATA 搬到 F 盘（见 TOOLS.md）
FLUIDSYNTH = TOOLS / "fluidsynth" / "fluidsynth-v2.6.3-win10-x64-cpp11" / "bin" / "fluidsynth.exe"
SOUNDFONT = TOOLS / "soundfonts" / "FluidR3Mono_GM.sf3"

rnd = random.Random(20261204)  # 固定种子：每次生成都一样

# 音名 → MIDI 音高
N = {}
for octave in range(2, 7):
    for name, semi in [("C", 0), ("D", 2), ("E", 4), ("F#", 6), ("G", 7), ("A", 9), ("B", 11)]:
        N[f"{name}{octave}"] = 12 * (octave + 1) + semi
PENTA = [N[n] for n in ["D3", "E3", "F#3", "A3", "B3", "D4", "E4", "F#4", "A4", "B4", "D5", "E5", "F#5", "A5", "B5", "D6"]]

BAR = 4  # 每小节 4 拍

# 主旋律：每小节一串（音名, 拍数）；"-" 是休止
MELODY = [
    [("A4", 1), ("B4", 0.5), ("A4", 0.5), ("F#4", 1), ("E4", 1)],
    [("D4", 1.5), ("E4", 0.5), ("F#4", 1), ("A4", 1)],
    [("B4", 1), ("D5", 1), ("B4", 0.5), ("A4", 0.5), ("F#4", 1)],
    [("E4", 1.5), ("D4", 0.5), ("E4", 2)],
    [("A4", 1), ("B4", 0.5), ("D5", 0.5), ("E5", 1), ("D5", 1)],
    [("B4", 1.5), ("A4", 0.5), ("B4", 1), ("D5", 1)],
    [("E5", 1), ("F#5", 0.5), ("E5", 0.5), ("D5", 1), ("B4", 1)],
    [("A4", 3), ("-", 1)],
    [("B4", 0.5), ("A4", 0.5), ("B4", 0.5), ("D5", 0.5), ("E5", 1), ("D5", 1)],
    [("B4", 0.5), ("A4", 0.5), ("F#4", 0.5), ("A4", 0.5), ("B4", 2)],
    [("E4", 0.5), ("F#4", 0.5), ("A4", 0.5), ("B4", 0.5), ("D5", 1), ("E5", 0.5), ("D5", 0.5)],
    [("B4", 1), ("A4", 1), ("D5", 2)],
]
# 每小节的根音（低音和古筝的和弦都跟着它）
ROOTS = ["D", "B", "E", "A", "D", "B", "E", "A", "B", "F#", "E", "A"]
# 根音上的五声和弦音（相对根音的半音数）
CHORD = {"D": [0, 7, 12, 14, 19], "B": [0, 7, 12, 15, 19], "E": [0, 7, 12, 14, 17], "A": [0, 7, 12, 14, 16], "F#": [0, 6, 12, 15, 18]}


def human(beat: float, amount: float = 0.02) -> float:
    return beat + rnd.uniform(-amount, amount)


def compose() -> Song:
    song = Song(bpm=100)
    flute = song.track("笛", 0, program=73, volume=96, pan=72, reverb=70)
    koto = song.track("古筝", 1, program=107, volume=100, pan=48, reverb=60)
    pizz = song.track("拨弦低音", 2, program=45, volume=88, pan=60, reverb=40)
    pad = song.track("弦乐铺底", 3, program=49, volume=62, pan=64, reverb=80)
    drum = song.track("打击乐", 9, volume=80, pan=64, reverb=50)

    for bar, notes in enumerate(MELODY):
        t = bar * BAR
        for name, dur in notes:
            if name != "-":
                # 长音力度稍弱、短音稍强，加一点不齐，像真人吹的
                vel = (78 if dur >= 1.5 else 90) + rnd.randint(-6, 6)
                flute.note(human(t, 0.015), dur * 0.95, N[name], vel)
                if dur >= 2:
                    # 长音上加一点颤音（用表情控制器做出慢慢变强再变弱）
                    for k in range(8):
                        flute.cc(t + dur * k / 8, 11, 100 + (14 if k % 2 else 0))
                    flute.cc(t + dur, 11, 110)
            t += dur

        root = N[f"{ROOTS[bar]}2"] + 12  # 第 3 八度
        # 古筝：每拍两个音的分解和弦，从低到高再回来
        pattern = [0, 1, 2, 3, 4, 3, 2, 1]
        chord = [root + i for i in CHORD[ROOTS[bar]]]
        for i, p in enumerate(pattern):
            koto.note(human(bar * BAR + i * 0.5), 0.9, chord[p], 58 + (10 if i == 0 else 0) + rnd.randint(-5, 5))
        # 拨弦低音：第 1、3 拍
        pizz.note(human(bar * BAR), 1.2, root - 12, 92)
        pizz.note(human(bar * BAR + 2), 1.0, root - 12 + 7, 76)
        # 第 5 小节起加弦乐铺底
        if bar >= 4:
            for iv in (0, 7, 12):
                pad.note(bar * BAR, BAR, root + iv, 44)
        # 打击乐：第 5 小节起木鱼在第 2、4 拍；第 9 小节起沙锤八分音符
        if bar >= 4:
            drum.note(human(bar * BAR + 1, 0.01), 0.2, 76, 52)
            drum.note(human(bar * BAR + 3, 0.01), 0.2, 77, 58)
        if bar >= 8:
            for i in range(8):
                drum.note(human(bar * BAR + i * 0.5, 0.01), 0.2, 70, 34 + (10 if i % 2 == 0 else 0))
        if bar in (0, 4, 8):
            drum.note(bar * BAR, 1, 81, 40)  # 碰铃

    # 每 4 小节开头前的古筝刮奏：在前一小节最后半拍里从低往高快速扫过
    for bar in (4, 8, 12):
        start = bar * BAR - 0.55
        run = [p for p in PENTA if N["D4"] <= p <= N["D6"]]
        for i, p in enumerate(run):
            koto.note(start + i * 0.05, 0.6, p, 50 + i * 3)

    # 收尾：主音上的长和弦，笛子落在 D5
    end = 12 * BAR
    flute.note(end, 3.5, N["D5"], 80)
    for iv in (0, 7, 12, 14, 19):
        koto.note(end + iv * 0.012, 4, N["D3"] + iv, 70)
    pizz.note(end, 2, N["D2"], 90)
    for iv in (0, 7, 12):
        pad.note(end, 4, N["D3"] + iv, 46)
    drum.note(end, 2, 81, 46)
    return song


def find_ffmpeg() -> str:
    """winget 装好后要重开终端才能直接用 ffmpeg，这里顺便去 winget 的文件夹里找"""
    import shutil
    found = shutil.which("ffmpeg")
    if found:
        return found
    base = Path(os.environ["LOCALAPPDATA"]) / "Microsoft" / "WinGet"
    for p in [base / "Links" / "ffmpeg.exe", *base.glob("Packages/Gyan.FFmpeg*/ffmpeg-*/bin/ffmpeg.exe")]:
        if p.exists():
            return str(p)
    raise FileNotFoundError("找不到 ffmpeg，请先用 winget 安装 Gyan.FFmpeg.Essentials")


def run(cmd: list[str]) -> None:
    subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)


def main() -> None:
    OUT.mkdir(exist_ok=True)
    mid, wav, mp3 = OUT / "business_demo.mid", OUT / "business_demo.wav", OUT / "business_demo.mp3"
    compose().save(str(mid))
    # 用 48kHz 演奏（Fumi 电脑 384kHz 的问题，游戏里也统一用 48kHz）
    run([str(FLUIDSYNTH), "-ni", "-q", "-r", "48000", "-g", "0.5",
         "-o", "synth.reverb.room-size=0.55", "-o", "synth.reverb.width=0.8", "-o", "synth.reverb.level=0.7",
         "-F", str(wav), str(SOUNDFONT), str(mid)])
    # 统一响度到 -16 LUFS，结尾淡出，导出 MP3
    run([find_ffmpeg(), "-y", "-i", str(wav), "-af", "loudnorm=I=-16:TP=-1.5:LRA=11,afade=t=out:st=31:d=2,atrim=0:33",
         "-ar", "48000", "-b:a", "160k", str(mp3)])
    print(f"完成：{mp3}（{mp3.stat().st_size / 1024:.0f}KB）")


if __name__ == "__main__":
    main()
