# 画图提示词

> 小克写，Astra 照着画；Codex 用不了时，Fumi 也可以把提示词整段复制到 ChatGPT 里画。
> 每条提示词 = 第 2 节的「通用风格」+ 这一条自己的内容。下面每条都已经拼好，直接整段复制就能用。
> 提示词用英文写，因为画图模型对英文的细节理解更准；每条前面有一句中文说明。
> 风格选定以后，选中的图放进 `art_ref/`，之后每条提示词都要带上这些参考图。

---

## 1. 风格说明卡（审图的标准）

样张阶段还没有参考图，先用这张文字卡当标准。A 版（小克用代码画）和 B 版（Astra 画）都按它来做，比较才公平。

- **光线**：午后的阳光从左上方的窗户斜照进来，是暖金色。阴影偏暖褐色，不用纯黑。
- **配色**：主色是茶褐、木色、杏黄、宣纸米白，点缀色是青绿（茶叶、瓷器）和少量朱红（灯笼、印章）。
- **线条**：深茶褐色的细描边，不用纯黑，粗细统一。
- **质感**：水彩晕染加纸张颗粒。不要像照片、不要 3D 渲染、不要动画片那种硬边阴影。
- **人物**：原创 Q 版，约 2.5 头身，脸圆，眼睛大而温和，表情一眼看得懂。
- **食物**：有高光和光泽，看起来好吃。**不画热气**，热气由游戏里的动画来做，才能动起来。
- **所有图都一样**：画面里不要任何文字；物件不在背景上投影子，阴影由游戏统一加。

**在手机上实际显示多大**（审图时按这个大小缩小来看）：

| 东西 | 在妈妈的 iPhone 15 Plus 横屏上 |
|---|---|
| 食物（出餐台、点单气泡里） | 约 56pt |
| 客人 | 约 150pt 高 |
| 背景 | 铺满整个屏幕，932×430pt（更宽的屏幕最宽到 2.8:1） |
| 按钮 | 至少 48pt 高 |

---

## 2. 通用风格（拼在每条提示词的最后）

```
STYLE: warm Chinese picture-book illustration in soft watercolor. Gentle watercolor washes with soft pigment blooms and a visible fine rice-paper grain. Thin, even outlines in dark tea-brown (#4A2E1C), never pure black. Lighting: warm golden afternoon sunlight coming from the upper left; shadows are warm brown, never grey or black. Palette: tea brown, warm honey wood, apricot yellow, rice-paper cream, with small accents of celadon / jade green and a little vermilion red. Cozy, nostalgic, gentle. NOT photorealistic, NOT a 3D render, no hard cel-shaded shadows, no glossy anime look. Absolutely no text, letters, numbers, calligraphy, seal characters, signature, watermark or frame anywhere in the image.
```

物件图（除了背景）再加上这一段：

```
OBJECT RULES: a single isolated subject, centered, with about 10% empty margin on every side; nothing cut off by the edges. A clean, closed dark tea-brown outline around the whole silhouette so it can be cut out cleanly. No cast shadow, no ground, no table surface, no steam or smoke. Background: transparent if possible; otherwise a perfectly flat solid magenta #FF00FF, with no gradient, no texture and no vignette.
```

---

## 3. 提示词

### B0 / B1-5　一笼小笼包

B0 是第一次试画，用来走通流程；画得好的话，也算 B1-5 的一个变体。
尺寸 1024×1024，透明背景。

