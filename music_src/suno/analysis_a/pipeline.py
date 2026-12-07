# -*- coding: utf-8 -*-
"""把一首曲子的全部底层特征算出来（可选缓存到磁盘，方便反复调试）。"""
import os

import numpy as np

from features import (chroma_and_mel, find_audio_bounds, load_audio,
                      onset_envelopes, rms_envelope, to_analysis_rate)

TRACKS = ["biz_a", "biz_b", "title", "rest"]


def repo_root():
    """仓库根目录（这个文件在 music_src/suno/analysis_a/ 下面）。"""
    here = os.path.dirname(os.path.abspath(__file__))
    return os.path.normpath(os.path.join(here, "..", "..", ".."))


def source_path(key):
    return os.path.join(repo_root(), "music_src", "out", "suno", key + "_src.wav")


def compute_features(key, cache_dir=None):
    """返回 dict：stereo、sr、duration、起音包络、色度、梅尔、RMS 包络、首尾非静音时刻。"""
    path = source_path(key)
    sr, stereo, mono = load_audio(path)
    out = {"key": key, "sr": sr, "stereo": stereo, "duration": len(stereo) / sr}
    cache_file = None
    if cache_dir:
        st = os.stat(path)
        cache_file = os.path.join(cache_dir, "%s_%d_%d.npz" % (key, st.st_size, int(st.st_mtime)))
    if cache_file and os.path.exists(cache_file):
        z = np.load(cache_file)
        for name in z.files:
            out[name] = z[name]
        out["tuning_cents"] = float(out["tuning_cents"])
    else:
        x = to_analysis_rate(mono, sr)
        on = onset_envelopes(x)
        cm = chroma_and_mel(x)
        derived = {"onset_full": on["full"], "onset_low": on["low"],
                   "chroma": cm["chroma"], "bass_chroma": cm["bass_chroma"],
                   "logmel": cm["logmel"], "tuning_cents": np.float64(cm["tuning_cents"])}
        out.update(derived)
        out["tuning_cents"] = float(cm["tuning_cents"])
        if cache_file:
            np.savez(cache_file, **derived)
    rms, rms_fps = rms_envelope(stereo, sr, hop_s=0.01, win_s=0.05)
    out["rms"] = rms
    out["rms_fps"] = rms_fps
    a, b = find_audio_bounds(stereo, sr)
    out["audio_start"] = a
    out["audio_end"] = b
    return out
