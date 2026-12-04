"""
营业曲 · 30 秒试听（REAPER 版，小克作曲）
曲子和 ../demo_business.py 是同一首（D 宫五声音阶，每分钟 100 拍，12 小节加收尾），
换成真的民乐和管弦录音：竹笛（MDM Dizi）、筝（VCSL 越南筝）、大提琴拨弦和长音、中提琴长音、
木鱼、碰铃、手鼓、手铃（VCSL / VSCO 2 CE）。音色映射见 ../sfz/build_sfz.py。

做法：通过 REAPER MCP 桥接（xdarkzx-reaper-mcp）一步一步在 REAPER 里搭工程：
  建音轨 → 每轨装一个 sfizz 并载入对应的 .sfz → 写 MIDI 音符 → 建混响总线 →
  推推子、摆声像 → 导出总混音 → 存成 REAPER 工程。
之后 ffmpeg 统一响度、导出 MP3。

前提：REAPER 已经打开（用桌面上的「REAPER 午后茶馆」快捷方式），并关掉了试用提示窗口。
注意：会清空 REAPER 里当前工程的所有音轨。
用法：F:\\teahouse-tools\\reaper-mcp\\venv\\Scripts\\python.exe music_src/reaper/build_business_reaper.py
"""
from __future__ import annotations

import asyncio
import json
import random
import re
import subprocess
import sys
from pathlib import Path


HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
sys.path.insert(0, str(HERE.parent))
from demo_business import BAR, CHORD, MELODY, N, PENTA, ROOTS, find_ffmpeg  # noqa: E402
from sfizz_state import chunk_for  # noqa: E402

from mcp import ClientSession, StdioServerParameters  # noqa: E402
from mcp.client.stdio import stdio_client  # noqa: E402

TOOLS = Path(r"F:\teahouse-tools")
BRIDGE = TOOLS / "reaper-mcp" / "venv" / "Scripts" / "reaper-mcp.exe"
SAMPLES = "F:/teahouse-tools/samples"  # sfizz 存的路径用斜杠
RENDERS = TOOLS / "renders" / "business"
PROJECT = TOOLS / "projects" / "business_demo" / "business_demo.rpp"  # 工程文件里有本机路径，只留在电脑上
OUT = HERE.parent / "out"
PUBLIC = HERE.parent.parent / "public" / "samples" / "music_b_business_reaper.mp3"

SPB = 60 / 100  # 每拍几秒
LENGTH = 35.0   # 每个 MIDI 片段的长度（秒），给结尾留出余音
PREROLL = 0.1   # 整首往后挪 0.1 秒，好让竹笛能提前一点进；导出 MP3 时再把这 0.1 秒剪掉
# 提前量（秒）：竹笛录音开头有约 20 ms 空白，气息再花 60~70 ms 才吹响，
# 不提前的话听起来比筝慢半拍似的（2026-12-04 量成品：到一半响度晚了约 90 ms）
LEAD = {"dizi": 0.06}

# 音轨：代号、名字、音色文件、推子（dB）、声像（-1 左 ~ 1 右）、混响发送（dB）
# 推子是按 2026-12-04 单独导出每一轨实测的音量定的：几套录音本身的音量差很多
# （竹笛录得很响；越南筝、打击乐录得很轻，要推高 20 dB 左右才和竹笛平衡）。
# 目标：竹笛最清楚，筝比它低约 3 dB，拨弦低音再低一点，弦乐长音在后面垫着，木鱼清脆但不抢。
TRACKS = [
    ("dizi", "竹笛", "teahouse_dizi.sfz", 0.0, 0.12, -10.0),
    ("zheng", "筝", "teahouse_zheng.sfz", 21.0, -0.28, -12.0),
    ("pizz", "拨弦低音", "teahouse_pizz.sfz", 3.5, -0.05, -20.0),
    ("cello", "大提琴长音", "teahouse_cello.sfz", 9.5, -0.35, -10.0),
    ("viola", "中提琴长音", "teahouse_viola.sfz", 7.5, 0.35, -10.0),
    ("perc", "打击乐", "teahouse_perc.sfz", 17.0, 0.08, -14.0),
    ("chimes", "手铃", "teahouse_chimes.sfz", 5.0, 0.4, -6.0),
]
# 混响（ReaVerbate）：数值是插件里 0~1 的位置，后面括号是实际效果
REVERB = {"0": 0.5, "1": 0.0,   # 湿声 -6 dB，干声关掉（总线只出混响）
          "2": 0.62, "3": 0.55, "4": 1.0,  # 房间大小、高频衰减、宽度
          "5": 0.04,  # 预延迟 20 ms
          "6": 0.35,  # 混响只留 7000 Hz 以下，听起来温和
          "7": 0.0125}  # 切掉 250 Hz 以下，低音不糊

rnd = random.Random(20261204)  # 固定种子：每次生成都一样


def human(beat: float, amount: float = 0.02) -> float:
    return beat + rnd.uniform(-amount, amount)