```
A round bamboo steamer basket with its lid removed, seen from a three-quarter view slightly from above, holding six plump xiaolongbao soup dumplings. Each dumpling has fine, neat pleats spiraling to a small twist on top, and thin, glossy, slightly translucent skin with soft highlights, so they look juicy and delicious. The steamer's woven bamboo rim is warm golden-brown, and the dumplings sit on a pale napa-cabbage leaf liner. Clear, simple shapes that stay recognizable when shown very small (about 56 points on a phone).

OBJECT RULES: a single isolated subject, centered, with about 10% empty margin on every side; nothing cut off by the edges. A clean, closed dark tea-brown outline around the whole silhouette so it can be cut out cleanly. No cast shadow, no ground, no table surface, no steam or smoke. Background: transparent if possible; otherwise a perfectly flat solid magenta #FF00FF, with no gradient, no texture and no vignette.

STYLE: warm Chinese picture-book illustration in soft watercolor. Gentle watercolor washes with soft pigment blooms and a visible fine rice-paper grain. Thin, even outlines in dark tea-brown (#4A2E1C), never pure black. Lighting: warm golden afternoon sunlight coming from the upper left; shadows are warm brown, never grey or black. Palette: tea brown, warm honey wood, apricot yellow, rice-paper cream, with small accents of celadon / jade green and a little vermilion red. Cozy, nostalgic, gentle. NOT photorealistic, NOT a 3D render, no hard cel-shaded shadows, no glossy anime look. Absolutely no text, letters, numbers, calligraphy, seal characters, signature, watermark or frame anywhere in the image.
```

### B1-1　营业画面背景（空的茶馆店内）

镜头站在柜台后面（玩家的位置）往店里看：下半部分是柜台台面（工作台之后单独画，摆在上面），上半部分是客人入座的地方。
桌椅之后单独画，所以中间要留空。
尺寸用工具支持的最宽横向尺寸（例如 1536×1024），不透明。画面最后会裁成约 2.2:1，所以上下各约 15% 可能被裁掉，重要的东西放在中间。

```
Wide landscape interior of an old, cozy teahouse on a Jiangnan water-town street, completely empty of people, seen from behind the serving counter at the staff's eye level. The lower 45% of the image is the long, empty top surface of a plain warm-wood counter running across the full width in the foreground, with nothing on it. Beyond the counter is the customer area: a warm wooden plank floor with a wide open, uncluttered space across the middle (furniture will be added separately, so keep the middle empty and calm). Back wall of aged cream plaster with dark wooden posts and beams. On the upper left, carved wooden lattice windows let slanted beams of golden afternoon sunlight fall across the room. On the right, an open wooden doorway shows a glimpse of a stone-paved canal street with willow branches. Only a few quiet details near the left and right edges: a potted green plant, two unlit red paper lanterns hanging near the ceiling, a small wooden shelf with tea jars. The middle band stays low in detail and soft in contrast so characters and speech bubbles placed in front of it stay easy to read. The left and right edges are plain wall and floor so the picture can be extended sideways. Composition must still work when the top 15% and bottom 15% are cropped away.

STYLE: warm Chinese picture-book illustration in soft watercolor. Gentle watercolor washes with soft pigment blooms and a visible fine rice-paper grain. Thin, even outlines in dark tea-brown (#4A2E1C), never pure black. Lighting: warm golden afternoon sunlight coming from the upper left; shadows are warm brown, never grey or black. Palette: tea brown, warm honey wood, apricot yellow, rice-paper cream, with small accents of celadon / jade green and a little vermilion red. Cozy, nostalgic, gentle. NOT photorealistic, NOT a 3D render, no hard cel-shaded shadows, no glossy anime look. Absolutely no text, letters, numbers, calligraphy, seal characters, signature, watermark or frame anywhere in the image.
```

### B1-2　街坊奶奶（等待）

全身站姿，以后换表情都拿选中的这一张当参考，所以要像「人物设定图」一样清楚。
尺寸 1024×1536（竖），透明背景。

