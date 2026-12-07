# -*- coding: utf-8 -*-
"""结构：小节级特征、自相似矩阵、棋盘核新颖度、段落边界。"""
import numpy as np
from scipy import signal

from features import CHROMA_FPS, window_rms_db
from meter import beat_sync, chroma_norm, unit_rows

PITCH_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"]


def build_bar_lines(beats, phase, beats_per_bar, duration):
    """从拍点和下拍相位得到小节线时间。只保留落在 [-0.05, duration) 里的。

    返回 (小节线时间数组, 每条小节线对应的拍下标)。
    """
    idx = np.arange(len(beats))
    sel = (idx % beats_per_bar == phase) & (beats >= -0.05) & (beats < duration)
    return beats[sel], idx[sel]


def bar_features(f, beats, bar_beat_idx, beats_per_bar, onset_times, onset_strength, sub=2):
    """每个小节的特征。

    f               compute_features 的结果
    beats           全部拍点时间（已做偏差校正）
    bar_beat_idx    每条小节线的拍下标
    onset_times     挑出来的起音时间（已做偏差校正）
    onset_strength  对应的起音强度
    sub             每拍再细分成几份（2 = 八分音符）

    返回 dict：
      start, end         小节起止时间
      chroma_seq         (n_bars, beats_per_bar*sub, 12) 小节内按八分音符排开的色度序列
      chroma_mean        (n_bars, 12)
      bass_mean          (n_bars, 12)
      timbre             (n_bars, 40) 对数梅尔平均
      rms_db             (n_bars,)
      beat_rms_db        (n_bars, beats_per_bar) 每拍的响度
      onset_count        (n_bars, beats_per_bar) 每拍内的起音个数
      onset_beat         (n_bars, beats_per_bar) 每拍内的起音强度总和
    起音归到“离它最近的八分音符位置”所在的那一拍：拍点前 1/4 拍以内的起音算下一拍的。
    """
    n_bars = len(bar_beat_idx)
    period = float(np.median(np.diff(beats)))
    # 拍点数组末尾补够一小节，保证最后一个小节也有边界
    ext = np.concatenate([beats, beats[-1] + period * np.arange(1, beats_per_bar + 2)])
    starts = ext[bar_beat_idx]
    ends = ext[bar_beat_idx + beats_per_bar]
    chroma_seq = np.zeros((n_bars, beats_per_bar * sub, 12))
    chroma_mean = np.zeros((n_bars, 12))
    bass_mean = np.zeros((n_bars, 12))
    timbre = np.zeros((n_bars, f["logmel"].shape[1]))
    rms_db = np.zeros(n_bars)
    beat_rms_db = np.zeros((n_bars, beats_per_bar))
    onset_count = np.zeros((n_bars, beats_per_bar))
    onset_beat = np.zeros((n_bars, beats_per_bar))
    onset_times = np.asarray(onset_times)
    onset_strength = np.asarray(onset_strength)
    for i, bi in enumerate(bar_beat_idx):
        bb = ext[bi:bi + beats_per_bar + 1]
        fine = np.interp(np.arange(beats_per_bar * sub + 1) / sub, np.arange(beats_per_bar + 1), bb)
        chroma_seq[i] = beat_sync(f["chroma"], CHROMA_FPS, fine)
        whole = np.array([bb[0], bb[-1]])
        chroma_mean[i] = beat_sync(f["chroma"], CHROMA_FPS, whole)[0]
        bass_mean[i] = beat_sync(f["bass_chroma"], CHROMA_FPS, whole)[0]
        timbre[i] = beat_sync(f["logmel"], CHROMA_FPS, whole)[0]
        rms_db[i] = window_rms_db(f["stereo"], f["sr"], bb[0], bb[-1])
        for j in range(beats_per_bar):
            early = 0.25 * (bb[j + 1] - bb[j])
            sel = (onset_times >= bb[j] - early) & (onset_times < bb[j + 1] - early)
            onset_count[i, j] = sel.sum()
            onset_beat[i, j] = onset_strength[sel].sum()
            beat_rms_db[i, j] = window_rms_db(f["stereo"], f["sr"], bb[j], bb[j + 1])
    return {"start": starts, "end": ends, "chroma_seq": chroma_seq,
            "chroma_mean": chroma_mean, "bass_mean": bass_mean, "timbre": timbre,
            "rms_db": rms_db, "beat_rms_db": beat_rms_db,
            "onset_count": onset_count, "onset_beat": onset_beat}


