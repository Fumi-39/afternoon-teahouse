"""最后的候选：用真正的 build_suno.render_loop 做出来，模拟播放器循环，再量一遍。

对 candidates.json 里的每个候选：
1. 检查 render_loop 的几条要求（start ≤ t0 - xf - 0.25、t1 不超出原曲、t1 - t0 是整数个小节）。
2. 调 build_suno.render_loop 做出文件内容，照 Web Audio 的循环方式拼出「放到 loop_end 就跳回 loop_start」听到的声音，
   和 seamlib.render_heard（我自己重写的那一份）逐个采样点对答案。
3. 假设播放器的循环点整体偏了 ±20 ms（MP3 解码的延迟），再拼一遍，看接缝处听到的声音变没变。
4. 量证据：J 和它的几个分项（见 seamlib.py）、切的那一刻两边的音量、接缝前后一小节的音量和亮度、
   接缝前后每 50 ms 的音量曲线、拍子差几毫秒、t0 前面被叠进来的是什么。
5. 写一段试听（接缝前 12 秒 + 接缝后 12 秒）到输出文件夹，给以后盲听用。

用法：python music_src/suno/loop_a/f2/verify_candidates.py   → candidates_verified.json、preview_<id>.wav
（candidates.json 由 pick_candidates.py 写出）
"""
import sys
from pathlib import Path

import numpy as np
from scipy.io import wavfile

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
sys.path.insert(0, str(HERE.parents[1]))          # music_src/suno：为了 import build_suno
import common as C  # noqa: E402
import seamlib as S  # noqa: E402
import seam_scan as SS  # noqa: E402
import build_suno as B  # noqa: E402

PREVIEW_PRE, PREVIEW_POST = 12.0, 12.0


def simulate_player(x: np.ndarray, ls: float, le: float, total: float, offset: float = 0.0) -> np.ndarray:
    """照 Web Audio 的循环：放到 loopEnd 就跳回 loopStart。offset = 循环点整体偏了多少秒。"""
    a, b = C.n(ls + offset), C.n(le + offset)
    parts = [x[:b]]
    have = b
    while have < C.n(total):
        parts.append(x[a:b])
        have += b - a
    return np.concatenate(parts)[:C.n(total)]


def centroid(x: np.ndarray) -> float:
    """一段声音的频谱重心（Hz，60–12000 Hz）"""
    m = x.mean(axis=1)
    sp = np.abs(np.fft.rfft(m * np.hanning(len(m)))) ** 2
    f = np.fft.rfftfreq(len(m), 1.0 / C.SR)
    sel = (f >= 60) & (f <= 12000)
    return float(np.sum(sp[sel] * f[sel]) / max(np.sum(sp[sel]), 1e-20))


