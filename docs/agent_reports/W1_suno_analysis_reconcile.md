> 卡 W1 的原始记录（2026-12-07）：两位分析员各自用程序量了四首原曲，这是复核员对两份结果的对账报告（它自己又用第三套方法量了一遍）。
> 采用了哪些、为什么，见 `AGENT_LOG.md` 的卡 W1。代码在 `music_src/suno/analysis_a/`、`analysis_b/`、`reconcile/`。

# Suno tracks: reconciliation of analyst A and analyst B

All times are seconds from the start of `music_src/out/suno/<key>_src.wav`.
Nothing in this report was listened to. Every statement about how a cut will "sound" is an inference from levels, onsets, chroma and spectra.

## 结论摘要（中文）

- **两位分析员的速度和小节线是一致的，我用另一套方法复核也一致。** 四首都是 4/4；小节线两人相差不到 10 ms（标题曲 20 ms 以内）；小节相位（哪一拍是第 1 拍）四首都通过了我自己的和声检验。可以放心用。
- **标题曲速度不恒定**（开头约 75.7，后面慢到约 74.7 BPM），不能用「第一拍 + n × 小节长」去算，要直接用下面给的时间。
- **营业曲 A 的结束点：100.83 s**（两人都排第一，把握高）。乐句收在主音上，线前 0.25 s 几乎静音（-40 dBFS），100.83 一到就是新段落的强起音。所以声音必须在 **100.80 之前**结束，不能从 100.83 才开始淡出。
- **营业曲 B 的结束点：两位分析员排序相反**。我量下来建议 81.28（属音长音 → 主音大和弦，从 81.28 淡到 83.66），把握中等；备选 100.29 和 90.78。窗口外 119.3–121.7 有一个更像「句号」的地方，如果 B 可以放到 122 s，值得考虑。
- **标题曲循环：51.85 → 128.72**（24 小节，76.87 s，两人都排第一）。把握中等：两头都是主题进来的地方，结构上讲得通，但不是逐音重复，循环回去的主题比原曲再现时轻约 2.8 dB。
- **商店曲循环：65.765 → 151.098**（32 小节，85.33 s，两人都推荐）。和声、节奏、响度都接得上；唯一的问题是高频（6–16 kHz 的打击乐一类的声音）全曲越来越亮，循环回去时这一段会一下子暗 5–6 dB。
- **营业曲 A 开头有问题**：文件第 0 秒有一个咔哒声（峰值 -12.5 dBFS），之后 0.9 秒几乎是静音。B 接回 A 时建议从 0.85 s 开始放。
- 营业曲 B 没有可靠的单曲循环点（本来也不需要）。

## 1. What was compared and how I re-measured

Analyst A: log-mel flux at 24 kHz, Viterbi phase tracking, structure from bass / cadence rules.
Analyst B: 8-band STFT flux at 48 kHz, comb-filter tempo, Fourier phase tracking, texture-based structure.

My own measurements deliberately use different features (scripts in `music_src/suno/reconcile/`):