```
An original chibi character, about 2.5 heads tall: a kind elderly neighborhood grandma from a Jiangnan water town. Silver-grey hair in a neat low bun held by a jade-green hairpin, small round wire glasses, a round gentle face with soft rosy cheeks, big warm eyes and a small patient smile. She wears a traditional indigo-blue cotton jacket with a tiny white floral print and cloth frog buttons, dark grey loose trousers and black cloth shoes. Full body, standing, turned slightly toward the viewer in a three-quarter view, both hands lightly clasped in front of her waist, waiting patiently and pleasantly. Clear, readable silhouette and facial expression that stay recognizable when shown about 150 points tall on a phone. Character design sheet clarity, neutral standing pose, feet fully visible.

OBJECT RULES: a single isolated subject, centered, with about 10% empty margin on every side; nothing cut off by the edges. A clean, closed dark tea-brown outline around the whole silhouette so it can be cut out cleanly. No cast shadow, no ground, no table surface, no steam or smoke. Background: transparent if possible; otherwise a perfectly flat solid magenta #FF00FF, with no gradient, no texture and no vignette.

STYLE: warm Chinese picture-book illustration in soft watercolor. Gentle watercolor washes with soft pigment blooms and a visible fine rice-paper grain. Thin, even outlines in dark tea-brown (#4A2E1C), never pure black. Lighting: warm golden afternoon sunlight coming from the upper left; shadows are warm brown, never grey or black. Palette: tea brown, warm honey wood, apricot yellow, rice-paper cream, with small accents of celadon / jade green and a little vermilion red. Cozy, nostalgic, gentle. NOT photorealistic, NOT a 3D render, no hard cel-shaded shadows, no glossy anime look. Absolutely no text, letters, numbers, calligraphy, seal characters, signature, watermark or frame anywhere in the image.
```

### B1-3　街坊奶奶（开心）

带上参考图 `art_inbox/b1-2_grandma_wait_v2.png`（小克从 B1-2 里选中的那张），检查换了表情以后，脸、发型、衣服还能不能保持一样。
尺寸 1024×1536（竖），透明背景。

```
Use the attached reference image as the character model. Draw exactly the same character: the same kind chibi grandma with the same face shape, silver-grey hair and low bun, the same hairpin with its small jade-green ornament and red tassel, the same small round wire glasses, the same indigo-blue cotton jacket with the white floral print and dark frog buttons, the same dark baggy trousers and black cloth shoes, the same colors, line style and about 2.5-heads-tall proportions. Only her expression and pose change: she is happy and delighted after being served her tea, eyes closed in gentle smiling crescents behind her glasses, a big warm smile with her mouth slightly open, extra rosy cheeks, both hands brought together in front of her chest in a small, pleased clap. Full body, standing, the same three-quarter view as the reference, feet fully visible.

OBJECT RULES: a single isolated subject, centered, with about 10% empty margin on every side; nothing cut off by the edges. A clean, closed dark tea-brown outline around the whole silhouette so it can be cut out cleanly. No cast shadow, no ground, no table surface, no steam or smoke. Background: transparent if possible; otherwise a perfectly flat solid magenta #FF00FF, with no gradient, no texture and no vignette.

STYLE: warm Chinese picture-book illustration in soft watercolor. Gentle watercolor washes with soft pigment blooms and a visible fine rice-paper grain. Thin, even outlines in dark tea-brown (#4A2E1C), never pure black. Lighting: warm golden afternoon sunlight coming from the upper left; shadows are warm brown, never grey or black. Palette: tea brown, warm honey wood, apricot yellow, rice-paper cream, with small accents of celadon / jade green and a little vermilion red. Cozy, nostalgic, gentle. NOT photorealistic, NOT a 3D render, no hard cel-shaded shadows, no glossy anime look. Absolutely no text, letters, numbers, calligraphy, seal characters, signature, watermark or frame anywhere in the image.
```

### B1-4　绿茶

三种茶以后要用不同的杯子，黑白看也分得开：绿茶用玻璃杯，红茶用白瓷杯加杯托，菊花茶用盖碗。
尺寸 1024×1024，透明背景。