def bar_vectors(bf):
    """把小节特征整理成做相似度用的三组单位向量：旋律走向、和声、音色。"""
    n = len(bf["start"])
    seq = np.sqrt(np.maximum(bf["chroma_seq"], 0.0)).reshape(n, -1)
    melody = unit_rows(seq)
    harmony = chroma_norm(bf["chroma_mean"])
    t = bf["timbre"]
    tz = (t - t.mean(axis=0, keepdims=True)) / (t.std(axis=0, keepdims=True) + 1e-9)
    timbre = unit_rows(tz)
    return melody, harmony, timbre


def similarity_matrix(bf, w_melody=0.5, w_harmony=0.2, w_timbre=0.3):
    """小节 × 小节的自相似矩阵（旋律走向、和声、音色三部分加权）。"""
    melody, harmony, timbre = bar_vectors(bf)
    s = (w_melody * (melody @ melody.T) + w_harmony * (harmony @ harmony.T)
         + w_timbre * (timbre @ timbre.T))
    return s, {"melody": melody @ melody.T, "harmony": harmony @ harmony.T,
               "timbre": timbre @ timbre.T}


def checkerboard_novelty(ssm, half):
    """Foote 的棋盘核新颖度。第 i 个值对应“第 i 小节开头”这条边界。"""
    n = len(ssm)
    g = signal.windows.gaussian(2 * half, std=half / 2.0)
    kern = np.outer(g, g)
    sign = np.ones((2 * half, 2 * half))
    sign[:half, half:] = -1
    sign[half:, :half] = -1
    kern = kern * sign
    pad = np.pad(ssm, half, mode="edge")
    out = np.zeros(n)
    for i in range(n):
        out[i] = (pad[i:i + 2 * half, i:i + 2 * half] * kern).sum()
    return out / (np.abs(kern).sum() + 1e-12)


def pick_boundaries(nov, min_gap=2, rel=0.25):
    """新颖度曲线上的峰（小节下标），高度至少是最大值的 rel 倍。"""
    thr = rel * nov.max()
    idx, _ = signal.find_peaks(nov, height=thr, distance=min_gap)
    return idx


def repetition_boundaries(ssm, span=4, min_lag=4):
    """重复段的起点 / 终点证据。

    rep_start[b]：从第 b 小节起的 span 小节，在别处有很像的 span 小节，
                  但它们各自前面的 2 小节并不像 → b 是一段重复材料的开头。
    rep_end[b]  ：第 b 小节之前的 span 小节在别处有很像的，但后面接的不像 → b 之前刚结束一段重复材料。
    两者都是“相似度之差”，范围大约 -1 ~ 1。
    """
    n = len(ssm)
    rep_start = np.zeros(n)
    rep_end = np.zeros(n)
    for b in range(n):
        best_s, best_e = 0.0, 0.0
        for j in range(n):
            if abs(j - b) < min_lag:
                continue
            # 起点：b..b+span-1 对 j..j+span-1；前面 b-2..b-1 对 j-2..j-1
            if b + span <= n and j + span <= n and b >= 2 and j >= 2:
                fwd = np.mean([ssm[b + k, j + k] for k in range(span)])
                back = np.mean([ssm[b - k, j - k] for k in (1, 2)])
                best_s = max(best_s, fwd - back if fwd > 0.6 else 0.0)
            # 终点：b-span..b-1 对 j-span..j-1；后面 b..b+1 对 j..j+1
            if b >= span and j >= span and b + 2 <= n and j + 2 <= n:
                back = np.mean([ssm[b - k, j - k] for k in range(1, span + 1)])
                fwd = np.mean([ssm[b + k, j + k] for k in (0, 1)])
                best_e = max(best_e, back - fwd if back > 0.6 else 0.0)
        rep_start[b] = best_s
        rep_end[b] = best_e
    return rep_start, rep_end


PENTATONIC = np.array([0, 2, 4, 7, 9])
MODE_NAMES = {0: "gong (major pentatonic, 1 2 3 5 6)", 2: "shang", 4: "jue",
              7: "zhi", 9: "yu (minor pentatonic, 6 1 2 3 5)"}