- Onset envelope: time-domain filter bank (6 zero-phase band-pass filters, squared, 8 ms smoothing, log, positive difference), 1 ms resolution. Calibrated on synthetic plucks: detected peak is 1.0 ms before the true onset (p10 -4.0, p90 0.0 ms).
- Chroma: 12 kHz, 4096-point window (2.9 Hz resolution); bass chroma 40-260 Hz.
- Timbre: 24 log-spaced band energies, 20 ms frames. Levels: 1 ms power, band powers.
- Tempo: fold the envelope at each claimed period (vector strength at beat, eighth and sixteenth), fine scan of +/-1.2 %; local tempo from the phase slope of the eighth-note component in 20 s windows.
- Bar phase: seven beat-synchronous cues tested at all four beat positions, paired test of beat 1 against beat 3.
- Loops: exhaustive scan of every bar-aligned pair 55-95 s apart with my own similarity, then per-pair detail (integer bars, onset alignment, similarity before / after, the seam itself against the track's natural bar-line changes, band levels, simulated splice built exactly as `build_suno.py` `render_loop` does).
- Ends: 0.25 s level contour 4 s either side, onsets, per-bar chord and bass, 10-20 ms contours at the line.

## 2. Grid: comparison and verdict

### 2.1 Tempo

| track | A BPM | B BPM | mine, comb fold | mine, phase slope | mine, fit of bar-line onsets | verdict |
|---|---|---|---|---|---|---|
| biz_a | 99.997 | 99.995 | 99.996 | 99.999 | 99.999 | agree (0.002 %) |
| biz_b | 101.013 | 101.012 | 101.015 | 101.023 | 101.015 (3-124 s) | agree (0.001 %); prompt said 104 |
| title | 75.002 | 75.030 | not meaningful | not meaningful | 8-bar spans 75.67, 75.10, 75.04, 74.91, 74.85 | agree that it drifts; 75.0 is the mid-section value |
| rest | 90.002 | 90.002 | 90.001 | 89.998 | 90.001 | agree |

No half / double-time disagreement. In all four tracks the strongest pulse is the eighth note (vector strength at P/2 is 2-4 times that at P); the beat level was chosen by a prior by both analysts. It does not matter for editing: every bar line stays a bar line in the double-time reading.

Local tempo (mine, 30 s spans): biz_a 99.96-100.04; biz_b 100.99-101.05 up to 105 s (later windows reach into the break at 128.8 s); rest 89.97-90.03 up to 155 s; title 75.50 (25 s) -> 75.12 (45 s) -> 74.95-75.02 (55-95 s) -> 74.80 (115 s) -> 74.70 (135-145 s).

### 2.2 Bar lines, A against B

| track | lines compared | B minus A, median | worst inside the trusted range | first disagreement over 30 ms |
|---|---|---|---|---|
| biz_a | 78 | -5 to -7 ms | 10 ms | 184.87 s (last bar) |
| biz_b | 69 | -4 to -9 ms | 20 ms (first bars), 10 ms after 30 s | 162.5 s (after the break) |
| title | 58 | -5 to -11 ms | 22 ms (26-146 s); 35 ms at the very first bar | 151.3 s (ritardando) |
| rest | 72 | -1 to -5 ms | 22 ms (first bars), 8 ms after 30 s | 177.8 s (ritardando) |

Same bar phase on all four tracks. B is systematically about 6 ms earlier than A. Against my calibrated onsets: mine minus A = -5 / -4 / -5 / -3 ms, mine minus B = 0 / +2 / +3.5 / -1 ms (biz_a / biz_b / title / rest). So A's lines sit about 4-5 ms after the attack and B's on it; on title B's lines are noisier (IQR 12 ms against 4 ms for A). None of this matters for the edits (the build script finishes its crossfade before the line). Times below are rounded to 10 ms and taken from my onset where one exists.

### 2.3 Drift check over the whole track (my grid, my onsets)

Beats from my own constant-grid fit (title: A's tracked beats), six windows covering the trusted range. "hit" = beats with one of my onsets within 30 ms; control = same grid shifted a quarter beat; click-track = rendered clicks through my detector, cross-correlated with the music.

| track | grid used | hit by window (%) | median offset by window (ms) | control hit (%) | click-track lag by window (ms) |
|---|---|---|---|---|---|
| biz_a | 0.031 + n x 0.60001 s, 3-182 s | 92 92 94 98 94 92 | -7.6 +0.2 +5.9 +0.7 -4.7 -1.0 | 0-8 | -9 +2 +7 +1 -4 +1 |
| biz_b | 0.498 + n x 0.59397 s, 3-124 s | 68 91 88 76 97 88 | -5.2 -2.4 -3.0 -4.1 +3.7 -3.3 | 18-32 | -5 -1 -2 -3 +3 -3 |
| title | A's tracked beats, 3-145 s | 70 77 90 97 97 87 | -6.0 -8.0 -9.0 -10.0 -8.5 -8.0 | 3-17 | -6 -7 -7 -7 -7 -6 |
| rest | 1.765 + n x 0.66666 s, 8-170 s | 100 100 98 100 100 98 | -3.4 -1.8 -2.4 -2.8 -1.0 -0.8 | 0-10 | -3 -2 -2 -2 -1 -1 |

Residual of bar-line onsets to a constant grid: biz_a max 14.3 ms (RMS 6.0), biz_b max 12.1 ms (RMS 5.1), rest max 30.4 ms (RMS 5.0, the maximum is one line near 170 s), title max 187 ms (constant grid unusable, as both analysts said).

Verdict: drift from start to end is under 15 ms on biz_a, biz_b (to 124 s) and rest (to 170 s). On title the tracked bar lines stay within 4 ms of a constant offset to my onsets from 3 to 145 s, so the tracked lines are good even though the tempo is not constant. The lower hit rates in the first window of biz_b and title come from sparse, held-note bars, not from a wrong grid (the median offsets do not move).

### 2.4 Bar phase and beats per bar (my test)

Position 0 is the downbeat claimed by both analysts. `chg2` = chroma distance between the two beats before and the two beats after the beat line; `bass2` = same on bass chroma; `homog` = mean similarity of the four beat chromas inside a bar starting here; `low_on` = low-band onset strength at the beat. t = paired test, position 0 against position 2 (the half-bar alternative both analysts named as their risk).

| track | chg2 at pos 0 / 1 / 2 / 3 | t | bass2 at pos 0 / 1 / 2 / 3 | t | homog t | low_on at pos 0 / 1 / 2 / 3 | t | 32-beat windows voting pos 0 |
|---|---|---|---|---|---|---|---|---|
| biz_a | 0.340 / 0.174 / 0.202 / 0.263 | +7.4 | 0.262 / 0.168 / 0.138 / 0.273 | +5.8 | +5.7 | 1.37 / 0.86 / 0.93 / 0.80 | +8.3 | 17 of 17 |
| biz_b | 0.221 / 0.108 / 0.144 / 0.147 | +3.4 | 0.285 / 0.133 / 0.117 / 0.317 | +5.1 | +2.7 | 1.39 / 0.70 / 1.38 / 0.70 | 0.0 | 10 of 11 |
| title | 0.296 / 0.203 / 0.225 / 0.245 | +2.3 | 0.447 / 0.172 / 0.233 / 0.493 | +6.2 | +2.5 | 1.54 / 0.98 / 1.02 / 0.70 | +5.3 | 8 of 10 |
| rest | 0.261 / 0.135 / 0.131 / 0.187 | +7.9 | 0.128 / 0.067 / 0.054 / 0.128 | +6.4 | +7.2 | 1.54 / 0.97 / 1.40 / 0.95 | +1.5 | 13 of 14 |

- The half-bar alternative loses on every harmonic cue in every track, in each third of the track separately. On biz_b and rest the bass plays equally on beats 1 and 3 (as both analysts reported), so there the decision rests on harmony alone; it is consistent (biz_b: three cues at t = +3.4 to +5.1).
- `bass2` at position 3 is as high as at position 0. That is my 341 ms analysis window smearing the change one beat early, plus bass pickups; `chg2` and `low_on` at position 3 are clearly lower than at position 0 in all four tracks.
- Structural events land on the claimed bar lines: biz_a level jump of the held chord at 81.64 and the new section's attack at 100.83; biz_b bass entry at 19.51, held notes starting at 78.90 and 119.29, tonic arrivals (level jumps of +5 to +6 dB within 20 ms) at 81.28 and 100.28; title theme entries with bass at 51.85 and 128.72; rest re-entries after the thin bars at 81.76 and 129.76.
- Beats per bar: autocorrelation of the per-beat chord-change series is highest at 4 beats (0.24 / 0.30 / 0.21 / 0.18) and near zero or negative at 3 beats, except biz_b where 2 beats (0.24) is close to 4 (0.30). 4/4 stands.

Grid confidence: biz_a high; rest high (7-172 s); biz_b high for tempo and beats up to 125 s, medium-high for bar phase; title high for the tracked bar lines 13-146 s, constant formula not usable.

### 2.5 Settled grid values

| track | BPM | bar length (s) | constant-grid anchor (s) | where the formula holds | actual first downbeat with music |
|---|---|---|---|---|---|
| biz_a | 100.00 | 2.4000 | 0.03 | 2.4-183 s, within 15 ms | 2.43 (bar 0 is 0.9 s of near silence plus a pickup from 0.9 s) |
| biz_b | 101.01 | 2.3759 | 0.50 | 0.5-125 s, within 12 ms | 0.50 |
| title | 75.0 nominal | 3.20 nominal (3.172 at the start, 3.207 at 103-128 s) | none | nowhere outside 30-119 s | 0.92 (tracked; my onset 0.94) |
| rest | 90.00 | 2.66665 | 1.765 | 7-172 s, within 8 ms (one line 30 ms) | 1.82 (first bars run slightly fast) |

Key: biz_a C gong pentatonic (C D E G A); biz_b G gong pentatonic (G against D as tonic is the less certain one, per B); title and rest D gong pentatonic (title leans to B in the bass). A and B agree on all four.

## 3. Audio start, end and sections

| track | A start | B start | measured | A end | B end | measured |
|---|---|---|---|---|---|---|
| biz_a | 0.00 | 0.00 (music 0.99) | click at 0.000-0.015 s (peak -12.5 dBFS, file starts on a non-zero sample), two 10 ms ticks at 0.48 and 0.56 s (peaks -20 and -15.5 dBFS), otherwise below -47 dBFS until 0.85 s; first note rises from 0.90 s, first strong note 1.20 s | 186.88 | 186.88 | file ends at -40 dBFS in mid-decay |
| biz_b | 0.20 | 0.14 | silence to 0.10, soft rise -50 to -34 dBFS over 0.15-0.45, downbeat 0.50 (peak -6 dBFS) | 164.80 | 164.80 | decays to -50 dBFS |
| title | 0.11 | 0.00 (music 0.11) | music starts at 0.105 s; two pickup eighths, downbeat 0.92 | 184.56 | 184.56 | file ends at -43 dBFS |
| rest | 0.00 | 0.00 (music 0.32) | 5 ms blip at 0.000 (peak -29 dBFS), silence, music from 0.30; pickup of five eighths, downbeat 1.82 | 191.7 | 191.8 | last above -55 dBFS at 191.80 |

A's statement that biz_a "starts on a strong beat at 0.00" is wrong: its first tracked bar line at 0.00 is an extrapolation and what sits there is a click. B's reading is right, except that the blip is not faint in peak terms.

Consequence for the B -> A handoff: start biz_a at about 0.85 s with a 20-30 ms fade-in, not at 0.00.

Intro / outro (definitions differ, not errors):

| track | A intro end | B intro end | measured | A outro start | B outro start | measured |
|---|---|---|---|---|---|---|
| biz_a | 12.02 | 21.62 | level +3.5 dB and low band +4 dB at 21.63: that is where the full texture starts; 12.02 is a phrase line inside the quiet opening | 172.84 | 156.03 | first wind-down 156.04-163.24 (-20 to -24 dBFS), full again 163.24-168.04, final taper from 168.04, last section 172.84 |
| biz_b | 12.38 | 19.50 | bass enters at 19.51 (low band -34 -> -27 dB) | 148.03 | 128.83 | 128.81 is where the pulse breaks (two bars with no onsets), not a thinning-out; level stays at body level until about 162 s |
| title | 13.60 | 26.30 | first 4-bar phrase ends 13.60, level steps up +3.5 dB at 26.29, bass and main theme enter at 51.86 | 154.45 | 148.0 | tempo starts to slow at about 148 |
| rest | 1.82 | 1.80 | pickup only, no intro | 182.95 | 172.45 | closing phrase starts 172.45 (bass and highs drop), final tonic 182.95 |

## 4. End candidates

Reading the tables: "2 bars before", "last beat", "first beat", "2 bars after" are RMS levels in dBFS. Chords and bass are my own rough estimates and agree with the analysts' unless noted. Track body level: biz_a -19.2, biz_b -19.5 dBFS (median bar).

### 4.1 biz_a

| time | A rank (score) | B rank (score) | 2 bars before | last beat | lowest 0.25 s in the last second | first beat | 2 bars after | chords before / after |
|---|---|---|---|---|---|---|---|---|
| 100.83 | 1 (0.948) | 1 (9.05) | -21.5 | -31.5 | -32.4 | -17.0 | -18.4 | Dm, C / Am, Em |
| 81.64 | 2 (0.623) | 4 (1.20) | -18.4 | -17.2 | -17.5 | -16.9 | -17.5 | Dm, G / C, Em |
| 105.64 | 4 (0.351) | 2 (3.43) | -18.4 | -23.8 | -28.4 | -18.6 | -18.1 | Am, Em / F, C |
| 110.44 | not listed (0.325) | 3 (2.02) | -18.1 | -20.1 | -22.4 | -20.8 | -21.0 | F, C / Am, Em |
| 91.24 | 3 (0.393) | not listed | -18.7 | -19.9 | -22.5 | -17.9 | -17.4 | Am, Em / F, Am |
| 76.84 | not listed (0.281) | 5 (1.01) | -18.1 | -19.4 | -20.3 | -18.9 | -18.4 | F, Am / Dm, G |

**100.83** (A 100.843, B 100.834, my onset 100.828). The tonic bar 98.44-100.83 tapers on eighth notes (onsets at 99.03, 99.34, 99.64, 99.93, 100.24, 100.54, each softer and shorter). 50 ms levels: -27 dBFS at 100.20, -38 at 100.40, then -39 to -41 dBFS from 100.60 to 100.80. The next section's attack begins between 100.82 and 100.84 (20 ms level: -41 -> -22.8 -> -13.5 dBFS). So the music itself stops here. The audio must end by 100.80. A fade of 0.3-0.6 s ending at 100.80 keeps the closing notes; a 2-3 s fade ending at 100.80 (from 98.44) also works and only makes the last notes softer. A fade that starts at 100.83 would carry the loud first bar of the new section. Both analysts agree; my measurements confirm. Confidence high.

**81.64** (A 81.647, B 81.637; no pickable onset, but the level jumps -18.1 -> -14.8 dBFS at 81.64). The 8-bar theme stops on the dominant G; at 81.64 a C chord arrives and is held for the whole bar with one note at +1.19 s; level flat at -17 to -18 dBFS. Fade from 81.64, finished by 84.04 (the next bar line, where the repeat continues on Em). A fade that ends at 81.64 stops on the unresolved dominant. A put it second, B fourth ("no natural breath"); both describe the same facts. A's doubt whether this bar is the landing or the start of the next phrase does not change the cut. Confidence medium.

**105.64 / 110.44**: inside the new section that starts at 100.83, two and four bars in. 105.64 has a real dip before it (-28 dBFS) but closes only a 2-bar unit on Em. 110.44 closes a 4-bar unit on a C chord over G and is followed by a quieter passage. Both are fallbacks. Hearing a clear cadence and pause at 100.8 and then two or four more bars before the fade is the weaker choice unless a longer A is wanted. Confidence low.

91.24 and 76.84 are mid-phrase. Not recommended.

Outside the window (A): 124.84, a phrase line after a tonic bar, flat level.

### 4.2 biz_b

The analysts disagree here: A ranks 81.29 first and 90.79 third; B ranks 90.78 first and 81.28 last.

| time | A rank (score) | B rank (score) | 2 bars before | last beat | first beat | 2 bars after | chords before / after | note |
|---|---|---|---|---|---|---|---|---|
| 81.28 | 1 (0.803) | 5 (0.23) | -19.2 | -18.3 | -14.6 | -16.1 | D, D (held, no onsets) / G, Em | loudest bar of the track follows |
| 100.29 | 2 (0.577) | not listed | -19.6 | -19.7 | -19.6 | -19.8 | Am, D / G, Em | flat level |
| 90.78 | 3 (0.511) | 1 (5.12) | -17.5 | -21.2 | -22.1 | -21.3 | Bm, Bm / Em, Em | level drops 3-4 dB, no cadence |
| 109.79 | 4 (0.380) | 2 (3.44) | -19.4 | -18.8 | -21.2 | -20.3 | Bm, Em / (C bass), Bm | bass drops out for 2 bars (low band -32 -> -63 dB) |
| 86.04 | not listed (0.307) | 3 (2.76) | -16.1 | -17.4 | -16.3 | -17.5 | G, Em / Bm, Bm | middle of the loud passage |
| 114.54 | not listed (0.139) | 4 (1.15) | -20.3 | -18.5 | -18.1 | -18.0 | Bm, Bm / Em, G | bass re-enters |
| outside: 119.29 | boundary 0.675 | n/a | -18.0 | -15.1 | -19.5 | -19.6 | Em, G / G, G | held tonic, bass out, almost no onsets |
| outside: 121.67 | boundary 0.808 | n/a | -18.5 | -19.4 | -18.5 | -21.6 | G, G / G, G | quieter material, dips to -27 dBFS at +2 s |

How I settled it. The two analysts measured the same things and weighted them differently: A scores cadence and repetition, B scores level drop and penalises loud entries. Neither is wrong about the facts.

**81.28** (A 81.287, B 81.279; level jump -19.4 -> -14.0 dBFS at 81.28). The bar 78.90-81.28 is a held D chord with no onsets at all, rising from -22 to -18 dBFS. At 81.28 a G chord arrives at -14 dBFS. In the 2.4 s after it there are only four weak onsets (+0.59, +1.48, +1.77, +2.38 s, strength 0.40-0.56 against a typical 1.0), so that bar is essentially one big sustained chord. Fade from 81.28, finished by 83.66. That is a held dominant, an arrival chord, and the arrival chord fading: the closest thing to a real ending inside the window. B's objection (it is the loudest moment) is true, but the fade covers one sustained chord, not a busy passage; the next bar (Em, -16.8 dBFS) must be inaudible by 83.66. A fade that ends at 81.28 stops on the held dominant. Confidence medium. The line itself is certain (level jump); what is uncertain is how it feels.

**100.29** (A 100.294, B 100.289; level jump -22.9 -> -16.8 dBFS at 100.28). A busy D bar (14 onsets in 2.4 s) leads into a G chord at body level; onsets after it at +0.59, +1.18 s and a pickup run from +1.77 s. Fade from 100.28, finished by 102.66. Same harmonic move as 81.28 without the drama; it gives B about the same length as A's 100.8 s. Confidence medium-low.

**90.78** (A 90.791, B 90.784, my onset 90.779). End of the loud passage; the music is already falling (0.25 s levels -17 -19 -20 -22 -22 before, -22 -22 -23 after). No cadence (B chord to E minor over B, the middle of an 8-bar phrase by A's reading). Fade from 90.78, finished by 93.16. It will trail off quietly and unresolved. Confidence low-medium.

109.79 and 114.54 sit either side of a 2-bar passage without bass; busy melody, no cadence. Not recommended.

Outside the window: the tonic arrives at 116.92; 119.29-121.67 is a held tonic bar with the bass out and almost no onsets; after 121.67 the music gets quieter still. A fade from 119.29 to 121.67 is the most ending-like spot in the track (A's caveat; my levels agree). It needs the window relaxed to about 122 s.

### 4.3 title and rest (lower priority)

| track | time | A | B | measured | fade | confidence |
|---|---|---|---|---|---|---|
| title | 103.07 | 1 | 1 | tonic bar 99.85-103.07 tapering (-22.8 dBFS); quiet interlude follows (-26.9), bass out (low band -32 -> -44 dB), level reaches -41 dBFS at 105.6. Line known to +/-20 ms (A 103.074, B 103.052, my onset 103.094) | 99.85 -> 103.05, or let it run and end near 105.6 | medium-high |
| title | 77.44 | 2 | 4 | 4-bar phrase stops on A (dominant), D arrives at the line; flat level -18 to -19 dBFS; sparse notes after (+0.79, +1.59, +2.40 s) | 77.44 -> 80.6 | low-medium |
| title | 90.25 | 3 | not listed | theme closes on D in 87.05-90.25, level -21.5, last second -22 to -24 dBFS | 87.05 -> 90.25 | low-medium |
| rest | 81.77 | 1 | 1 | thin bar before (79.10-81.77: -22.4 dBFS, last 0.25 s -27.9), tonic arrives at the line and is held two bars | 81.77 -> 84.4 (anywhere up to 87.10) | medium |
| rest | 87.10 | 2 | 4 (from its table) | end of the 8-bar cycle after two tonic bars; no dip, last bar busy (-17.8 dBFS) | must end at 87.10 | low-medium |
| rest | 108.43 | 3 | 3 | same kind of line; last bar -16.6 dBFS | must end at 108.43 | low-medium |

B's 115.86 and 96.64 (title) and 119.10 (rest) are mid-phrase.

## 5. Loop candidates

My similarity: after4 / before4 = 0.5 x chroma cosine + 0.25 x spectral-shape cosine + 0.25 x spectral-pattern correlation, over the 4 s after / before both points, frame-aligned. "pct" = percentile among all bar-aligned pairs 55-95 s apart in that track. "seam" = RMS difference in dB between the mean spectrum of the 2 s before the end and the 2 s after the start, with its percentile among the same measure taken across every bar line of the original (50 = as abrupt as an average bar line). "lv seam" = level of the first second after the start minus the last second before the end. "lv after" = 4 s after the end minus 4 s after the start.

For a loop the side that physically matters is "before" (does the end context sound like the context that naturally leads into the start); "after" only measures whether a listener who knows the piece is surprised.

### 5.1 title

Baseline over 246 pairs: after4 p50 / p90 / p99 = 0.51 / 0.61 / 0.73; before4 = 0.50 / 0.59 / 0.73. Natural bar-line change: 7.5 dB median, 11.8 dB at p90.

| start -> end | bars | length (s) | A | B | after4 (pct) | before4 (pct) | after 8 s | seam dB (pct) | lv seam | lv after |
|---|---|---|---|---|---|---|---|---|---|---|
| 51.85 -> 128.72 | 24 | 76.87 | 1 | 1 | 0.76 (100) | 0.60 (90) | 0.77 | 11.0 (84) | -2.6 | +2.8 |
| 55.05 -> 131.93 | 24 | 76.88 | 2 | not listed | 0.75 (99) | 0.74 (99) | 0.75 | 5.6 (16) | -2.2 (4 s: -5.2) | +4.4 |
| 39.04 -> 115.87 | 24 | 76.83 | 3 | 2 | 0.64 (95) | 0.64 (97) | 0.64 | 7.6 (51) | -2.5 | -0.5 |
| 58.25 -> 135.14 | 24 | 76.89 | variant | 3 | 0.73 (99) | 0.76 (100) | 0.71 | 7.5 (51) | -4.1 | +3.7 |
| 77.44 -> 138.35 | 19 | 60.91 | 4 | not listed | 0.59 (83) | 0.52 (59) | 0.54 | 5.8 (20) | +0.7 | -1.0 |
| 51.85 -> 115.87 | 20 | 64.01 | not listed | 4 | 0.55 (73) | 0.62 (93) | 0.55 | 14.2 (98) | +0.5 | -0.4 |
| 77.44 -> 128.72 | 16 | 51.28 (under 55) | not listed | flagged as best match | 0.82 | 0.73 | 0.84 | 10.3 (82) | -1.2 | -0.1 |
| 13.60 -> 90.25 | 24 | 76.65 | not listed | not listed | 0.66 (96) | 0.65 (97) | 0.63 | 10.2 (82) | +2.9 | -1.4 |

Structure (my per-bar bass, same as A's): 0.92 G F# E D | 13.60 G F# B A | 26.29 G F# B D | 39.05 B F# E D | **51.86 theme D F# A D** | 64.65 B F# E A | **77.44 theme D F# A D** | 90.25 B B E D | 103.07 quiet interlude G F# B D (bass out) | 115.87 G F# E B | **128.73 theme D F# A D** | 141.55 B B E B. The bass enters with the theme at 51.86 (low band -34 -> -28 dB) and again at 128.73 (-41 -> -27 dB).

**51.85 -> 128.72** (A 51.857 / 128.727, B 51.843 / 128.722, my onsets 51.852 / 128.717; length 76.870 / 76.879 / 76.865 s by the three measurements, so the two ends are consistent to under 15 ms).

- Integer bars: 24 tracked bars from two independent trackers. The length exceeds 24 x 3.1999 by 70 ms because the tempo falls from 75.04 to 74.85 BPM over the span; a miscount would be 800 ms. The seam carries a tempo step of about +0.4 % (74.7 before the end, 75.0-75.1 after the start).
- After: 0.76, the highest of all 246 pairs; per-bar similarity for the four theme bars 0.75, 0.76, 0.70, 0.67, then 0.53-0.63. So the same theme, differently orchestrated; not a note-for-note repeat. Onset patterns correlate only 0.29.
- Before: 0.60 (90th percentile). The contexts differ: before the end is the second half of the interlude ending on B (bar 125.51-128.73: bass out, no onsets in the last 0.75 s, a swell from -26 to -16 dBFS in the last 1.5 s); before the start is a busy D bar with three pickup notes at -0.62, -0.42, -0.22 s.
- The seam is a section change: 11.0 dB. The original's own change at 128.72 is 10.9 dB and at 51.85 is 9.0 dB. Low band +13.6 dB at the seam against +14.5 dB in the original at 128.72 (the bass comes in either way).
- Simulated splice (0.5 s crossfade ending 0.25 s before the line, as `render_loop` does), 125 ms levels: last second before the seam -17 -17 -16 -17 -18 -20 -19 -20, then -15 -20 -22 -23 -22 -21. The original's first pass into 51.85: -18 -17 -18 -17 -18 -20 -19 -20, then the same. So through the seam the level follows the first pass to within 1-2 dB. The swell is faded out over half a second while the pickups come in; level in the crossfade -17.6 dBFS (outgoing -16.7, incoming -18.2), no dip or bump.
- Against it: the theme after the loop-back is 2.8 dB quieter over 4 s than the return the swell was heading for (bars -21.2, -23.3, -22.3 dBFS at 51.86 against -18.6, -19.0, -18.3 at 128.73), and the sustained voice that plays the swell disappears.

Confidence medium. The grid and bar count are solid; whether the seam is inaudible cannot be shown by numbers for a pair that is not a literal repeat. Both analysts say the same.

**77.44 -> 128.72** (16 bars, 51.28 s, 3.7 s under the 55 s minimum). Best match in the track by all three analyses (mine: after 0.82, before 0.73, after 8 s 0.84, per-bar 0.80 0.78 0.79 0.71 0.84 0.90 for six bars; levels within 0.1 dB over 4 s). The second theme statement at 77.44 sustains like the return (first second -17 to -19 dBFS against -15 to -18). The file length is the same as for the first candidate; the loop body is theme, answer, and 26 s of quiet interlude, so it is less varied. Worth using if the 55 s minimum can be relaxed and the first candidate sounds wrong.

**39.04 -> 115.87** (24 bars, 76.83 s; A 39.046 / 115.870, B 39.028 / 115.862, mine 39.042 / 115.873). Both analysts list it and both call it weak. Mine: 0.64 / 0.64, seam 7.6 dB (average), level -2.5 dB at the seam. It loops from the first half of the quiet interlude into the bass-less phrase B F# E D. Chords across the seam are D then B minor in both the original and the loop by my estimate (A reports the bass moves differently). Confidence low.

Not recommended: 55.05 -> 131.93 and 58.25 -> 135.14 score well on similarity but cut into the theme one or two bars in, where the return is 4-5 dB louder than the first statement, so the level falls 4-5 dB in mid-phrase. 51.85 -> 115.87 and 77.44 -> 138.35 are weak on both sides.

Found only by my scan, comparable numbers, not checked by anyone else: 13.60 -> 90.25 (24 bars, both ends on 4-bar phrase lines, tonic D bar before both, 0.66 / 0.65; the file would end at 90 s instead of 129 s). Low confidence; listed for completeness.

### 5.2 rest

Baseline over 525 pairs: after4 p50 / p90 / p99 = 0.60 / 0.70 / 0.80; before4 = 0.59 / 0.68 / 0.80 (high baseline: the whole track is one 8-bar chord cycle G A F# B E A D D, phrases at 1.82, 23.10, 44.44, 65.77, 87.10, 108.43, 129.77, 151.10, 172.45; the phrase at 108.43 is the one variant, G G F# B E E A A). Natural bar-line change: 4.6 dB median, 7.9 dB at p90.

| start -> end | bars | length (s) | A | B | after4 (pct) | before4 (pct) | after 8 s | seam dB (pct) | lv seam | lv after | 6-16 kHz step |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 65.765 -> 151.098 | 32 | 85.333 | 2 | 1 | 0.78 (97) | 0.82 (99) | 0.77 | 4.3 (38) | -2.9 | +0.3 | -5.5 dB |
| 63.10 -> 148.43 | 32 | 85.33 | 1 | not listed | 0.80 (99) | 0.85 (100) | 0.79 | 5.1 (60) | +1.2 | 0.0 | about -5 |
| 87.098 -> 151.098 | 24 | 64.000 | 3 | 2 | 0.81 (99) | 0.67 (86) | 0.80 | 3.1 (11) | -0.7 | +0.1 | -3.9 dB |
| 60.44 -> 145.76 | 32 | 85.33 | 4 | not listed | 0.90 (100) | 0.73 (95) | 0.83 | 6.0 (75) | -0.4 | +0.3 | about -5 |
| 31.10 -> 116.43 | 32 | 85.33 | 5 | not listed | 0.77 (95) | 0.82 (100) | 0.67 | 5.9 (75) | -0.1 | -0.1 | about -4 |
| 89.76 -> 153.76 | 24 | 64.00 | not listed | 3 | 0.77 (97) | 0.78 (98) | 0.67 | 5.2 (62) | -0.3 | -0.3 | about -4 |
| 71.10 -> 156.43 | 32 | 85.33 | not listed | 4 | 0.72 (93) | 0.78 (98) | 0.72 | 4.9 (56) | +0.2 | -0.1 | about -6 |
| 23.10 -> 87.10 | 24 | 64.00 | not listed | 5 | 0.68 (87) | 0.69 (92) | 0.68 | 4.4 (41) | +1.2 | -2.3 | -4.5 dB |
| 44.432 -> 108.432 | 24 | 64.000 | not listed | not listed | 0.68 (86) | 0.60 (56) | 0.68 | 5.7 (71) | -2.6 | +1.8 | -1.9 dB |
| 65.765 -> 129.765 | 24 | 64.000 | not listed | not listed | 0.79 (98) | 0.53 (21) | 0.77 | 16.6 (98; original at 129.77 is 16.1) | -2.1 | +1.3 | -3.1 dB |

A's first choice (63.10 -> 148.43) and the joint choice (65.77 -> 151.10) are the same 32-bar loop shifted by one bar; all three of us have this 32-bar distance on top (my top three pairs are 60.44, 63.10 and 65.77 -> +32 bars).

**65.765 -> 151.098** (A 65.770 / 151.099, B 65.765 / 151.097, my onsets 65.762 / 151.098).

- Integer bars: 85.329-85.336 s by the three measurements; 32 x 2.66665 = 85.333 s. Onset patterns align at +4 ms with correlation 0.73.
- Both ends are starts of the 8-bar cycle, each preceded by two tonic bars. Before 0.82 (99th percentile), after 0.78 (97th).
- Seam 4.3 dB: less abrupt than the median bar line of this track.
- Simulated splice, 125 ms levels after the seam: -14 -21 -22 -23 -23 -20 -24 -26 -14 -21 -16 -16; the original after 151.10: -14 -21 -21 -22 -22 -17 -21 -25 -14 -21 -17 -15. Nearly the same contour. The 2.9 dB drop in the first second is what the original does at 65.77 as well (-17.4 -> -20.3 dBFS).
- The one real problem (B's caveat, confirmed): the 6-16 kHz band climbs through the whole track, -49 dBFS in the first phrase, -43 at 44-65 s, -42 at 65 s, -41 at 87 s, -39.5 at 108-130 s, -38 at 130 s, -36 at 140-160 s. It is percussive content (95th percentile 25-33 dB above the median inside each block), not hiss. In third-octave bands the seam drops 6.5-6.9 dB at 8-12.7 kHz, where the level before the end is -38 to -40 dBFS, only about 12 dB under the strongest mid band. The original never drops by more than about 1 dB there from one phrase to the next. So at each loop-back a bright percussive layer gets about half as loud. It happens on a phrase line and is not a click, but it is an arrangement step that the original does not contain.

Confidence medium-high: high for grid, harmony, rhythm and level; the brightness step is real and its audibility is unknown.

**87.098 -> 151.098** (24 bars, 64.000 s; A 87.102, B 87.097, mine 87.097). After 0.81 (99th percentile), before 0.67 (86th), seam 3.1 dB (the smoothest of all), levels within 1 dB. The brightness step is smaller (-3.9 dB over 8-bar windows, -5.2 dB over 4 s). The 4 s before the two points differ in timbre (B's observation; my spectral-pattern term is 0.50 against 0.58 for the 32-bar pair). Confidence medium.

**44.432 -> 108.432** (24 bars, 64.000 s; A 44.435 / 108.432, B 44.431 / 108.435, mine 44.432 / 108.424). Mine only; neither analyst proposed it. Phrase-aligned, tonic D bar before both points so the crossfade is D over D, and the smallest brightness step of all phrase-aligned loops (-1.9 dB). The file would end at 108 s instead of 151 s. Similarity is only average (0.68 / 0.60); level at the seam -2.6 dB; what follows 108.43 in the original is the variant phrase, 1.8 dB louder. Confidence low-medium: use it only if the brightness step of the first two is audible, or to save file size.

65.765 -> 129.765 is a similar trade (brightness -3.1 dB): the bar before 129.77 is a thin bar on the dominant (bass and highs out), which the original also uses as a turnaround into the same chords; the "before" contexts differ (0.53).

### 5.3 biz_a (lower priority)

Baseline over 748 pairs: after4 p50 / p90 / p99 = 0.51 / 0.62 / 0.80.

| start -> end | bars | length (s) | A | B | after4 (pct) | before4 (pct) | after 8 s |
|---|---|---|---|---|---|---|---|
| 84.04 -> 144.03 | 25 | 59.99 | 1 | 1 | 0.88 (99) | 0.89 (100) | 0.87 |
| 81.64 -> 141.63 | 25 | 59.99 | variant of 1 | 2 | 0.88 (99) | 0.83 (99) | 0.88 |
| 91.24 -> 151.24 | 25 | 59.99 | 2 | not listed | 0.90 (100) | 0.86 (99) | 0.72 |
| 79.24 -> 139.23 | 25 | 59.99 | not listed | 3 | 0.89 (100) | 0.74 (98) | 0.89 |
| 88.84 -> 148.83 | 25 | 59.99 | not listed | 4 | 0.86 (99) | 0.87 (99) | 0.85 |
| 76.84 -> 136.83 | 25 | 59.99 | 3 | not listed | 0.79 (99) | 0.66 (95) | 0.85 |

A genuine repeat at a distance of 25 bars: per-bar similarity 0.84-0.90 for seven consecutive bars around 84.04 / 144.03, and even the waveforms correlate (0.30) in the crossfade region. Length 59.984-59.990 s by the three measurements against 60.000 for 25 nominal bars (15 ms short, a local wobble of the performance, not a miscount). Seam 4.9 dB (36th percentile); the return is 0.6-0.9 dB louder. Confidence high for 84.04 -> 144.03, medium-high for the phrase-aligned 81.64 -> 141.63 (held chord at both points, no onset to anchor on).

### 5.4 biz_b

Baseline over 312 pairs: after4 p50 / p90 / p99 = 0.54 / 0.63 / 0.72; before4 = 0.54 / 0.64 / 0.71.

| start -> end | bars | A | B | after4 (pct) | before4 (pct) |
|---|---|---|---|---|---|
| 40.89 -> 100.29 | 25 | 1 | not listed | 0.72 (99) | 0.61 (79) |
| 21.88 -> 100.29 | 33 | 2 | not listed | 0.69 (97) | 0.55 (52) |
| 33.77 -> 100.29 | 28 | 3 | not listed | 0.60 (79) | 0.59 (73) |
| 24.25 -> 105.04 | 34 | not listed | 1 | 0.59 (75) | 0.65 (94) |
| 45.64 -> 105.04 | 25 | not listed | 2 | 0.66 (95) | 0.73 (100) |
| 36.14 -> 97.91 | 26 | not listed | 3 | 0.62 (85) | 0.66 (95) |
| 19.50 -> 100.29 | 34 | not listed | 4 | 0.66 (96) | 0.57 (65) |
| 24.26 -> 102.67 (my top) | 33 | not listed | not listed | 0.77 | 0.62 |

Three analyses, three different top pairs, none high on both sides, all at or just above the 99th percentile of arbitrary pairs. The track does not repeat itself closely. Nothing here is trustworthy as a seamless loop. It is not needed for the A / B alternation.

## 6. Disagreements and how each was settled

| item | A | B | settled |
|---|---|---|---|
| biz_a audio start | 0.00, "starts on a strong beat" | 0.00 threshold, music 0.99 | B. Click at 0.00, music from 0.90. Start playback at 0.85 |
| title first downbeat | 0.65 (formula anchor), 0.92 tracked | 0.88 | 0.92; 0.65 is a fit anchor and must not be used as a time |
| title bar-line precision | within about 5 ms of my onsets, IQR 4 ms | IQR 12 ms, up to 22 ms off A | use A's tracked lines; both are inside 25 ms |
| biz_b bar phase confidence | medium | high with a named 2-beat risk | medium-high: harmony decides at t = +3.4 to +5.1, all thirds, and four structural events sit on the lines |
| biz_b best end | 81.29 | 90.78 | 81.28 with the fade after the line; see 4.2 |
| biz_b 100.29 | second | not listed (flat level) | kept as second |
| biz_a second end | 81.65 | 105.63 | 81.64 (cadence into a held tonic); 105.64 is a fallback |
| rest best loop | 63.10 -> 148.43 | 65.76 -> 151.10 | same loop one bar apart; the phrase-aligned 65.765 -> 151.098 is in both lists |
| title loop under 55 s | not considered | 77.44 -> 128.72 flagged | confirmed as the closest match; outside the requested range |
| intro / outro times | phrase-based | texture-based | see section 3; neither affects the cuts |
| biz_b loops | 25, 33, 28 bars to 100.29 | 34, 25, 26 bars | none trustworthy |

## 7. What I could not verify

- Whether any seam is inaudible. For title in particular the recommended loop is a structural repeat, not a waveform repeat.
- Whether the brightness step in rest is noticeable on a phone speaker.
- Phrase readings. They rest on bass, chords, levels and onsets. Chord labels are rough; in pentatonic music the pull of a cadence is weaker than the labels suggest.
- biz_b after 125 s and title after 146 s: the pulse breaks or slows, bar lines there are interpolated by both analysts, and I used none of them.
- Tempo octave (100 against 200, 75 against 150, 90 against 180 BPM): undecidable from pulse strength; irrelevant for the cuts.

## 8. Files

My scripts (read-only on the WAVs and on the analysts' files): `music_src/suno/reconcile/run_all.py` runs everything in order (about 3.5 minutes from scratch, exit 0, same numbers on a second run with an empty cache). Intermediate results go to the system temp directory (or `RECON_CACHE`), nothing is written into the repository.

`common.py`, `compare_grids.py`, `calibrate.py`, `check_tempo.py`, `fit_grid.py`, `check_meter.py`, `check_loops.py`, `phrase_loops.py`, `check_ends.py`, `simulate_seam.py`, `brightness.py`, `bar_table.py`, `fine_levels.py`, `verify_mine.py`, `run_all.py`.