def compose() -> dict[str, list[tuple[float, float, int, int]]]:
    """返回每个代号的音符：(开始拍, 长度拍, 音高, 力度)。和 demo_business.compose() 同一首曲子。"""
    notes: dict[str, list] = {key: [] for key, *_ in TRACKS}

    def add(key: str, beat: float, length: float, pitch: int, vel: int) -> None:
        notes[key].append((max(0.0, beat), length, pitch, max(1, min(127, vel))))

    for bar, line in enumerate(MELODY):
        t = bar * BAR
        for name, dur in line:
            if name != "-":
                vel = (80 if dur >= 1.5 else 92) + rnd.randint(-6, 6)
                add("dizi", human(t, 0.015), dur * 0.95, N[name], vel)
            t += dur

        root = N[f"{ROOTS[bar]}2"] + 12  # 第 3 八度
        # 筝：每拍两个音的分解和弦，从低到高再回来
        chord = [root + i for i in CHORD[ROOTS[bar]]]
        for i, p in enumerate([0, 1, 2, 3, 4, 3, 2, 1]):
            add("zheng", human(bar * BAR + i * 0.5), 0.9, chord[p], 60 + (12 if i == 0 else 0) + rnd.randint(-6, 6))
        # 拨弦低音：第 1、3 拍
        add("pizz", human(bar * BAR), 1.2, root - 12, 96)
        add("pizz", human(bar * BAR + 2), 1.0, root - 12 + 7, 80)
        # 第 5 小节起加弦乐长音：大提琴拉根音，中提琴拉五度和八度
        if bar >= 4:
            add("cello", bar * BAR, BAR, root, 60)
            for iv in (7, 12):
                add("viola", bar * BAR, BAR, root + iv, 56)
        # 打击乐（键位见 build_sfz.py 的 PERC_MAP）：
        # 第 5 小节起木鱼在第 2、4 拍；第 9 小节起加手鼓（闷音）托住节奏；第 1、5、9 小节开头碰铃
        if bar >= 4:
            add("perc", human(bar * BAR + 1, 0.01), 0.2, 60, 60 + rnd.randint(-4, 4))
            add("perc", human(bar * BAR + 3, 0.01), 0.2, 60, 72 + rnd.randint(-4, 4))
        if bar >= 8:
            add("perc", human(bar * BAR, 0.01), 0.3, 65, 72)
            add("perc", human(bar * BAR + 1.5, 0.01), 0.3, 67, 78)
            add("perc", human(bar * BAR + 2.5, 0.01), 0.3, 65, 60)
        if bar in (0, 4, 8):
            add("perc", bar * BAR, 1, 62, 108)  # 碰铃

    # 每 4 小节开头前的筝刮奏：在前一小节最后半拍里从低往高快速扫过
    for bar in (4, 8, 12):
        start = bar * BAR - 0.55
        run = [p for p in PENTA if N["D4"] <= p <= N["D6"]]
        for i, p in enumerate(run):
            add("zheng", start + i * 0.05, 0.6, p, 54 + i * 3)

    # 收尾：主音上的长和弦，笛子落在 D5，手铃轻轻点两下
    end = 12 * BAR
    add("dizi", end, 3.5, N["D5"], 84)
    for iv in (0, 7, 12, 14, 19):
        add("zheng", end + iv * 0.012, 4, N["D3"] + iv, 76)
    add("pizz", end, 2, N["D2"], 96)
    add("cello", end, 4, N["D3"], 62)
    for iv in (7, 12):
        add("viola", end, 4, N["D3"] + iv, 58)
    add("perc", end, 2, 62, 112)
    add("chimes", end, 3, N["D5"], 70)
    add("chimes", end + 0.5, 3, N["A5"], 58)
    return notes


class Bridge:
    """通过 MCP 调 REAPER 桥接工具；出错就停下来，把原因打出来。"""

    def __init__(self, session: ClientSession):
        self.s = session

    async def __call__(self, tool: str, **args):
        payload = {k: (json.dumps(v, ensure_ascii=False) if isinstance(v, (list, dict)) else v) for k, v in args.items()}
        res = await self.s.call_tool(tool, payload)
        text = "".join(getattr(c, "text", "") for c in res.content)
        try:
            data = json.loads(text)
        except json.JSONDecodeError:
            raise RuntimeError(f"{tool} 返回的不是 JSON：{text[:400]}")
        if res.isError or (isinstance(data, dict) and data.get("success") is False):
            raise RuntimeError(f"{tool} 出错：{text[:800]}")
        return data.get("data", data) if isinstance(data, dict) else data


def loudness(path: Path) -> tuple[float, float]:
    """用 ffmpeg 量响度：(有声音部分的平均响度 LUFS, 采样峰值 dBFS)。
    EBU R128 的响度会自动跳过安静的地方，所以稀疏的打击乐也能和别的乐器比。"""
    res = subprocess.run([find_ffmpeg(), "-hide_banner", "-nostats", "-i", str(path), "-af", "ebur128=peak=sample",
                          "-f", "null", "-"], capture_output=True, text=True, encoding="utf-8", errors="replace")
    summary = res.stderr[res.stderr.rfind("Summary:"):]
    lufs = re.search(r"I:\s+(-?[\d.]+|-inf) LUFS", summary)
    peak = re.search(r"Peak:\s+(-?[\d.]+|-inf) dBFS", summary)
    if not lufs or not peak:
        raise RuntimeError(f"量不出 {path.name} 的响度：{summary[:300]}")
    return float(lufs.group(1)), float(peak.group(1))


