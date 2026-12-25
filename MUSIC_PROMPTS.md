# 音乐提示词（Suno）

> 小克写提示词，Fumi 在 Suno 网站上生成。下载的文件放进 `audio_inbox/`，剪辑、做循环、调响度、压缩都由小克来做。
> 2026-12-04：Fumi 听完 REAPER 版以后，决定先试 Suno。
> 2026-12-07：Fumi 开了 Pro，生成并下载了四首（营业 A、营业 B、标题、小憩）。小克已经剪好，放在样张页上等 Fumi 听；营业曲 A、B 轮流放。剪在哪里记在 `music_src/suno/edit_plan.json`，经过记在 CHANGELOG。下面第 2 节的两步已经走完。
> 2026-12-08：Fumi 听完，**音乐定用 Suno**（模型 v6，Pro 一直开着，以后做别的游戏也用）。营业曲 A、标题曲、商店和结算曲定了。营业曲 B 太热闹，要换：Fumi 手里还有一首候选，下载成 WAV 放进 `audio_inbox/`（文件名随意，比如 `清风茶馆·营业C.wav`，原来的 B 不用删），小克来剪。另外新剪了一版「营业曲 A 单独循环」放在样张页上，等 Fumi 听了再定用哪种放法。
> 2026-12-08 晚些时候：Fumi 新选的「营业 C」到了，小克剪成「A、C 轮流放」。
> 2026-12-11：Fumi 听完说「A、C 轮流放」没问题，现在这样正好。**营业曲定了：A、C 轮流放。** 到这里游戏要用的四首都定了（营业 A、营业 C、标题、小憩；B 和「A 单独循环」那一版不用了）。

---

## 1. 套餐和条款

小克在 2026-12-04 读了 Suno 的条款（https://suno.com/terms ，2026-08-10 修订，2026-09-03 生效）、价格页（https://suno.com/pricing ）和帮助页。下面是要点，**不是法律意见**：

| 套餐 | 用的模型 | 能不能用在我们的游戏里 | 别的 |
|---|---|---|---|
| 免费版 | v6-mini（免费的小模型） | **不能**：只能个人、非商业用途 | 每天 50 点，约 10 首（每点一次生成出 2 首），**只能在网站上听，不能下载** |
| Pro（每月 10 美元；按年付 96 美元/年） | **v6 和 v6-wild（最好的模型）** | **能**：有商用权 | 每月 2,500 点（约 500 首），每月能下载 20 首，**电脑网页上能下 WAV**（无损，做循环更干净），能拆分音轨，能剪辑和淡出 |
| Premier（每月 30 美元） | 同 Pro | 能 | 每月下载 60 首，多一个编曲工作室；我们用不上 |

价格页会按地区显示当地货币，小克的浏览器显示的是日元（Pro 每月 1,500 日元），大约就是 10 美元。

要注意的几件事：

1. **免费版时生成的歌，升级以后也不算数。** 免费试听时喜欢的那首，开了 Pro 以后要用同样的提示词**重新生成**，再从新生成的里面挑。重新生成的不会和原来一模一样，但风格会很接近。
2. **订阅期间正常下载的歌，退订以后也可以一直用。** 所以开一个月 Pro，把要的几首都生成、下载好，就可以退订。Pro 会自动续费，不想续的话记得在到期前取消。
3. **只用 Suno 网站上的「下载」按钮**下载。条款不允许录屏、录音或其他方式拿到的文件。
4. 不要用 Suno 的「Remix」类功能（翻唱、延长别人的歌等）来做我们的音乐，免得卷进别人的版权。我们只用「Create」从提示词直接生成。
5. 提示词里不写真实的歌手名和歌名（下面的提示词都没有）。
6. 注册、登录、开通、付费都由 Fumi 自己在网站上做，不要把密码或验证码发给小克。

---

## 2. 试 Suno 分两步

### 第一步：免费试听（不花钱）

先用免费版听听 Suno 做民乐是什么水平，再决定要不要花钱。

- 免费版用的是小模型，**开了 Pro 以后用的大模型一般会更好听**。所以免费版听着「还行」，Pro 多半更好；免费版听着就很别扭，那 Pro 也不一定能救回来。
- 免费版生成的歌只用来听，不放进游戏。

### 第二步：值得的话，开一个月 Pro，做正式的

- 用 v6 模型重新生成营业曲，挑最喜欢的 1～2 首下载 WAV，放进 `audio_inbox/`。
- 小克剪出 30 秒放到样张页上，和 REAPER 版、旧版放在一起，Fumi 在手机上对比着听，再决定音乐走哪条路。
- 定了走 Suno 的话，同一个月里把标题曲、商店曲也做了，再退订。

---

## 3. 怎么生成（Fumi 做）

> Suno 的界面经常改，按钮的名字可能和下面写的有一点不一样。找不到的话，截个图给小克看。