def main() -> int:
    cands = C.read_json("candidates.json")
    bars = C.read_json("bars.json")
    song = S.Song()
    side = S.Song("side")
    src = B.load("biz_a")
    assert np.array_equal(src, song.st)
    ft, ff = SS.fine_flux(song.mono)
    dur = len(src) / C.SR
    out = []
    for c in cands:
        cid, start, t0, t1, xf = c["id"], c["start"], c["loop_start"], c["loop_end"], c["xfade"]
        nbars = (t1 - t0) / C.BAR
        # 这几条和 build_suno.render_loop 里的 assert 写法一模一样（不留余量，免得这里过了那里不过）
        checks = {
            "bars_integer": bool(abs(nbars - round(nbars)) < 1e-6),
            "start_ok": bool(0 <= start <= t0 - xf - C.SEAM_PAD),
            "fade_in_ok": bool(start + 0.03 <= t0 - C.SEAM_PAD),
            "end_in_file": bool(C.n(t1) <= len(src)),
        }
        row = {**c, "bars": round(nbars, 6), "loop_seconds": round(t1 - t0, 3), "intro_seconds": round(t0 - start, 3),
               "first_seam_at_s": round(t1 - start, 3), "checks": checks}
        if not all(checks.values()):
            row["error"] = "不满足 render_loop 的要求"
            out.append(row)
            print(cid, "不满足要求", checks)
            continue
        plan = {"mode": "loop", "start": start, "loop_start": t0, "loop_end": t1, "xfade": xf, "fade_in": 0.03}
        try:
            x, meta = B.render_loop(src, plan)
        except AssertionError as err:
            row["error"] = f"render_loop 不接受：{err}"
            out.append(row)
            print(cid, row["error"])
            continue
        ls, le = meta["loop_start"], meta["loop_end"]
        total = le + (le - ls) + 6.0
        played = simulate_player(x, ls, le, total)
        # 接缝在播放时间轴上的位置 = le；取前后各一段，和我自己拼的对答案
        pre, post = 6.0, 6.0
        seg = played[C.n(le) - C.n(pre):C.n(le) + C.n(post)]
        mine = S.render_heard(src, t0, t1, xf, pre, post)
        row["matches_render_loop"] = float(np.max(np.abs(seg - mine)))
        # 循环点偏 ±20 ms
        diffs = {}
        for off in (-0.02, 0.02):
            p2 = simulate_player(x, ls, le, total, off)
            seg2 = p2[C.n(le) - C.n(pre):C.n(le) + C.n(post)]
            diffs[f"{off:+.2f}"] = float(np.max(np.abs(seg2 - seg)))
        row["player_offset_max_diff"] = diffs
        # 第二圈的接缝也一样吗
        le2 = le + (le - ls)
        seg3 = played[C.n(le2) - C.n(pre):C.n(le2) + C.n(4.0)]
        row["second_pass_max_diff"] = float(np.max(np.abs(seg3 - mine[:len(seg3)])))

        # 证据
        t0g, t1g = round(t0 / 0.005) * 0.005, round(t1 / 0.005) * 0.005
        on_grid = abs(t0g - t0) < 1e-9 and abs(t1g - t1) < 1e-9
        art = S.seam_artifacts(song, t0g, t1g, xf)
        ctx = S.seam_context(song, t0, t1, xf)
        row.update({k: round(v, 3) for k, v in art.items()})
        # 左右声道的差那一路也量一遍（单位是那一路自己的普通起音）
        row["side"] = {k: round(v, 3) for k, v in S.seam_artifacts(side, t0g, t1g, xf).items()}
        # 切的那一刻（过渡开始前 30 ms），放出去的声音里「和」「差」各有多响
        fa1 = t1 - C.SEAM_PAD - xf
        cut = src[C.n(fa1 - 0.03):C.n(fa1)]
        row["cut_out_mid_db"] = round(C.rms_db(cut.mean(axis=1)), 1)
        row["cut_out_side_db"] = round(C.rms_db((cut[:, 0] - cut[:, 1]) / 2.0), 1)
        row["artifacts_on_5ms_grid"] = on_grid
        row.update(ctx)
        # 接缝前后一小节（按听到的声音量）：接缝在 mine 里的位置 = pre
        k = C.n(pre)
        before_bar = mine[k - C.n(C.BAR):k]
        after_bar = mine[k:k + C.n(C.BAR)]
        row["bar_before_db"] = round(C.rms_db(before_bar), 1)
        row["bar_after_db"] = round(C.rms_db(after_bar), 1)
        row["bar_jump_db"] = round(row["bar_after_db"] - row["bar_before_db"], 1)
        row["bar_before_centroid"] = round(centroid(before_bar))
        row["bar_after_centroid"] = round(centroid(after_bar))
        # 原曲在 t1 那里本来的跳变（对照）
        o_b, o_a = src[C.n(t1) - C.n(C.BAR):C.n(t1)], src[C.n(t1):min(C.n(t1) + C.n(C.BAR), len(src))]
        row["orig_jump_at_t1_db"] = round(C.rms_db(o_a) - C.rms_db(o_b), 1) if len(o_a) > C.n(0.5) else None
        i_b, i_a = src[max(0, C.n(t0) - C.n(C.BAR)):C.n(t0)], src[C.n(t0):C.n(t0) + C.n(C.BAR)]
        row["orig_jump_at_t0_db"] = round(C.rms_db(i_a) - C.rms_db(i_b), 1) if C.n(t0) >= C.n(C.BAR) else None
        # 每 50 ms 的音量曲线：接缝前 1.2 秒到后 0.6 秒（接缝 = 跳回去的那一刻）
        curve = []
        for j in range(-24, 12):
            a = k + C.n(j * 0.05)
            curve.append(round(C.rms_db(mine[a:a + C.n(0.05)]), 1))
        row["level_curve_50ms_from_-1.2s"] = curve
        # 拍子：接缝前 2 小节和接缝后 2 小节各自的梳子相位（都相对各自的名义小节线）
        b1_line = round((t1 - C.GRID0) / C.BAR)
        b0_line = round((t0 - C.GRID0) / C.BAR)
        ph_out, q_out = SS.comb_phase(ft, ff, C.bar_time(b1_line), "before")
        ph_in, q_in = SS.comb_phase(ft, ff, C.bar_time(b0_line), "after")
        row["timing_ms"] = round(ph_in - ph_out, 1)
        row["timing_clarity"] = [round(q_out, 2), round(q_in, 2)]
        row["barline_before"] = b1_line
        row["barline_after"] = b0_line
        if 1 <= b1_line < len(bars) and 1 <= b0_line < len(bars):
            row["end_chord"] = bars[b1_line - 1]["chroma_top"][:2]
            row["end_last_beat"] = bars[b1_line - 1]["last_beat_top"][:2]
            row["start_chord"] = bars[b0_line]["chroma_top"][:2]
            row["start_bass"] = bars[b0_line]["bass_root"]
        # t0 前面被叠进来的那一段（过渡段 + 0.25 秒）是什么
        lead_a, lead_b = t0 - C.SEAM_PAD - xf, t0
        row["lead_in"] = {"from": round(lead_a, 3), "to": round(lead_b, 3),
                          "level_db": round(song.level(lead_a, lead_b), 1),
                          "onsets": [[round(t - t0, 3), round(s, 2)] for t, s in song.onsets_between(lead_a - 0.005, lead_b - 0.01)]}
        # 试听
        prev = S.render_heard(src, t0, t1, xf, PREVIEW_PRE, PREVIEW_POST)
        wav = C.ensure_out() / f"preview_{cid}.wav"
        wavfile.write(wav, C.SR, np.clip(np.round(prev * 32767.0), -32768, 32767).astype(np.int16))
        row["preview"] = wav.name
        row["preview_seam_at"] = PREVIEW_PRE
        out.append(row)
        print(f"{cid}: {nbars:.0f} 小节 {t1 - t0:.1f}s  和 render_loop 的差 {row['matches_render_loop']:.1e}  "
              f"偏±20ms {diffs}  J={row['J']} (on {row['art_on_free']}/{row['art_on_merged']} "
              f"off {row['art_off_free']}/{row['art_off_merged']} soft {row['art_soft']})  "
              f"差那一路 J={row['side']['J']}  "
              f"切 {ctx['cut_out_db']} → 接 {ctx['in_join_db']} dBFS  前一小节 {row['bar_before_db']} 后 {row['bar_after_db']}  "
              f"拍子 {row['timing_ms']} ms")
    C.write_json("candidates_verified.json", out)
    # 上一版候选留下的试听删掉，免得和现在的混在一起（只动自己输出文件夹里的 preview_*.wav）
    keep = {f"preview_{c['id']}.wav" for c in cands}
    for old in C.OUT.glob("preview_*.wav"):
        if old.name not in keep:
            old.unlink()
    return 0


if __name__ == "__main__":
    sys.exit(main())