def estimate_key(bf, audible):
    """五声音阶的宫音 + 调式主音。

    宫音：哪一组 {0,2,4,7,9} 盖住的色度能量最多。
    主音：五个音里，谁最常做低音、谁是全曲最后的低音、谁落在乐句开头的低音上。
    audible 是布尔数组，标出不是静音的小节。
    """
    cm = np.maximum(bf["chroma_mean"][audible], 0.0)
    total = cm.sum(axis=0)
    total = total / (total.sum() + 1e-12)
    cover = np.array([total[(r + PENTATONIC) % 12].sum() for r in range(12)])
    root = int(np.argmax(cover))
    bass_pc = np.argmax(bf["bass_mean"], axis=1)
    hist = np.bincount(bass_pc[audible], minlength=12).astype(float)
    hist = hist / (hist.sum() + 1e-12)
    last_bars = np.where(audible)[0][-2:]
    final_pcs = [int(bass_pc[i]) for i in last_bars]
    # 最后两小节的整体和声（色度最强的音）
    final_chroma = bf["chroma_mean"][last_bars].sum(axis=0)
    # 主音默认取宫音（大调五声）。只有当“羽音”（宫音下方小三度）做低音明显更多
    # （超过宫音的 1.5 倍）而且全曲最后的低音也是它时，才判成羽调式（小调五声）。
    yu = (root + 9) % 12
    tonic = root
    if hist[yu] > 1.5 * hist[root] and final_pcs and final_pcs[-1] == yu:
        tonic = yu
    order = np.argsort(-total)
    return {
        "pentatonic_root": PITCH_NAMES[root],
        "pentatonic_notes": [PITCH_NAMES[int(p)] for p in (root + PENTATONIC) % 12],
        "pentatonic_coverage": round(float(cover[root]), 3),
        "second_best_root": PITCH_NAMES[int(np.argsort(-cover)[1])],
        "second_best_coverage": round(float(np.sort(cover)[-2]), 3),
        "tonic": PITCH_NAMES[tonic], "tonic_pc": tonic,
        "mode": MODE_NAMES[(tonic - root) % 12],
        "relative_minor": PITCH_NAMES[yu],
        "relative_minor_bass_share": round(float(hist[yu]), 3),
        "tonic_bass_share": round(float(hist[root]), 3),
        "bass_share": {PITCH_NAMES[i]: round(float(hist[i]), 3) for i in np.argsort(-hist)[:6]},
        "final_bass": [PITCH_NAMES[p] for p in final_pcs],
        "final_top_chroma": [PITCH_NAMES[int(i)] for i in np.argsort(-final_chroma)[:3]],
        "chroma_share": {PITCH_NAMES[int(i)]: round(float(total[i]), 3) for i in order},
    }


def bar_reliability(bf, beat_contrast, bar_beat_idx, beats_per_bar, nominal_bar_s,
                    tol=0.02, min_contrast=1.3):
    """哪些小节线的位置可以信。

    一个小节“正常” = 长度和名义小节长相差不到 tol，而且它里面每一拍的清晰度都不低于 min_contrast。
    从全曲最长的一串连续正常小节出发，这一串之外的都标成不可信：
    中间一旦出现自由速度或者停顿，后面的小节线就可能整体错开，不能再当真。
    返回 (布尔数组, 可信区间起点秒, 可信区间终点秒)。
    """
    n = len(bf["start"])
    length = bf["end"] - bf["start"]
    ok = np.abs(length / nominal_bar_s - 1.0) < tol
    for i, bi in enumerate(bar_beat_idx):
        seg = beat_contrast[bi:bi + beats_per_bar]
        if len(seg) == 0 or seg.min() < min_contrast:
            ok[i] = False
    best = (0, -1)
    start = None
    for i, v in enumerate(np.concatenate([ok, [False]])):
        if v and start is None:
            start = i
        elif not v and start is not None:
            if i - 1 - start > best[1] - best[0]:
                best = (start, i - 1)
            start = None
    rel = np.zeros(n, dtype=bool)
    if best[1] >= best[0]:
        # 可信区间最后一个小节的“结束线”也可信，所以多放一条
        rel[best[0]:min(best[1] + 2, n)] = True
    t_from = float(bf["start"][best[0]]) if best[1] >= best[0] else 0.0
    t_to = float(bf["end"][best[1]]) if best[1] >= best[0] else 0.0
    return rel, t_from, t_to


