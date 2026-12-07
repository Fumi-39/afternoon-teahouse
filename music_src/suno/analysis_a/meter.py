# -*- coding: utf-8 -*-
"""小节：每小节几拍、第 1 拍落在哪一拍（下拍相位）。

证据来自三方面：
  1. 和声变化：色度在小节线处变得最多
  2. 低音：低频起音、低音区色度的变化，多落在第 1 拍
  3. 周期性：拍级特征隔 N 拍的相似度（N = 小节长度的倍数时最高）
"""
import numpy as np


def beat_sync(feat, fps, bounds, agg="mean"):
    """把帧级特征按 bounds（长度 n+1 的时间边界）聚合成 n 行。"""
    feat = np.asarray(feat)
    n = len(bounds) - 1
    shape = (n,) + feat.shape[1:]
    out = np.zeros(shape, dtype=np.float64)
    idx = np.clip(np.round(np.asarray(bounds) * fps).astype(int), 0, len(feat))
    for i in range(n):
        a, b = idx[i], idx[i + 1]
        if b <= a:
            b = min(a + 1, len(feat))
        if a >= len(feat):
            continue
        seg = feat[a:b]
        out[i] = seg.mean(axis=0) if agg == "mean" else seg.max(axis=0)
    return out


def unit_rows(m):
    """每行做 L2 归一化。"""
    m = np.asarray(m, dtype=np.float64)
    return m / (np.linalg.norm(m, axis=1, keepdims=True) + 1e-12)


def chroma_norm(c):
    """色度：开方压缩后做 L2 归一化。"""
    return unit_rows(np.sqrt(np.maximum(c, 0.0)))


def boundary_novelty(rows, span=1):
    """第 k 行开头处的变化量：1 - cos(前 span 行的平均, 后 span 行的平均)。"""
    n = len(rows)
    out = np.zeros(n)
    for k in range(span, n - span + 1):
        a = rows[k - span:k].mean(axis=0)
        b = rows[k:k + span].mean(axis=0)
        den = np.linalg.norm(a) * np.linalg.norm(b) + 1e-12
        out[k] = 1.0 - float(a @ b) / den
    return out


def phase_scores(values, valid, m):
    """把每拍的某个量按 (拍号 mod m) 分组求平均。返回 (各相位均值, z 分数, 最佳相位)。

    z 分数 = (最高相位均值 - 其余相位均值) / 其余相位的标准误，越大说明该相位越突出。
    """
    idx = np.arange(len(values))
    means = np.zeros(m)
    for ph in range(m):
        sel = valid & (idx % m == ph)
        means[ph] = values[sel].mean() if sel.any() else 0.0
    best = int(np.argmax(means))
    rest = valid & (idx % m != best)
    top = valid & (idx % m == best)
    if rest.sum() < 2 or top.sum() < 2:
        return means, 0.0, best
    se = np.sqrt(values[rest].var() / rest.sum() + values[top].var() / top.sum()) + 1e-12
    z = (values[top].mean() - values[rest].mean()) / se
    return means, float(z), best


def lag_similarity(rows, valid, max_lag=36):
    """拍级特征隔 L 拍的平均余弦相似度（L = 1..max_lag）。"""
    u = unit_rows(rows)
    out = np.zeros(max_lag + 1)
    for lag in range(1, max_lag + 1):
        sel = valid[:-lag] & valid[lag:]
        if sel.sum() == 0:
            continue
        out[lag] = float((u[:-lag][sel] * u[lag:][sel]).sum(axis=1).mean())
    return out


def sliding_phase(values, valid, m, win=32, hop=8):
    """分段看最佳相位稳不稳：返回每段 (起始拍号, 最佳相位, z)。"""
    out = []
    for s in range(0, len(values) - win + 1, hop):
        sl = slice(s, s + win)
        idx = np.arange(s, s + win)
        means = np.array([values[sl][valid[sl] & (idx % m == ph)].mean()
                          if (valid[sl] & (idx % m == ph)).any() else 0.0 for ph in range(m)])
        best = int(np.argmax(means))
        others = np.delete(means, best)
        z = (means[best] - others.mean()) / (others.std() + 1e-9)
        out.append((s, best, float(z)))
    return out