```
A tall, clear glass tumbler without a handle, filled with freshly brewed green tea: pale, clear yellow-green tea with whole green tea leaves standing upright and drifting in the water, a few leaves resting at the bottom. Soft bright highlights and reflections on the glass, a gentle refraction at the waterline, seen from a three-quarter view slightly from above. Clear, simple shape that stays recognizable when shown very small (about 56 points on a phone).

OBJECT RULES: a single isolated subject, centered, with about 10% empty margin on every side; nothing cut off by the edges. A clean, closed dark tea-brown outline around the whole silhouette so it can be cut out cleanly. No cast shadow, no ground, no table surface, no steam or smoke. Background: transparent if possible; otherwise a perfectly flat solid magenta #FF00FF, with no gradient, no texture and no vignette.

STYLE: warm Chinese picture-book illustration in soft watercolor. Gentle watercolor washes with soft pigment blooms and a visible fine rice-paper grain. Thin, even outlines in dark tea-brown (#4A2E1C), never pure black. Lighting: warm golden afternoon sunlight coming from the upper left; shadows are warm brown, never grey or black. Palette: tea brown, warm honey wood, apricot yellow, rice-paper cream, with small accents of celadon / jade green and a little vermilion red. Cozy, nostalgic, gentle. NOT photorealistic, NOT a 3D render, no hard cel-shaded shadows, no glossy anime look. Absolutely no text, letters, numbers, calligraphy, seal characters, signature, watermark or frame anywhere in the image.
```

### B1-6　桂花糕（淋了桂花蜜）

这是「点缀之后」的样子。之后还要一张没淋蜜的，用来区分做没做点缀。
尺寸 1024×1024，透明背景。

```
A small round white porcelain plate with a thin celadon-green rim, holding three diamond-shaped pieces of osmanthus cake: soft, slightly translucent ivory steamed rice cake with tiny golden osmanthus flowers set inside, drizzled with glossy amber osmanthus honey syrup that runs down the sides, with a few dried golden osmanthus flowers sprinkled on top. Seen from a three-quarter view slightly from above. Looks soft, sweet and delicious. Clear, simple shapes that stay recognizable when shown very small (about 56 points on a phone).

OBJECT RULES: a single isolated subject, centered, with about 10% empty margin on every side; nothing cut off by the edges. A clean, closed dark tea-brown outline around the whole silhouette so it can be cut out cleanly. No cast shadow, no ground, no table surface, no steam or smoke. Background: transparent if possible; otherwise a perfectly flat solid magenta #FF00FF, with no gradient, no texture and no vignette.

STYLE: warm Chinese picture-book illustration in soft watercolor. Gentle watercolor washes with soft pigment blooms and a visible fine rice-paper grain. Thin, even outlines in dark tea-brown (#4A2E1C), never pure black. Lighting: warm golden afternoon sunlight coming from the upper left; shadows are warm brown, never grey or black. Palette: tea brown, warm honey wood, apricot yellow, rice-paper cream, with small accents of celadon / jade green and a little vermilion red. Cozy, nostalgic, gentle. NOT photorealistic, NOT a 3D render, no hard cel-shaded shadows, no glossy anime look. Absolutely no text, letters, numbers, calligraphy, seal characters, signature, watermark or frame anywhere in the image.
```

### B1-7a　按钮底：木牌

字由游戏来写，所以中间要留一块平整的空白。正面平视，左右对称。
尺寸 1536×1024，透明背景。

```
A blank horizontal wooden shop-sign plaque used as a game button: a wide rectangle of warm honey-brown wood with gentle visible grain, softly rounded corners, and a slightly raised bevelled border frame in a darker tea-brown. The center is a smooth, even, slightly lighter wooden panel left completely blank for text to be placed on later. Seen straight on from the front, perfectly symmetric left to right, the plaque fills about 80% of the image width. Simple and clean so it reads well when small.

OBJECT RULES: a single isolated subject, centered, with about 10% empty margin on every side; nothing cut off by the edges. A clean, closed dark tea-brown outline around the whole silhouette so it can be cut out cleanly. No cast shadow, no ground, no table surface, no steam or smoke. Background: transparent if possible; otherwise a perfectly flat solid magenta #FF00FF, with no gradient, no texture and no vignette.

STYLE: warm Chinese picture-book illustration in soft watercolor. Gentle watercolor washes with soft pigment blooms and a visible fine rice-paper grain. Thin, even outlines in dark tea-brown (#4A2E1C), never pure black. Lighting: warm golden afternoon sunlight coming from the upper left; shadows are warm brown, never grey or black. Palette: tea brown, warm honey wood, apricot yellow, rice-paper cream, with small accents of celadon / jade green and a little vermilion red. Cozy, nostalgic, gentle. NOT photorealistic, NOT a 3D render, no hard cel-shaded shadows, no glossy anime look. Absolutely no text, letters, numbers, calligraphy, seal characters, signature, watermark or frame anywhere in the image.
```

