# 音乐提示词（Suno）

> 小克写，Fumi 在 Suno 网站上生成。生成好的 MP3 放进 `audio_inbox/`，剪辑、做循环、调响度、压缩都由小克来做。

---

## 1. 先看条款：哪种套餐能用

小克在 2026-12-04 读了 Suno 官网的条款（https://suno.com/terms ，2026-08-10 修订，2026-09-03 生效）和价格页（https://suno.com/pricing ）。下面是要点，**不是法律意见**：

| 套餐 | 能不能用在我们的游戏里 | 原因 |
|---|---|---|
| 免费版 | **不能** | 条款写明免费版生成的歌只能用于「个人、非商业」用途；价格页写着免费版没有下载额度，也没有商用权。我们的游戏是公开放在网上的，超出了「个人」用途 |
| Pro（每月 10 美元；按年付是 96 美元/年） | **能** | 付费版生成的歌，Suno 把权利转给你，可以商用；每月可以下载 20 首。**订阅期间正常下载的歌，退订以后也可以一直用** |
| Premier（每月 30 美元；按年付 288 美元/年） | 能 | 同 Pro，每月 60 首下载 |

要注意的几件事：

1. **只用 Suno 网站上的「下载」按钮**下载。条款不允许录屏、录音或其他方式拿到的文件。
2. **免费版时生成的歌，升级以后也不算数**。要在 Pro 期间生成并下载。
3. 不要用 Suno 的「Remix（翻改别人的歌）」功能做我们的音乐，条款说 Remix 不能商用。
4. 提示词里不写真实的歌手名和歌名（下面的提示词都没有）。
5. 开通、付费、登录都由 Fumi 自己在网站上做。

---

## 2. 怎么生成（Fumi 做）

1. 在 Suno 网站点「Create」，打开「Custom（自定义）」模式。
2. 打开「Instrumental（纯音乐）」开关，歌词那一栏留空。
3. 把下面的「Style」整段复制到「Style of Music」那一栏；有「Exclude styles（排除）」那一栏的话，也把「Exclude」复制进去。
4. 「Title」填下面写的标题。
5. 点生成。每次会出两首，都听一听；喜欢的点「Download → MP3」下载。
6. 把下载的 MP3 放进项目文件夹里的 `audio_inbox/`，告诉小克是哪一首、哪里喜欢。

不用管长度：Suno 一般会生成两三分钟，小克会从里面剪出 60～90 秒、能无缝循环的一段。

---

## 3. 提示词

### M1　营业曲（试听先做这一首）

- Title：`午后茶馆·营业`
- Style：

```
instrumental Chinese folk, guzheng arpeggios, pipa, dizi bamboo flute melody, light woodblock and shaker, soft strings, pentatonic, warm cozy teahouse afternoon, cheerful and gentle, 100 BPM, steady groove, loopable
```

- Exclude：

```
vocals, choir, electric guitar, EDM, heavy drums, trap, dubstep
```

### M2　标题曲（选定方向以后再做）

- Title：`午后茶馆·标题`
- Style：

```
instrumental Chinese traditional, solo guzheng with soft piano and dizi bamboo flute, nostalgic and warm, water-town afternoon, pentatonic, slow 76 BPM, gentle, memorable melody
```

- Exclude：同 M1

### M3　商店和结算曲（选定方向以后再做）

- Title：`午后茶馆·小憩`
- Style：

```
instrumental Chinese lounge, pipa and guzheng duet, soft hand percussion, relaxed and happy, pentatonic, cozy, 90 BPM, light and airy
```

- Exclude：同 M1
