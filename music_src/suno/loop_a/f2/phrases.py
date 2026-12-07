"""把全曲划成乐句，列出「收住了」的小节线和「乐句开头」的小节线。

做法：先对每一条小节线算一组能复查的证据（bars.json 和 structure.json 里量到的），再定边界。
边界不是全自动定的：PHRASES 这张表是我对照证据写下来的，脚本负责把每条边界的证据打印出来，
并且检查表和证据有没有矛盾（比如标了「收住」但结尾其实不轻）。

每条小节线 k（在第 k-1 小节和第 k 小节之间）的证据：
- cad_dc     前两小节的和弦是不是 D → C（这首歌的收尾都是这个进行；用整小节 chroma 最强的音级判断）
- settle     前一小节的最后 100 ms 有多轻（dBFS），以及比这一小节的平均音量轻了多少
- hold       前一小节最后 100 ms 是不是还顶着一个长音（没有静下来，是连着唱进下一句的）
- novelty    前后各 2 小节的音色差（dB），大说明换了配器
- bass       低音（40–110 Hz）进来还是退出（后一小节减前一小节，dB）
- jump       后一小节比前一小节响多少（dB）
- repeat     这条小节线是不是某一段「重复」的起点或终点

用法：python music_src/suno/loop_a/f2/phrases.py   → phrases.json
（要先跑 bar_table.py 和 structure.py）
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import common as C  # noqa: E402

# (起始小节, 结束小节[含], 名字, 结尾的类型, 说明)
# 结尾类型：full = 落在主和弦 C 上并且静下来；full_thin = 落在 C 上、乐队都退了只剩拨弦独奏（整小节轻），
#           但小节线前没有静到底；full_open = 落在 C 上但没静下来，带着音型冲进下一句；
#           half = 停在属方向（G / A 的长音）上，等下一句来解决；fill = 一小节过门；end = 全曲结束
PHRASES = [
    (0, 0, "弱起", "pickup", "0.90 秒起的几个音，第一个重拍在 2.43"),
    (1, 8, "前奏（琵琶独奏）", "half", "没有低音；第 8 小节第 4 拍竹笛进来吹 G–A 两个弱起音"),
    (9, 16, "主题 A1（竹笛）", "full_open", "低音进来；第 15–16 小节 D → C，第 16 小节后半是一串上行的拨弦冲进 A2"),
    (17, 24, "主题 A2", "half", "从 F 和弦起；第 24 小节停在 G 上"),
    (25, 25, "过门（1 小节）", "fill", "第 2 拍空一下（最轻的 100 ms 是 -33.8 dBFS），然后竹笛 G、拨弦 A、一个渐强，引出主题 B"),
    (26, 33, "主题 B 前半", "half", "从 C 起；第 33 小节竹笛长音 G–A 悬着"),
    (34, 41, "主题 B 后半", "full", "从 C 起；第 40–41 小节 D → C，第 41 小节渐弱，最后 100 ms 只有 -35.8 dBFS，全曲最干净的收尾"),
    (42, 49, "间奏", "open", "竹笛高音 A 长音开头，低频抽空；各小节最强的音级依次是 A、B（加 G）、D、E、A、D、C、D，没有收住"),
    (50, 50, "过门（1 小节）", "fill", "起音很密（15 个），低频一下一下地推，推向再现"),
    (51, 58, "再现前半", "half", "第 56 小节起和主题 B 的第 31 小节起对得上；第 58 小节竹笛 G–A 悬着"),
    (59, 67, "再现后半（9 小节）", "full_thin", "第 59–64 小节重复第 34–39 小节；多出第 65 小节；第 66–67 小节 D → C，只剩拨弦独奏"),
    (68, 72, "尾声（把最后 5 小节再来一遍）", "full", "重复第 63–67 小节；第 71–72 小节 D → C，拨弦独奏，比第 67 小节更轻"),
    (73, 76, "结束句", "half", "一记低音之后拨弦独奏，最后落在 E、D"),
    (77, 77, "结束音", "end", "C+E 的长音，一直衰减到文件结束"),
]

# 判断用的门槛（音量都是双声道波形的 RMS dBFS；全曲平均 -18.2）。这几个数是看了 bars.json 以后定的，
# 换一首歌要重新定：
SETTLE_DB = -25.5     # 小节线前最后 100 ms 轻到这个数以下，算「静下来了」
SETTLE_DROP = 7.5     # 或者：最后 100 ms 比这一小节的平均轻这么多 dB 以上
HOLD_DB = -18.0       # 最后 100 ms 还这么响、最后一拍又没有几个起音，算「顶着长音」
THIN_DB = -21.0       # 整小节轻到这个数以下，而且……
NO_BASS_DB = -45.0    # ……40–110 Hz 这一段轻到这个数以下（有低音的小节是 -24 到 -33），算「只剩独奏」


def boundary_evidence(bars: list, struct: dict, k: int) -> dict:
    prev, nxt = bars[k - 1], bars[k]
    top = lambda b: b["chroma_top"][0].split(":")
    cad = False
    if k >= 2:
        t2, t1 = top(bars[k - 2]), top(prev)
        cad = t2[0] == "D" and float(t2[1]) >= 0.40 and t1[0] == "C" and float(t1[1]) >= 0.35
    runs = [r for r in struct["runs"] if r["len"] >= 3 and
            k in (r["from_bar"], r["to_bar"] + 1, r["from_bar"] + r["lag_bars"], r["to_bar"] + 1 + r["lag_bars"])]
    nov = struct["novelty_db"][k] if k < len(struct["novelty_db"]) else None
    return {
        "bar_line": k, "t": round(C.bar_time(k), 3),
        "cad_dc": cad,
        "prev_top": prev["chroma_top"][:2], "prev_last_beat": prev["last_beat_top"][:2],
        "next_top": nxt["chroma_top"][:2], "next_bass": nxt["bass_root"],
        "end_last100": prev["last100"], "end_drop": round(prev["rms"] - prev["last100"], 1),
        "settle": bool(prev["last100"] <= SETTLE_DB or (prev["rms"] - prev["last100"]) >= SETTLE_DROP),
        "hold": bool(prev["last100"] >= HOLD_DB and prev["onsets_last_beat"] <= 2),
        "novelty": nov,
        "bass_change": round(nxt["sub"] - prev["sub"], 1),
        "jump": round(nxt["rms"] - prev["rms"], 1),
        "downbeat_flux": nxt["downbeat_flux"],
        "repeat": [f"间隔{r['lag_bars']}:{r['from_bar']}-{r['to_bar']}" for r in runs],
    }


def main() -> int:
    bars = C.read_json("bars.json")
    struct = C.read_json("structure.json")
    n_lines = len(bars)                       # 小节线 1 … n_lines-1 两边都有小节
    ev = {k: boundary_evidence(bars, struct, k) for k in range(1, n_lines)}

    print("每条小节线的证据（* = 表里标成乐句开头）：")
    starts = {p[0] for p in PHRASES}
    print(f"{'线':>3} {'t':>7} {'D→C':>4} {'末100':>6} {'落差':>5} {'静':>2} {'顶':>2} {'换段':>5} {'低音':>6} {'跳':>5} "
          f"{'重拍':>6}  前一小节 → 后一小节")
    for k, e in ev.items():
        print(f"{k:>3}{'*' if k in starts else ' '}{e['t']:>7.2f} {'是' if e['cad_dc'] else '':>4} "
              f"{e['end_last100']:>6.1f} {e['end_drop']:>5.1f} {'静' if e['settle'] else '':>2} "
              f"{'顶' if e['hold'] else '':>2} {'' if e['novelty'] is None else e['novelty']:>5} "
              f"{e['bass_change']:>6.1f} {e['jump']:>5.1f} {e['downbeat_flux']:>6.1f}  "
              f"{' '.join(e['prev_top'])} | 末拍 {' '.join(e['prev_last_beat'])} → {' '.join(e['next_top'])} "
              f"{' '.join(e['repeat'])}")

    # 乐句表
    table = []
    for a, b, name, end_type, note in PHRASES:
        last = bars[b]
        line = b + 1
        e = ev.get(line)
        row = {"from_bar": a, "to_bar": b, "bars": b - a + 1,
               "t_start": round(C.bar_time(a), 3), "t_end": round(min(C.bar_time(b + 1), 186.88), 3),
               "name": name, "end_type": end_type, "note": note,
               "rms_mean": round(sum(bars[i]["rms"] for i in range(a, b + 1)) / (b - a + 1), 1),
               "start_chord": bars[a]["chroma_top"][:2], "start_bass": bars[a]["bass_root"],
               "end_chord": last["chroma_top"][:2], "end_last_beat": last["last_beat_top"][:2],
               "end_last100": last["last100"], "end_quietest100": last["quietest100"],
               "end_evidence": e}
        table.append(row)

    # 和证据对一遍
    problems = []
    for r in table:
        e = r["end_evidence"]
        if e is None:
            continue
        if r["end_type"] == "full" and not (e["cad_dc"] and e["settle"]):
            problems.append(f"第 {r['to_bar']} 小节标成 full，但证据是 cad_dc={e['cad_dc']} settle={e['settle']}")
        last_bar = bars[r["to_bar"]]
        if r["end_type"] == "full_thin" and not (e["cad_dc"] and last_bar["rms"] <= THIN_DB and last_bar["sub"] <= NO_BASS_DB):
            problems.append(f"第 {r['to_bar']} 小节标成 full_thin，但证据是 cad_dc={e['cad_dc']} "
                            f"rms={last_bar['rms']} sub={last_bar['sub']}")
        if r["end_type"] in ("half", "full_open", "open") and e["settle"] and e["cad_dc"]:
            problems.append(f"第 {r['to_bar']} 小节没标 full，但证据像是收住了")
    unmarked = [k for k, e in ev.items() if e["cad_dc"] and e["settle"] and k not in starts]
    if unmarked:
        problems.append(f"这些小节线前面是 D→C 而且静下来了，但表里没当成乐句边界：{unmarked}")

    # 「收住了」的小节线和「乐句开头」的小节线
    ends_full = [r["to_bar"] + 1 for r in table if r["end_type"] == "full"]
    ends_thin = [r["to_bar"] + 1 for r in table if r["end_type"] == "full_thin"]
    ends_other = [r["to_bar"] + 1 for r in table if r["end_type"] in ("full_open", "half", "fill", "open")]
    phrase_starts = [r["from_bar"] for r in table if r["from_bar"] >= 1]

    print("\n乐句表：")
    for r in table:
        print(f"  小节 {r['from_bar']:>2}–{r['to_bar']:>2}（{r['bars']} 小节，{r['t_start']:.2f}–{r['t_end']:.2f}） "
              f"{r['name']}｜平均 {r['rms_mean']} dBFS｜起 {' '.join(r['start_chord'])}（低音 {r['start_bass']}）"
              f"｜收 {' '.join(r['end_chord'])}，末拍 {' '.join(r['end_last_beat'])}，最后 100 ms {r['end_last100']} dBFS"
              f"｜{r['end_type']}")
    print("\n收住了（落在 C 上并且静下来）的小节线:", [(k, round(C.bar_time(k), 2)) for k in ends_full])
    print("落在 C 上、只剩独奏但没静到底的小节线:", [(k, round(C.bar_time(k), 2)) for k in ends_thin])
    print("其他乐句结尾的小节线:", [(k, round(C.bar_time(k), 2)) for k in ends_other])
    print("乐句开头的小节线:", [(k, round(C.bar_time(k), 2)) for k in phrase_starts])
    print("表和证据的矛盾:", problems or "没有")

    C.write_json("phrases.json", {"phrases": table, "ends_full": ends_full, "ends_thin": ends_thin,
                                  "ends_other": ends_other,
                                  "phrase_starts": phrase_starts, "problems": problems,
                                  "bar_line_evidence": list(ev.values())})
    return 0


if __name__ == "__main__":
    sys.exit(main())