async def build() -> None:
    params = StdioServerParameters(command=str(BRIDGE), args=[], env={"REAPER_MCP_PROFILE": "full", "PYTHONIOENCODING": "utf-8"})
    async with stdio_client(params) as (r, w):
        async with ClientSession(r, w) as session:
            await session.initialize()
            call = Bridge(session)

            print("1. 清空工程、设速度")
            info = await call("project_get_info")
            if info.get("track_count", 0):
                await call("track_delete_batch", entries=[{"all": True}])
            await call("transport_set_bpm", bpm=100)

            print("2. 建音轨、装 sfizz、载入音色")
            for i, (key, name, *_rest) in enumerate(TRACKS):
                await call("track_create", index=i, name=name)
            chain = [{"track_index": i, "fx_chain": [{"name": "sfizz", "named_config": {"vst_chunk": chunk_for(f"{SAMPLES}/{sfz}")}}]}
                     for i, (_, _, sfz, *_r) in enumerate(TRACKS)]
            res = await call("setup_fx_chain", tracks=chain)
            text = json.dumps(res, ensure_ascii=False)
            print("   ", text[:700])
            if '"ok": false' in text or '"error":' in text:
                raise RuntimeError(f"装音色有问题：{text[:1500]}")

            print("3. 写音符")
            notes = compose()
            for i, (key, *_rest) in enumerate(TRACKS):
                item = await call("item_create_midi", track_index=i, position=0.0, length=LENGTH)
                shift = PREROLL - LEAD.get(key, 0.0)
                batch = [{"pitch": p, "velocity": v, "start": round(b * SPB + shift, 4), "end": round((b + l) * SPB + shift, 4),
                          "channel": 0} for b, l, p, v in notes[key]]
                # item_index 是整个工程里的序号（不是这条音轨里的）
                res = await call("midi_insert_notes_batch", track_index=i, item_index=item["index"], notes=batch)
                print(f"   {TRACKS[i][1]}：{res.get('inserted_count')} 个音")

            print("4. 推推子、摆声像、建混响总线")
            await call("configure_tracks", tracks=[{"track_index": i, "volume_db": t[3], "pan": t[4]} for i, t in enumerate(TRACKS)]
                       + [{"track_index": -1, "volume_db": 0.0}])
            await call("setup_effect_bus", bus_name="混响", bus_volume_db=0.0,
                       fx_chain=[{"name": "ReaVerbate", "params_by_index": REVERB}],
                       sends_from=[{"source_track": i, "volume_db": t[5]} for i, t in enumerate(TRACKS)])

            print("5. 导出总混音、存工程")
            RENDERS.mkdir(parents=True, exist_ok=True)
            raw = RENDERS / "business_reaper_raw.wav"

            async def render() -> tuple[float, float]:
                # 文件已经在的话 REAPER 会弹窗问要不要覆盖，把桥接卡住，所以先删掉
                raw.unlink(missing_ok=True)
                await call("project_export_audio", path=raw.as_posix(), format="wav", source="master")
                return loudness(raw)

            lufs, pk = await render()
            print(f"   响度 {lufs:.1f} LUFS，峰值 {pk:.1f} dBFS")
            if pk > -3.0:
                # 留 3 dB 余量：总推子往下拉，再导一次
                await call("configure_tracks", tracks=[{"track_index": -1, "volume_db": round(-3.0 - pk, 1)}])
                lufs, pk = await render()
                print(f"   拉低总推子后：响度 {lufs:.1f} LUFS，峰值 {pk:.1f} dBFS")
            PROJECT.parent.mkdir(parents=True, exist_ok=True)
            await call("project_save_as", path=str(PROJECT))


def finish() -> None:
    """统一响度到 -16 LUFS（和旧版一样），结尾淡出，导出 MP3。"""
    raw = RENDERS / "business_reaper_raw.wav"
    OUT.mkdir(exist_ok=True)
    mp3 = OUT / "business_reaper.mp3"
    subprocess.run([find_ffmpeg(), "-y", "-ss", str(PREROLL), "-i", str(raw), "-af",
                    "loudnorm=I=-16:TP=-1.5:LRA=11,afade=t=out:st=32:d=2.5,atrim=0:34.5",
                    "-ar", "48000", "-b:a", "160k", str(mp3)], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    PUBLIC.write_bytes(mp3.read_bytes())
    print(f"完成：{mp3}（{mp3.stat().st_size / 1024:.0f}KB），已复制到 {PUBLIC}")


if __name__ == "__main__":
    if "--finish-only" not in sys.argv:
        asyncio.run(build())
    finish()