### B1-7b　按钮底：纸签

尺寸 1024×1536（竖），透明背景。

```
A blank vertical paper tag used as a game button, like a hanging menu slip in an old teahouse: a tall rectangle of warm cream rice paper with soft, slightly deckled edges, a thin vermilion-red double border line inset from the edge, and a small round hole with a short loop of red string at the top. The paper is completely blank inside the border, left for text to be placed on later. Seen straight on from the front, perfectly symmetric left to right.

OBJECT RULES: a single isolated subject, centered, with about 10% empty margin on every side; nothing cut off by the edges. A clean, closed dark tea-brown outline around the whole silhouette so it can be cut out cleanly. No cast shadow, no ground, no table surface, no steam or smoke. Background: transparent if possible; otherwise a perfectly flat solid magenta #FF00FF, with no gradient, no texture and no vignette.

STYLE: warm Chinese picture-book illustration in soft watercolor. Gentle watercolor washes with soft pigment blooms and a visible fine rice-paper grain. Thin, even outlines in dark tea-brown (#4A2E1C), never pure black. Lighting: warm golden afternoon sunlight coming from the upper left; shadows are warm brown, never grey or black. Palette: tea brown, warm honey wood, apricot yellow, rice-paper cream, with small accents of celadon / jade green and a little vermilion red. Cozy, nostalgic, gentle. NOT photorealistic, NOT a 3D render, no hard cel-shaded shadows, no glossy anime look. Absolutely no text, letters, numbers, calligraphy, seal characters, signature, watermark or frame anywhere in the image.
```

### B1-7c　按钮底：印章

像盖在纸上的红印章，但里面**不要有字**（字由游戏来写）。
尺寸 1024×1024，透明背景。

```
A blank square seal-stamp shape used as a round game button: the impression of a traditional Chinese seal stamp in vermilion red ink, a square with slightly rounded corners, solid red with the subtle uneven texture and slightly rough edges of stamped ink, and a thin inner border line in paper-cream color inset from the edge. The center is plain solid red, completely empty, with no characters or symbols, left for text to be placed on later. Seen straight on from the front, perfectly symmetric.

OBJECT RULES: a single isolated subject, centered, with about 10% empty margin on every side; nothing cut off by the edges. A clean, closed dark tea-brown outline around the whole silhouette so it can be cut out cleanly. No cast shadow, no ground, no table surface, no steam or smoke. Background: transparent if possible; otherwise a perfectly flat solid magenta #FF00FF, with no gradient, no texture and no vignette.

STYLE: warm Chinese picture-book illustration in soft watercolor. Gentle watercolor washes with soft pigment blooms and a visible fine rice-paper grain. Thin, even outlines in dark tea-brown (#4A2E1C), never pure black. Lighting: warm golden afternoon sunlight coming from the upper left; shadows are warm brown, never grey or black. Palette: tea brown, warm honey wood, apricot yellow, rice-paper cream, with small accents of celadon / jade green and a little vermilion red. Cozy, nostalgic, gentle. NOT photorealistic, NOT a 3D render, no hard cel-shaded shadows, no glossy anime look. Absolutely no text, letters, numbers, calligraphy, seal characters, signature, watermark or frame anywhere in the image.
```