1. 在电脑上打开 https://suno.com ，自己登录（用 Google、微软账号或手机号都行）。网站问要不要 cookie 时，点「Deny all optional cookies（拒绝可选的）」就可以。
2. 点左边的「Create」，在上面切到「Custom（自定义）」模式。
3. 打开「Instrumental（纯音乐）」开关，歌词那一栏留空。
4. 把下面的「Style」整段复制到风格那一栏（Styles / Style of Music）。
5. 点「Advanced Options（高级选项）」，把「Exclude」整段复制到「Exclude（排除）」那一栏。其他滑块不用动。
6. 「Title（标题）」填下面写的标题。
7. 开了 Pro 以后：在生成按钮旁边选模型 **v6**。v6-wild 更放得开，想多听几种可以试试。免费版不用选。
8. 点「Create」。每次出 2 首，都听一听。
9. **（只有 Pro）** 喜欢的那首：点歌名旁边的「⋯」→「Download」→「WAV Audio」。只下 WAV 就够了，每下一首占一次每月 20 首的下载额度。
10. 把下载的文件放进项目文件夹里的 `audio_inbox/`，告诉小克是哪一首、喜欢它哪里，不喜欢的地方也说一下。

不用管长度：Suno 一般会生成两三分钟，小克会从里面剪出 60～90 秒、能无缝循环的一段。

---

## 4. 提示词

所有曲子的 Exclude 都用这一段：

```
vocals, choir, humming, electric guitar, synth, EDM, heavy drums, trap, dubstep
```

### M1　营业曲（先做这一首）

有两种风格，各试 2 次（免费版一天能点 5 次，够用）。

**M1-A　温暖版**（和小克编的营业曲最接近）

- Title：`清风茶馆·营业A`
- Style：

```
Chinese traditional instrumental, guzheng arpeggios, dizi bamboo flute lead melody, pipa plucks, soft strings, light woodblock and hand percussion, pentatonic, warm cozy teahouse afternoon, cheerful and gentle, 100 BPM, steady groove, consistent arrangement, game background music
```

**M1-B　轻快版**（更跳一点，琵琶多一点）

- Title：`清风茶馆·营业B`
- Style：

```
Chinese folk game music, playful pipa and guzheng duet, dizi bamboo flute countermelody, pizzicato strings, small hand drum and woodblock, pentatonic, bright and cozy, light-hearted water-town teahouse, 104 BPM, bouncy, steady tempo, background loop
```

### M2　标题曲（定了走 Suno 以后再做）

- Title：`清风茶馆·标题`
- Style：

```
Chinese traditional instrumental, solo guzheng with soft piano and dizi bamboo flute, nostalgic and warm, water-town afternoon, pentatonic, slow 76 BPM, gentle, memorable melody
```

### M3　商店和结算曲（定了走 Suno 以后再做）

- Title：`清风茶馆·小憩`
- Style：

```
Chinese lounge instrumental, pipa and guzheng duet, soft hand percussion, relaxed and happy, pentatonic, cozy, 90 BPM, light and airy, steady tempo
```

---

## 5. 第二章「河边茶亭」的三首（2026-12-24）

> 给 Fumi 复制用的网页：<https://fumi-39.github.io/afternoon-teahouse/samples/ch2/music/>（`trial-pages/music/index.html`）。改了这里的提示词，那一页也要改，测试会核对。

生成的办法和第 3 节一样：Custom → 打开 Instrumental → 贴 Style → Exclude 用第 4 节那一段 → 模型选 **v6** → Create。
每首点 **2 次**（出 4 首），挑最喜欢的 1 首下载 WAV，放进 `audio_inbox/`。拿不准就下两首，小克剪好以后并排给你听。

**怎么挑**：第一章你选的是安静、耐听的，「太热闹」的那首换掉了，这次也照这个口味。营业的两首要能一直循环着放，所以别挑忽快忽慢、中间突然停下来、或者结尾特别隆重的。

### M4　河边营业曲，早晨和白天放

- Title：`河边茶亭·营业A`
- 想要的感觉：晨雾刚散，竹笛在水面上飘，船慢慢划过来。比老店那首更清、更空一点。

```
Chinese traditional instrumental, dizi bamboo flute lead over flowing guzheng arpeggios, soft pipa plucks, light woodblock, gentle bass, pentatonic, riverside tea pavilion on a misty autumn morning, clear airy and calm, warm, 94 BPM, steady groove, consistent arrangement, game background music
```

### M5　河边营业曲，和 M4 轮流放

- Title：`河边茶亭·营业B`
- 想要的感觉：像坐在船上轻轻地晃，三弦和琵琶一问一答，有一点江南评弹的味道，但是不唱。

```
Jiangnan silk and bamboo instrumental, pipa and sanxian in gentle call and response, soft xiao flute, pizzicato strings, small hand drum, swaying rhythm like a slow rowing boat, pentatonic, cozy water-town, light-hearted but relaxed, 98 BPM, steady tempo, consistent arrangement, background loop
```

### M6　满河船灯（最后一天傍晚，还有结尾的剧情）

- Title：`河边茶亭·船灯`
- 想要的感觉：天慢慢黑下来，河上的灯一盏一盏亮了。有点舍不得，但心里是暖的。这一首要有一句好记的旋律。

```
Chinese cinematic folk instrumental, tender erhu and dizi melody with soft piano, guzheng, warm strings, lantern-lit river at dusk, nostalgic and heartwarming, pentatonic, memorable theme, 80 BPM, gentle build, steady tempo, no percussion solo
```

| 曲子 | 放在哪里 |
|---|---|
| 营业 A、营业 B | 第 1～7 天，两首轮流放（和老店的 A、C 一样） |
| 船灯 | 第 8 天傍晚，还有结尾剧情 |
| 标题、小憩 | 不用重做，第二章的地图和小铺接着用「小憩」 |
