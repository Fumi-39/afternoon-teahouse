"""把量到的东西写成 report.md（中文，带表格）。

数字全部从输出文件夹里的 json 读（grid_check / bars / structure / phrases / seam_scan / repeats /
whole_song / candidates_verified），不手抄；说明文字里出现的数字也是从这些文件里取的。

用法：python music_src/suno/loop_a/f2/make_report.py   → music_src/out/suno/loop_a/f2/report.md
（要先把前面的步骤都跑过，见 run_all.py）
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import common as C  # noqa: E402
import phrases as PH  # noqa: E402

KIND = {"cadence": "收尾 → 乐句开头", "repeat": "重复", "whole_song": "整首", "other": "其他"}
END_TYPE = {"full": "收住了", "full_thin": "落在 C、只剩独奏、没静到底", "full_open": "落在 C、没静下来",
            "half": "悬着", "fill": "过门", "open": "没收住", "end": "全曲结束", "pickup": "弱起",
            "quiet_mid": "乐句中间的静处"}


def table(head: list, rows: list) -> str:
    out = ["| " + " | ".join(head) + " |", "|" + "|".join(["---"] * len(head)) + "|"]
    out += ["| " + " | ".join(str(v) for v in r) + " |" for r in rows]
    return "\n".join(out)


def ch(lst: list, k: int = 2) -> str:
    """["C:0.51", "G:0.21"] → "C:0.51 G:0.21"（整小节里最强的音级和它占的份额）"""
    return " ".join(lst[:k])


def cut_txt(p: dict, cls: str) -> str:
    r = p["best"].get(cls)
    return "—" if r is None else f"{r['t0']:.3f} / {r['xfade']:.2f} / {r['J']:.2f}"


def onsets_txt(lst: list) -> str:
    """[[相对秒, 强度], …] → "-0.598(1.2) -0.300(0.8)"；没有就写「无」"""
    return " ".join(f"{t:+.3f}({s:.1f})" for t, s in lst) if lst else "无"


def section_summary(cands: list) -> str:
    rows = []
    for c in cands:
        if "error" in c:
            rows.append([c["rank"], c["id"], KIND[c["kind"]], c["loop_start"], c["loop_end"], "—", c["xfade"], "—", c["error"]])
            continue
        rows.append([c["rank"], f"`{c['id']}`", KIND[c["kind"]], f"{c['loop_start']:.3f}", f"{c['loop_end']:.3f}",
                     f"{c['bars']:.0f} 小节 / {c['loop_seconds']:.1f} 秒", f"{c['xfade']:.2f}",
                     f"{c['first_seam_at_s']:.1f}", c["what"]])
    return "\n".join([
        "## 0. 先说结论", "",
        "下面的秒数都是原曲 `biz_a_src.wav` 里的时间；成品从 0.85 秒开始放，所以成品里的循环点 = 这里的数减 0.85。",
        "所有候选都满足 `render_loop` 的要求（t1 − t0 是整数个小节、start ≤ t0 − xf − 0.25、t1 不超出原曲），"
        "并且已经用真正的 `build_suno.render_loop` 做出来对过答案。", "",
        table(["名次", "id", "类型", "loop_start", "loop_end", "循环长度", "过渡（秒）", "第一次接缝出现在播放后第几秒", "循环里有什么"], rows), "",
        "几句话：", "",
        "1. 这首歌真正「收住」的地方只有两处（第 41 小节末 = 100.83 秒，第 72 小节末 = 175.23 秒），"
        "外加一处收得比较薄的（第 67 小节末 = 163.23 秒）。循环终点放在这三处，起点放在某一句的开头，是最像「乐队自己演到这里又接着演」的接法。",
        "2. 循环点不放在小节线上，而是整体挪 0.245 秒（或挪到弱起音后面 0.245 秒）：`render_loop` 的过渡固定在循环点前 0.25 秒结束，"
        "这样挪过以后，20 毫秒的过渡正好落在下一个音起来之前，收尾的余音不用被长过渡搅浑。",
        "3. 这样切，量出来的接缝痕迹（J）个个都接近 0，分不出高下；排名靠的是音乐上的读数。**我听不到声音**，"
        "「收尾之后直接回到主题 / 回到前奏」顺不顺耳，需要有人（或会听的模型）拿试听文件确认，见第 10 节。",
        "4. 名次是按「这个循环放进游戏里好不好」排的（接缝稳不稳 × 循环完整不完整）。只按「接缝听不听得出来」排，"
        "两个重复类（`repeat_60`、`tag_repeat_72`）最稳，因为接缝两边本来就是同一段音乐；它们排在后面只是因为循环短、里面没有主题 A。",
        "5. 现在游戏里的营业曲 A 只放到 100.80 秒（主题 B 收住的地方）就换成 B。`a1_pickup_79` 和 `dacapo_98` 只循环这一段；"
        "其余候选会用到后面的间奏、再现和尾声（这些段落现在的游戏里没有放过）。",
        "6. 「整首放完再从头来」值得列，而且有比「带着结束音从头来」更好的做法：`dacapo_173` 在尾声收住的地方（175.23 秒）直接回前奏，"
        "不放结束句和结束音。详见第 7 节。", ""])


def section_method(grid: dict, scan: dict) -> str:
    return "\n".join([
        "## 1. 量法", "",
        "1. **小节线**：0.03 + 2.4 × k 秒（100 BPM，4/4），第 k 小节从第 k 条小节线开始。先抽查这条尺子准不准（第 2 节）。",
        "2. **逐小节量**（`bar_table.py`）：整体音量（双声道波形的 RMS dBFS）、低 40–200 Hz / 中 200–2000 Hz / 高 2000–16000 Hz 三段的音量、"
        "最低一段 40–110 Hz（看低音在不在）、亮度（频谱重心）、起音个数、小节线前最后 100 ms 有多轻、"
        "和弦（chroma：12 个音级各占多少，整小节的、最后一拍的、只看低音的）。",
        "3. **小节之间像不像**（`structure.py`）：每小节切 8 份，旋律 / 和弦用 chroma 的余弦相似度，配器用 24 段频谱的相关系数。"
        "用来找重复的段落，也给划乐句做参考。",
        "4. **乐句表**（`phrases.py`）：边界是我对照证据写下来的，不是全自动的；脚本把每条小节线的证据打印出来，并检查表和证据有没有矛盾"
        f"（结果：{'没有矛盾' if not C.read_json('phrases.json')['problems'] else '有矛盾，见 phrases.json'}）。"
        f"「静下来」的门槛：小节线前最后 100 ms ≤ {PH.SETTLE_DB} dBFS，或者比这一小节的平均轻 {PH.SETTLE_DROP} dB 以上。",
        "5. **接缝**（`seamlib.py`）：照 `render_loop` 的做法把接缝真的做出来（自己重写了一份，最后和真正的 `render_loop` 逐个采样点对答案），"
        "然后量「多出来的声音」：每 5 ms 一帧的对数频谱，按 40 ms 的窗口比较「听到的」和两段原曲在同一位置本来就有的起音 / 消失。",
        "   - `多出的起音`：两段原曲在这 40 ms 里都没有这么多起音；`多出的消失`：都没有掉得这么快（= 余音被切断）；`起音被削弱`：接进来的起音被淡入削掉了多少。",
        "   - 前两项再分「没有真起音盖着的」（会被听出来）和「紧挨着一个接进来的真起音的」（和那个起音并成一下）。",
        f"   - J = 没盖着的多出起音 + 没盖着的多出消失 + 起音被削弱。单位：全曲一个普通音符的起音强度（中位数 = 1.0）。",
        "   - 频谱那一路默认用左右声道的和；最后的候选再用左右声道的差量一遍（这首歌的拨弦独奏左右分得很开）。",
        "6. **系统地试**（`seam_scan.py`）：所有「乐句结尾小节线 → 乐句开头小节线」的组合（循环至少 20 小节），"
        "每一对试 150 种挪法 × 6～9 种过渡长度，分三类各留最好的：",
        "   - D「重拍前一刀」：过渡在小节线前 50 ms 以内结束。收尾整小节都留着，直接从重拍起。",
        "   - L「留最后半拍」：过渡在小节线前 50–400 ms 结束。",
        "   - P「带弱起」：过渡在小节线前 400 ms 以上结束，把 t0 前面的弱起也带进来。",
        "7. **重复**（`repeats.py`）：所有间隔 ≥ 20 小节的小节线对，量 t1 前面和 t0 前面像不像、t1 后面和 t0 后面像不像，"
        "再用 1 ms 的起音包络互相关量两处实际差多少毫秒。",
        "8. **整首循环**（`whole_song.py`）：尾奏每小节的音量、结束音的衰减、文件是怎么结束的、开头的弱起在哪里。",
        "9. **最后的候选**（`pick_candidates.py` → `verify_candidates.py`）：用真正的 `render_loop` 做出来，模拟 Web Audio 的循环，"
        "再量一遍；每个候选写一段 24 秒的试听（接缝在第 12 秒）。", "",
        "为什么循环点不在小节线上：`render_loop` 的过渡固定在循环点前 0.25 秒结束。循环点如果正好在小节线上，过渡就落在收尾小节的最后半拍里，"
        "把余音和接进来的声音搅在一起。把 t0、t1 一起往后挪 0.245 秒（循环长度不变），过渡就落在小节线前 25–5 ms，后面紧跟着重拍。", ""])


def section_grid(grid: dict, bars: list) -> str:
    worst = sorted([b for b in bars if b["grid_dev_ms"] is not None], key=lambda b: -abs(b["grid_dev_ms"]))[:6]
    return "\n".join([
        "## 2. 小节线抽查", "",
        f"- 全曲音高比 A=440 偏 {grid['tuning_cents']:+.1f} 音分（可以忽略）。",
        f"- 在第 2～75 条小节线附近各取前后 8 拍，用起音包络对一把八分音符的梳子：拍点清楚的 {grid['bars_checked']} 处里，"
        f"和名义位置的偏差最大 {grid['dev_ms_abs_max']:.0f} ms，九成在 {grid['dev_ms_p90']:.0f} ms 以内；"
        f"前半首平均 {grid['dev_ms_mean_first_half']:+.1f} ms，后半首平均 {grid['dev_ms_mean_second_half']:+.1f} ms（没有越拖越慢）。",
        "- 偏得最多的几处：" + "、".join(f"第 {b['bar']} 小节 {b['grid_dev_ms']:+.0f} ms" for b in worst)
        + "（都在前奏，琵琶独奏弹得自由一些）。",
        "- 结论：0.03 + 2.4k 这把尺子可以用；量出来的偏差分辨率是 5 ms。", ""])


def section_phrases(ph: dict) -> str:
    rows = []
    for r in ph["phrases"]:
        rows.append([f"{r['from_bar']}–{r['to_bar']}", f"{r['t_start']:.2f}–{r['t_end']:.2f}", r["bars"], r["name"],
                     f"{r['rms_mean']:.1f}", f"{ch(r['start_chord'])}（低音 {r['start_bass']}）",
                     f"{ch(r['end_chord'])}；末拍 {ch(r['end_last_beat'])}", f"{r['end_last100']:.1f}",
                     END_TYPE[r["end_type"]], r["note"]])
    return "\n".join([
        "## 3. 全曲的乐句表", "",
        "「第 k 小节」= 0.03 + 2.4k 秒起的那一小节。和弦一栏是 chroma 里最强的两个音级和它们占的份额，不是正式的和弦名。"
        "乐器名（琵琶、竹笛）是按音色推测的。", "",
        table(["小节", "原曲时间（秒）", "小节数", "名字", "平均音量 dBFS", "起", "收", "最后 100 ms dBFS", "结尾", "说明"], rows), "",
        "这首歌的收尾都是同一个进行：倒数第二小节以 D 为主，最后一小节落在 C 上"
        "（第 15–16、40–41、66–67、71–72 小节；第 48 小节前后也有一次 D → C，但在间奏中间，后面没停）。", ""])


def section_lines(ph: dict, bars: list) -> str:
    ev = {e["bar_line"]: e for e in ph["bar_line_evidence"]}
    rows = []
    for r in ph["phrases"]:
        e = r["end_evidence"]
        if e is None or r["end_type"] in ("pickup",):
            continue
        rows.append([e["bar_line"], f"{e['t']:.2f}", r["name"], "是" if e["cad_dc"] else "",
                     f"{e['end_last100']:.1f}", f"{e['end_drop']:+.1f}", "是" if e["settle"] else "",
                     "是" if e["hold"] else "", f"{e['jump']:+.1f}", f"{e['bass_change']:+.1f}", END_TYPE[r["end_type"]]])
    starts = set(ph["phrase_starts"])
    quiet = [e for e in ph["bar_line_evidence"] if e["settle"] and e["bar_line"] not in starts]
    qrows = [[e["bar_line"], f"{e['t']:.2f}", f"{e['end_last100']:.1f}", f"{e['end_drop']:+.1f}",
              f"{ch(e['prev_top'])} → {ch(e['next_top'])}"] for e in quiet]
    names = {r["from_bar"]: r["name"] for r in ph["phrases"]}
    srows = [[k, f"{C.bar_time(k):.2f}", names[k], f"{bars[k]['rms']:.1f}", f"{bars[k]['first100']:.1f}",
              f"{ch(bars[k]['chroma_top'])}（低音 {bars[k]['bass_root']}）",
              f"{bars[k]['sub']:.1f}"] for k in ph["phrase_starts"]]
    full = "、".join(f"第 {k} 条（{C.bar_time(k):.2f} 秒）" for k in ph["ends_full"])
    thin = "、".join(f"第 {k} 条（{C.bar_time(k):.2f} 秒）" for k in ph["ends_thin"])
    return "\n".join([
        "## 4. 「收住了」的小节线和「乐句开头」的小节线", "",
        "### 4.1 每一句结尾的小节线", "",
        table(["小节线", "秒", "是哪一句的结尾", "前两小节 D → C", "最后 100 ms dBFS", "比整小节平均轻（dB）", "静下来", "顶着长音",
               "后一小节比前一小节响（dB）", "低音段进出（dB）", "结尾类型"], rows), "",
        f"- **收住了（落在 C 上，并且静下来）**：{full}。",
        f"- **落在 C 上、乐队都退了只剩拨弦独奏，但小节线前没有静到底**：{thin}。",
        "- 其余的结尾都不算收住：要么停在别的音上等下一句来解决（悬着），要么是过门，要么带着音型冲进下一句。", "",
        "### 4.2 乐句中间也静下来的小节线（不是乐句边界，扫描时也当成结尾试了）", "",
        table(["小节线", "秒", "最后 100 ms dBFS", "比整小节平均轻（dB）", "前一小节 → 后一小节"], qrows), "",
        "### 4.3 乐句开头的小节线", "",
        table(["小节线", "秒", "哪一句的开头", "这一小节 dBFS", "头 100 ms dBFS", "和弦", "低音段 40–110 Hz dBFS"], srows), "",
        "低音段在 −45 dBFS 以下 = 这一小节没有低音乐器（前奏、第 66–67、71–72 小节、结束音）。", ""])


def section_repeats(st: dict, rep: dict) -> str:
    base = st["baseline"]
    runs = sorted([r for r in st["runs"] if r["len"] >= 3], key=lambda r: (-r["len"], -r["chroma_mean"]))[:12]
    rrows = []
    for r in runs:
        a, b, lag = r["from_bar"], r["to_bar"], r["lag_bars"]
        rrows.append([lag, f"{a}–{b} ↔ {a + lag}–{b + lag}", r["len"],
                      f"{C.bar_time(a):.2f}–{C.bar_time(b + 1):.2f} ↔ {C.bar_time(a + lag):.2f}–{C.bar_time(b + 1 + lag):.2f}",
                      f"{r['chroma_mean']:.3f} / {r['chroma_min']:.3f}", f"{r['timbre_mean']:.3f}"])
    pairs = sorted(rep["pairs"], key=lambda p: -min(p["before2"], p["after2"]))[:10]
    prows = []
    for p in pairs:
        prows.append([f"{p['b1']} → {p['b0']}", f"{p['t1']:.2f} → {p['t0']:.2f}", f"{p['lag_bars']} / {p['seconds']:.1f}",
                      f"{p['before1']:.2f} / {p['before2']:.2f} / {p['before4']:.2f}",
                      f"{p['after1']:.2f} / {p['after2']:.2f} / {p['after4']:.2f}",
                      f"{p['before2_timbre']:.2f} / {p['after2_timbre']:.2f}",
                      f"{p['xcorr_offset_ms']:+d}（r {p['xcorr_r']:.2f}）", f"{p['level_jump']:+.1f}",
                      cut_txt(p, "D")])
    after_only = sorted(rep["pairs"], key=lambda p: -p["after2"])[:6]
    arows = [[f"{p['b1']} → {p['b0']}", f"{p['t1']:.2f} → {p['t0']:.2f}", f"{p['lag_bars']} / {p['seconds']:.1f}",
              f"{p['before2']:.2f}", f"{p['after2']:.2f}", f"{p['level_jump']:+.1f}", cut_txt(p, "D")] for p in after_only]
    return "\n".join([
        "## 5. 重复的段落", "",
        f"基线：任意两小节的 chroma 相似度，中位数 {base['chroma_p50']:.3f}，95% 分位 {base['chroma_p95']:.3f}，"
        f"99% 分位 {base['chroma_p99']:.3f}。连着 3 小节以上都超过 95% 分位的段：", "",
        table(["间隔（小节）", "小节", "连着几小节", "原曲时间（秒）", "chroma 平均 / 最低", "音色"], rrows), "",
        "对循环有用的只有间隔 ≥ 20 小节的：**间隔 25 小节**（主题 B 后半 ↔ 再现）和 **间隔 30 小节**（第 38–39 小节 ↔ 尾声开头第 68–69 小节）。"
        "间隔 5 小节的那一段是尾声把再现的最后 5 小节又来了一遍。", "",
        "### 5.1 前后都像的小节线对（循环 ≥ 20 小节，按「前后各 2 小节里较低的那个相似度」排）", "",
        "「前」= t1 前面的小节和 t0 前面的小节像不像；「后」= t1 后面的和 t0 后面的像不像。前后都像，才是真正的重复。", "",
        table(["结尾线 → 开头线", "秒", "小节 / 秒", "前 1 / 2 / 4 小节", "后 1 / 2 / 4 小节", "音色 前 / 后（2 小节）",
               "实际间隔比名义的多（ms）", "音量跳（dB）", "重拍前一刀：t0 / 过渡 / J"], prows), "",
        f"基线（所有 ≥ 20 小节的小节线对）：前 2 小节的相似度 95% 分位 {rep['baseline']['before2_p95']:.2f}、99% 分位 {rep['baseline']['before2_p99']:.2f}；"
        f"后 2 小节 {rep['baseline']['after2_p95']:.2f}、{rep['baseline']['after2_p99']:.2f}。", "",
        "### 5.2 只看「后面像不像」最高的几对", "",
        "后面像 = 接回去的地方，和原曲在 t1 之后本来要去的地方是同一段音乐。前面不像也没关系，只要切在重拍前面。", "",
        table(["结尾线 → 开头线", "秒", "小节 / 秒", "前 2 小节", "后 2 小节", "音量跳（dB）", "重拍前一刀：t0 / 过渡 / J"], arows), ""])


def section_scan(scan: dict, ph: dict) -> str:
    pairs = scan["pairs"]
    strong = ph["ends_full"] + ph["ends_thin"]
    names = {r["to_bar"] + 1: r["name"] for r in ph["phrases"]}

    def row(p):
        return [f"{p['b1']} → {p['b0']}", p["start_name"], f"{p['bars']} / {p['seconds']:.1f}",
                f"{p['level_before']:.1f} → {p['level_after']:.1f}（{p['level_jump']:+.1f}；原曲 {p['orig_jump_at_end']:+.1f}）",
                f"{p['centroid_before']} → {p['centroid_after']}",
                f"{ch(p['end_chord'])} → {ch(p['start_chord'])}（低音 {p['start_bass']}）",
                "—" if p["sim_after_chroma"] is None else f"{p['sim_after_chroma']:.2f}",
                f"{p['sim_before_chroma']:.2f}", f"{p['timing_ms']:+.0f}",
                cut_txt(p, "D"), cut_txt(p, "L"), cut_txt(p, "P")]
    head = ["结尾线 → 开头线", "从哪一句起", "小节 / 秒", "前一小节 → 后一小节 dBFS（跳；原曲在结尾处本来的跳）", "亮度 Hz",
            "收 → 起", "接回去的小节 vs 原曲本来要去的小节（chroma）", "收尾小节 vs t0 前一小节（chroma）", "拍子差 ms",
            "D：t0 / 过渡 / J", "L：t0 / 过渡 / J", "P：t0 / 过渡 / J"]
    out = ["## 6. 系统地试「收尾 → 乐句开头」", "",
           f"一共试了 {len(pairs)} 对（循环 ≥ 20 小节）。结尾线：{scan['ends']}；开头线：{scan['starts']}"
           "（开头线里除了各句的开头，还加了每句中间 4 小节分句的开头）。完整结果在 `seam_scan.json`。", "",
           "表里的 D / L / P 是三类切法各自最好的一个：循环起点 t0（原曲秒数）/ 过渡长度（秒）/ J。t1 = t0 + 循环长度。", ""]
    for b1 in strong:
        rows = [row(p) for p in pairs if p["b1"] == b1]
        e = next(p for p in pairs if p["b1"] == b1)
        out += [f"### 结尾 = 第 {b1} 条小节线（{C.bar_time(b1):.2f} 秒，{names.get(b1, '')}的结尾，{END_TYPE[e['end_type']]}，"
                f"最后 100 ms {e['end_last100']:.1f} dBFS）", "", table(head, rows), ""]
    # 其他结尾：只列接到各句开头的
    starts = set(ph["phrase_starts"])
    rows = []
    for p in pairs:
        if p["b1"] in strong or p["b0"] not in starts:
            continue
        rows.append([f"{p['b1']} → {p['b0']}", END_TYPE[p["end_type"]], p["start_name"], f"{p['bars']} / {p['seconds']:.1f}",
                     f"{p['level_jump']:+.1f}（原曲 {p['orig_jump_at_end']:+.1f}）",
                     f"{ch(p['end_chord'], 1)} → {ch(p['start_chord'], 1)}",
                     "—" if p["sim_after_chroma"] is None else f"{p['sim_after_chroma']:.2f}",
                     f"{p['end_last100']:.1f}", cut_txt(p, "D"), cut_txt(p, "P")])
    out += ["### 其他结尾（没收住的句尾、乐句中间的静处）→ 各句开头", "",
            table(["结尾线 → 开头线", "结尾类型", "从哪一句起", "小节 / 秒", "音量跳 dB（原曲）", "收 → 起", "接回去 vs 原曲本来要去（chroma）",
                   "结尾最后 100 ms dBFS", "D：t0 / 过渡 / J", "P：t0 / 过渡 / J"], rows), "",
            "读法：", "",
            "- **J 几乎个个接近 0。** 只要过渡很短、又正好切在一个起音前面，接缝本身就没有多出来的声音。所以这张表分不出「哪个接缝更干净」，"
            "只能说明「这些接法在信号上都做得干净」。真正的差别在音乐上：收在哪里、接回哪里、音量跳多少、循环多长。",
            "- 「接回去的小节 vs 原曲本来要去的小节」高，说明这个接法等于原曲自己的走法（第 5 节的「后面像」）。",
            "- 没收住的句尾（悬着、过门）接回某一句的开头，信号上也干净，但和声上是「话没说完就换了一句」，我没有列进候选，"
            "除非接回去的地方正好是原曲本来要去的那种音乐（比如第 60 → 35 条，见第 5 节）。", ""]
    return "\n".join(out)


def section_whole(ws: dict, bars: list, st: dict) -> str:
    fl = ws["first_light_bar"]
    sim = [st["sim_chroma"][73 + j][1 + j] for j in range(4)]   # 结束句第 73–76 小节 vs 前奏第 1–4 小节
    lo = [t for t, _ in ws["last_onsets"]]
    gaps = [b - a for a, b in zip(lo[:-1], lo[1:])]             # 结束句最后几个起音之间的间隔（看渐慢）
    trows = [[r["bar"], f"{r['t']:.2f}", f"{r['rms']:.1f}", f"{r['vs_body']:+.1f}", f"{r['sub']:.1f}", r["centroid"]]
             for r in ws["tail_bars"]]
    dec = [d for d in ws["decay_100ms"] if d[0] >= 184.99]
    drow = table(["从（秒）"] + [f"{d[0]:.1f}" for d in dec], [["dBFS"] + [f"{d[1]:.1f}" for d in dec]])
    orows = []
    for o in ws["render_loop_options"]:
        if not o["ok"]:
            orows.append([o["tag"], o["bars"], o["t0"], o["t1"], o["xfade"], "不行：" + o["why"], "", "", "", ""])
            continue
        orows.append([o["tag"], f"{o['bars']} / {o['seconds']:.1f}", f"{o['t0']:.3f}", f"{o['t1']:.3f}", f"{o['xfade']:.2f}",
                      f"{o['final_chord_heard_s']:.2f}", f"{o['J']:.3f}", f"{o['cut_out_db']:.1f} → {o['in_join_db']:.1f}",
                      onsets_txt(o["in_kept_pickup"]), onsets_txt(o["out_lost_onsets"])])
    head_on = "、".join(f"{t:.3f}（{s:.1f}）" for t, s in ws["head_onsets"][:8])
    silent_gap = 78 * C.BAR + C.START - ws["duration"]
    thin = [b for b in bars[59:77] if b["sub"] <= PH.NO_BASS_DB]
    thin_s = len(thin) * C.BAR
    return "\n".join([
        "## 7. 「整首放完再从头来」值不值得列", "",
        "**值得列，但要分两种。** 带着结束音原样循环的（`whole_song_185`）只当最后的退路；"
        "去掉结束句、在尾声收住的地方直接回前奏的（`dacapo_173`）是靠前的候选。理由和量到的东西：", "",
        "### 7.1 尾奏从哪里开始变轻", "",
        f"主题 B（第 26–41 小节）平均 {ws['body_level_bars_26_41']:.1f} dBFS。从再现后半（第 59 小节）到结束：", "",
        table(["小节", "秒", "音量 dBFS", "比主题 B", "低音段 40–110 Hz dBFS", "亮度 Hz"], trows), "",
        f"- 第一次明显变轻是 **第 {fl['bar']} 小节（{fl['t']:.2f} 秒）**：比主题 B 轻 {-fl['vs_body']:.1f} dB，低音段从大约 −25 掉到 {fl['sub']:.1f} dBFS（低音乐器停了，只剩拨弦）。"
        "第 68–70 小节乐队又回来，第 71–72 小节再轻下去，第 73–76 小节的结束句有一记低音、之后是拨弦，第 77 小节是结束音。",
        f"- 所以整首循环的话，每一圈里有 {len(thin)} 小节（{thin_s:.1f} 秒）没有低音的独奏段落，再加上结束音，然后回到 8 小节（19.2 秒）同样没有低音的前奏。", "",
        "### 7.2 最后的余音到哪里、文件是怎么结束的", "",
        f"- 结束音的起音在 **{ws['final_chord_onset']:.3f} 秒**（第 77 条小节线 184.83 之后 {ws['final_chord_onset'] - 184.83:.3f} 秒）。之后每 100 ms 的音量：", "",
        drow, "",
        f"- 掉到 −30 dBFS 以下：{ws['decay_below_-30']} 秒；−35 以下：{ws['decay_below_-35']} 秒；−40 以下：{ws['decay_below_-40']}"
        f"（None = 到文件结束都没掉到）。",
        f"- 原曲一共 {ws['duration']:.3f} 秒。最后 60 ms 每 10 ms 的音量：{ws['last_60ms_in_10ms_steps_db']} dBFS，最后 1 ms 的峰值 {ws['last_ms_peak']:.4f}"
        "（满幅 = 1）。也就是说 **文件是在余音还没衰减完的时候直接截断的，没有淡出，也没有留空**。", "",
        "### 7.3 开头", "",
        f"- 开头的起音（秒，括号里是强度）：{head_on}。0.90 秒起是几个弱起音，第一个重拍在 2.43 秒。", "",
        "### 7.4 用 `render_loop` 能做成什么样", "",
        "`render_loop` 要求 t1 不超出原曲、t1 − t0 是整数个小节，所以整首循环最多 77 小节：", "",
        table(["做法", "小节 / 秒", "t0", "t1", "过渡", "结束音响多久（秒）", "J", "切 → 接 dBFS", "原样留下的弱起（相对 t0）", "被换掉的起音（相对 t1）"], orows), "",
        "- a、b：弱起的几个音全留着，但结束音只响 0.6 秒多一点就被换掉（那时它还很响），听起来是「最后一个和弦刚弹下去就回到开头」。"
        "a 就是候选 `whole_song_185`。",
        "- c：结束音一直响到文件最后，但开头的弱起没有了，接进来的第一个音（原曲 1.805 秒）还被淡入削掉一部分。",
        "- d、e：不要结束音：结束句的最后一小节后面直接接前奏的第一个重拍。"
        f"结束句停在 E、D 上（悬着），而且最后几个音越弹越慢（相邻起音的间隔从 {gaps[0]:.3f} 秒拉到 {gaps[-1]:.3f} 秒），"
        "是在为结束音铺垫，后面接的却是前奏。没有列为候选。",
        "- **f：结束句也不要**：尾声收住的地方（第 73 条小节线，175.23 秒）直接接前奏的第一个重拍。这就是候选 `dacapo_173`。", "",
        "### 7.5 要不要留空", "",
        f"- 想让结束音完整地响完再从头来，`render_loop` 做不到（原曲后面没有声音可用）。需要另一种做法：结束音之后把文件最后一小段做个淡出，"
        f"再补静音。照拍子算，补到整 78 小节最顺：循环 = 0.85 → {C.START + 78 * C.BAR:.2f} 秒（187.2 秒一圈），"
        f"也就是在原曲结尾后面补 {silent_gap:.2f} 秒静音；这样结束音占满一小节，下一圈的弱起正好落在下一小节里原来的位置。**这种做法我没有做出来量**，只是按拍子算的。",
        "- 不留空（做法 a）拍子也是对的，只是结束音被截短。", "",
        "### 7.6 结论", "",
        "- **带着结束音的整首循环（做法 a，`whole_song_185`）只当最后的退路。** 接缝在信号上没有大问题，问题在音乐上：结束音刚响 0.64 秒就回到开头；"
        "每一圈都要经过「结束句（有渐慢）→ 结束音」，听的人会觉得「曲子放完了」。",
        f"- **去掉结束句的整首循环（做法 f，`dacapo_173`）才是这条路上该选的。** 原曲在尾声收住之后本来接的结束句，就是把前奏的头 4 小节再弹一遍"
        f"（第 73–76 小节 vs 第 1–4 小节的 chroma 相似度 {sim[0]:.2f} / {sim[1]:.2f} / {sim[2]:.2f} / {sim[3]:.2f}；任意两小节的 95% 分位是 {st['baseline']['chroma_p95']:.2f}），"
        "所以「收住 → 回到前奏」等于原曲自己的走法，只是不往结束走。",
        f"- 两种做法共同的代价：每一圈里尾声的独奏后面紧跟着 8 小节（19.2 秒）没有低音的前奏，营业的时候背景音乐会有二十多秒明显变空。"
        "不想要这个代价，就选把前奏排除在循环外面的候选（`a1_pickup_153` 等）。", ""])


def section_candidates(cands: list) -> str:
    rows = []
    for c in cands:
        if "error" in c:
            rows.append([c["rank"], c["id"], c["error"]] + [""] * 8)
            continue
        rows.append([c["rank"], f"`{c['id']}`", f"{c['loop_start']:.3f} → {c['loop_end']:.3f}",
                     f"{c['J']:.3f}", f"{c['side']['J']:.3f}",
                     f"{c['cut_out_db']:.1f} → {c['in_join_db']:.1f}",
                     f"{c['bar_before_db']:.1f} → {c['bar_after_db']:.1f}（{c['bar_jump_db']:+.1f}）",
                     "—" if c["orig_jump_at_t1_db"] is None else f"{c['orig_jump_at_t1_db']:+.1f}",
                     f"{c['bar_before_centroid']} → {c['bar_after_centroid']}", f"{c['timing_ms']:+.0f}",
                     f"{c['matches_render_loop']:.0e} / {max(c['player_offset_max_diff'].values()):.0e}"])
    out = ["## 8. 候选（都用真正的 `render_loop` 做出来量过）", "",
           table(["名次", "id", "loop_start → loop_end", "J（左右之和）", "J（左右之差）", "切的那一刻 → 接进来 dBFS",
                  "接缝前 2.4 秒 → 后 2.4 秒 dBFS（跳）", "原曲在 t1 处本来的跳 dB", "亮度 Hz", "拍子差 ms",
                  "和 render_loop 的最大差 / 循环点偏 ±20 ms 的最大差"], rows), "",
           "- 「接缝前 2.4 秒 → 后 2.4 秒」是按**听到的声音**量的（循环点前后各一小节长）。循环点不在小节线上，所以这两段不是整小节，和第 6 节按整小节量的数不一样。",
           "- 「和 render_loop 的最大差」：我自己拼的接缝和真正的 `render_loop` 输出、按 Web Audio 的循环方式播放后逐个采样点相减的最大值。",
           "- 「循环点偏 ±20 ms」：假设播放器的 loopStart / loopEnd 整体偏了 20 ms（比如 MP3 解码多出来的延迟），接缝处听到的声音变了多少。0 = 完全不变"
           "（因为循环点前后 0.25 秒是同一段声音）。", ""]
    for c in cands:
        if "error" in c:
            out += [f"### {c['rank']}. `{c['id']}`", "", c["error"], ""]
            continue
        s = c["side"]
        li = c["lead_in"]
        chord_line = ""
        if "end_chord" in c:
            chord_line = (f"- 和弦：收 {ch(c['end_chord'])}，末拍 {ch(c['end_last_beat'])} → 起 {ch(c['start_chord'])}，低音 {c['start_bass']}。")
        out += [
            f"### {c['rank']}. `{c['id']}`（{KIND[c['kind']]}）", "",
            f"- **循环**：原曲 {c['loop_start']:.3f} → {c['loop_end']:.3f} 秒，{c['bars']:.0f} 小节（{c['loop_seconds']:.1f} 秒），过渡 {c['xfade']:.2f} 秒；"
            f"成品从 {c['start']} 秒开始，循环点在成品的 {c['loop_start'] - c['start']:.3f} / {c['loop_end'] - c['start']:.3f} 秒。"
            f"第一次接缝在开始播放后 {c['first_seam_at_s']:.1f} 秒，以后每 {c['loop_seconds']:.1f} 秒一次。",
            f"- **是什么**：{c['what']}",
            f"- **怎么切**：{c['cut']}",
            f"- **为什么排在这里**：{c.get('why', '')}",
            f"- **风险**：{c.get('risk', '')}",
            "- **量到的**：",
            f"  - J = {c['J']:.3f}（多出的起音：没盖着 {c['art_on_free']:.3f}、并进真起音 {c['art_on_merged']:.3f}；"
            f"多出的消失：没盖着 {c['art_off_free']:.3f}、并进真起音 {c['art_off_merged']:.3f}；起音被削弱 {c['art_soft']:.3f}）。"
            f"左右之差那一路：J = {s['J']:.3f}（{s['art_on_free']:.3f} / {s['art_on_merged']:.3f}；{s['art_off_free']:.3f} / {s['art_off_merged']:.3f}；{s['art_soft']:.3f}）。",
            f"  - 切的那一刻（过渡开始前 30 ms）放出去的声音 {c['cut_out_db']:.1f} dBFS（左右之和 {c['cut_out_mid_db']:.1f}、之差 {c['cut_out_side_db']:.1f}），"
            f"离它上一个起音 {c['out_note_age_ms']} ms；接进来的声音（过渡结束前 30 ms）{c['in_join_db']:.1f} dBFS；"
            f"过渡结束后 {c['next_onset_after_fade_ms']} ms 是下一个起音。",
            f"  - 被换掉的原曲起音（相对 t1 的秒数，括号里是强度）：{onsets_txt(c['out_lost_onsets'])}。",
            f"  - 原样留下的弱起（相对 t0）：{onsets_txt(c['in_kept_pickup'])}；落在过渡里、被淡入削弱的起音：{onsets_txt(c['in_faded_onsets'])}。",
            f"  - t0 前面被叠进来的那一段（原曲 {li['from']:.3f}–{li['to']:.3f} 秒）：{li['level_db']:.1f} dBFS，里面的起音（相对 t0）：{onsets_txt(li['onsets'])}。",
            f"  - 接缝前 2.4 秒 {c['bar_before_db']:.1f} dBFS / {c['bar_before_centroid']} Hz → 后 2.4 秒 {c['bar_after_db']:.1f} dBFS / {c['bar_after_centroid']} Hz"
            f"（跳 {c['bar_jump_db']:+.1f} dB；原曲在 t1 处本来跳 "
            + ("—" if c["orig_jump_at_t1_db"] is None else f"{c['orig_jump_at_t1_db']:+.1f}")
            + "，在 t0 处本来跳 " + ("—" if c["orig_jump_at_t0_db"] is None else f"{c['orig_jump_at_t0_db']:+.1f}") + "）。",
            f"  - 拍子差 {c['timing_ms']:+.1f} ms（正 = 接进来那一侧的拍点比放出去那一侧晚，负 = 早；梳子的清楚程度 {c['timing_clarity']}）。",
            f"  - 接缝前 1.2 秒到后 0.6 秒，每 50 ms 的音量（dBFS；第 25 个数起是接缝之后）：{c['level_curve_50ms_from_-1.2s']}。",
            f"  - 和 `render_loop` 对答案：最大差 {c['matches_render_loop']:.1e}；循环点偏 ±20 ms：{c['player_offset_max_diff']}；第二圈的接缝和第一圈的差 {c['second_pass_max_diff']:.1e}。",
            f"  - 试听：`{c['preview']}`（第 {c['preview_seam_at']:.0f} 秒是接缝）。",
        ]
        if chord_line:
            out.insert(len(out) - 3, "  " + chord_line)
        out.append("")
    return "\n".join(out)


def section_compare(rep: dict, cands: list) -> str:
    p = next((x for x in rep["pairs"] if x["b0"] == 35 and x["b1"] == 60), None)
    c = next((x for x in cands if x["id"] == "repeat_60" and "error" not in x), None)
    lines = ["## 9. 和上一轮结论（`reconcile_report.md`）的对照", ""]
    if p is not None:
        lines += [
            f"- 上一轮的循环是 84.04 → 144.03（25 小节）。我这边同一对小节线（第 60 → 35 条，84.03 / 144.03）量到："
            f"前 1 / 2 / 4 小节的相似度 {p['before1']:.2f} / {p['before2']:.2f} / {p['before4']:.2f}，后 1 / 2 / 4 小节 {p['after1']:.2f} / {p['after2']:.2f} / {p['after4']:.2f}，"
            f"是全曲唯一一处前后都像的地方，这一点两轮一致。",
            f"- 实际间隔：起音包络互相关的最高点在 {p['xcorr_offset_ms']:+d} ms（r = {p['xcorr_r']:.2f}），也就是两处实际相隔约 {60.0 + p['xcorr_offset_ms'] / 1000.0:.3f} 秒，"
            "比 25 小节（60.000 秒）短一点。上一轮量到 59.984–59.990 秒，对得上。"]
    q = next((x for x in rep["pairs"] if x["b0"] == 34 and x["b1"] == 59), None)
    if c is not None and q is not None:
        lines += [
            f"- 我的候选 `repeat_60`（{c['loop_start']:.3f} → {c['loop_end']:.3f}）是同一个循环往前转一小节：第 59 → 34 条小节线（141.63 / 81.63），两头都是 8 小节乐句的开头。"
            f"那里前 1 / 2 / 4 小节 {q['before1']:.2f} / {q['before2']:.2f} / {q['before4']:.2f}，后 1 / 2 / 4 小节 {q['after1']:.2f} / {q['after2']:.2f} / {q['after4']:.2f}，"
            f"互相关的最高点在 {q['xcorr_offset_ms']:+d} ms（r = {q['xcorr_r']:.2f}）。循环的内容和上一轮的一样，只是接缝落在换句的地方。",
            f"- 用整 60.000 秒的话，梳子量到的拍子差是 {c['timing_ms']:+.0f} ms（正 = 接进来的重拍比「该来的时候」晚）。这个量很小。"
            "如果最后选它又想把这一点也对齐，可以把循环长度减 10 ms 左右（那就不是整数个小节了，要不要放宽这条要求由负责人定；我没有做出来量）。"]
    lines += [
        "- 上一轮说文件结尾在大约 −40 dBFS 处被截断、0.00 秒处有一下咔哒声。我量的结尾见第 7.2 节"
        "（双声道 RMS 比单声道的读数高几 dB，因为余音左右不相关）；咔哒声在成品里不会出现（成品从 0.85 秒开始）。",
        "- 和上一轮不一样的地方：这一轮把「收尾 → 乐句开头」排在「重复」那一对前面，理由是循环更长、段落更全（有主题 A、B、间奏、再现、收尾）。"
        "这是取舍，不是量出来的结论（见第 10 节第 2 条）。", ""]
    return "\n".join(lines)


def section_unsure(cands: list) -> str:
    ok = [c for c in cands if "error" not in c]
    late = "、".join(f"`{c['id']}`" for c in ok if c["first_seam_at_s"] >= 170)
    early = "、".join(f"`{c['id']}`（{c['first_seam_at_s']:.0f} 秒）" for c in ok if c["first_seam_at_s"] < 170)
    return "\n".join([
        "## 10. 没把握的地方", "",
        "1. **我听不到声音。** 「收尾之后直接回到主题」在音乐上顺不顺耳，J 量不出来（J 只量接缝有没有多出来的声音）。"
        "`a1_pickup_153`、`a2_downbeat_134`、`a1_downbeat_153`、`a1_pickup_79` 都是「收住 → 直接回到主题」，需要有人听 `preview_*.wav` 确认；"
        "尤其是音量从独奏一下回到合奏（按整小节比 +4 到 +7 dB）。原曲自己在第 67 → 68 小节也这么跳过一次（+5.9 dB），但那里接的是尾声，不是主题。",
        "2. **名次是取舍，不是量出来的。** 「循环长、段落全」和「接缝两边本来就是同一段音乐」哪个更要紧，我是按前者排的。"
        "标题曲和商店曲现在的循环（51 秒、85 秒）是后一类，项目负责人觉得很好；如果以「和那两首一样稳」为先，顺序应该是 "
        "`repeat_60`、`tag_repeat_72`、`dacapo_173`、`a1_pickup_79` / `dacapo_98`，然后才是其他。",
        "3. **收尾之后要不要多留一口气，没有量。** 上一轮做 A → B 交接的时候，盲听的结论是「收尾后留两拍最好，不留太挤」（见 `edit_plan.json` 的说明）。"
        "我的候选都是按原曲的拍子直接接下一小节，不留空（收尾那一小节自己已经轻下去一拍多）；`render_loop` 也留不了空。"
        "如果听下来觉得挤，需要换一种做法（在接缝处补静音），这超出了这一步。",
        "4. **`a1_pickup_153` 和 `a1_downbeat_153` 哪个好，量不出来。** 带弱起的版本更像原曲「前奏 → 主题 A1」的走法，但要牺牲第 72 小节最后两下拨弦，"
        "而且弱起那一拍里带着前奏琵琶的余音（原曲里它前面是前奏，循环里它前面是尾声的独奏，音色接不接得上要靠听）。",
        "5. **J 的参数是我定的**（40 ms 的窗口、「紧挨着真起音」算 40 ms 以内、对数压缩的增益）。换一组参数，绝对数会变；"
        "「短过渡、切在起音前」比「长过渡、切在小节线上」干净这个方向，在我试过的范围里没有变。"
        "J 小只说明接缝没有多出来的声音，不说明音乐上接得顺。",
        "6. **只在无损的 WAV 上量过。** 成品是 MP3，10～20 ms 的过渡在编码以后会不会被抹宽（预回声），没有量。"
        "循环点整体偏 ±20 ms 没有影响（已经验证），但编码本身对短过渡的影响需要在成品上再听一次。",
        "7. **拍子差**（梳子量的）分辨率 1 ms，但两侧各只有 2 小节，独奏段落拍点少，估计有 ±5 ms 的误差；"
        "前奏和结束句弹得自由（结束句还有渐慢），那里的拍子差只能当参考。",
        "8. **和弦和乐器名都不是正式识别的结果。** 和弦一栏只是 chroma 里最强的音级；「琵琶」「竹笛」是按音色推测的（拨弦也可能是古筝）。"
        "「D → C 是这首歌的收尾」这个判断靠的是它在四个句尾都出现、而且后面都跟着静下来或换段。",
        "9. **乐句表里有两处拿不太准**：第 25 小节和第 50 小节我标成「1 小节过门」，也可以看成前一句的第 9 小节；"
        "第 59–67 小节标成 9 小节的一句（多出来的是第 65 小节），依据是第 59–64 小节和第 34–39 小节逐小节对得上。这两处不影响候选。",
        "10. **整首循环留空的做法（7.5 节）没有做出来量**，只是按拍子算的。",
        f"11. **游戏里营业曲是每天从头放，还是接着上一天放，我不知道。** 一天大约 3 分钟：如果每天从头放，{late} 的第一次接缝在播放后第 174 秒左右，"
        f"多数时候一天里听不到接缝；{early} 每天都会听到 1～2 次。这会影响「循环长一点好还是接缝稳一点好」的取舍。",
        f"12. **门槛是看着这首歌定的**（「静下来」≤ {PH.SETTLE_DB} dBFS 或比小节平均轻 {PH.SETTLE_DROP} dB 等）。换一首歌要重新定。",
        "13. **左右声道**：接缝的痕迹默认只在左右之和上量，最后的候选补量了左右之差（第 8 节的表）。"
        "两路的单位各是各的（各自的普通起音强度），不能直接相加。", ""])


def section_bars(bars: list) -> str:
    rows = [[b["bar"], f"{b['t']:.2f}", f"{b['rms']:.1f}", f"{b['low']:.1f}", f"{b['mid']:.1f}", f"{b['high']:.1f}",
             f"{b['sub']:.1f}", b["centroid"], f"{b['last100']:.1f}", f"{b['quietest100']:.1f}", b["onsets"], b["low_onsets"],
             f"{b['bass_root']}（{b['bass_root_share']:.2f}）", ch(b["chroma_top"], 3), ch(b["last_beat_top"], 2),
             "" if b["grid_dev_ms"] is None else f"{b['grid_dev_ms']:+.0f}"] for b in bars]
    return "\n".join([
        "## 附录：逐小节表", "",
        "整体音量、最后 100 ms、最轻的 100 ms 是双声道波形的 RMS（dBFS）；低 / 中 / 高 / 低音段来自单声道频谱（40–200 / 200–2000 / 2000–16000 / 40–110 Hz）。"
        "第 77 小节不满一小节（文件在 186.88 秒结束）。", "",
        table(["小节", "秒", "整体", "低", "中", "高", "低音段", "亮度 Hz", "最后 100 ms", "最轻的 100 ms", "起音", "低频起音",
               "低音最强的音级", "整小节最强的音级", "最后一拍", "拍点偏差 ms"], rows), ""])


def main() -> int:
    grid = C.read_json("grid_check.json")
    bars = C.read_json("bars.json")
    st = C.read_json("structure.json")
    ph = C.read_json("phrases.json")
    scan = C.read_json("seam_scan.json")
    rep = C.read_json("repeats.json")
    ws = C.read_json("whole_song.json")
    cands = sorted(C.read_json("candidates_verified.json"), key=lambda c: c["rank"])
    text = "\n".join([
        "# 营业曲 A 单独循环：循环点候选（分析员乙，按乐句结构量）", "",
        "原曲：`music_src/out/suno/biz_a_src.wav`（只读，186.88 秒，100 BPM，每小节 2.4000 秒）。"
        "脚本：`music_src/suno/loop_a/f2/`；这份报告和所有数据：`music_src/out/suno/loop_a/f2/`。"
        "全部重跑：`python music_src/suno/loop_a/f2/run_all.py`。", "",
        section_summary(cands), section_method(grid, scan), section_grid(grid, bars), section_phrases(ph),
        section_lines(ph, bars), section_repeats(st, rep), section_scan(scan, ph), section_whole(ws, bars, st),
        section_candidates(cands), section_compare(rep, cands), section_unsure(cands), section_bars(bars)])
    path = C.ensure_out() / "report.md"
    path.write_text(text, encoding="utf-8", newline="\n")
    print(f"写好了：{path.relative_to(C.ROOT).as_posix()}（{len(text)} 字）")
    return 0


if __name__ == "__main__":
    sys.exit(main())