def segment_bars(score, lam=0.55, mu=0.08, mu8=0.08, min_len=4):
    """动态规划切乐句：选一组小节线，让 sum(分数 - lam) 最大。

    每段至少 min_len 小节；段长是 4 的倍数时加 mu，是 8 的倍数时再加 mu8
    （乐句多半是 4 或 8 小节，但不强求——这几首曲子里确实有 5、7、10 小节的句子）。
    比“从高分往下贪心取”好在：两条高分线挨得近时，会整体比较哪种切法更合理，
    不会一会儿切在“主音到达”、一会儿切在“主音小节结束”。
    """
    n = len(score)
    best = np.full(n + 1, -1e9)
    back = np.zeros(n + 1, dtype=np.int64)
    best[0] = 0.0
    for b in range(1, n + 1):
        for p in range(0, b - min_len + 1):
            if best[p] < -1e8:
                continue
            gain = 0.0
            if b < n:
                gain = (score[b] - lam + (mu if (b - p) % 4 == 0 else 0.0)
                        + (mu8 if (b - p) % 8 == 0 else 0.0))
            v = best[p] + gain
            if v > best[b]:
                best[b] = v
                back[b] = p
    cuts = []
    b = n
    while b > 0:
        b = int(back[b])
        if b > 0:
            cuts.append(b)
    return sorted(cuts)


def build_sections(f, bf, ssm, score, bars, bass_pc, tonic_pc=None, same_thr=0.78):
    """按乐句边界分数切段落（乐句级），并按相似度给段落编字母。

    边界：segment_bars 的动态规划结果。
    字母：新段落里每个小节到旧段落里“最像的那个小节”的相似度取平均，
          >= same_thr 就算同一种材料（不要求两段从头对齐）。
    第一段如果后面没有再出现，标成 intro；最后一段如果是独有的，标成 outro。
    """
    n = len(bars)
    chosen = segment_bars(np.asarray(score, dtype=np.float64))
    starts = [0] + sorted(chosen)
    ends = sorted(chosen) + [n]
    reps = []       # 每个字母的代表段 (字母, 起始小节, 长度)
    letters = []
    for s, e in zip(starts, ends):
        best, best_sim = None, 0.0
        for letter, rs, rl in reps:
            if e - s < 2 or rl < 2:
                continue
            block = ssm[s:e, rs:rs + rl]
            sim = float(0.5 * (block.max(axis=1).mean() + block.max(axis=0).mean()))
            if sim > best_sim:
                best, best_sim = letter, sim
        if best is not None and best_sim >= same_thr:
            letters.append(best)
        else:
            letter = chr(ord("A") + len(reps))
            reps.append((letter, s, e - s))
            letters.append(letter)
    counts = {x: letters.count(x) for x in set(letters)}
    seen = {}
    out = []
    sec_rms = [float(np.mean(bf["rms_db"][s:e])) for s, e in zip(starts, ends)]
    med_rms = float(np.median(sec_rms))
    for k, (s, e) in enumerate(zip(starts, ends)):
        letter = letters[k]
        seen[letter] = seen.get(letter, 0) + 1
        label = "%s%d" % (letter, seen[letter]) if counts[letter] > 1 else letter
        # 第一段只有在“独有，而且比较短或比较轻”时才叫 intro；一上来就是完整主题的不算
        if (k == 0 and counts[letter] == 1 and len(starts) > 2
                and (e - s <= 5 or sec_rms[0] <= med_rms - 1.0)):
            label = "intro"
        if k == len(starts) - 1 and counts[letter] == 1 and len(starts) > 2:
            label = "outro"
        t0 = f["audio_start"] if k == 0 else float(bars[s])
        t1 = f["audio_end"] if e >= n else float(bars[e])
        # 这一句最后一小节的低音落在哪：主音 = 收住了；属音 = 半收（还悬着）
        close = "other"
        if tonic_pc is not None:
            last = int(bass_pc[e - 1])
            if last == tonic_pc:
                close = "tonic"
            elif last == (tonic_pc + 7) % 12:
                close = "dominant"
        out.append({"start_s": round(float(t0), 2), "end_s": round(float(t1), 2), "label": label,
                    "rms_db": round(window_rms_db(f["stereo"], f["sr"], t0, t1), 1),
                    "start_bar": int(s), "bars": int(e - s),
                    "bass_per_bar": " ".join(PITCH_NAMES[int(p)] for p in bass_pc[s:e]),
                    "last_bar_bass_is": close,
                    "boundary_score": round(float(score[s]), 3) if s > 0 else None})
    return out
