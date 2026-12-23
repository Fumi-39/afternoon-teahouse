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

---

## 4. B2、B3：Fumi 选定全部用 B 版以后（2026-12-04）
从这里开始，每条提示词都带 `art_ref/` 里的参考图（见 STYLE.md 第 3 节），提示词里多了一段 REFERENCE。
成对的图（满杯和空杯、实心和空心星星）画在同一张里，保证两个一模一样，再由小克切开。

### B2-1　店堂（客人坐的地方，不画柜台）

B1-1 v3 很好看，但柜台太矮、画面不够宽。从这次起背景分两层：这一张只画店堂，柜台单独画（B2-2）。
比例约 3:1，不透明。参考图：`art_ref/bg_teahouse.png`。

```
An extremely wide panoramic image, about three times as wide as it is tall (3:1), of the interior of the same old, cozy Jiangnan water-town teahouse as in the attached reference image, completely empty of people, seen straight on at the eye level of someone standing behind a serving counter. Do NOT draw any counter: a counter is drawn separately and will cover the bottom 40% of this picture, so the lower part of the image is simply the warm wooden plank floor of the customer area continuing all the way down to the bottom edge. Back wall of aged cream plaster with dark wooden posts and a wooden beam along the top. Around 20-35% from the left, carved wooden lattice windows let slanted beams of golden afternoon sunlight fall across the room and the floor. Around 65-80% from the left, an open wooden doorway shows a stone-paved canal street with willow branches and a small arched stone bridge. Only a few quiet details: two red paper lanterns hanging from the beam, a small wooden shelf with celadon tea jars against the back wall, one potted green plant. The horizontal middle of the room stays open, calm and low in detail, because tables, chairs, customers and speech bubbles will be placed in front of it. The far left and far right 12% of the picture are plain wall and floor, because they are cropped away on narrower screens.

REFERENCE: Match the attached reference images exactly in art style: the same soft watercolor washes and rice-paper grain, the same thin dark tea-brown outline weight, the same warm upper-left afternoon light and the same palette. Use them for style only; do not copy their subjects unless asked.

STYLE: warm Chinese picture-book illustration in soft watercolor. Gentle watercolor washes with soft pigment blooms and a visible fine rice-paper grain. Thin, even outlines in dark tea-brown (#4A2E1C), never pure black. Lighting: warm golden afternoon sunlight coming from the upper left; shadows are warm brown, never grey or black. Palette: tea brown, warm honey wood, apricot yellow, rice-paper cream, with small accents of celadon / jade green and a little vermilion red. Cozy, nostalgic, gentle. NOT photorealistic, NOT a 3D render, no hard cel-shaded shadows, no glossy anime look. Absolutely no text, letters, numbers, calligraphy, seal characters, signature, watermark or frame anywhere in the image.
```

### B2-2　柜台（单独一层，工作台摆在上面）

一条横贯画面的木柜台。上沿是一条水平直线，方便干净地裁开；游戏里固定占屏幕下方约四成。
比例约 3:1，透明背景。参考图：`art_ref/bg_teahouse.png`、`art_ref/btn_wood.png`。

```
An extremely wide panoramic image, about three times as wide as it is tall (3:1), of one long, plain teahouse serving counter top made of warm honey-colored wood, seen from the staff's side and slightly from above, running across the entire width of the image and cut off by the left and right edges (it continues beyond the frame). The flat counter top fills the lower 75% of the image: wide, smooth wooden planks running left to right, with gentle visible grain and soft warm highlights from the upper-left sunlight, completely empty, with nothing on it. Its far (back) edge is one perfectly straight, perfectly horizontal line across the full width, at 25% from the top of the image, finished with a thin, slightly darker tea-brown wooden trim. Everything above that straight line is empty background. No objects, no people, no tools, no cups, no cloth.

REFERENCE: Match the attached reference images exactly in art style: the same soft watercolor washes and rice-paper grain, the same thin dark tea-brown outline weight, the same warm upper-left afternoon light and the same palette. Use them for style only; do not copy their subjects unless asked.

COUNTER RULES: the counter touches the left, right and bottom edges of the image; only the area above its straight back edge is background. No cast shadow, no steam or smoke. Background above the counter: transparent if possible; otherwise a perfectly flat solid magenta #FF00FF, with no gradient, no texture and no vignette.

STYLE: warm Chinese picture-book illustration in soft watercolor. Gentle watercolor washes with soft pigment blooms and a visible fine rice-paper grain. Thin, even outlines in dark tea-brown (#4A2E1C), never pure black. Lighting: warm golden afternoon sunlight coming from the upper left; shadows are warm brown, never grey or black. Palette: tea brown, warm honey wood, apricot yellow, rice-paper cream, with small accents of celadon / jade green and a little vermilion red. Cozy, nostalgic, gentle. NOT photorealistic, NOT a 3D render, no hard cel-shaded shadows, no glossy anime look. Absolutely no text, letters, numbers, calligraphy, seal characters, signature, watermark or frame anywhere in the image.
```

### B3-1　点单气泡

客人头上的点单气泡，里面放食物图标。中间要平整，方便按点单数量横向拉长。
透明背景。参考图：`art_ref/btn_paper.png`、`art_ref/green_tea.png`。

```
A blank speech bubble used as a game icon to show what a customer wants to order: a wide, softly rounded rectangle, about twice as wide as it is tall, made of warm cream rice paper, with a clean, even dark tea-brown outline of the same thickness all the way around and a faint warm watercolor tint along its inner edge. A small, rounded triangular tail sticks out from the bottom edge, near the left, pointing down toward the speaker. The inside is completely plain, smooth, evenly colored and empty (pictures of food are placed on it later), so the middle part can be stretched sideways without looking different. Seen flat and straight on, with no perspective.

REFERENCE: Match the attached reference images exactly in art style: the same soft watercolor washes and rice-paper grain, the same thin dark tea-brown outline weight, the same warm upper-left afternoon light and the same palette. Use them for style only; do not copy their subjects unless asked.

OBJECT RULES: a single isolated subject, centered, with about 10% empty margin on every side; nothing cut off by the edges. A clean, closed dark tea-brown outline around the whole silhouette so it can be cut out cleanly. No cast shadow, no ground, no table surface, no steam or smoke. Background: transparent if possible; otherwise a perfectly flat solid magenta #FF00FF, with no gradient, no texture and no vignette.

STYLE: warm Chinese picture-book illustration in soft watercolor. Gentle watercolor washes with soft pigment blooms and a visible fine rice-paper grain. Thin, even outlines in dark tea-brown (#4A2E1C), never pure black. Lighting: warm golden afternoon sunlight coming from the upper left; shadows are warm brown, never grey or black. Palette: tea brown, warm honey wood, apricot yellow, rice-paper cream, with small accents of celadon / jade green and a little vermilion red. Cozy, nostalgic, gentle. NOT photorealistic, NOT a 3D render, no hard cel-shaded shadows, no glossy anime look. Absolutely no text, letters, numbers, calligraphy, seal characters, signature, watermark or frame anywhere in the image.
```

### B3-2　耐心茶杯（满杯和空杯一对）

一张图里画一对：左边满杯、右边空杯，保证两个是同一只杯子。黑白看也要分得开（满杯里面深、空杯里面浅）。
透明背景。参考图：`art_ref/green_tea.png`、`art_ref/osmanthus_cake.png`。

```
Two identical small Chinese teacups without handles, side by side, used as game icons for a customer's patience: on the left, the cup is full, filled almost to the brim with warm amber tea; on the right, the exact same cup is completely empty, showing its pale porcelain inside. The cups are round, simple and sturdy, in celadon-green glazed porcelain, seen from a three-quarter view slightly from above, with a bold, simple silhouette and a clear dark tea-brown outline. They must stay clear and easy to tell apart, even in black and white, when shown very small (about 24 points on a phone): the full cup shows a large dark tea surface, the empty cup a light inside.

REFERENCE: Match the attached reference images exactly in art style: the same soft watercolor washes and rice-paper grain, the same thin dark tea-brown outline weight, the same warm upper-left afternoon light and the same palette. Use them for style only; do not copy their subjects unless asked.

PAIR RULES: exactly two separate subjects in one row, centered, the same size, with about 10% empty margin on every side and clear empty space between them; nothing cut off by the edges; each has its own clean, closed dark tea-brown outline. No cast shadow, no ground, no table surface, no saucer, no steam or smoke. Background: transparent if possible; otherwise a perfectly flat solid magenta #FF00FF, with no gradient, no texture and no vignette.

STYLE: warm Chinese picture-book illustration in soft watercolor. Gentle watercolor washes with soft pigment blooms and a visible fine rice-paper grain. Thin, even outlines in dark tea-brown (#4A2E1C), never pure black. Lighting: warm golden afternoon sunlight coming from the upper left; shadows are warm brown, never grey or black. Palette: tea brown, warm honey wood, apricot yellow, rice-paper cream, with small accents of celadon / jade green and a little vermilion red. Cozy, nostalgic, gentle. NOT photorealistic, NOT a 3D render, no hard cel-shaded shadows, no glossy anime look. Absolutely no text, letters, numbers, calligraphy, seal characters, signature, watermark or frame anywhere in the image.
```

### B3-3　金币

钱的图标，样子像一枚金色的铜钱（外圆内方），上面**不要字**。
透明背景。参考图：`art_ref/btn_wood.png`、`art_ref/green_tea.png`。

```
A single round gold coin used as a game icon for money, shaped like a traditional Chinese cash coin: a thick, round, warm golden coin with a square hole in the middle and a raised plain rim, seen from the front with a slight tilt, shiny with soft bright highlights. The coin surface is plain and smooth, with absolutely no characters, letters, numbers or symbols on it. Bold, simple silhouette that stays clear when shown very small (about 24 points on a phone).

REFERENCE: Match the attached reference images exactly in art style: the same soft watercolor washes and rice-paper grain, the same thin dark tea-brown outline weight, the same warm upper-left afternoon light and the same palette. Use them for style only; do not copy their subjects unless asked.

OBJECT RULES: a single isolated subject, centered, with about 10% empty margin on every side; nothing cut off by the edges. A clean, closed dark tea-brown outline around the whole silhouette so it can be cut out cleanly. No cast shadow, no ground, no table surface, no steam or smoke. Background: transparent if possible; otherwise a perfectly flat solid magenta #FF00FF, with no gradient, no texture and no vignette.

STYLE: warm Chinese picture-book illustration in soft watercolor. Gentle watercolor washes with soft pigment blooms and a visible fine rice-paper grain. Thin, even outlines in dark tea-brown (#4A2E1C), never pure black. Lighting: warm golden afternoon sunlight coming from the upper left; shadows are warm brown, never grey or black. Palette: tea brown, warm honey wood, apricot yellow, rice-paper cream, with small accents of celadon / jade green and a little vermilion red. Cozy, nostalgic, gentle. NOT photorealistic, NOT a 3D render, no hard cel-shaded shadows, no glossy anime look. Absolutely no text, letters, numbers, calligraphy, seal characters, signature, watermark or frame anywhere in the image.
```

### B3-4　星星（实心和空心一对）

每天的评分用。一张图里画一对：左边金色实心、右边空心，保证形状一样。
透明背景。参考图：`art_ref/btn_seal.png`、`art_ref/green_tea.png`。

```
Two identical plump five-pointed stars side by side, used as game icons for a day's rating: on the left, a filled star in warm glowing gold with soft highlights; on the right, the same star shape but empty, with only pale, faded cream paper color inside its outline. Softly rounded points, a bold and simple silhouette, clear even in black and white when shown very small (about 32 points on a phone).

REFERENCE: Match the attached reference images exactly in art style: the same soft watercolor washes and rice-paper grain, the same thin dark tea-brown outline weight, the same warm upper-left afternoon light and the same palette. Use them for style only; do not copy their subjects unless asked.

PAIR RULES: exactly two separate subjects in one row, centered, the same size, with about 10% empty margin on every side and clear empty space between them; nothing cut off by the edges; each has its own clean, closed dark tea-brown outline. No cast shadow, no ground, no table surface, no saucer, no steam or smoke. Background: transparent if possible; otherwise a perfectly flat solid magenta #FF00FF, with no gradient, no texture and no vignette.

STYLE: warm Chinese picture-book illustration in soft watercolor. Gentle watercolor washes with soft pigment blooms and a visible fine rice-paper grain. Thin, even outlines in dark tea-brown (#4A2E1C), never pure black. Lighting: warm golden afternoon sunlight coming from the upper left; shadows are warm brown, never grey or black. Palette: tea brown, warm honey wood, apricot yellow, rice-paper cream, with small accents of celadon / jade green and a little vermilion red. Cozy, nostalgic, gentle. NOT photorealistic, NOT a 3D render, no hard cel-shaded shadows, no glossy anime look. Absolutely no text, letters, numbers, calligraphy, seal characters, signature, watermark or frame anywhere in the image.
```

---

## 5. B4：加载画面（2026-12-08）

Fumi 想在进入标题画面之前有一个带进度条的加载画面，要和游戏的美术一致。
小克的设计：加载画面和以后的标题画面**共用同一张背景**（茶馆的门脸），加载完以后进度条退场、换上「开始」按钮，中间不用换画面。

### B4-1　茶馆门口（加载画面和标题画面的背景）

从街对面正对着茶馆的门脸看。门在正中间，门上有一块空白的木招牌（字由游戏来写）。
画面最下面三成只画安静的石板路，进度条和按钮放在这里；重要的东西都放在中间一半，两边裁掉也不影响。
比例约 3:1，不透明。参考图：`art_ref/bg_teahouse.png`。

```
An extremely wide panoramic image, about three times as wide as it is tall (3:1), showing the street front of the same old, cozy Jiangnan water-town teahouse as in the attached reference image, seen straight on from across a narrow stone-paved lane in warm golden afternoon light, with no people. The teahouse is a small one-storey building in the middle of the picture: aged cream plaster walls, dark wooden posts and beams, and a grey-tile roof with gently upturned eaves across the top. In the exact centre is its open double wooden door, through which the warm, softly lit interior can be glimpsed. Directly above the door hangs one wide horizontal wooden signboard whose face is completely plain, smooth dark wood: empty, with no carving, no characters and no marks of any kind. On each side of the door: a carved wooden lattice window, a round red paper lantern hanging from the eave, a potted green plant and a simple wooden bench. On the far left, slender bamboo and a willow tree with hanging branches; on the far right, the lane continues to a quiet canal with a small arched stone bridge and another willow. Sunlight comes from the upper left and throws soft, warm, slanted light and gentle leaf shadows across the wall and the pavement. The bottom 30% of the image is only calm, pale stone paving with very little detail and soft contrast, so that a progress bar and buttons placed over it stay easy to read; the top 15% is quiet roof tiles and soft sky. All important things (door, signboard, lanterns, windows) sit in the middle half of the width; the left and right quarters hold only trees, wall, lane and canal, so the picture still works when the sides are cropped away.

REFERENCE: Match the attached reference images exactly in art style: the same soft watercolor washes and rice-paper grain, the same thin dark tea-brown outline weight, the same warm upper-left afternoon light and the same palette. Use them for style only; do not copy their subjects unless asked.

STYLE: warm Chinese picture-book illustration in soft watercolor. Gentle watercolor washes with soft pigment blooms and a visible fine rice-paper grain. Thin, even outlines in dark tea-brown (#4A2E1C), never pure black. Lighting: warm golden afternoon sunlight coming from the upper left; shadows are warm brown, never grey or black. Palette: tea brown, warm honey wood, apricot yellow, rice-paper cream, with small accents of celadon / jade green and a little vermilion red. Cozy, nostalgic, gentle. NOT photorealistic, NOT a 3D render, no hard cel-shaded shadows, no glossy anime look. Absolutely no text, letters, numbers, calligraphy, seal characters, signature, watermark or frame anywhere in the image.
```

### B4-2　进度条（一段盛满茶的竹槽）

一根对半剖开的竹子，像一条细长的槽，里面盛满茶。只画「满」的样子：没加载到的那一段，由游戏把同一张图调暗来表示，这样两种状态一定对得上。
茶的颜色从左到右要一样，槽里不能有茶叶、气泡。
透明背景。参考图：`art_ref/green_tea.png`、`art_ref/btn_wood.png`。

```
A single long horizontal progress bar for a game, made from one thick bamboo stalk split in half lengthwise and laid flat like a narrow trough, seen straight on from the front and very slightly from above. It is about eight times as wide as it is tall, perfectly straight and perfectly level. The trough is filled to the brim, along its whole length, with clear warm amber-gold brewed tea, with one soft glossy highlight running along the surface. Both ends are closed by a rounded bamboo joint, and two or three thin bamboo joint rings are spaced evenly along the stalk. The bamboo rim is warm yellow-green with gentle watercolor shading. The tea surface has exactly the same color and brightness from the left end to the right end: no gradient from one side to the other, no bubbles, no tea leaves, no objects floating in it, so that any part of its length can be shown or hidden.

OBJECT RULES: a single isolated subject, centered, with about 10% empty margin on every side; nothing cut off by the edges. A clean, closed dark tea-brown outline around the whole silhouette so it can be cut out cleanly. No cast shadow, no ground, no table surface, no steam or smoke. Background: transparent if possible; otherwise a perfectly flat solid magenta #FF00FF, with no gradient, no texture and no vignette.

REFERENCE: Match the attached reference images exactly in art style: the same soft watercolor washes and rice-paper grain, the same thin dark tea-brown outline weight, the same warm upper-left afternoon light and the same palette. Use them for style only; do not copy their subjects unless asked.

STYLE: warm Chinese picture-book illustration in soft watercolor. Gentle watercolor washes with soft pigment blooms and a visible fine rice-paper grain. Thin, even outlines in dark tea-brown (#4A2E1C), never pure black. Lighting: warm golden afternoon sunlight coming from the upper left; shadows are warm brown, never grey or black. Palette: tea brown, warm honey wood, apricot yellow, rice-paper cream, with small accents of celadon / jade green and a little vermilion red. Cozy, nostalgic, gentle. NOT photorealistic, NOT a 3D render, no hard cel-shaded shadows, no glossy anime look. Absolutely no text, letters, numbers, calligraphy, seal characters, signature, watermark or frame anywhere in the image.
```
---

## 6. B5：门脸的窗户改成纸窗（2026-12-08）

Fumi 试过加载画面以后提的：三张门脸的窗户看起来像会反光的玻璃（窗格里映着黄绿色的柳叶），想改成纸窗，木头的窗格不变。
Fumi 同时选定用第三张门脸（`art_inbox/b4-1_bg_front_v3.png`）做背景，所以只改这一张。

### B5-1　第三张门脸：两扇窗改成纸窗

这是一次「改图」，不是重画：把原图交给画图工具，只改两扇窗里窗格后面的那一层，其余全部保持原样。
参考图（也是要改的原图）：`art_inbox/b4-1_bg_front_v3.png`。

```
Edit the attached image. This is a small, local edit: keep the whole picture exactly as it is and change only one thing.

WHAT TO CHANGE: the two wooden lattice windows on the front wall, one on each side of the door. At the moment the panes behind the wooden lattice look like shiny reflective glass, with yellow-green reflections of willow leaves in them. Replace that glassy surface with traditional Chinese paper windows: plain rice paper (xuan paper) pasted flat behind the lattice. The paper is opaque and completely matte, a soft warm off-white / pale cream (around #F4E9CF), with a very faint paper-fibre texture and gentle watercolor tone variation, slightly warmer and brighter where the afternoon sun from the upper left falls on it and slightly cooler in the shade of the eave. No reflections, no shine, no glass, no green, no leaves or scenery visible in or through the panes; nothing can be seen through the paper.

WHAT MUST STAY EXACTLY THE SAME: every piece of the wooden lattice in those two windows (the outer frames, the vertical and horizontal bars, the small squares and the four-lobed flower shapes) keeps exactly the same shape, position, thickness, outline and wood color as in the attached image. Everything else in the picture is unchanged, in the same place and at the same size: the roof and eaves, the plaster walls and their leaf shadows, the red lanterns, the blank wooden signboard (it stays completely empty), the open double door and the room seen through it, the shelf of jars, the benches, the potted plants, the bamboo and willows, the bridge and canal, the stone paving, the sky, the light and all the colors. Do not add, remove, move or redraw anything else. Keep the same composition, the same framing and the same very wide 3:1 aspect ratio; do not crop.

STYLE: warm Chinese picture-book illustration in soft watercolor. Gentle watercolor washes with soft pigment blooms and a visible fine rice-paper grain. Thin, even outlines in dark tea-brown (#4A2E1C), never pure black. Lighting: warm golden afternoon sunlight coming from the upper left; shadows are warm brown, never grey or black. Palette: tea brown, warm honey wood, apricot yellow, rice-paper cream, with small accents of celadon / jade green and a little vermilion red. Cozy, nostalgic, gentle. NOT photorealistic, NOT a 3D render, no hard cel-shaded shadows, no glossy anime look. Absolutely no text, letters, numbers, calligraphy, seal characters, signature, watermark or frame anywhere in the image.
```

---

## 7. B6：招牌上的毛笔字（2026-12-08）

Fumi 试过加载画面以后提的：招牌上「清风茶馆」四个字显示得没问题，但字体太「电子」，想要更有中国味的字（参考：黑底金字的老茶馆招牌、刻字的木匾）；另外 iPhone 上显示出来的是普通的黑体，和电脑上不一样。
小克的做法：这四个字不再由网页用字体来写，改成**一张图**，直接画在招牌上，这样每台手机上看到的都一模一样。
请 Astra 用毛笔字写这四个字，白底黑字（只当作字形用）；颜色、刻字的效果、放到招牌上由小克来做。

这是全项目唯一一处「画面里要有字」的图，所以不带通用风格那一段（那一段规定不许有字），也不带参考图。
三种字体各写 2 张，一共 6 张，由 Fumi 挑。**字写错一笔就不能用**，小克和 Gemini 都要逐字核对。

三条提示词只有 SCRIPT STYLE 一段不同，其余完全一样。

### B6-1　楷书（端正、厚实）

```
A clean piece of Chinese brush calligraphy for a shop signboard. Exactly four simplified Chinese characters, written once, in one horizontal row, read from left to right:

清风茶馆

The four characters, in order: (1) 清: the three-dot water radical 氵 on the left and 青 on the right. (2) 风: the simplified form, an outer frame shaped like 几 with a small crossed 㐅 inside; NOT the traditional 風. (3) 茶: the grass radical 艹 on top, a wide 人 roof in the middle, and under it one short horizontal stroke, one vertical stroke with a small hook, and one small dot on each side. (4) 馆: the simplified food radical 饣 on the left and 官 on the right; NOT the traditional 館.

SCRIPT STYLE: bold regular script (楷书, kaishu) in the manner of a traditional Chinese shop plaque: thick, full, steady brush strokes with rounded strength, upright and dignified, slightly plump, every stroke separate and clear, very easy to read at a glance.

LAYOUT: the four characters are the same size and evenly spaced, with their centres on one level horizontal line. Together they fill about 80% of the width and about 60% of the height of a wide 4:1 canvas, with clean empty margin on all four sides. Nothing is cut off by the edges.

RENDERING: solid pure black ink (#000000) on a perfectly flat, pure white background (#FFFFFF). Crisp, clean stroke edges with natural brush shapes (pressed starts, tapered ends), but no splashes, no ink drops, no dry-brush speckle and no grey wash. No paper texture, no shadow, no gradient, no border, no frame, no wooden board, no red seal, no signature, no small characters, no pinyin, no English, no other marks of any kind: only the four black characters on white.

ACCURACY: every stroke of every character must be correct, standard and complete, exactly as a native Chinese reader would write these four simplified characters. Do not invent, merge, add or drop strokes. Do not use traditional or variant forms.
```

### B6-2　行楷（有笔势、亲切）

和 B6-1 一样，只把 SCRIPT STYLE 一段换成：

```
SCRIPT STYLE: flowing semi-cursive regular script (行楷, xingkai), like a hand-written teahouse signboard: confident, lively brush strokes with a little linking movement between the strokes inside each character and a clear contrast of thick and thin, warm and friendly; but each character stays clearly legible to an ordinary reader, with no strokes left out, and the four characters are not joined to each other.
```

### B6-3　隶书（古朴、扁宽）

和 B6-1 一样，只把 SCRIPT STYLE 一段换成：

```
SCRIPT STYLE: clerical script (隶书, lishu), like the name plaque of an old teahouse: wide, slightly flattened characters, strong level horizontal strokes with the classic flared "silkworm head and wild-goose tail" endings, calm, antique and steady, every character clearly legible to an ordinary reader.
```

---

## 8. C6：第 1 天要用的图（2026-12-11，里程碑 ④）

第 1 天的营业画面要用的东西：茶台上的茶罐、水壶、茶盘，出餐托盘，小木桶，红茶和菊花茶（各要「只放了茶叶」和「泡好了」两种），绿茶的「只放了茶叶」，客人坐的茶桌，上班小哥，奶奶缺的三种动作，还有教学的手指、对话用的纸、热气、花瓣和光点、标题字。

**每条提示词怎么拼**（和前面几节一样，只是为了不重复，公共的几段只在这里写一次）：
`内容段` + `REFERENCE 段` + `RULES 段` + `STYLE 段`，中间空一行。
- `REFERENCE 段`：见本节下面的「通用 REFERENCE」；人物换动作的几条用各自写的「同一个人物」那一段代替。
- `RULES 段`：写着 OBJECT 的用第 2 节的 `OBJECT RULES`；写着 PAIR 的用第 4 节 B3-2 的 `PAIR RULES`；写着 TRIO 的用下面的 `TRIO RULES`；写着 STRETCH 的用下面的 `STRETCH RULES`。
- `STYLE 段`：第 2 节的 `STYLE`，一字不改。
- 标题字（C6c-5）照 B6 的写法，不带 REFERENCE、RULES、STYLE。

通用 REFERENCE（和 STYLE.md 第 3 节一样）：
```
REFERENCE: Match the attached reference images exactly in art style: the same soft watercolor washes and rice-paper grain, the same thin dark tea-brown outline weight, the same warm upper-left afternoon light and the same palette. Use them for style only; do not copy their subjects unless asked.
```

TRIO RULES（一张图里画三个）：
```
TRIO RULES: exactly three separate subjects in one row, centered, the same height, with about 10% empty margin on every side and clear empty space between them; nothing cut off by the edges; each has its own clean, closed dark tea-brown outline. No cast shadow, no ground, no table surface, no steam or smoke. Background: transparent if possible; otherwise a perfectly flat solid magenta #FF00FF, with no gradient, no texture and no vignette.
```

STRETCH RULES（游戏里会把中间一段横向拉长，所以中间要平整一样）：
```
STRETCH RULES: a single isolated subject, centered, with about 10% empty margin on every side; nothing cut off by the edges; a clean, closed dark tea-brown outline around the whole silhouette. Perfectly symmetric left to right. Everything between the two short ends is plain and uniform along its length (no ornaments, knots, stains or changes in the middle), so the game can stretch the middle part sideways without it looking different. No cast shadow, no ground, no steam or smoke. Background: transparent if possible; otherwise a perfectly flat solid magenta #FF00FF, with no gradient, no texture and no vignette.
```

在手机上的大小（审图时按这个缩小看）：茶罐约 60pt 高；水壶约 75pt 宽；茶盘约 150pt 宽；出餐托盘拉长后约 220pt 宽；木桶约 60pt；杯子和食物一样约 56pt；茶桌约 130pt 宽；人物约 150pt 高；手指约 48pt；热气约 40pt 高；花瓣、光点约 16～24pt。

### C6a-1　三个茶罐（一张图里一排三个）
左边绿茶、中间红茶、右边菊花茶。玩家点茶罐选茶，三个要**靠形状也分得开**（黑白看也认得出），不只靠颜色。
透明背景，TRIO。参考图：`art_ref/bg_teahouse.png`、`art_ref/green_tea.png`。
```
Three small lidded tea canisters standing side by side in one row, used as game buttons for choosing which tea to brew. Each one must be recognizable by its shape as well as its color: on the left, a tall straight cylindrical celadon-green porcelain tea caddy with a flat round lid and a simple painted tea-leaf sprig on its side (for green tea); in the middle, a squat, round, dark reddish-brown unglazed purple-clay (zisha) jar with a small domed lid and a round knob (for black tea); on the right, a plump rounded apricot-yellow glazed porcelain jar whose lid is shaped like a chrysanthemum flower, with a painted golden chrysanthemum on its side (for chrysanthemum tea). All three are closed, the same height, seen from a three-quarter view slightly from above. Bold, simple silhouettes that stay clearly different from each other when shown about 60 points tall on a phone.
```

### C6a-2　水壶
放在茶盘左边，壶嘴朝右（往茶盘里倒水）。游戏里点它，它会抬起来、往右倾斜倒水。
透明背景，OBJECT。参考图：`art_ref/bg_teahouse.png`、`art_ref/green_tea.png`。
```
A traditional Chinese copper tea kettle for pouring hot water: a round, slightly squat body of warm burnished copper with soft golden highlights, a long, slender, gracefully curved spout pointing up and to the RIGHT, a high arched handle over the top wrapped with dark rattan, and a small round lid with a knob. Seen from the side in a gentle three-quarter view, standing upright, with the spout clearly on the right side of the picture. Bold, simple silhouette that stays recognizable when shown about 75 points wide on a phone.
```

### C6a-3　茶盘（泡茶的地方，可以横向拉长）
泡好的杯子放在上面。一开始放 2 杯，以后升级放 3 杯，所以中间要能拉长。
透明背景，STRETCH。参考图：`art_ref/bg_teahouse.png`、`art_ref/btn_wood.png`。比例约 3:1。
```
A long, low rectangular wooden gongfu tea tray, about three times as wide as it is deep, made of dark honey-brown wood with gentle grain, seen from the front and slightly from above so its flat top is clearly visible. A low raised rim runs all around it, and the flat top is made of narrow slats running LEFT TO RIGHT (parallel to the long sides) with thin drainage gaps between them. Completely empty: no cups, no teapot, no cloth, no tools. Calm and simple so cups placed on it stay easy to see.
```

### C6a-4　出餐托盘（做好的东西放这里，可以横向拉长）
第 1 天放 3 样，以后升级多一格，所以中间要能拉长。和茶盘要一眼分得开：颜色是朱红漆，形状是带两个把手的托盘。
透明背景，STRETCH。参考图：`art_ref/btn_wood.png`、`art_ref/btn_seal.png`。比例约 4:1。
```
A long, narrow rectangular serving tray of warm vermilion-red lacquered wood, about four times as wide as it is deep, with a low raised rim of darker red-brown wood and one small carved cloud-scroll handle at each short end. Seen from the front and slightly from above so the flat inside of the tray is clearly visible. The inside is a smooth, plain, evenly colored lacquer surface, completely empty. Glossy soft highlights from the upper left.
```

### C6a-5　小木桶（倒掉做错的东西）
透明背景，OBJECT。参考图：`art_ref/bg_teahouse.png`、`art_ref/btn_wood.png`。
```
A small round wooden bucket used for throwing away spoiled tea: vertical warm-brown wooden staves held together by two bands of braided bamboo, slightly wider at the top than at the bottom, with a little dark used tea water and a few wet tea leaves visible inside. Seen from a three-quarter view slightly from above, so the open top is clearly visible. Bold, simple silhouette, recognizable when shown about 60 points tall on a phone.
```

### C6a-6　红茶（一对：左边只放了茶叶，右边泡好了）
两个要是**同一只杯子**：游戏里泡茶时从左边那张慢慢变成右边那张。三种茶的杯子形状都不一样：绿茶玻璃杯、红茶带把的白瓷杯加杯托、菊花茶盖碗。
透明背景，PAIR。参考图：`art_ref/green_tea.png`、`art_ref/osmanthus_cake.png`。
```
Two identical white porcelain teacups, each with one small loop handle on the right and standing on a matching round white saucer with a thin celadon-green rim, side by side: on the left, the cup holds only a small pinch of dry, dark, twisted black-tea leaves at the bottom and no water at all; on the right, the exact same cup is filled almost to the brim with clear, deep ruby-red brewed black tea, with a soft bright highlight on the tea surface. Seen from a three-quarter view slightly from above, so the inside of the cups is visible. Clear, simple shapes that stay recognizable when shown about 56 points on a phone.
```

### C6a-7　菊花茶（一对：左边只放了干菊花，右边泡好了）
同上，两个要是同一只盖碗。盖子斜靠在托上，好让人看见碗里。
透明背景，PAIR。参考图：`art_ref/green_tea.png`、`art_ref/osmanthus_cake.png`。
```
Two identical lidded porcelain gaiwan tea bowls side by side, each a wide cream-white porcelain bowl with a hand-painted golden-yellow chrysanthemum, standing on its own small matching saucer, with its lid resting tilted against the bowl on the saucer so the inside of the bowl is clearly visible: on the left, the bowl holds only three small dried golden chrysanthemum flowers and no water at all; on the right, the exact same bowl is filled with clear pale golden tea with one large, whole, open yellow chrysanthemum blossom floating on the surface. Seen from a three-quarter view slightly from above. Clear, simple shapes that stay recognizable when shown about 56 points on a phone.
```

### C6a-8　绿茶「只放了茶叶」（改图）
这是一次**改图**：把选定的绿茶（`art_inbox/b1-4_green_tea_v3.png`）交给画图工具当「要改的图」，只把茶水去掉、留一撮干茶叶。杯子要和原图一模一样（游戏里两张会叠在一起慢慢变）。
透明背景。参考图（也是要改的原图）：`art_inbox/b1-4_green_tea_v3.png`。这一条不用 REFERENCE 段，内容段后面接 OBJECT 和 STYLE。
```
Edit the attached image. Keep the glass tumbler exactly the same: the same shape, size, position, outline, highlights and colors, and the same framing and margins. Change only what is inside it: remove all of the tea water and all of the upright floating tea leaves, so the glass is empty and clear, with only a small pinch of dry, curled, dark-green tea leaves resting on the bottom of the glass. Nothing else changes.
```

### C6a-9　茶桌（客人坐在桌子后面）
客人坐在桌子后面，桌子挡住腿，所以只要桌子正面。桌面要和客人的腰差不多高。
透明背景，OBJECT。参考图：`art_ref/bg_teahouse.png`、`art_ref/btn_wood.png`。比例约 2:1（横）。
```
A small square traditional Chinese wooden tea table for one or two guests, in dark honey-brown wood with gentle grain, seen straight from the front at the eye level of a seated guest, so only a thin sliver of the flat tabletop is visible and the front apron and the four sturdy legs are clearly seen. A simple carved apron under the tabletop. The tabletop is completely empty. About twice as wide as it is tall. Calm and simple, so a customer sitting behind it stays the focus.
```

### C6b-1　上班小哥（标准形象）
新人物，先定一张标准形象，以后的表情和动作都带着它画。风格和头身比要和奶奶一样，但**不要画成奶奶**。
透明背景，OBJECT。参考图：`art_ref/grandma_wait.png`、`art_ref/grandma_happy.png`（只当画风和头身比的参考）。
REFERENCE 段用这一段代替通用的：
```
REFERENCE: The attached images show another character from the same game. Match them exactly in art style and proportions: the same chibi body proportions of about 2.5 heads tall, the same face style with big gentle eyes and rosy cheeks, the same soft watercolor washes and rice-paper grain, the same thin dark tea-brown outline weight, the same warm upper-left afternoon light and the same palette. Do NOT copy the grandma herself; draw a completely different person.
```
```
An original chibi character, about 2.5 heads tall: a friendly young office worker in his twenties from a Jiangnan water town, dropping into the teahouse on his way to work. Neat short black hair with a slightly tousled fringe, a round face with big bright eyes, thick friendly eyebrows and a small, eager smile. He wears a light sky-blue shirt with the sleeves rolled up to the elbows, a loosened dark-teal tie, slim charcoal-grey trousers and brown leather shoes; a simple brown leather wristwatch on his left wrist; a khaki canvas messenger bag on a strap across his chest, resting at his hip. Full body, standing, turned slightly toward the viewer in a three-quarter view facing the right side of the picture (the same angle as the reference), one hand holding the bag strap, waiting in a lively, slightly hurried way. Clear, readable silhouette and facial expression that stay recognizable when shown about 150 points tall on a phone. Character design sheet clarity, neutral standing pose, feet fully visible.
```

### C6b-2～4　街坊奶奶：走路、不耐烦、生气走了
带上奶奶的标准形象当人物参考（换表情能保持同一个人，B1b 已经验证过）。朝向和参考图一样（身体朝画面右边），游戏里往左走时会左右翻转。
透明背景，OBJECT。参考图：`art_inbox/b1-2_grandma_wait_v2.png`（人物标准形象）、`art_ref/grandma_happy.png`。
三条共用的「同一个人物」段（代替通用 REFERENCE）：
```
Use the attached reference images as the character model. Draw exactly the same character: the same kind chibi grandma with the same face shape, silver-grey hair and low bun, the same hairpin with its small jade-green ornament and red tassel, the same small round wire glasses, the same indigo-blue cotton jacket with the white floral print and dark frog buttons, the same dark baggy trousers and black cloth shoes, the same colors, line style and about 2.5-heads-tall proportions.
```
C6b-2 走路（进门）：
```
Only her pose and expression change: she is walking in at a slow, easy pace, caught mid-step with her front foot forward and the back heel lifted, arms swinging gently, a calm, pleasant smile. Full body, the same three-quarter view as the reference, facing and walking toward the right side of the picture, feet fully visible.
```
C6b-3 等久了（不耐烦）：
```
Only her pose and expression change: she has been waiting a long time and is getting a little impatient and worried: eyebrows raised and drawn together, a small wavy frown, leaning forward slightly and craning her neck as if looking toward the counter, one hand resting on her cheek. Still gentle and kind, not angry. Full body, standing, the same three-quarter view as the reference, feet fully visible.
```
C6b-4 生气走了（只在普通模式出现；奶奶生气也是温和的，带一点失望）：
```
Only her pose and expression change: she is disappointed and a little sulky because she waited too long, and is about to leave: eyebrows lowered, lips pressed into a small pout, cheeks slightly puffed, turning her shoulder away, one hand lifted in a small "never mind" wave. Clearly unhappy but still gentle, not furious. Full body, standing, the same three-quarter view as the reference, feet fully visible.
```

### C6c-1　纸（对话框、开门的目标、结算单、暂停菜单，四边都能拉长）
透明背景，STRETCH（这张上下也会拉长）。参考图：`art_ref/btn_paper.png`、`art_ref/btn_wood.png`。比例约 2:1。
```
A blank, wide rectangular sheet of warm cream rice paper used as a game dialog panel, about twice as wide as it is tall, with softly rounded corners and gently deckled edges, a thin vermilion-red double border line inset a little from the edge on all four sides, and a very faint warm watercolor tint toward the edges. Inside the border the paper is completely plain, smooth and evenly colored, with no pattern at all (text is placed on it later), so its middle can be stretched both sideways and up and down without looking different. Seen flat and straight on, with no perspective and no curl.
```

### C6c-2　教学的手指
指着要点的东西。透明背景，OBJECT。参考图：`art_ref/grandma_happy.png`、`art_ref/btn_paper.png`。
```
A friendly cartoon hand used as a tutorial pointer in a game: a soft, plump, warm peach-skinned hand coming out of a short cream rice-paper-colored sleeve cuff, with the index finger pointing straight DOWN and the other fingers loosely curled, seen from the back of the hand. Bold, simple, rounded silhouette with a clear dark tea-brown outline, very readable when shown about 48 points on a phone.
```

### C6c-3　热气（一缕）
游戏里让它往上飘、慢慢变淡。透明背景（画不了透明就用品红底，热气本身是白的、半透明的）。OBJECT。参考图：`art_ref/green_tea.png`。
```
A single soft wisp of rising steam used as a small animated game effect: one tall, narrow, gentle S-shaped curl of translucent white vapor, thicker and brighter at the bottom and fading to nothing at the top, with softly feathered watercolor edges and a faint warm cream tint. Nothing else in the picture. About three times as tall as it is wide.
```
OBJECT RULES 里「No steam or smoke」这一句这条不要用：把 OBJECT RULES 的第二句改成 `A soft, feathered edge instead of an outline.`，第三句去掉 `no steam or smoke`。

### C6c-4　花瓣和光点（一对）
连击、开心时飘出来。透明背景，PAIR。参考图：`art_ref/btn_seal.png`、`art_ref/green_tea.png`。
```
Two separate small game effect sprites side by side: on the left, a single soft pink peach-blossom petal, rounded with a tiny notch at its tip and a gentle darker pink at its base; on the right, a small four-pointed golden sparkle (a twinkling glint of light) with a soft warm glow around its center. Simple, bright and clear when shown very small (about 16 to 24 points on a phone).
```

### C6c-5　标题字「午后茶馆」（照 B6 的写法）
标题画面上的游戏名。Fumi 选的招牌字是行楷（B6-2 第 1 张），标题字也用行楷，风格一致。
白底黑字，不透明，不带 REFERENCE、RULES、STYLE，不带参考图。写 3 张。
```
A clean piece of Chinese brush calligraphy for a game title. Exactly four simplified Chinese characters, written once, in one horizontal row, read from left to right:

午后茶馆

The four characters, in order: (1) 午: a short falling stroke 丿 at the top left, then a short horizontal stroke and a longer horizontal stroke, and one vertical stroke through the middle that starts at the first horizontal stroke and does NOT poke out above it (this is 午, NOT 牛). (2) 后: the simplified character: a slanted 丿-and-一 frame like 厂 on the upper left with a short horizontal inside, and 口 at the lower right; NOT the traditional 後. (3) 茶: the grass radical 艹 on top, a wide 人 roof in the middle, and under it one short horizontal stroke, one vertical stroke with a small hook, and one small dot on each side; only ONE horizontal stroke under the roof (NOT 荼). (4) 馆: the simplified food radical 饣 on the left and 官 on the right; NOT the traditional 館.

SCRIPT STYLE: flowing semi-cursive regular script (行楷, xingkai), like a hand-written teahouse signboard: confident, lively brush strokes with a little linking movement between the strokes inside each character and a clear contrast of thick and thin, warm and friendly; but each character stays clearly legible to an ordinary reader, with no strokes left out, and the four characters are not joined to each other.

LAYOUT: the four characters are the same size and evenly spaced, with their centres on one level horizontal line. Together they fill about 80% of the width and about 60% of the height of a wide 4:1 canvas, with clean empty margin on all four sides. Nothing is cut off by the edges.

RENDERING: solid pure black ink (#000000) on a perfectly flat, pure white background (#FFFFFF). Crisp, clean stroke edges with natural brush shapes (pressed starts, tapered ends), but no splashes, no ink drops, no dry-brush speckle and no grey wash. No paper texture, no shadow, no gradient, no border, no frame, no wooden board, no red seal, no signature, no small characters, no pinyin, no English, no other marks of any kind: only the four black characters on white.

ACCURACY: every stroke of every character must be correct, standard and complete, exactly as a native Chinese reader would write these four simplified characters. Do not invent, merge, add or drop strokes. Do not use traditional or variant forms.
```
### C6b2-1～4　上班小哥：走路、开心、不耐烦、生气走了
小克先挑了标准形象 C6b-1 的 v3（看手表的那张，一眼就是赶时间的上班族）；Fumi 想换别的，这四张重画。
带上他的标准形象当人物参考。朝向和标准形象一样，游戏里往左走时会左右翻转。
透明背景，OBJECT。参考图：`art_inbox/c6b-1_worker_wait_v3.png`（人物标准形象）、`art_ref/grandma_happy.png`（只当画风参考）。
四条共用的「同一个人物」段（代替通用 REFERENCE）：
```
Use the first attached reference image as the character model. Draw exactly the same character: the same friendly young office worker with the same round face, big bright eyes, thick eyebrows and tousled dark-brown short hair, the same light sky-blue shirt with the sleeves rolled up, the same loosened dark-teal tie, the same brown belt and charcoal-grey trousers, the same brown leather shoes, the same brown leather wristwatch on his wrist and the same khaki canvas messenger bag on a strap across his chest, the same colors, line style and chibi proportions. The second reference image is another character from the same game and is for art style only.
```
C6b2-1 走路（进门）：
```
Only his pose and expression change: he is walking in briskly, caught mid-stride with his front foot forward and the back heel lifted, one hand holding the bag strap and the other arm swinging, a bright, friendly smile. Full body, the same three-quarter view as the reference, facing and walking toward the right side of the picture, feet fully visible.
```
C6b2-2 开心（茶端到面前）：
```
Only his pose and expression change: he is delighted with his tea: eyes closed in a big happy smile, one hand raised in a cheerful thumbs-up, the other hand on the bag strap, shoulders lifted with joy. Full body, standing, the same three-quarter view as the reference, feet fully visible.
```
C6b2-3 等久了（不耐烦）：
```
Only his pose and expression change: he has waited a bit too long and is getting impatient but stays polite: eyebrows drawn together, a small tight-lipped frown, glancing down at the wristwatch on his raised wrist, the other hand tapping the bag strap. Still friendly, not angry. Full body, standing, the same three-quarter view as the reference, feet fully visible.
```
C6b2-4 生气走了（只在普通模式出现；温和，赶时间、有点遗憾）：
```
Only his pose and expression change: he has to leave because he is running late for work and is a little disappointed: eyebrows lowered, mouth in a small sulky pout, turning his shoulder away toward the right, one hand gripping the bag strap and the other lifted in a quick apologetic wave. Clearly unhappy but polite, not furious. Full body, standing, the same three-quarter view as the reference, feet fully visible.
```
---

## 9. C8：客人坐着的样子（2026-12-11，Fumi 试玩后提的）

Fumi 试玩后说：客人坐下以后，桌子下面看不到下半身（现在是用代码把桌子以下的腿裁掉），想给每位客人加「坐着」的图。
做法：客人坐在一张小圆凳上，桌子画在客人前面，挡住大腿；桌面以下、两条桌腿之间能看到小腿、脚和凳子腿。
空桌子后面也摆一张一样的凳子（C8-1），客人坐下时换成「人坐在凳子上」的图。

- 坐着要三种样子：等着（也用在想点什么）、等久了、开心。生气时站起来走，用原来站着的那张。
- **三种样子画在同一张图里**（一排三个），这样凳子、身体、大小在三张里都一样，游戏里换表情时人不会跳。
- 人物换姿势照 C6b、C6b2 的做法：带标准形象当人物参考，「同一个人物」那一段照抄。
- 在手机上的大小：坐着的人约 130pt 高；凳子约 40pt 宽。

SHEET RULES（一张图里同一个人画三遍）：
```
SHEET RULES: exactly three separate figures of the same character in one row, evenly spaced, at exactly the same size, with about 8% empty margin on every side and clear empty space between them; nothing cut off by the edges; each figure, together with its stool, has its own clean, closed dark tea-brown outline. No cast shadow, no ground, no floor, no table, no steam or smoke. Background: transparent if possible; otherwise a perfectly flat solid magenta #FF00FF, with no gradient, no texture and no vignette.
```

### C8-1　小圆凳（空桌子后面摆着；客人坐的也是这一张）
透明背景，OBJECT。参考图：`art_ref/bg_teahouse.png`、`art_ref/btn_wood.png`。比例 1:1。
```
A small, low, round wooden stool for a teahouse guest, in the same warm honey-brown wood as a traditional Chinese tea table, with gentle wood grain: a thick round seat and four short, sturdy, slightly splayed round legs joined near the bottom by a simple ring of thin stretchers. Seen from the front at the eye level of a seated guest and slightly from above, so the top of the round seat is just visible. Completely empty, nothing on it. About as wide as it is tall. Calm and simple.
```

### C8-2　街坊奶奶坐着：等着、等久了、开心（一张图里三个）
透明背景，SHEET。横图，比例 3:2。
参考图（按这个顺序传）：`art_inbox/b1-2_grandma_wait_v2.png`（人物标准形象）、`art_ref/grandma_happy.png`、`art_inbox/c8-1_stool_v1.png`（凳子）。
REFERENCE 段用 C6b-2～4 的「同一个人物」段，后面接这一段：
```
The last attached reference image is the stool she sits on.
```
内容段：
```
Draw her three times side by side in one row, as a pose sheet. In all three drawings she sits on the same small, low, round wooden stool shown in the last reference image, at exactly the same size and in exactly the same place on the stool: sitting upright, facing the viewer with a slight three-quarter turn toward the right side of the picture, knees together, both feet flat on the ground side by side, as if sitting at a low tea table that faces the viewer (do not draw the table). Her lower legs, both feet and all four stool legs are fully visible. Her hips, legs, feet and the stool are identical in all three drawings; only her face, head tilt and arms change. Left: waiting calmly and pleasantly, both hands resting together on her lap, a small patient smile. Middle: getting a little impatient and worried, eyebrows raised and drawn together, a small wavy frown, leaning forward slightly and craning her neck toward the viewer, one hand resting against her cheek; still gentle, not angry. Right: delighted after her tea is served, eyes closed in gentle smiling crescents behind her glasses, a big warm smile with her mouth slightly open, extra rosy cheeks, both hands brought together in front of her chest in a small pleased clap. In the middle and right drawings her hands are clearly at chest or face height.
```

### C8-3　上班小哥坐着：等着、等久了、开心（一张图里三个）
透明背景，SHEET。横图，比例 3:2。
参考图（按这个顺序传）：`art_inbox/c6b-1_worker_wait_v3.png`（人物标准形象）、`art_ref/grandma_happy.png`（只当画风参考）、`art_inbox/c8-1_stool_v1.png`（凳子）。
REFERENCE 段用 C6b2 的「同一个人物」段，后面接这一段：
```
The last attached reference image is the stool he sits on.
```
内容段：
```
Draw him three times side by side in one row, as a pose sheet. In all three drawings he sits on the same small, low, round wooden stool shown in the last reference image, at exactly the same size and in exactly the same place on the stool: sitting upright, facing the viewer with a slight three-quarter turn toward the right side of the picture, knees together, both feet flat on the ground side by side, the messenger bag resting on his lap, as if sitting at a low tea table that faces the viewer (do not draw the table). His lower legs, both feet and all four stool legs are fully visible. His hips, legs, feet, bag and the stool are identical in all three drawings; only his face, head tilt and arms change. Left: waiting in a lively, slightly hurried way, one hand holding the bag strap at his chest, the other resting on his knee, a bright eager smile. Middle: getting impatient but staying polite, eyebrows drawn together, a small tight-lipped frown, glancing down at the wristwatch on his wrist, which he holds up in front of his chest, the other hand on the bag strap. Right: delighted with his tea, eyes closed in a big happy smile, one hand raised in a cheerful thumbs-up at shoulder height, the other hand on the bag strap, shoulders lifted with joy. In the middle and right drawings his raised hand is clearly at chest height or higher.
```


---

## 10. D5：第 2、3 天的工作台和点心，三个新人物（2026-12-18，里程碑 ⑤）

第 2 天加蒸笼（小笼包），第 3 天加第二只蒸笼（桂花糕）和蜜罐（淋桂花蜜）。图一次画齐，省得 Fumi 多等一轮。
三个新人物（学生妹妹、小满、外婆）**先只画标准形象**，Fumi 挑好以后，再照 C6b、C8 的做法画动作和坐姿。

柜台上一个蒸笼工作台 = 小泥炉（D5a-1）+ 坐在炉上的竹蒸笼：
- 没在蒸、正在蒸：盖着盖子的蒸笼（D5a-2）。热气和进度圈由游戏来做。
- 小笼包蒸好：换成开着盖的那一笼（`art_ref/xiaolongbao.png`，也就是端给客人的那一笼）。
- 桂花糕蒸好：换成笼里装着桂花糕的那一笼（D5a-3）；放到出餐台、端给客人的是装在盘里的（D5a-4 原味、`art_ref/osmanthus_cake.png` 淋蜜）。
- 所以 D5a-2、D5a-3 都是在选定的小笼包（`art_inbox/b1-5_xiaolongbao_v2.png`）上**改图**：笼子一模一样，游戏里换图时笼子不会跳。

每条提示词怎么拼和第 8 节一样（内容段 + REFERENCE 段 + RULES 段 + STYLE 段，中间空一行）。改图的几条照 C6a-8：不用 REFERENCE 段，内容段后面接 OBJECT RULES 和 STYLE。

在手机上的大小（审图时按这个缩小看）：小泥炉约 60pt 宽；蒸笼、点心约 56pt；蜜罐约 50pt 宽、60pt 高；人物约 150pt 高。

### D5a-1　小泥炉（蒸笼坐在上面）
透明背景，OBJECT。参考图：`art_ref/bg_teahouse.png`、`art_ref/xiaolongbao.png`。比例 3:2（横）。
```
A small, low, round traditional Chinese clay charcoal stove used to steam dumplings in a teahouse: a squat cylinder of warm terracotta clay with a soot-darkened top rim and a small arched opening at the front showing a soft orange glow of embers inside, with a shallow round black iron wok sitting snugly on top; only the rim and a little of the inside of the empty wok are visible. About twice as wide as it is tall. Seen from the front and slightly from above (the same three-quarter view as the bamboo steamer basket in the reference), so that a round bamboo steamer basket could sit in the wok. Bold, simple silhouette, recognizable when shown about 60 points wide on a phone.
```

### D5a-2　盖着盖子的一笼（改图：给选定的小笼包盖上盖子）
透明背景。参考图（也是要改的原图）：`art_inbox/b1-5_xiaolongbao_v2.png`。比例 1:1。不用 REFERENCE 段，内容段后面接 OBJECT RULES 和 STYLE。
```
Edit the attached image. Keep the round bamboo steamer basket exactly the same: the same shape, size, position, woven rim, outline, highlights and colors, and the same framing and margins. Put its matching woven bamboo lid on top: a slightly domed round lid of the same warm golden-brown bamboo, woven in the same style as the basket, fitting snugly on the rim, with a few neat concentric rings of woven bamboo strips on top. The dumplings and the cabbage leaves are now hidden under the lid, so none of them are visible. Nothing else changes.
```

### D5a-3　笼里装着桂花糕的一笼（改图：把选定的小笼包换成桂花糕）
透明背景。参考图（也是要改的原图）：`art_inbox/b1-5_xiaolongbao_v2.png`。比例 1:1。不用 REFERENCE 段，内容段后面接 OBJECT RULES 和 STYLE。
```
Edit the attached image. Keep the round bamboo steamer basket exactly the same: the same shape, size, position, woven rim, outline, highlights and colors, and the same framing and margins. Change only what is inside it: remove all of the dumplings and all of the cabbage leaves, and fill the basket instead with freshly steamed osmanthus rice cakes: one layer of neat, soft, pale cream-white square cakes, slightly translucent, with tiny golden osmanthus flower specks mixed inside, resting on a piece of pale steamed cotton cloth. The cakes are plain: no honey, no syrup and no flowers on top. Nothing else changes.
```

### D5a-4　原味桂花糕（改图：把选定的淋蜜桂花糕上的蜜去掉）
游戏里有两种点单：原味的、淋了蜜的。两张要一眼分得开，盘子一模一样。
透明背景。参考图（也是要改的原图）：`art_inbox/b1-6_osmanthus_cake_v2.png`。比例 1:1。不用 REFERENCE 段，内容段后面接 OBJECT RULES 和 STYLE。
```
Edit the attached image. Keep the plate exactly the same: the same shape, size, position, painted rim and branch decoration, outline, highlights and colors, and the same framing and margins. Keep the three cakes in exactly the same shape, size and position. Change only their tops and the plate around them: remove all of the glossy amber honey syrup, all of the drips and pools of syrup, and all of the golden osmanthus flowers sitting on top of and around the cakes. The cakes are now plain: soft, matte, pale cream-white square rice cakes with only a few tiny golden osmanthus specks mixed inside them, and the plate around them is clean. Nothing else changes.
```

### D5a-5　蜜罐（点缀台：给桂花糕淋桂花蜜）
放在蒸笼和出餐托盘中间。要和绿茶的青瓷茶罐一眼分得开：这只罐子矮胖、开口、里面是蜜、插着木勺。
透明背景，OBJECT。参考图：`art_ref/osmanthus_cake.png`、`art_ref/green_tea.png`。比例 1:1。
```
A small honey station for a teahouse counter: a squat, round, cream-white porcelain jar with a wide open mouth, hand-painted on its side with a little sprig of golden osmanthus flowers and green leaves, filled to the top with glossy amber osmanthus honey in which tiny golden osmanthus flowers are suspended; a turned wooden honey dipper rests in the jar, its handle leaning out to the upper right, with a slow drop of golden honey hanging from it. The jar stands on a small, low, round dark honey-brown wooden stand. Seen from the front and slightly from above, so the honey surface inside the open jar is visible. Bold, simple silhouette, clearly different from a closed tea canister, recognizable when shown about 50 points wide on a phone.
```

### D5b　三个新人物的标准形象
照 C6b-1 的做法：先定一张标准形象，以后的表情、动作和坐姿都带着它画。风格和头身比要和奶奶、小哥一样，但不要画成他们。
透明背景，OBJECT。比例 2:3（竖）。参考图：`art_ref/grandma_wait.png`、`art_inbox/c6b-1_worker_wait_v3.png`（只当画风和头身比的参考）。
三条共用的 REFERENCE 段（代替通用的）：
```
REFERENCE: The attached images show two other characters from the same game. Match them exactly in art style and proportions: the same chibi body proportions of about 2.5 heads tall, the same face style with big gentle eyes and rosy cheeks, the same soft watercolor washes and rice-paper grain, the same thin dark tea-brown outline weight, the same warm upper-left afternoon light and the same palette. Do NOT copy either of them; draw a completely different person.
```

#### D5b-1　学生妹妹（第 4 天来；一次点两样，爱吃甜的）
```
An original chibi character, about 2.5 heads tall: a cheerful middle-school girl of about fourteen from a Jiangnan water town, dropping into the teahouse after school because she loves sweets. Glossy black hair in two short, bouncy low pigtails tied with apricot-orange ribbons, a straight fringe, a round face with big sparkling eyes, rosy cheeks and a happy, eager open-mouthed smile. She wears a simple school outfit: a white short-sleeved shirt with a small rounded collar and a little apricot-orange bow at the neck, a navy-blue pleated skirt to just above the knee, white ankle socks and red-brown canvas shoes; a small apricot-colored canvas backpack on both shoulders with a tiny golden osmanthus-flower charm hanging from it. Full body, standing, turned slightly toward the viewer in a three-quarter view facing the right side of the picture (the same angle as the references), both hands holding her backpack straps, up on her toes a little with excitement. Clear, readable silhouette and facial expression that stay recognizable when shown about 150 points tall on a phone. Character design sheet clarity, feet fully visible.
```

#### D5b-2　小满（主角，二十出头，回老家接手外婆的茶馆）
```
An original chibi character, about 2.5 heads tall: Xiaoman, a warm, hardworking young woman in her early twenties who has come home to a Jiangnan water town to run her grandmother's old teahouse. Long black hair in one loose, low braid resting over her left shoulder, tied with a small vermilion-red cord, a few soft loose strands framing a round face with big warm brown eyes, gentle eyebrows and a bright, welcoming smile. She wears a soft celadon-green linen blouse in a simple Chinese style with a small standing collar and cloth frog buttons, the sleeves pushed up to her elbows, a long warm tea-brown canvas work apron tied at the waist, loose oatmeal-beige linen trousers and black cloth shoes. Full body, standing, turned slightly toward the viewer in a three-quarter view facing the right side of the picture (the same angle as the references), holding a folded white tea towel in both hands in front of her apron, friendly and ready to welcome guests. Clear, readable silhouette and facial expression that stay recognizable when shown about 150 points tall on a phone. Character design sheet clarity, feet fully visible.
```

#### D5b-3　外婆（茶馆原来的老板，退休了，偶尔来店里坐坐）
要和街坊奶奶一眼分得开：不戴眼镜，雪白的短卷发，深栗色的对襟衫，长裙，手里捧着一把小紫砂壶，站得端正。
```
An original chibi character, about 2.5 heads tall: Xiaoman's grandmother, the retired former owner of the teahouse, a dignified, kind and quietly proud elderly lady in her late seventies. She must look clearly different from the grandma in the first reference image: she wears NO glasses; she has short, neat, softly waved snow-white hair, held back on one side with a simple dark wooden hair comb; she stands upright and elegant; she has a calm, knowing smile and gentle laugh lines around her eyes. She wears a long-sleeved deep chestnut-brown traditional Chinese jacket with a standing collar, a subtle tone-on-tone cloud pattern and cloth frog buttons down the front, a long, plain charcoal-grey skirt to her ankles and black cloth shoes, and a small pale-green jade bangle on one wrist. She holds a small round purple-clay (zisha) teapot carefully in both hands in front of her. Full body, standing, turned slightly toward the viewer in a three-quarter view facing the right side of the picture (the same angle as the references). Clear, readable silhouette and facial expression that stay recognizable when shown about 150 points tall on a phone. Character design sheet clarity, feet fully visible.
```

## 11. D6：照柜台的角度重画蒸笼、小笼包、出餐托盘，还有第 3 天的桂花糕（2026-12-19，Fumi 试玩第 2 天后提的）

Fumi 发现：
- 蒸笼和小笼包是从很高的地方往下看的（笼口差不多是正圆），放在小泥炉上、端到茶桌上，角度都对不上；
- 出餐托盘也比旁边的茶盘看得高，像一块平放的牌子；红色的边还有锯齿（锯齿是小克处理时描边弄出来的，原图是干净的，处理脚本另外改）。

柜台上已经定了的东西，都是「从正前方稍微往下看」：小泥炉、茶盘、玻璃杯、木桶，圆口看起来是很扁的椭圆，前面的侧面看得清楚。这次照这个角度重画。
第 3 天的笼装桂花糕、盘装桂花糕（D5a-3、D5a-4）也是一样的问题，一起重画，省得做第 3 天时再等一轮。

角度参考图：`art_ref/counter_angle.png`。这张是小克把已经定了的泥炉（d5a-1 v3）、茶盘（c6a-3 v1）、绿茶（b1-4 v3）、木桶（c6a-5 v1）按游戏里的相对大小拼成的，放在米白底上。

改图的几条照 D5 的做法：每一张都拿同一个变体号的「重画」那张来改（D6-2、D6-3 改 D6-1 的同号；D6-6 改 D6-5 的同号），这样笼子、盘子一模一样，游戏里换图时不跳。

每条提示词怎么拼：
- 重画的几条（D6-1、D6-5）：内容段 + 下面的「角度 REFERENCE」+ 第 2 节的 OBJECT RULES + 第 2 节的 STYLE；
- 出餐托盘（D6-4）：内容段 + 它自己的 REFERENCE 段 + 第 8 节的 STRETCH RULES + 第 2 节的 STYLE；
- 改图的几条（D6-2、D6-3、D6-6）：内容段 + 第 2 节的 OBJECT RULES + 第 2 节的 STYLE（不用 REFERENCE 段）。
中间空一行。

角度 REFERENCE（重画的几条用，代替通用的）：
```
REFERENCE: The first attached image shows four objects that are already in the game: a clay stove, a wooden tea tray, a glass of green tea and a wooden bucket. Match them exactly in viewing angle: seen from the front and only slightly from above (about 20 degrees), so every round opening or rim appears as a thin, flat ellipse only about one quarter as tall as it is wide, and the front side of each object is clearly visible. The second attached image shows the dish to redraw: keep its design, its colors and its details, but NOT its high, top-down viewing angle. Match the first image in art style: the same soft watercolor washes and rice-paper grain, the same thin dark tea-brown outline weight, the same warm upper-left afternoon light and the same palette.
```

在手机上的大小（审图时按这个缩小看）：蒸笼、点心约 56pt 宽；出餐托盘约 200pt 宽，和茶盘一样高。

### D6-1　一笼小笼包（重画：照柜台的角度）
透明背景，OBJECT。参考图按这个顺序传：`art_ref/counter_angle.png`、`art_ref/xiaolongbao.png`。比例 3:2（横）。
```
A round bamboo steamer basket of xiaolongbao soup dumplings, open with no lid: the same basket and the same dumplings as in the second reference image (warm golden-brown woven bamboo, a neat woven rim, a small bamboo clip on the front, plump pale dumplings with fine twisted pleats on top, resting on fresh green cabbage leaves), but seen from the much lower viewing angle of the first reference image. The top rim of the basket is a thin, flat ellipse, and the woven bamboo side wall is clearly visible below it as a wide band. The basket is wide and fairly shallow: about two and a half times as wide as the height of its side wall. Seven plump dumplings are piled in a gentle mound so that their pleated tops rise clearly above the rim; the front rim hides only their lower parts, and a few cabbage leaf edges peek out. The bottom edge of the basket is also a flat ellipse, so the basket sits level on a stove or a table. Bold, simple silhouette, recognizable as a steamer of dumplings when shown about 56 points wide on a phone.
```

### D6-2　盖着盖子的一笼（改图：给 D6-1 同号的那张盖上盖子）
透明背景。参考图（也是要改的原图）：`art_inbox/d6-1_steamer_xlb_vN.png`（N 和这张的变体号一样）。比例 3:2（横）。
```
Edit the attached image. Keep the round bamboo steamer basket exactly the same: the same shape, size, position, viewing angle, woven side wall, rim, clip, outline, highlights and colors, and the same framing and margins. Put its matching woven bamboo lid on top: a low, slightly domed round lid of the same warm golden-brown bamboo, woven in the same style, fitting snugly on the rim and seen from the same low angle, with a few neat concentric rings of woven bamboo strips on top and a small bamboo knob in the center. The dumplings and the cabbage leaves are now hidden under the lid, so none of them are visible. Nothing else changes.
```

### D6-3　笼里装着桂花糕的一笼（改图：把 D6-1 同号那张里的小笼包换成桂花糕）
透明背景。参考图（也是要改的原图）：`art_inbox/d6-1_steamer_xlb_vN.png`（N 和这张的变体号一样）。比例 3:2（横）。
```
Edit the attached image. Keep the round bamboo steamer basket exactly the same: the same shape, size, position, viewing angle, woven side wall, rim, clip, outline, highlights and colors, and the same framing and margins. Change only what is inside it: remove all of the dumplings and all of the cabbage leaves, and fill the basket instead with freshly steamed osmanthus rice cakes resting on a piece of pale steamed cotton cloth: neat, soft, pale cream-white square cakes, slightly translucent, with tiny golden osmanthus flower specks mixed inside, stacked in a low, tidy pile so that their tops show clearly above the rim. The cakes are plain: no honey, no syrup and no flowers on top. Nothing else changes.
```

### D6-4　出餐托盘（重画：和茶盘一样的角度、高矮、边框）
和茶盘还是要一眼分得开：朱红漆、两头各一个云纹小把手。游戏里可能把中间横向拉长，所以用 STRETCH RULES。
透明背景，STRETCH。参考图按这个顺序传：`art_inbox/c6a-3_tea_tray_v1.png`（茶盘）、`art_inbox/c6a-4_serve_tray_v2.png`（原来的出餐托盘）。比例选最宽的（约 4:1；给不了就 3:1）。
它自己的 REFERENCE 段：
```
REFERENCE: The first attached image is the wooden tea tray that sits right next to this tray in the game: match its viewing angle, its depth, its rim height and its thickness exactly. The second attached image is the red serving tray being replaced: keep its vermilion lacquer color and its two small cloud-scroll handles, but NOT its high, top-down viewing angle. Match the first image in art style: the same soft watercolor washes and rice-paper grain, the same thin dark tea-brown outline weight, the same warm upper-left afternoon light and the same palette.
```
内容段：
```
A long, low rectangular serving tray of warm vermilion-red lacquered wood, with one small carved cloud-scroll handle at each short end, drawn exactly like the wooden tea tray in the first reference image in viewing angle, depth, rim and thickness: seen from the front and only slightly from above, so its flat inside is a narrow band, a low raised rim of darker red-brown wood runs all around it, and the front face of the rim is visible as a thin strip along the bottom. In the picture it is about five times as wide as it is tall. The inside is a smooth, plain, evenly colored lacquer surface, completely empty, with soft highlights from the upper left. Clean, smooth, even edges.
```

### D6-5　淋了蜜的桂花糕（重画：照柜台的角度）
透明背景，OBJECT。参考图按这个顺序传：`art_ref/counter_angle.png`、`art_ref/osmanthus_cake.png`。比例 3:2（横）。
```
A small round porcelain plate of three osmanthus rice cakes glazed with osmanthus honey: the same plate and the same cakes as in the second reference image (a cream-white plate with a thin celadon-green rim and a painted osmanthus branch, soft pale cream-white square cakes, glossy amber honey syrup on top with golden osmanthus flowers), but seen from the much lower viewing angle of the first reference image. The plate is a thin, flat ellipse with its front edge visible; the three cakes stand on it as small soft blocks, two at the back and one in front, so their front sides and their honey-glazed tops are both visible, with a little honey running down their sides and pooling on the plate. Bold, simple silhouette, recognizable when shown about 56 points wide on a phone.
```

### D6-6　原味桂花糕（改图：把 D6-5 同号那张上的蜜去掉）
透明背景。参考图（也是要改的原图）：`art_inbox/d6-5_cake_honey_vN.png`（N 和这张的变体号一样）。比例 3:2（横）。
```
Edit the attached image. Keep the plate exactly the same: the same shape, size, position, viewing angle, painted rim and branch decoration, outline, highlights and colors, and the same framing and margins. Keep the three cakes in exactly the same shape, size and position. Change only their tops and the plate around them: remove all of the glossy amber honey syrup, all of the drips and pools of syrup, and all of the golden osmanthus flowers sitting on top of and around the cakes. The cakes are now plain: soft, matte, pale cream-white square rice cakes with only a few tiny golden osmanthus specks mixed inside them, and the plate around them is clean. Nothing else changes.
```

## 12. D6b：蒸笼加高（2026-12-19，Fumi 看了 v0.3.1 提的）

Fumi 说：蒸笼底部可以再高一点，让底看起来厚一点。这样一层层叠起来的时候比较合理，上面一层的底可以当下面一层的盖子。

量了现在用的 d6-1 v1（游戏里 148×71）：竹壁（从前沿到底边）大约 20 像素高，笼子 133 像素宽，竹壁只有宽度的 15%。真的竹蒸笼一层的高度大约是直径的三成。
上次 D6-1 的提示词写的是「宽是竹壁高的两倍半」，画出来却是六倍多：画图模型会把笼子画得比要求的扁。所以这次三个变体分别要求加高到 1.5 倍、2 倍、2.5 倍，给 Fumi 一个范围挑。

三张都在 Fumi 选定的 `art_inbox/d6-1_steamer_xlb_v1.png` 上改（竹编、竹扣、颜色、角度不变），盖笼和笼装桂花糕再拿同号的加高那张改（和 D6 的做法一样，换图不跳）。

每条提示词怎么拼：内容段 + 第 2 节的 OBJECT RULES + 第 2 节的 STYLE（都是改图，不用 REFERENCE 段），中间空一行。

### D6b-1　加高的一笼小笼包（改图：把 d6-1 v1 的竹壁加高）
透明背景。参考图（也是要改的原图）：`art_inbox/d6-1_steamer_xlb_v1.png`（三个变体都改这一张）。比例 3:2（横）。
内容段里的 {HEIGHT} 按变体换：v1 `one and a half times`，v2 `twice`，v3 `two and a half times`。
```
Edit the attached image. Keep the same round bamboo steamer basket of xiaolongbao: the same width, the same low viewing angle, the same thin flat elliptical rim, the same woven bamboo, the same small bamboo clip, outline, colors and light. Change only its height: make the woven bamboo side wall (the band below the front rim) {HEIGHT} as tall as it is now, by extending the basket downward, so it looks like a proper, sturdy steamer tier with a thick base rather than a shallow tray. The bottom edge stays a flat ellipse so the basket sits level, and the bamboo clip stays on the front of the wall. The dumplings now sit down inside the deeper basket on their cabbage leaves: their pleated tops reach the rim and peek only slightly above it, so that a second identical basket could be stacked on top of this one without crushing them, its base closing this basket like a lid. Keep the transparent background; the canvas may be taller, with similar margins.
```

### D6b-2　盖着盖子的一笼（改图：给 D6b-1 同号的那张盖上盖子）
透明背景。参考图（也是要改的原图）：`art_inbox/d6b-1_steamer_xlb_vN.png`（N 和这张的变体号一样）。比例 3:2（横）。
内容段和 D6-2 一字不差（上面第 11 节）。

### D6b-3　笼里装着桂花糕的一笼（改图：把 D6b-1 同号那张里的小笼包换成桂花糕）
透明背景。参考图（也是要改的原图）：`art_inbox/d6b-1_steamer_xlb_vN.png`（N 和这张的变体号一样）。比例 3:2（横）。
```
Edit the attached image. Keep the round bamboo steamer basket exactly the same: the same shape, size, position, viewing angle, woven side wall, rim, clip, outline, highlights and colors, and the same framing and margins. Change only what is inside it: remove all of the dumplings and all of the cabbage leaves, and fill the basket instead with freshly steamed osmanthus rice cakes resting on a piece of pale steamed cotton cloth: neat, soft, pale cream-white square cakes, slightly translucent, with tiny golden osmanthus flower specks mixed inside, stacked in a low, tidy pile inside the basket so that their tops reach the rim and peek only slightly above it. The cakes are plain: no honey, no syrup and no flowers on top. Nothing else changes.
```

## 13. D7：照柜台的角度重画蜜罐（2026-12-19，做第 3 天时）

第 3 天柜台上加一个蜜罐（点缀台：先点桂花糕，再点蜜罐，就淋上了桂花蜜）。D5 画的蜜罐（d5a-5）是从比较高的地方往下看的：罐口是很圆的椭圆，看得见里面一大片蜜。柜台上已经定了的东西（茶罐、水壶、茶盘、泥炉、蒸笼、木桶）都是「从正前方稍微往下看」，圆口是很扁的椭圆。所以照 D6 的做法，在小克挑的 d5a-5 v2 上照柜台的角度重画。

角度低了，罐里的蜜只露一窄条，所以让一点蜜从罐口前沿流下来，木勺上还挂着一滴，低角度也认得出是蜜罐。

在手机上的大小（审图时按这个缩小看）：约 45pt 宽、55pt 高，放在茶盘和出餐托盘中间。

每条提示词怎么拼：内容段 + 下面的 REFERENCE 段 + 第 2 节的 OBJECT RULES + 第 2 节的 STYLE，中间空一行。

REFERENCE 段（和 D6 的「角度 REFERENCE」一样，只把第二张图说成蜜罐）：
```
REFERENCE: The first attached image shows four objects that are already in the game: a clay stove, a wooden tea tray, a glass of green tea and a wooden bucket. Match them exactly in viewing angle: seen from the front and only slightly from above (about 20 degrees), so every round opening or rim appears as a thin, flat ellipse only about one quarter as tall as it is wide, and the front side of each object is clearly visible. The second attached image shows the honey jar to redraw: keep its design, its colors and its details, but NOT its high viewing angle. Match the first image in art style: the same soft watercolor washes and rice-paper grain, the same thin dark tea-brown outline weight, the same warm upper-left afternoon light and the same palette.
```

### D7-1　蜜罐（重画：照柜台的角度）
透明背景，OBJECT。参考图按这个顺序传：`art_ref/counter_angle.png`、`art_inbox/d5a-5_honey_v2.png`。比例 1:1。
```
A small honey station for a teahouse counter: the same squat, round, cream-white porcelain honey jar as in the second reference image (a wide open mouth, a little hand-painted sprig of golden osmanthus flowers and green leaves on its side, filled to the brim with glossy amber osmanthus honey with tiny golden osmanthus flowers in it, a turned wooden honey dipper resting in the jar with its handle leaning out to the upper right and a slow drop of golden honey hanging from it, standing on a small, low, round dark honey-brown wooden stand), but seen from the much lower viewing angle of the first reference image. The open mouth of the jar is a thin, flat ellipse, so only a narrow sliver of the honey surface shows at the rim; a little glossy honey has run over the front of the rim and down the side of the jar, so it is clearly a honey jar even from this low angle. The round wooden stand is also a flat ellipse with its front edge visible, so the jar sits level on the counter. Bold, simple silhouette, clearly different from a closed tea canister, recognizable when shown about 50 points wide on a phone.
```

---

## 14. D8：学生妹妹的动作和坐姿（2026-12-20，做第 4 天时）

第 4 天来学生妹妹（一次点两样，爱吃甜的）。Fumi 2026-12-19 选了标准形象 D5b-1 的 v2（`art_ref/student_wait.png`）。照 C6b2（小哥的动作）和 C8（坐姿）的做法，带着标准形象画：站着的四种（走路进门、开心、等久了、生气走了），坐在小圆凳上的三种（等着、等久了、开心，一张图里一排三个）。

- 朝向和标准形象一样（身体朝画面右边），游戏里往左走时会左右翻转。
- 她比奶奶、小哥修长一点（约 3 头身），照标准形象画，不用改成 2.5 头身。
- 坐着时书包还背在背上，只看得到肩带和一点书包边，免得挡住手和腿；三个姿势的书包、腿、脚和凳子都一样。
- 在手机上的大小：站着约 150pt 高，坐着约 130pt 高。

参考图（按这个顺序传）：`art_ref/student_wait.png`（人物标准形象）、`art_ref/grandma_happy.png`（只当画风参考）；坐姿再加最后一张 `art_inbox/c8-1_stool_v1.png`（凳子）。

五条共用的「同一个人物」段（代替通用 REFERENCE）：
```
Use the first attached reference image as the character model. Draw exactly the same character: the same cheerful middle-school girl with the same round face, big sparkling brown eyes, rosy cheeks and straight fringe, the same fluffy dark-brown hair in two short, bouncy low pigtails tied with apricot-orange ribbons, the same white short puff-sleeved shirt with a small rounded collar, little buttons and an apricot-orange bow at the neck, the same navy-blue pleated skirt to just above the knee, the same white ankle socks and red-brown canvas sneakers, and the same small tan canvas backpack worn on both shoulders with a little golden osmanthus-flower charm with a green leaf hanging from it, the same colors, line style and slightly slender chibi proportions of about 3 heads tall. The second reference image is another character from the same game and is for art style only.
```

### D8-1　学生妹妹：走路（进门）
透明背景，OBJECT。比例 2:3（竖）。
```
Only her pose and expression change: she is skipping in happily after school, caught mid-step with her front foot forward and the back heel lifted, both hands holding her backpack straps, her pigtails bouncing, a bright, excited open-mouthed smile as if she can already smell the sweets. Full body, the same three-quarter view as the reference, facing and walking toward the right side of the picture, feet fully visible.
```

### D8-2　学生妹妹：开心（两样都端上了）
透明背景，OBJECT。比例 2:3（竖）。
```
Only her pose and expression change: she is overjoyed because her sweets have arrived: eyes closed in big happy crescents, a wide open-mouthed smile, extra rosy cheeks, both hands raised in front of her chest in two small cheering fists, up on her toes, her pigtails bouncing. Full body, standing, the same three-quarter view as the reference, feet fully visible.
```

### D8-3　学生妹妹：等久了（不耐烦）
透明背景，OBJECT。比例 2:3（竖）。
```
Only her pose and expression change: she has waited a bit too long and is getting impatient in a childish, cute way: cheeks puffed up, lips pushed into a small pout, eyebrows drawn together, looking up toward the right as if peering at the counter, one hand tugging a backpack strap and the other hand pressed against her tummy because she is hungry. Still sweet and polite, not angry. Full body, standing, the same three-quarter view as the reference, feet fully visible.
```

### D8-4　学生妹妹：生气走了（只在普通模式出现；温和，有点委屈）
透明背景，OBJECT。比例 2:3（竖）。
```
Only her pose and expression change: she has to leave because she waited too long and is disappointed: eyebrows lowered and tilted, a small trembling pout, eyes a little teary but not crying, turning her shoulder away toward the right, both hands gripping her backpack straps tightly, head drooping slightly. Clearly unhappy but gentle, not furious. Full body, standing, the same three-quarter view as the reference, feet fully visible.
```

### D8-5　学生妹妹坐着：等着、等久了、开心（一张图里三个）
透明背景，SHEET。横图，比例 3:2。
REFERENCE 段用上面的「同一个人物」段，后面接这一段：
```
The last attached reference image is the stool she sits on.
```
内容段（RULES 用第 9 节的 SHEET RULES）：
```
Draw her three times side by side in one row, as a pose sheet. In all three drawings she sits on the same small, low, round wooden stool shown in the last reference image, at exactly the same size and in exactly the same place on the stool: sitting upright, facing the viewer with a slight three-quarter turn toward the right side of the picture, knees together, both feet flat on the ground side by side, her backpack still on her back so only its straps and a little of its edge show, as if sitting at a low tea table that faces the viewer (do not draw the table). Her lower legs, both feet and all four stool legs are fully visible. Her hips, legs, feet, backpack and the stool are identical in all three drawings; only her face, head tilt and arms change. Left: waiting eagerly and happily, both hands resting on her knees, leaning forward a little, a bright excited smile. Middle: getting impatient in a cute way, cheeks puffed up in a small pout, eyebrows drawn together, chin resting on both fists with her elbows on her knees. Right: overjoyed after her sweets are served, eyes closed in big happy crescents, a wide open-mouthed smile, extra rosy cheeks, both hands raised in two small cheering fists at shoulder height. In the middle and right drawings her hands are clearly at chest or face height.
```

## 15. D9：第一章结尾剧情的四张插图（2026-12-21，做第 5 天时）

第 5 天「庙会前夜」打烊以后，有一段结尾剧情：四张整幅插图，每张配几句对话（台词在 `src/data/ending.ts`）。外婆第一次出场。
游戏里插图铺满屏幕，下面约三成会被对话纸片盖住；两边在有的手机上会被裁掉一点。

- 比例 2:1（横），不透明，整张画满，不要边框。
- 时间是傍晚刚日落到入夜，所以不用通用的「午后阳光」STYLE，用下面的「傍晚 STYLE」（只换了光线和配色那两句，其余一字不改）。
  小克处理时会把暗部稍微提亮，所以不要画成漆黑的夜，天边一直留一点余晖。
- 画面里不能有任何字：灯笼都是素面的，门边不贴对联、门神，没有横幅、旗子、匾额、招牌字，茶罐不贴标签。招牌干脆放到画面外面。
- 有名有姓的只有小满和外婆；别的人只能是远处看不清脸的小背影。
- 人物照标准形象画：小满（D5b-2 v1，`art_ref/xiaoman.png`）、外婆（D5b-3 v2，`art_ref/waipo.png`）。

参考图（按这个顺序传，前两张每次都带）：`art_ref/xiaoman.png`、`art_ref/waipo.png`，再加每条写的场景和食物参考。

四条共用的 REFERENCE 段：
```
REFERENCE: The first attached reference image is Xiaoman, the young keeper of the teahouse; the second is her grandmother. Draw both of them exactly as in those two images, with the same faces, hair, clothes, colors and chibi proportions of about 3 heads tall. Xiaoman: soft, wavy dark-brown hair with loose strands around her round face, one loose braid hanging over her right shoulder tied with a small vermilion-red cord and tassel, big warm brown eyes and rosy cheeks, a celadon-green Chinese jacket with a standing collar, cloth frog buttons and sleeves pushed up to show cream cuffs, a long tea-brown work apron with a front pocket, loose oatmeal-cream trousers gathered at the ankles, black cloth shoes. Grandmother: fluffy, softly waved snow-white hair gathered up, with a small dark wooden comb on one side; no glasses; kind smiling brown eyes with laugh lines; a chestnut-brown Chinese jacket with a standing collar, a golden cloud pattern, cream trim and frog buttons; a pale jade bangle on her wrist; a long charcoal-grey skirt and black cloth shoes. The remaining reference images show the place, the food and the art style; match their look, but do not copy their framing.
```

四条共用的 SCENE RULES 段：
```
SCENE RULES: one finished, full-bleed story illustration for a game: a wide landscape picture exactly twice as wide as it is tall (2:1), opaque, painted edge to edge, with no border or frame. The bottom 30% of the picture will be covered by a dialogue box, so every face, every hand and every important object must be in the upper 70%; the bottom 30% holds only calm, simple ground, floor, table edge or water. Keep the outer 5% on the left and right free of anything important. Only the two characters described may appear clearly; any other people are tiny, distant, faceless figures seen from behind. There is no writing of any kind anywhere: every red lantern is completely plain with no characters or symbols on it; no couplets or paper strips beside doors, no door-god pictures, no banners, flags, plaques or signboards, no labels on jars.
```

傍晚 STYLE（代替第 2 节的 STYLE）：
```
STYLE: warm Chinese picture-book illustration in soft watercolor. Gentle watercolor washes with soft pigment blooms and a visible fine rice-paper grain. Thin, even outlines in dark tea-brown (#4A2E1C), never pure black. Lighting: a calm evening just after sunset, never pitch dark: the sky keeps a soft apricot-and-rose afterglow near the horizon that fades upward into lavender and soft indigo, and the main light comes from warm, glowing red paper lanterns and warm lamplight from open doors and paper windows; shadows are warm brown or soft violet, never grey or black. Palette: tea brown, warm honey wood, apricot yellow, rice-paper cream, glowing lantern vermilion, with small accents of celadon / jade green and a little soft indigo in the sky. Cozy, nostalgic, gentle. NOT photorealistic, NOT a 3D render, no hard cel-shaded shadows, no glossy anime look. Absolutely no text, letters, numbers, calligraphy, seal characters, signature, watermark or frame anywhere in the image.
```

### D9-1　灯笼亮了，外婆来了（茶馆门口）
场景参考：`art_inbox/b5-1_bg_front_paper_v1.png`（茶馆门脸，纸窗版）。
```
The evening before the temple fair on an old Jiangnan water-town street, just after sunset. We see, from the stone-paved lane at a slight angle, the front of the same small old teahouse as in the third reference image: cream plaster walls, dark wooden posts, carved wooden lattice windows backed with warmly glowing rice paper (paper, not glass), and the open double wooden door with warm lamplight spilling out. The top edge of the picture cuts just below the eaves, so the signboard above the door is outside the picture. The teahouse front fills the left half of the picture, with the open door a little left of center. Xiaoman stands in the open doorway, leaning out happily to greet her grandmother, a folded white tea towel in one hand, surprised and delighted, with a big open smile. Her grandmother stands on the stone step just in front of the door, a little right of center, holding her small round purple-clay (zisha) teapot in both hands and smiling up at Xiaoman. The two face each other in three-quarter view so both faces are clearly visible, at about 30-40% of the picture height. In the right third, the lane runs into the distance beside a quiet canal with an arched stone bridge and weeping willows; strings of plain round red paper lanterns hang across the lane and along the eaves, just lit, glowing and reflected in the water. Far down the lane, a few tiny faceless figures seen from behind carry bamboo poles home after building the temple-fair stage. The bottom 30% is calm, slightly damp stone paving catching soft lantern light.
```

### D9-2　第一口茶（店里，打烊以后）
场景和食物参考：`art_inbox/b2-1_bg_room_v1.png`（店堂）、`art_ref/green_tea.png`、`art_inbox/c6a-2_kettle_v3.png`（水壶）。
（画图工具一次最多带 5 张参考图，小笼包和桂花糕只靠文字描述。）
```
Inside the same cozy old teahouse as in the third reference image, in the evening after closing time: dark wooden beams, two glowing plain red paper lanterns hanging from the beams, a carved wooden lattice window on the left with deep-blue evening sky glowing softly behind its rice paper, and a wooden shelf of plain tea jars on the right. All the customers have gone. In the middle stands one small square wooden tea table, seen from a slightly raised eye level so the whole tabletop is visible. The grandmother sits on a stool at the right side of the table, holding a tall clear glass of freshly brewed green tea in both hands, the tea leaves unfurling in the water, about to take her first sip, looking at the tea with a quiet, pleased smile. Xiaoman stands at the left side of the table, still holding the round copper kettle with the woven rattan handle from the reference image, leaning forward a little with her lips pressed together, nervous and hopeful as she watches her grandmother. On the table: an open round bamboo steamer of xiaolongbao and a small plate of osmanthus cake glistening with osmanthus honey, like the food reference images; the grandmother's small purple-clay teapot rests on the far corner of the table. The two faces are at about 20-40% of the picture height and the tabletop at about 45-65%; both people and the table are in the middle of the picture. Warm lantern light from above makes the glass, the honey and the steamer glow. The bottom 30% is only the front edge of the table, the table legs and the warm wooden floor in soft shadow.
```
（v0.4.0 复查时发现：上面内容段里的「like the food reference images」是小克的笔误，这一条没有带点心的参考图。出的图点心画得没问题；以后照这一条补画时，把这半句删掉，或者换成文字描述。）

### D9-3　是清风茶馆的味道（同一张桌子，喝了一口以后）
场景和食物参考：`art_inbox/b2-1_bg_room_v1.png`（店堂）、`art_ref/green_tea.png`、`art_ref/osmanthus_cake.png`。
（画图工具一次最多带 5 张参考图，小笼包只靠文字描述。）
```
A few seconds later, at the same small square wooden table inside the same cozy old teahouse as in the third reference image, in the evening after closing time: two glowing plain red paper lanterns, the lattice window with deep-blue evening sky behind its rice paper, a shelf of plain tea jars. A closer, warmer view at table height. The grandmother, seated at the right, has just tasted the tea: she holds the tall clear glass of green tea in both hands near her chest, her eyes closed in a gentle, contented smile, her cheeks rosy, deeply pleased and proud. Xiaoman has sat down on a stool across the table on the left, her hands clasped together under her chin in relief and joy, beaming with happy, shining eyes and leaning toward her grandmother. Both are seen from the waist up in three-quarter view, their faces at about 20-40% of the picture height, close together in the middle of the picture. On the table between them, partly visible: the open bamboo steamer of xiaolongbao, the plate of honey-glazed osmanthus cake and the grandmother's small purple-clay teapot. Warm lantern light and soft warm shadows give a cozy, quiet feeling of home. The bottom 30% is only the near edge of the tabletop in soft shadow.
```

### D9-4　河湾那头的老茶亭（夜里，河边的石阶上）
场景参考：`art_inbox/b5-1_bg_front_paper_v1.png`（右边的河、石拱桥和柳树的画法）。
```
Later the same evening, by the canal in front of the teahouse. Xiaoman and her grandmother stand side by side at the top of old stone steps that lead down to the water, seen from slightly behind and to one side (a three-quarter back view) so a little of each smiling profile is visible; they stand a little left of center, their heads at about 30-40% of the picture height. The grandmother holds her small purple-clay teapot in one hand and points across the water toward the bend of the river with the other; Xiaoman, holding a small teacup in both hands, tilts her head to look where she points. From behind, Xiaoman's braid with its vermilion cord and the wooden comb in the grandmother's white hair are clearly visible. The canal curves away into the distance; plain round red paper lanterns hang along both banks and along the railing of an arched stone bridge in the middle distance, and their warm reflections stretch across the calm water in long golden-red ribbons. At the bend of the river, a little right of center, at about 30-40% of the picture height and about one seventh of the picture width, stands a small old wooden pavilion with four posts and gracefully upturned eaves beside a weeping willow: it is unlit and quiet, a clear dark silhouette against the last soft apricot afterglow on the horizon, the only dark place in the picture. The pavilion has no plaque and no sign. Above, the sky deepens into soft indigo with a thin crescent moon and a few faint stars. The lantern reflections, the curve of the canal and the grandmother's pointing hand all lead the eye to the pavilion. The bottom 30% is the top stone step and calm water with gentle ripples and reflections.
```

### D9-2b、D9-3b　补画店里两张的第 3 版（卡 D9b，同一天）
D9-2、D9-3 的 v1、v2 都画好了，有两处要改：左边的格子窗能清楚看到外面的天空和房子，像玻璃（Fumi 12-08 说过要纸窗，不要玻璃）；D9-3 的蒸笼、桂花糕、紫砂壶大多落在下面三成，会被对话纸片挡住。
第 3 版用下面两条（参考图、REFERENCE、SCENE RULES、傍晚 STYLE 都和 D9-2、D9-3 一样），只改了窗户那一句，D9-3 再把镜头抬高、拉远一点。

D9-2b（卡上写的是存成 `d9-2_ending_sip_v3.png`，可这个名字已经被第一轮按旧提示词画的那张占了，Astra 没有覆盖；**实际的文件是 `d9-2b_ending_sip_v1.png`**，游戏里用的就是它，见 ART_LOG 卡 D9b）：
```
Inside the same cozy old teahouse as in the third reference image, in the evening after closing time: dark wooden beams, two glowing plain red paper lanterns hanging from the beams, a carved wooden lattice window on the left whose panes are backed with translucent cream rice paper, glowing a soft blue-violet from the dusk outside (it is paper, not glass: you cannot see through it, no view of the sky or the houses outside, no reflections), and a wooden shelf of plain tea jars on the right. All the customers have gone. In the middle stands one small square wooden tea table, seen from a slightly raised eye level so the whole tabletop is visible. The grandmother sits on a stool at the right side of the table, holding a tall clear glass of freshly brewed green tea in both hands, the tea leaves unfurling in the water, about to take her first sip, looking at the tea with a quiet, pleased smile. Xiaoman stands at the left side of the table, still holding the round copper kettle with the woven rattan handle from the reference image, leaning forward a little with her lips pressed together, nervous and hopeful as she watches her grandmother. On the table: an open round bamboo steamer of xiaolongbao and a small plate of osmanthus cake glistening with osmanthus honey, like the food reference images; the grandmother's small purple-clay teapot rests on the far corner of the table. The two faces are at about 20-40% of the picture height and the tabletop at about 45-65%; both people and the table are in the middle of the picture. Warm lantern light from above makes the glass, the honey and the steamer glow. The bottom 30% is only the front edge of the table, the table legs and the warm wooden floor in soft shadow.
```
（v0.4.0 复查时发现：上面内容段里的「like the food reference images」是小克的笔误，这一条没有带点心的参考图。出的图点心画得没问题；以后照这一条补画时，把这半句删掉，或者换成文字描述。）

D9-3b（同上：卡上写的 `d9-3_ending_smile_v3.png` 已被占用，**实际的文件是 `d9-3b_ending_smile_v1.png`**）：
```
A few seconds later, at the same small square wooden table inside the same cozy old teahouse as in the third reference image, in the evening after closing time: two glowing plain red paper lanterns, a carved wooden lattice window whose panes are backed with translucent cream rice paper, glowing a soft blue-violet from the dusk outside (it is paper, not glass: you cannot see through it, no view of the sky or the houses outside, no reflections), a shelf of plain tea jars. A warm view at table height, from a little higher and a little further back than a close-up. The grandmother, seated at the right, has just tasted the tea: she holds the tall clear glass of green tea in both hands near her chest, her eyes closed in a gentle, contented smile, her cheeks rosy, deeply pleased and proud. Xiaoman has sat down on a stool across the table on the left, her hands clasped together under her chin in relief and joy, beaming with happy, shining eyes and leaning toward her grandmother. Both are seen from the waist up in three-quarter view, their faces at about 15-35% of the picture height, close together in the middle of the picture. The tabletop between them is at about 50-68% of the picture height, and on it, fully visible above the bottom 30%: the open bamboo steamer of xiaolongbao, the plate of honey-glazed osmanthus cake and the grandmother's small purple-clay teapot. Warm lantern light and soft warm shadows give a cozy, quiet feeling of home. The bottom 30% is only the near edge of the tabletop and the table front in soft shadow, with nothing on it.
```

## 16. D9c：Fumi 看过 v0.4.0 以后重画「第一口茶」和「老茶亭」（2026-12-21）

Fumi 试玩 v0.4.0（第 5 天满分 743）以后说：
- 第二张（第一口茶，用的是 D9-2b）**小满的脸看起来太老了**。小克放大看：D9-2b 写了「lips pressed together, nervous」，画出来嘴是一条弯弯扭扭的抿嘴线，脸颊下面还有细纹，看着就老。台词也改了（「这些都是您教我做的。」「怎么样？」），表情改成**期待**：眉毛微微扬起、眼睛亮、一个小小的笑；明写不要任何皱纹和抿嘴。
- 最后一张（老茶亭）**全部重画**：① 茶亭不像茶亭，只像歇脚的亭子；② 店门口的路直接是台阶下到水里，太难走、不正常。
  改成：店门口是一条平平的石板街，街和河之间有一排齐腰高的石栏杆（石柱加石横栏），两个人站在平地上、栏杆边；附近不画下到水里的台阶。
  对岸的茶亭画大一点（约四分之一画宽），一眼看得出是卖茶的地方：开敞的木亭子，里面有几张方茶桌、矮凳长凳（关着门，凳子倒扣在桌上），后面一张矮柜台上有小炭炉和大铜壶，一架素面茶罐和叠起来的茶杯，檐下卷起的竹帘，台阶边两口大水缸。空了好些年、没点灯，可还完好；靠暮色和河上的灯笼光看得清里面，不画成黑剪影。
  因为不能有字，不画茶旗、招牌，靠茶桌、炉子、铜壶、茶罐让人认出是茶亭。
- 共用的 REFERENCE、SCENE RULES、傍晚 STYLE 和第 15 节一样，一字不改。

### D9-2c　第一口茶（第 3 轮提示词：小满的脸要年轻）
参考图（按顺序，5 张）：`art_ref/xiaoman.png`、`art_ref/waipo.png`、`art_inbox/b2-1_bg_room_v1.png`（店堂）、`art_ref/green_tea.png`、`art_inbox/c6a-2_kettle_v3.png`（水壶）。
```
Inside the same cozy old teahouse as in the third reference image, in the evening after closing time: dark wooden beams, two glowing plain red paper lanterns hanging from the beams, a carved wooden lattice window on the left whose panes are backed with translucent cream rice paper, glowing a soft blue-violet from the dusk outside (it is paper, not glass: you cannot see through it, no view of the sky or the houses outside, no reflections), and a wooden shelf of plain tea jars on the right. All the customers have gone. In the middle stands one small square wooden tea table, seen from a slightly raised eye level so the whole tabletop is visible. The grandmother sits on a stool at the right side of the table, holding a tall clear glass of freshly brewed green tea in both hands, the tea leaves unfurling in the water, about to take her first sip, looking at the tea with a quiet, pleased smile. Xiaoman stands at the left side of the table, still holding the round copper kettle with the woven rattan handle from the reference image, leaning forward a little and watching her grandmother with eager, hopeful eyes, waiting to hear what she thinks. Xiaoman's face must look exactly as young and fresh as in the first reference image: a round, smooth, childlike face with big shining eyes, soft rosy cheeks and a small, simple, gently curved mouth with a hopeful little smile; her eyebrows are raised a little in expectation. There are no wrinkles or lines anywhere on her face: no lines under her eyes, no creases beside her nose or mouth, no wavy or pursed lips, no lips pressed tightly together. On the table: an open round bamboo steamer of plump white xiaolongbao with finely pleated tops and a small plate of pale osmanthus cake glistening with golden osmanthus honey; the grandmother's small purple-clay teapot rests on the far corner of the table. The two faces are at about 20-40% of the picture height and the tabletop at about 45-65%; both people and the table are in the middle of the picture. Warm lantern light from above makes the glass, the honey and the steamer glow. The bottom 30% is only the front edge of the table, the table legs and the warm wooden floor in soft shadow.
```

### D9-4c　河湾那头的老茶亭（第 2 轮提示词：平的石板街、看得出是茶亭）
参考图（按顺序，4 张）：`art_ref/xiaoman.png`、`art_ref/waipo.png`、`art_inbox/d9-1_ending_door_v3.png`（同一个傍晚的茶馆门口和河边的街，游戏里第一张插图）、`art_inbox/b5-1_bg_front_paper_v1.png`（河、石拱桥和柳树的画法）。
```
Later the same evening, by the canal in front of the teahouse. A flat, wide stone-paved street runs along the front of the same old teahouse as in the third reference image; its glowing paper windows and open door are just visible at the far left edge of the picture. Between the street and the canal runs a low stone balustrade along the water's edge: square stone posts joined by a smooth stone rail, about waist height. The street is completely level and safe; the water lies below the stone embankment wall on the other side of the balustrade, and there are no steps going down into the water anywhere near the two figures. Xiaoman and her grandmother stand side by side on the level paving right beside the balustrade, a little left of center, seen from slightly behind and to one side (a three-quarter back view) so a little of each smiling profile is visible, their heads at about 30-40% of the picture height. The grandmother holds her small purple-clay teapot in one hand and points across the water with the other; Xiaoman, holding a small teacup in both hands, tilts her head to look where she points. From behind, Xiaoman's braid with its vermilion cord and the wooden comb in the grandmother's white hair are clearly visible.
Across the canal, on the opposite bank a little right of center, stands an old riverside tea pavilion. It must clearly be a small place for serving tea, not just a garden gazebo or a resting shelter: an open-sided wooden pavilion about twice as wide as it is deep, with dark grey roof tiles and gracefully upturned eaves, standing on a low stone platform on the bank behind its own low wooden railing. Under its roof, clearly visible through the open sides: three or four small square wooden tea tables with low wooden stools and benches, some stools stacked upside-down on the tables because it is closed; along the back, a low wooden counter with a small clay charcoal stove and a big round copper kettle on it, and a wooden shelf of plain round clay tea jars and stacked teacups. Rolled-up bamboo blinds hang under the eaves, and two large glazed water jars stand beside the pavilion. It looks old, quiet and empty: no lamps are lit inside and a few fallen willow leaves lie on its floor, but it is still sound and tidy, as if waiting to be used again. It is big enough to read clearly: about one quarter of the picture width, its roof at about 25-35% of the picture height, with a weeping willow leaning over it. Although no lamps are lit inside, the soft blue dusk light and the glow of the lanterns along the canal let us see its tables, stove and kettle clearly; it is the quiet, slightly darker place in the picture, not a black silhouette.
Plain round red paper lanterns hang along the teahouse eaves and along the near bank, and their warm reflections stretch across the calm water in long golden-red ribbons that lead the eye to the pavilion; far down the canal, an arched stone bridge crosses the water in the distance. Above, the sky deepens from the last soft apricot afterglow on the horizon into soft indigo with a thin crescent moon and a few faint stars. The bottom 30% is the level stone paving and the foot of the stone balustrade, simple and calm.
```

## 17. D9d：Fumi 看过 v0.4.1 以后再改「第一口茶」和「老茶亭」（2026-12-21）

Fumi 试玩 v0.4.1 以后说两张都还要改：
- **第一口茶**：重画的 D9-2c 3 号，小满变成和平时立绘一样往上看，没在看外婆，**错得更多**。上一版（D9-2b，v0.4.0 用的）**脸的朝向和表情都没问题，只是有法令纹、显老**。
  所以这张**不重画**：回到 D9-2b，小克用代码只擦掉脸上的几道线（嘴左边的「(」、左眼下面脸颊上的几道短线、眉心几道淡淡的竖线，B 版再擦掉两只眼睛上面的弯线），别的像素一个不动。做法见 `tools/day1_art.py` 的 `erase_lines` 和 ART_LOG「卡 D9d」。
- **老茶亭**：D9-4c 1 号的问题比上一版还大：① 对岸的茶亭是建在水边的石台上，正面没有栏杆，石台边直接就是水，「直接通往水里」；② 对岸走路的两个人走在房子和水之间很窄的一条边上。
  改成：河窄一点，对岸近一点、看得清；**对岸和这边一样**：石头河岸上一排连着的石栏杆，栏杆后面是一条宽宽的、平的石板街；茶亭在街的那一边、离水远远的，在干地上，踩两三级宽石阶从街上上去，后面是柳树、别的树和白墙黑瓦的房子。对岸什么都不碰水：没有平台、码头、下水的台阶，栏杆不断开。**对岸和远处都不画人**（画面里只有小满和外婆）；远处的河两边也是宽街加栏杆，或者房子的墙直接立在石岸上，**哪里都没有水边的窄路**。
  这边（店门口）Fumi 没说有问题，大体和 D9-4c 一样，改了三处：镜头稍微抬高一点；栏杆从画面左边一直连到右边，两头都有石柱（D9-4c 1 号栏杆最左头没有立柱）；「两个人附近」没有下到水里的台阶，改成「哪里都」没有。
  一共画 6 张：D9-4d 3 张不带上一版（参考图和 D9-4c 一样 4 张，对岸只照文字画）；D9-4e 3 张多带一张 D9-4c 1 号当参考图，让这边的街、栏杆、店门、两个人照它画，对岸照文字全部重画。
- 共用的 REFERENCE、SCENE RULES、傍晚 STYLE 和第 15 节一样，一字不改。

### D9-4d　河湾那头的老茶亭（第 3 轮提示词：对岸也是宽街、茶亭在干地上）
参考图（按顺序，4 张）：`art_ref/xiaoman.png`、`art_ref/waipo.png`、`art_inbox/d9-1_ending_door_v3.png`（同一个傍晚的茶馆门口和河边的街）、`art_inbox/b5-1_bg_front_paper_v1.png`（河、石拱桥和柳树的画法）。
```
Later the same evening, by the canal in front of the teahouse, seen from a slightly raised eye level. A flat, wide stone-paved street runs along the front of the same old teahouse as in the third reference image; its glowing paper windows and open door are just visible at the far left edge of the picture. Between the street and the canal runs a low stone balustrade along the water's edge: square stone posts joined by a smooth stone rail, about waist height, unbroken from the left edge of the picture to the right edge, with a stone post at each end. The street is completely level and safe; the water lies below the stone embankment wall on the other side of the balustrade, and there are no steps going down into the water anywhere. Xiaoman and her grandmother stand side by side on the level paving right beside the balustrade, a little left of center, seen from slightly behind and to one side (a three-quarter back view) so a little of each smiling profile is visible, their heads at about 30-40% of the picture height. The grandmother holds her small purple-clay teapot in one hand and points across the water with the other; Xiaoman, holding a small teacup in both hands, tilts her head to look where she points. From behind, Xiaoman's braid with its vermilion cord and the wooden comb in the grandmother's white hair are clearly visible.
The canal here is not wide, so the opposite bank is close and easy to see. The opposite bank is built just like the near bank: a stone embankment wall rises from the water, topped by the same low stone balustrade, unbroken along the whole water's edge, and behind that balustrade runs a wide, level stone-paved street, clearly visible as a broad band of paving. On the far side of that street, right of center and set well back from the water, stands an old tea pavilion on dry land: between the pavilion and the water lie the whole width of the street and the balustrade. The pavilion stands on a low stone base, with two or three wide stone steps leading up to it from the street; behind and beside it are a weeping willow, other trees and the white walls and dark tile roofs of houses, so it clearly belongs to the street and is nowhere near the water's edge. Nothing on the opposite bank touches the water: no platform, deck, jetty or steps reach the water, and there is no gap in the balustrade.
The tea pavilion must clearly be a small place for serving tea, not just a garden gazebo or a resting shelter: an open-sided wooden pavilion about twice as wide as it is deep, with dark grey roof tiles and gracefully upturned eaves. Under its roof, clearly visible through the open sides: three or four small square wooden tea tables with low wooden stools and benches, some stools stacked upside-down on the tables because it is closed; along the back, a low wooden counter with a small clay charcoal stove and a big round copper kettle on it, and a wooden shelf of plain round clay tea jars and stacked teacups. Rolled-up bamboo blinds hang under the eaves, and two large glazed water jars stand beside the pavilion. It looks old, quiet and empty: no lamps are lit inside, the stove is cold with no fire, and a few fallen willow leaves lie on its floor, but it is still sound and tidy, as if waiting to be used again. It is big enough to read clearly: about one quarter of the picture width, its roof at about 20-30% of the picture height. Although no lamps are lit inside, the soft blue dusk light and the glow of the lanterns along the canal let us see its tables, stove and kettle clearly; it is the quiet, slightly darker place in the picture, not a black silhouette.
Nobody is on the opposite bank or anywhere else in the picture except Xiaoman and her grandmother. Where the canal continues into the distance, its banks are lined with the same wide streets behind stone balustrades, or with house walls standing straight on the stone embankment; there are no narrow paths or ledges along the water's edge anywhere in the picture. Plain round red paper lanterns hang along the teahouse eaves and along the near bank, and their warm reflections stretch across the calm water in long golden-red ribbons that lead the eye to the pavilion; far down the canal, an arched stone bridge crosses the water in the distance. Above, the sky deepens from the last soft apricot afterglow on the horizon into soft indigo with a thin crescent moon and a few faint stars. The bottom 30% is the level stone paving and the foot of the stone balustrade, simple and calm.
```

### D9-4e　同上，多带一张上一版当参考图
参考图（按顺序，5 张）：D9-4d 的 4 张，再加 `art_inbox/d9-4c_ending_pavilion_v1.png`（上一版，v0.4.1 用的）。
内容段 = 下面这一句 + 空一行 + D9-4d 的整段内容，一字不改：
```
The fifth reference image is an earlier version of this picture. Keep its near side much as it is: the teahouse front at the left edge, the level stone street, the stone balustrade and the two figures. But its opposite bank is wrong: the pavilion's stone platform drops straight into the water and the path along the water is too narrow. Redraw the whole opposite bank exactly as described below, not as in that image.
```

## 18. D10：地图、小铺的升级、装修（2026-12-21，做 R4 时）

R4 要做第一章的地图（看每一天、过了几颗星）、小铺（用赚的钱买升级和装修）、图鉴。图鉴用现有的茶和点心的原图，不另外画。这次要画的：

| 编号 | 画什么 | 用在哪里 | 在手机上多大 |
|---|---|---|---|
| D10-1 | 第一章的地图（老街鸟瞰） | 地图画面，铺满整个屏幕 | 全屏 |
| D10-2 | 长嘴铜壶 | 升级「长嘴铜壶」：换掉柜台上的水壶（泡茶 3 秒变 2 秒） | 约 70pt 宽 |
| D10-3 | 瓜子小碟 | 升级「瓜子小碟」：每张茶桌上摆一碟（客人更有耐心） | 约 36pt 宽 |
| D10-4 | 留声机（后来没用，换成 D10-8） | 升级「留声机」：摆在店里右边柜子顶上（门口排队的客人等得更开心） | 约 55pt 高 |
| D10-5 | 宫灯 | 装修「宫灯一对」：盖在店里原来那两盏圆红灯笼上 | 约 50pt 宽 |
| D10-6 | 山水画（横幅） | 装修「山水画」：挂在店堂正中那面白墙的高处 | 约 280pt 宽 |
| D10-7 | 鸟笼 | 装修「画眉鸟笼」：挂在门外的屋檐下，从门洞里看得见 | 约 45pt 宽 |
| D10-8 | 留声机放在小花几上（补画，换掉 D10-4） | 升级「留声机」：立在右边柜子和门之间的地上 | 约 120pt 高 |
| D10-9 | 鸟笼重画（补画，改 D10-7 的几处毛病） | 装修「画眉鸟笼」：挂在门外的屋檐下，从门洞里看得见 | 约 45pt 宽（提示词里写的） |

（最后一列是画图时的打算。放进游戏以后实际的大小：宫灯约 68pt 宽、山水画约 220pt 宽、花几留声机约 135pt 高，鸟笼 v0.4.4 起约 37pt 宽（v0.4.3 约 46pt），见 `src/scenes/day/shopDecor.ts`。）

「旺火」「双层蒸笼」两个升级不用画：旺火由游戏在泥炉的炉口加一团跳动的火光；双层蒸笼把现在的蒸笼叠两层（v0.3.2 加高竹壁就是为这个）。
「小伙计」这次先不做：店里没有他站的地方，还要画一套动作；前期也要妈妈自己动手。留到第 2 章换新场景时再做。

每条提示词怎么拼（中间空一行，每一段一字不改）：
- D10-1 地图：内容段 + 下面的 MAP RULES + 第 2 节的 STYLE；
- 柜台、茶桌上的（D10-2、D10-3）：内容段 + 下面的「柜台 REFERENCE」+ 第 2 节的 OBJECT RULES + 第 2 节的 STYLE；
- 店里的（D10-4～D10-7）：内容段 + 下面的「店堂 REFERENCE」+ 第 2 节的 OBJECT RULES + 第 2 节的 STYLE；
- D10-8、D10-9（补画）：内容段 + 「店堂 REFERENCE」+ 各自下面写的那一句（The second attached image ...）+ 第 2 节的 OBJECT RULES + 第 2 节的 STYLE。

MAP RULES：
```
MAP RULES: one finished, full-bleed illustration for a game's chapter map screen: a wide landscape picture exactly twice as wide as it is tall (2:1), opaque, painted edge to edge, with no border, no frame and no scroll edges. The top 15% of the picture holds only soft, distant rooftops, treetops and warm hazy sky; the bottom 20% holds only calm water or plain stone paving, because buttons will be placed there. Keep the outer 8% on the left and right free of anything important, because narrow phones crop the sides. There is no writing of any kind anywhere: every lantern is completely plain; no signboards, plaques, couplets, banners or flags with writing; no map labels, no compass rose, no legend, no numbers.
```

柜台 REFERENCE：
```
REFERENCE: The first attached image shows four objects that are already in the game: a clay stove, a wooden tea tray, a glass of green tea and a wooden bucket. Match them exactly in viewing angle: seen from the front and only slightly from above (about 20 degrees), so every round opening or rim appears as a thin, flat ellipse only about one quarter as tall as it is wide, and the front side of each object is clearly visible. Match them also in art style: the same soft watercolor washes and rice-paper grain, the same thin dark tea-brown outline weight, the same warm upper-left afternoon light and the same palette.
```

店堂 REFERENCE：
```
REFERENCE: The first attached image is the inside of the old teahouse where this object will be placed. Match it exactly in art style: the same soft watercolor washes and rice-paper grain, the same thin dark tea-brown outline weight, the same warm upper-left afternoon light and the same palette, so the object looks as if it was painted together with that room. Draw only the object itself, not the room.
```

### D10-1　第一章的地图（老街鸟瞰）
不透明，比例 2:1。参考图（按顺序）：`art_ref/bg_teahouse.png`（画风）、`art_inbox/b5-1_bg_front_paper_v1.png`（清风茶馆的门脸）、`art_inbox/d9-4e_ending_pavilion_v3.png`（河对岸的老茶亭：第一章结尾提到的、第二章要去的地方）。
地图上每一天的圆印章、星星由游戏来画，画里只要五处一眼分得开的地方，每处前面留一小块空的石板地。
```
A picture-book illustrated map of one small old Jiangnan water-town street, for the chapter map of a cozy teahouse game. Seen from high above at a steep three-quarter bird's-eye angle, like a beautifully painted storybook map, in warm golden afternoon light. A calm jade-green canal flows across the whole picture from the left edge to the right edge in a gentle S-curve, with weeping willows along its banks. A pale stone-paved lane runs along the near (lower) bank, and two arched stone bridges cross the canal. Along the lane, five small landmarks stand one after another from left to right, evenly spaced across the middle band of the picture, each clearly separated from the next, and each with a small open patch of plain stone paving in front of it:
(1) near the left, the same small old teahouse as in the second reference image: cream plaster walls, dark wooden posts, a grey tiled roof with upturned eaves, lattice windows backed with rice paper, an open double wooden door and two plain round red lanterns at the door;
(2) the foot of an arched stone bridge, with a small wooden breakfast cart stacked with round bamboo steamer baskets;
(3) a small walled courtyard with a big old osmanthus tree in full golden bloom, its tiny golden flowers scattered on the paving;
(4) the gateway of a small old village school: a white wall with a black-tiled gate roof, a wooden double door standing open and a big camphor tree behind the wall;
(5) near the right, an open-air wooden opera stage for the temple fair, with strings of plain round red paper lanterns and plain colored cloth bunting with no writing.
Far away in the upper right, across a wide bend of the canal, the same old riverside tea pavilion as in the third reference image stands on dry land among willows, half hidden in soft golden mist, like a promise of the next chapter.
Around and between the landmarks: grey-tiled rooftops, white walls, little gardens, small wooden boats moored beside the stone embankments, a few ducks on the water. No people, or only a few tiny faceless figures far away. The whole map is warm, peaceful and inviting, with clear, readable shapes that stay recognizable on a phone screen.
```

### D10-2　长嘴铜壶（升级：换掉柜台上的水壶）
透明背景，OBJECT。参考图（按顺序）：`art_ref/counter_angle.png`（角度）、`art_inbox/c6a-2_kettle_v3.png`（现在柜台上的水壶：新的要一样大、一样的画风，但一眼看得出是更好的新壶）。比例 1:1。
柜台 REFERENCE 后面再加一句（只这一条加）：
```
The second attached image is the plain red-copper kettle the teahouse uses now. The new kettle must be about the same size and drawn in the same style, but clearly different at a glance: brighter, golden and with a long spout.
```
```
An upgraded water kettle for a teahouse counter: a gleaming, polished golden-brass kettle with a round, slightly squat body, a domed lid with a small round knob, a tall arched handle wrapped in dark rattan, and a long, slender, gracefully curved gooseneck spout that rises from the lower front of the body and reaches up and out to the right, its tip pointing up and to the right, like the long-spout kettles that skilled teahouse waiters pour from. The brass is bright warm gold with soft highlights and a faint hammered texture, clearly brighter and more golden than a reddish copper kettle. Including the spout, the whole kettle is about 1.3 times as wide as it is tall. Seen from the front and only slightly from above. Bold, simple silhouette, recognizable when shown about 70 points wide on a phone.
```

### D10-3　瓜子小碟（升级：每张茶桌上摆一碟）
透明背景，OBJECT。参考图（按顺序）：`art_ref/counter_angle.png`（角度）。比例 3:2（横）。
```
A small saucer of free nibbles set out on a table in an old Chinese teahouse: a shallow round celadon-green porcelain saucer heaped with roasted sunflower seeds in their striped black-and-white shells, with a few roasted peanuts in their shells on top. Seen from the front and only slightly from above, so the rim of the saucer is a thin, flat ellipse and the little heap of seeds rises above it. Small and low: about three times as wide as it is tall. Bold, simple silhouette, recognizable when shown about 36 points wide on a phone.
```

### D10-4　留声机（升级：摆在右边柜子顶上）
透明背景，OBJECT。参考图（按顺序）：`art_ref/bg_teahouse.png`（店堂，它会摆在右边那个木柜的顶上）。比例 1:1。
```
An antique wind-up gramophone from the 1930s, as might stand in an old Chinese teahouse: a square box of warm dark wood with small brass corner trims, a small brass crank handle on its right side, a black record on the turntable, a slim brass tone arm, and a big flower-shaped horn of polished brass with flared petal-like edges, rising from the back of the box and opening toward the upper left. Warm golden brass with soft highlights. Seen from the front at about eye level, slightly from below, so the top of the box is only barely visible, because it will stand on top of a tall cabinet. Bold, simple silhouette, recognizable when shown about 55 points tall on a phone.
```

### D10-5　宫灯（装修「宫灯一对」：盖在原来的两盏圆红灯笼上）
透明背景，OBJECT。参考图（按顺序）：`art_ref/bg_teahouse.png`（店堂；新宫灯要比顶上那两盏素面圆红灯笼更讲究，盖上去要把它们整个遮住）。比例 2:3（竖）。
```
A traditional Chinese palace lantern (gongdeng) hanging from an old teahouse ceiling: a hexagonal frame of carved dark rosewood with six glowing panels of warm cream-red silk, each panel painted with a simple sprig of pink plum blossoms (flowers only, no characters or symbols), small carved wooden scroll crests rising from the top corners, and long vermilion-red silk tassels hanging from each lower corner and from the bottom center. It hangs from a short dark cord at the top center. Seen straight from the front at eye level, symmetrical. Including the tassels, it is about 1.6 times as tall as it is wide. Warm light glows softly through the silk. It must look clearly richer and more elaborate than a plain round red paper lantern. Bold, simple silhouette, recognizable when shown about 50 points wide on a phone.
```

### D10-6　山水画（装修「山水画」：挂在正中那面白墙的高处）
透明背景，OBJECT。参考图（按顺序）：`art_ref/bg_teahouse.png`（店堂，挂在两根柱子中间那面米白墙的高处）。比例 3:2（横；画本身约 3:1，四周留空）。
```
A horizontal Chinese landscape painting mounted as a hanging scroll for a teahouse wall: a long, low painting about three times as wide as it is tall, mounted on cream silk with a narrow pale-celadon silk border and slim dark wooden rods at its left and right ends. Inside, a gentle ink-and-light-color landscape: soft blue-green misty mountains, a calm river with one tiny boat, a few pine trees and a small pavilion on a hill, with plenty of empty misty space. Absolutely no calligraphy, no poem, no red seal stamps and no signature anywhere on it. Seen straight from the front, flat. Calm, mostly light tones, so it sits quietly on a cream plaster wall. Bold, simple outline, recognizable when shown about 280 points wide on a phone.
```

### D10-7　鸟笼（装修「画眉鸟笼」：挂在门外屋檐下）
透明背景，OBJECT。参考图（按顺序）：`art_ref/bg_teahouse.png`（店堂，从右边的门洞里看得见它挂在门外）。比例 2:3（竖）。
```
A traditional round Chinese bamboo bird cage, the kind old men hang under the eaves of a teahouse: a dome-topped cylinder of thin golden bamboo bars, with a carved wooden hook and a short cord at the top, a dark wooden base ring, a small white porcelain water cup clipped inside, and a little perch. On the perch sits one small, plump songbird (a hwamei thrush): warm olive-brown feathers, a white ring around its eye that runs back in a short line, a pale yellow beak, looking cheerfully to the left. Seen from the front at about eye level. About 1.5 times as tall as it is wide. Bold, simple silhouette, recognizable when shown about 45 points wide on a phone.
```

### D10-8　留声机放在小花几上（升级「留声机」：摆在门边的地上）
2026-12-21 补画。D10-4 的留声机摆在右边柜子顶上试过：右边座位一坐人，点单气泡正好把柜顶整个盖住，门口有人排队时（音符该冒出来的时候）三个座位都坐满了，留声机一直看不见。
改成连花几一起画，立在柜子和门之间的地上（那里不会被气泡和客人挡住）；人站着看矮几上的东西本来就是略俯视，D10-4 三张都画成俯视的问题也顺便没了。
透明背景，OBJECT。参考图（按顺序）：`art_ref/bg_teahouse.png`（店堂，立在右边木柜和门之间的地上）、`art_inbox/d10-4_gramophone_v1.png`（留声机照这个样子画）。比例 2:3（竖）。
店堂 REFERENCE 后面再加一句（只这一条加）：
```
The second attached image shows the gramophone to draw: keep its look (dark wooden box with brass corners and a plum-blossom panel, black record, brass tone arm, big flower-shaped brass horn), but stand it on the flower stand and turn its horn to open toward the upper right.
```
```
An antique wind-up gramophone standing on a tall, slender Chinese flower stand, as might stand on the floor beside the door of an old Chinese teahouse. The stand is carved dark rosewood: a small square top with a slightly overhanging edge, simple carved aprons under the top, four tall, slim, straight legs, and a low shelf joining the legs just above the floor. On top of the stand sits the gramophone: a square box of warm dark wood with small brass corner trims, a small brass crank handle on its left side, a black record on the turntable, a slim brass tone arm, and a big flower-shaped horn of polished brass with flared petal-like edges, rising from the back of the box and opening toward the upper right. The stand is a little taller than the gramophone; the whole piece is about 2.5 times as tall as it is wide and stands upright on its four feet. Seen from the front at a standing adult's eye level, so the top of the stand and the record are seen only slightly from above, as thin flat shapes. Warm golden brass with soft highlights. Bold, simple silhouette, recognizable when shown about 120 points tall on a phone.
```

### D10-9　鸟笼重画（装修「画眉鸟笼」：照 d10-7 v3 的样子，改掉几处毛病）
2026-12-21 补画（v0.4.4）。Fumi 看过 v0.4.3，说鸟笼可以照小克发现的问题再改一下，改不好就用现在这张。d10-7 v3 的毛病：
一根笼条插进水罐口、另一根从水罐前面整根穿过（后来核实员指出：前排笼条从杯子前面过本身没错，错在旁边那根又插进杯口，两根前后不一致）；鸟头在前排笼条前面、尾巴在后面，前后不一致；看得到笼底（是从上往下看的，可它挂在门外屋檐下、比人眼高，该从下往上看）；顶上没有木钩，红绳顶端被平着切断。
游戏里鸟笼挂在门洞里（门外屋檐下），绳子往上伸到门楣后面去（游戏把门洞以外的部分遮掉），所以顶上画一个木钩、钩上挂一段红绳就够了；整只比 d10-7 稍矮一点（约 1.6 倍高于宽），在 15 Plus 上才不会被门口排队客人头上的小茶杯盖住底座。
透明背景，OBJECT。参考图（按顺序）：`art_ref/bg_teahouse.png`（店堂，从右边的门洞里看得见它挂在门外）、`art_inbox/d10-7_bird_cage_v3.png`（现在游戏里的鸟笼，照它的样子画）。比例 2:3（竖）。
店堂 REFERENCE 后面再加一句（只这一条加）：
```
The second attached image shows the bird cage that is in the game now: keep its look and colors (thin golden bamboo bars, the carved crest at the top, the reddish wooden base ring with its carved cloud pattern, the same hwamei thrush and the same little white cup), but draw it as described here, which fixes several mistakes in it.
```
```
A traditional round Chinese bamboo bird cage hanging high under the eaves outside an old teahouse door: a dome-topped cylinder of thin golden bamboo bars with a carved crest at the top, a reddish carved wooden base ring, and above the crest a small carved wooden hook curving over like a question mark; a thin red cord is looped over the hook and rises straight up, ending in a small knot near the top of the picture. The cage hangs above the viewer's eye level, so it is seen slightly from below: the horizontal hoops of the cage and the wooden base curve gently upward in the middle, the underside of the wooden base is just visible as a thin flat ellipse, and the floor inside the cage cannot be seen at all. Inside the cage, completely behind the front bars: one small, plump songbird (a hwamei thrush) with warm olive-brown feathers, a white ring around its eye that runs back in a short line and a pale yellow beak, sitting on a little perch and looking cheerfully to the left; the front bars pass in front of its whole body, its head and its tail alike. A small white porcelain water cup hangs on the inside of the bars at the left, also completely behind the front bars, with no bar passing through it or into its opening. The gaps between all the bars are completely empty and see-through. Including the hook, about 1.6 times as tall as it is wide. Bold, simple silhouette, recognizable when shown about 45 points wide on a phone.
```

---

## 19. D11：手机桌面的图标（2026-12-22，初版收尾 R6）

现在桌面图标还是里程碑 ② 小克用代码画的临时图标（一只扁平的盖碗），初版要换成正式美术。妈妈在桌面上看到的就是它，下面系统会写「午后茶馆」四个字，所以图里**不要字**。
iPhone 桌面上图标约 60pt 见方，系统自己切圆角，透明的地方会变成黑色，所以**整张铺满、不透明**；主体放在中间约 70% 的范围里（四角会被切掉，安卓的「可裁切图标」只保证中间 80% 的圆）。
两种构图各画两张，让 Fumi 挑：A 是一杯茶加一笼小笼包（游戏里最常端的东西），B 是茶馆的门脸（标题画面那一间）。比例 1:1，不透明，不用 OBJECT RULES。

### D11-1　图标 A：一盏茶和一笼小笼包
参考图（按顺序）：`art_ref/green_tea.png`（游戏里的绿茶）、`art_ref/xiaolongbao.png`（游戏里的小笼包）。
```
A square app icon for a cozy teahouse game, painted as one complete picture that fills the whole square edge to edge, with no transparent areas and no border. In the center, slightly from above: a celadon-green porcelain teacup of clear green tea on a small saucer, and just behind it to the right a round bamboo steamer basket with its lid off, holding plump, glossy xiaolongbao soup dumplings; two or three soft wisps of painted steam rise from them. One small sprig of golden osmanthus flowers lies in front. The cup and the steamer look like the two attached reference images (the same cup, the same steamer and dumplings). Background: a warm apricot-to-honey watercolor wash with a soft glow of afternoon sunlight from the upper left, plain and uncluttered, slightly darker toward the edges. Keep the cup, the steamer and the steam inside the central 70% of the square; the corners hold only background. Bold, simple shapes with clear contrast against the background, so it is still easy to recognize when shown only 60 points wide on a phone home screen.
```

### D11-2　图标 B：茶馆的门脸
参考图（按顺序）：`art_inbox/b5-1_bg_front_paper_v1.png`（游戏里茶馆的门脸，标题画面和加载画面的背景）。
```
A square app icon for a cozy teahouse game, painted as one complete picture that fills the whole square edge to edge, with no transparent areas and no border. In the center: the front of the small old Jiangnan teahouse from the attached reference image, simplified for an icon and seen straight on: a dark grey tiled roof with gently upturned eave corners, warm wooden pillars, the two wooden doors open with warm light inside, a blank dark wooden signboard above the doors (with nothing written on it), and two round red paper lanterns hanging from the eaves on either side, glowing softly. Behind and around it: a warm apricot-and-gold watercolor sky of late afternoon and a hint of green willow leaves at one upper corner. Keep the building inside the central 70% of the square; the corners hold only sky and soft background. Bold, simple shapes with clear contrast, few small details, so it is still easy to recognize when shown only 60 points wide on a phone home screen.
```

---

## 20. E1：第二章的两样样张（2026-12-23，第二章第 ① 步）

Fumi 同意第二章「河边茶亭」的设计以后，先画两样给 Fumi 看方向：**从茶亭里往外看的河边远景**，和**学生妹妹的深秋新衣服**（Fumi 说老客人都要继续来，可以给她设计一套新衣服）。试玩版里用的是代码画的临时图，这两样先不进游戏。

河边远景的位置是照示意图定的：画面下面三分之一会被柜台盖住，上面一成会被茶亭的屋檐盖住，客人坐在中间；茶亭的柱子、屋檐、竹帘、桌子、来买茶点的船以后都单独画，盖在上面。Fumi 会看：路宽不宽、水和岸怎么接、船钻不钻得过桥洞、东西是不是站在该站的地方。

### E1-1　河边远景（站在茶亭里往外看）
参考图（按顺序，2 张）：`art_inbox/b5-1_bg_front_paper_v1.png`（对岸那间就是它；白墙、河、柳树的画法）、`art_inbox/d9-4e_ending_pavilion_v3.png`（同一条河，从对岸看过来的样子：栏杆、石板街、石头河岸、石拱桥都照它；时间换成白天，人和茶亭不要画）。比例 2:1（横），不透明，不用 OBJECT RULES。
```
A wide background painting for a game: the view across a canal in an old Jiangnan water town, seen straight on from a slightly raised eye level by someone standing inside a riverside tea pavilion and looking out. The pavilion itself is NOT in the picture: no pillars, no roof, no eaves, no blinds, no tables, no counter. It is a clear, mild morning in late autumn, early November.
From top to bottom the picture is built in clean horizontal layers. The top 22% is a pale, soft sky with a few thin clouds. Between about 22% and 38% of the height lies the opposite bank: a row of low old houses with white plaster walls and dark grey tile roofs behind a wide, level stone-paved street; the street is edged by a low stone balustrade, unbroken along the whole water's edge, standing on a stone embankment wall that drops straight into the water. Between about 38% and 54% is the canal: calm jade-green water with gentle ripples and soft reflections. In front of it runs the near bank's own low stone balustrade, square stone posts joined by a smooth stone rail, its top at about 46% and its foot at about 55% of the height, with the water visible above and between its posts. Everything below 55% is the near bank's wide, flat stone-paved street, simple and calm, with large plain paving slabs and soft morning light, because the lower part will be covered by the game's counter.
Right of the center, on the far side of the opposite street, stands the same small teahouse as in the first reference image, seen small and straight on: its dark grey tiled roof with upturned corners, a blank wooden signboard with nothing written on it, open wooden doors, paper windows and two round red lanterns. It is clearly recognizable but only about one seventh of the picture width.
At the right side of the picture the canal bends away from us into the distance, and there an arched stone bridge crosses it, seen from a three-quarter angle, about one quarter of the picture width: one high, round, wide-open arch with water flowing through it, clearly tall and wide enough for a canopied boat to pass under, a gently rising stepped deck with stone railings, one end resting on the opposite street and the near end coming down in broad stone steps onto our own street at the far right edge, so people can walk across.
At the far left the near balustrade has one opening between two stone posts, and there a short, sturdy stone landing stage reaches a little way out into the canal, level with the street; at its outer end only the top one or two stone steps leading down to the water can be seen. This is the only gap in the near balustrade.
In the middle of the canal, just left of the bridge, one small wooden river boat glides from right to left toward the landing stage: a slender dark-brown wooden hull sitting properly in the water with small ripples around it, a rounded woven-bamboo canopy amidships, a small red triangular pennant at the bow, and one small boatman in a cone-shaped bamboo hat and dark-blue jacket standing at the stern, working a long sculling oar. The boat is about one eighth of the picture width.
Late-autumn plants: behind the houses left of the center, one old Chinese tallow tree with bright red and orange leaves; two or three weeping willows with sparse yellow-green leaves on the opposite street; a clump of tall reeds with soft white plumes at the foot of the bank near the bridge; a few fallen leaves on the paving. No ginkgo, no lotus, no flowers in bloom.
Nobody is in the picture except the boatman. There are no paths or ledges between any building and the water, nothing hangs over the water except the bridge and the landing stage, and all buildings stand on dry ground behind their street.
```

### E1-2　学生妹妹的深秋新衣服（三套，各画一张）
Fumi 2026-12-23：「学生妹妹可以继续来……也可以为她设计一套新衣服，我觉得玩家已经认识的老角色不来了有点可惜。」所以人、发型、头绳、书包、挂件、动作都不变，**只换衣服**，一眼认得出是她。奶奶穿的是深蓝碎花、小哥是浅衬衫加棕色背包，颜色和她们错开。
参考图（按顺序，3 张）：`art_ref/student_wait.png`（她本人）、`art_ref/grandma_wait.png`、`art_inbox/c6b-1_worker_wait_v3.png`（只当画风）。透明背景，OBJECT，比例 2:3（竖）。
三条共用的 REFERENCE 段（放在每条内容的前面）：
```
REFERENCE: The first attached image is the girl herself. Draw exactly the same girl again, so that a player who already knows her recognizes her at first glance: the same round face, the same big brown eyes, rosy cheeks and happy open-mouthed smile, the same head tilt and gaze, the same dark hair with a straight fringe and two short bouncy low pigtails tied with apricot-orange ribbons, the same body proportions and height, the same three-quarter view facing the right side of the picture, the same pose with both hands holding her backpack straps and up on her toes a little, and the same small apricot-colored canvas backpack with the tiny golden osmanthus-flower charm. ONLY her clothes and shoes change. The other attached images show other characters from the same game; use them only to match the art style, line weight and light, and do not copy them.
```

#### E1-2a　砖红牛角扣大衣
```
Her late-autumn outfit: a cozy short duffel coat in warm brick red, reaching to mid-thigh, with a hood lying flat at the back under the backpack, three wooden toggle buttons with cord loops down the front and two patch pockets; the rolled collar of a cream knitted sweater shows at the neck, and cream knitted cuffs peek out of the sleeves. Below it the hem of her navy-blue pleated skirt just shows, with thick dark-brown knitted tights and round-toed brown leather ankle boots.
```

#### E1-2b　米白粗针织毛衣加杏色围巾
```
Her late-autumn outfit: a chunky cable-knit sweater in cream white with slightly long sleeves, and a soft thick apricot-orange knitted scarf wrapped once around her neck with one short fringed end hanging in front; her navy-blue pleated skirt to just above the knee, thick dark-brown knitted tights, and red-brown canvas high-top shoes with cream laces.
```

#### E1-2c　青绿盘扣小棉袄
```
Her late-autumn outfit: a short, softly padded traditional Chinese cotton jacket in muted jade green with a small stand-up collar, cloth frog-knot buttons down the front in darker green, and a narrow edge of cream fleece at the collar, cuffs and hem; plain, with no pattern on the fabric. Below it navy-blue corduroy trousers, slightly loose and turned up once at the ankle, with thick cream socks and red-brown cloth shoes.
```

### E1-1b　河边远景第二轮（以 E1-1 v1 为底，改三处）
小克审第一轮（2026-12-23）：两张的方向都对，对岸那间一眼认得出是自家茶馆，桥洞够高、船也好好浮在水上。要改的：
1. **埠头的石阶画成了往上走**（像个小台子，两张都是），船没法靠。改成和街一样平的石头平台，边上两根拴船的木桩；往下的台阶藏在平台外沿下面，从茶亭里看不见。
2. **近处的石板街太窄**，栏杆的脚在画面八成高的地方。客人和桌子要站在这条街上，下面还要放柜台。栏杆要往上挪，街占下面四成。
3. **对岸的街太窄**，房子几乎贴着栏杆（Fumi 上一章就提过，路要宽）。
参考图（按顺序，2 张）：`art_inbox/e1-1_river_v1.png`（上一轮的 1 号，照它改）、`art_inbox/b5-1_bg_front_paper_v1.png`（对岸那间茶馆）。比例 2:1（横），不透明，不用 OBJECT RULES。画 3 张。
```
Repaint the first reference image as an improved version of the same picture: the same view across the canal, the same late-autumn morning light and colors, the same row of old houses, the same small teahouse with two red lanterns right of the center, the same red-leaved tree and willows, the same arched stone bridge on the right with broad stone steps coming down onto our street, the same reeds, and the same little boat with a woven-bamboo canopy, a red triangular pennant and one boatman, gliding toward the left. Keep the same painting style. Change only these three things:
1. THE FRAMING: we stand a little farther back and look slightly lower, so there is much more of our own street in the foreground and less sky. The wide, flat stone-paved street on our side fills the whole lower 40% of the picture, calm and empty, with large plain slabs and only a few fallen leaves. The foot of our own stone balustrade is at about 60% of the picture height and its top at about 51%, never lower. Above it come the canal, the opposite bank, the houses, and at the top only a narrow band of sky, about 12% of the height, above the roofs.
2. THE LANDING STAGE at the far left: remove the raised stone steps completely. In the single opening of our balustrade the paving simply continues straight out over the water as a short, flat, sturdy stone jetty, exactly level with the street, like a low stone tongue with a clean straight outer edge and water on three sides. Nothing on it is higher than the street: no steps, no blocks, no platform on top. Two short, thick wooden mooring posts stand at its outer corners, one with a loop of rope around it, so a boat can tie up alongside. The gap in the balustrade is exactly as wide as the jetty, with a stone post on each side of it.
3. THE OPPOSITE STREET is clearly wider: between the opposite balustrade and the house fronts lies a broad, level band of stone paving, at least as deep as a doorway is tall, so people could walk there several abreast; the houses, trees and benches stand well back from the balustrade.
Everything else stays as it is. Nobody is in the picture except the boatman. No text on the signboard or anywhere else.
```

### E1-3　河边远景，去掉船（以 E1-1b v3 为底）
小克审第二轮（2026-12-23）：三张的埠头都平了、对岸的街都宽了，3 号最好（对岸街最宽；原图大小几乎正好能放进游戏，船的吃水线也和示意图对得上）。游戏里船要自己动，所以要一张没有船的底图。等 Fumi 看过 E1-1b 以后才算定下来。
参考图（1 张）：`art_inbox/e1-1b_river_v3.png`。比例和它一样（3:1，横），不透明，不用 OBJECT RULES。画 2 张。
```
Repaint the reference image exactly as it is, with one single change: remove the boat and its boatman completely, together with their reflection, ripples and wake, and fill that place with the same calm jade-green water, gentle ripples and soft golden reflections as the rest of the canal. Everything else must stay exactly the same and in exactly the same place: the framing and proportions, the sky, the row of old houses, the teahouse with two red lanterns, the trees, the wide opposite street, both stone balustrades, the flat stone jetty with its two wooden mooring posts at the left, the arched bridge with its steps at the right, the reeds, the paving slabs, the light and the colors. There is nobody and no boat anywhere in the picture. No text anywhere.
```

### E1-4　两条篷船（单独的图，船头朝左）
两条船要一眼分得开：旗子的形状、颜色和船上的货都不一样（船牌的角上也画同样的旗）。
参考图（1 张）：`art_inbox/e1-1b_river_v3.png`（河上那条船：角度、大小、画法都照它）。透明背景，OBJECT，比例 2:1（横）。每条画 2 张。

#### E1-4a　红色三角旗、装茶叶包的船
```
The same small wooden river boat as in the reference image, as a single separate object: seen from the side and very slightly from above, exactly the same viewing angle, with its bow pointing to the LEFT. A slender dark-brown wooden hull with a gently raised bow, a rounded woven-bamboo canopy amidships, and at the bow a thin pole with a bright vermilion-red TRIANGULAR pennant streaming to the right, big enough to recognize at a small size. Two paper-wrapped tea bundles tied with straw rope and a small wicker basket sit on the open foredeck. At the stern stands one friendly chibi boatman, about 2.5 heads tall, in a cone-shaped bamboo hat, a dark-blue cotton jacket and grey trousers, smiling, holding a long sculling oar that slants down behind the boat. The hull is drawn complete down to a clean, gently curved waterline at the bottom edge; draw NO water, no ripples, no splash and no reflection. No text on the flag or anywhere else.
```

#### E1-4b　蓝色方旗、装瓜菜的船
```
The same kind of small wooden river boat as in the reference image, as a single separate object: seen from the side and very slightly from above, exactly the same viewing angle, with its bow pointing to the LEFT, but clearly a different boat. A slender honey-brown wooden hull with a gently raised bow, a lower rounded canopy of darker woven bamboo amidships, and at the bow a thin pole with a clear indigo-blue SQUARE flag, big enough to recognize at a small size. The open foredeck is heaped with round green cabbages, orange pumpkins and white radishes. At the stern stands one friendly chibi boatwoman, about 2.5 heads tall, in a cone-shaped bamboo hat over a plain light-blue headscarf, a grey-green cotton jacket and dark trousers, smiling, holding a long sculling oar that slants down behind the boat. The hull is drawn complete down to a clean, gently curved waterline at the bottom edge; draw NO water, no ripples, no splash and no reflection. No text on the flag or anywhere else.
```

---

## 21. E2：第二章正式的图（2026-12-23 起，第二章第 ② 步）

Fumi 2026-12-23 试玩「挑船」第 1 版：两天都打到满分，「挺有意思的」，难度不改；河和船的样张没问题。秋装排除 3 号，**1 号、2 号都可以，但毛线袜配裙子太奇怪，要改成裤袜**。
小克定：两套都用，看天气换：晴天穿毛衣加围巾（2 号），大雾、下雨、傍晚穿大衣（1 号）。

### E2-1　秋装改裤袜（改图：1 号、2 号，各两种颜色）
以后她的每一个动作都照这一版的腿画。改图时 Astra 会把整张画都稍微重画，所以只取腿那一块拼回原图（`STYLE.md` 第 6 节「只改一小块」的办法）。
参考图（1 张）：1 号用 `art_inbox/e1-2a_student_autumn_v1.png`，2 号用 `art_inbox/e1-2b_student_autumn_v1.png`。透明背景，OBJECT，比例和参考图一样。
```
Repaint the attached image exactly as it is, with one single change: her legwear. She no longer wears thick knitted wool stockings. Instead she wears ordinary smooth, opaque, fine-knit school tights in one flat, even color: [COLOR]. The surface of the tights is completely plain and smooth, like soft matte fabric painted with one gentle watercolor wash: a slightly lighter soft edge on the left where the sunlight falls, a slightly deeper tone on the right and between the legs, and nothing else. NO knitted texture, NO ribs, NO cable pattern, NO vertical lines, NO wool, NO folds, NO socks, NO seam, no shine. The tights run without a break from under the hem of the skirt straight down into the shoes. The shape, thickness and position of both legs stay exactly the same.
Everything else must stay exactly the same and in exactly the same place: her face, hair, ribbons, clothes, skirt, backpack, flower charm, hands, shoes, pose, size, outlines, light and colors.
```
`[COLOR]`：a 色 `soft warm black, like dark charcoal with a hint of brown`；b 色 `warm cocoa brown`。

---

### 21.2　茶亭的场景（E2-2～E2-13）
> 要的 8 样（E2-2～E2-9），另外提议 4 样（E2-10～E2-13）。每样 2 张，一共 24 张，全部透明背景。
> 河**不用重画**：`e1-3_river_empty_v1.png` 一张图切成三层，四种屏宽都放得下，做法在第 5 节。
> 参考图我都打开看过；大小和位置是在 `src/scenes/day/` 的排法里算的，也拼成图看过（`F:\teahouse-tools\scratch\ch2\s2\scene\`）。

#### 0. 总表和共用的规矩

| 编号 | 画什么 | 贴图名 | 游戏里多大（1864×860 的格子） | 轮 |
|---|---|---|---|---|
| E2-2 | 屋檐和横梁（从里往外看） | `pavilion_eave` | 2560×78，横贯顶上 | 1 |
| E2-3 | 木柱和石墩 | `pavilion_pillar` | 柱身 32 宽、石墩 48 宽，472 高 | 1 |
| E2-4 | 卷起来的竹帘 | `pavilion_blind` | 36 高，长 507（15 Plus） | 1 |
| E2-5 | 放下来的竹帘 | `pavilion_blind_down` | 507×438（15 Plus） | 2 |
| E2-6 | 船牌（空白木牌） | `boat_card` | 290×108 | 1 |
| E2-7 | 船牌变成的提篮（正面） | `boat_card_basket` | 290×108，提梁另外高出约 28 | 2 |
| E2-8 | 盖着蓝布的小提篮 | `boat_basket` | 约 44×50 | 1 |
| E2-9 | 挑担大叔的担子 | `porter_load` | 约 190×95 | 1 |
| E2-10 | 船牌的小木架（提议） | `card_rack` | 290×252 | 1 |
| E2-11 | 亭子台基的边沿石（提议） | `pavilion_edge` | 2560×30 | 1 |
| E2-12 | 飘落的乌桕叶，三片（提议） | `leaf_1`、`leaf_2`、`leaf_3` | 每片约 22×22 | 1 |
| E2-13 | 檐下的小铜铃（提议，第 1 天的话里提到） | `eave_bell` | 约 28×85，连绳子 | 1 |

第 2 轮等第 1 轮挑好再画：E2-5 用挑中的那卷竹帘，E2-7 改挑中的那块船牌，v1、v2 都用同一张。（原来写的是 v1 改 v1、v2 改 v2，那样挑定船牌以后，提篮其实只剩一张能用。）

##### 每条提示词怎么拼（中间空一行，每一段一字不改）

| 编号 | 拼法 |
|---|---|
| E2-2、E2-11 | 内容段 + 下面的「茶亭 REFERENCE」+ 下面的 STRIP RULES + 第 2 节 STYLE |
| E2-3 | 内容段 + 「茶亭 REFERENCE」+ 第 2 节 OBJECT RULES + 第 2 节 STYLE |
| E2-4 | 内容段 + 「茶亭 REFERENCE」+ 第 8 节 STRETCH RULES + 第 2 节 STYLE |
| E2-5 | 内容段 + 第 2 节 OBJECT RULES + 第 2 节 STYLE |
| E2-6 | 内容段 + 第 8 节的通用 REFERENCE + 第 8 节 STRETCH RULES + 第 2 节 STYLE |
| E2-7（改图） | 内容段 + 第 2 节 OBJECT RULES + 第 2 节 STYLE（不用 REFERENCE 段，和 D6-2 一样） |
| E2-8、E2-9、E2-10、E2-13 | 内容段 + 第 8 节的通用 REFERENCE + 第 2 节 OBJECT RULES + 第 2 节 STYLE |
| E2-12 | 内容段 + 第 8 节的通用 REFERENCE + 第 8 节 TRIO RULES + 第 2 节 STYLE |

茶亭 REFERENCE（E2-2、3、4、11 用）：
```
REFERENCE: The first attached image shows, on its right side, a small open riverside tea pavilion seen from outside in the evening. The part to draw belongs to that same pavilion: keep its warm honey-brown wood, its pale pinkish-grey stone and its straw-colored bamboo blinds, but draw it in soft daytime light, not in evening light. Use the other attached image, and the first one, for the art style: the same soft watercolor washes and rice-paper grain, the same thin dark tea-brown outline weight and the same palette. Draw only the one part described above: do not draw the people, the lanterns, the river, the houses or the rest of the pavilion.
```

STRIP RULES（左右要一段一段接着铺满 2408 宽，所以要很均匀）：
```
STRIP RULES: one single horizontal strip that touches the left and right edges of the image and is cut off by them, because it continues beyond the frame. Above and below the strip there is only empty background. The strip is perfectly regular from the left edge to the right edge: the same spacing, the same sizes and the same even brightness everywhere, with no unique knots, stains, cracks or bright spots, because the game repeats the picture side by side to cover a very wide screen. Everything is perfectly level: no curve, no sagging, and no lines converging toward the middle. No cast shadow, no steam or smoke. Background: transparent if possible; otherwise a perfectly flat solid magenta #FF00FF, with no gradient, no texture and no vignette.
```

##### 处理（照 `STYLE.md` 第 5 节，成品放 `src/assets/later/ch2/`）

亭子的几样（E2-2、3、4、5、11）**不另加描边**，和店堂里画的柱子、灯笼一样；船牌、提篮、小提篮、担子、木架描边 2.0、带抗锯齿（`aa: True`）；小铜铃描边 1.5、带抗锯齿；叶子不描边。都不加水彩晕边。

---

#### 1. 茶亭（E2-2 ～ E2-5）

**先想清楚：站在亭子里往外看，看见的是什么。**
屋顶从头顶往外、往下斜，站在里面看不到瓦面，也看不到圆的瓦当：瓦当朝外，要站在街上才看得见。里面看到的，从上到下是：

1. 头顶的椽子和望板（第一章店堂顶上就是这样画的，见 `art_ref/bg_teahouse.png`）；
2. 架在柱子上的横梁；
3. 横梁下面、再远一点，伸出去的椽子头，和最外面一排滴水瓦的**背面**，一个个小舌头朝下。屋檐往外斜着低下去，所以它在画面里比横梁还低一点。

我按人的身高和柱脚的位置粗算过，横梁和檐口落在这几个高度是合理的。
**所以现在的临时图画反了**：最上面那排灰瓦和圆瓦当是从街上看过来的样子，正式的要改。Fumi 说过没问题的河和船不受影响，只有顶上这一条换样子。以后第 7 天的檐口滴水，就从这排滴水尖上落下来。

##### E2-2　屋檐和横梁（从亭子里往外看）
- 透明，STRIP。比例 3:1（横）。2 张：`art_inbox/e2-2_eave_inside_v1.png`、`_v2.png`
- 参考图（按顺序）：`art_inbox/d9-4e_ending_pavilion_v3.png`（同一间亭子）、`art_ref/bg_teahouse.png`（店堂顶上的椽子和横梁）
```
One long horizontal strip of timber roof structure, seen from INSIDE an open riverside tea pavilion by someone standing under its roof and looking straight out: exactly what runs across the very top of that view. The strip fills about 60% of the height of the image, in the middle. From top to bottom it has exactly three bands:
1. TOP BAND, about one fifth of the strip: the underside of the roof above our heads. A row of straight, square-cut wooden rafters, all identical, evenly spaced, all exactly vertical and parallel in the picture, about twelve across the whole width, with pale old wooden roof boards filling the gaps between them. Its upper edge is a straight, level cut, because the roof continues upward out of view.
2. MIDDLE BAND, about half of the strip: one thick, squared timber beam running the whole width in front of the lower ends of those rafters. It is plain, with gentle horizontal wood grain. Its lower edge is one perfectly straight, perfectly level line.
3. BOTTOM BAND, about three tenths of the strip, a little farther away than the beam and peeking out below it: the outer edge of the eaves, seen from behind and from below. The short dark ends of the rafters point away from us, evenly spaced, and along their tips hangs one thin row of grey clay drip tiles seen from their plain back: small, even, rounded tongue shapes pointing downward, like a neat scalloped edge.
Below the drip tiles there is nothing, only empty background.
We are standing in the shade under the roof, so the wood is a soft, warm, medium brown, calm and slightly darker than sunlit wood, with a faint warm glow along the lower edge of the beam.
Do NOT draw the outside of the roof: no sloping rows of roof tiles, no round decorated tile ends, no roof ridge, no upturned corners. Those can only be seen from the street. No pillars, no brackets, no carving, no lanterns, no blinds, no ropes, no sky, no scenery.
```
- **怎么裁**：横梁下沿拉平；在两根椽子正中间切一段整数根椽子的，左右接缝处淡入淡出约 20 像素，横着重复铺成 2560×78，烤成一张图（和现在一样，居中放）。三段在画面里的高度：椽子 0～16、横梁 16～54、檐口 54～78。
- **怎么用**：深度改成 7，柱子 7.5，竹帘 8（现在屋檐和竹帘是 8、柱子是 7）：柱子的顶从 y 54 开始，正好顶住横梁，更远的檐口从柱子后面过去。`BEAM_BOTTOM` 从 40 改成 54。
- **审图**：看不到圆瓦当和瓦面；椽子根根竖直、一样宽；两张左右并排接得上。

##### E2-3　一根木柱加石墩
- 透明，OBJECT。比例 1:3（竖，给不了就选最瘦的）。2 张：`art_inbox/e2-3_pillar_v1.png`、`_v2.png`
- 参考图（按顺序）：`art_inbox/d9-4e_ending_pavilion_v3.png`、`art_ref/bg_teahouse.png`
- 画方柱、方石墩，因为第一章结尾那张图里的亭子就是这样的。
```
One single tall, slim wooden post of an open tea pavilion, standing on its own low stone plinth, seen straight from the front. The post is square in section and perfectly vertical, exactly the same width from top to bottom, about one fourteenth as wide as it is tall. Plain honey-brown wood with quiet, straight vertical grain, uniform along its whole length: no knots, no carving, no paint, no rope, no brackets. Its top end is a clean, straight, level cut, because a beam will cover it. The plinth is one plain square block of pale pinkish-grey stone with slightly softened edges, about one and a half times as wide as the post and about as tall as the post is wide. It is seen very slightly from above, so a thin sliver of its flat top is visible around the foot of the post, and its bottom edge is straight and level so it stands firmly on flat ground. A soft, slightly lighter edge runs down the left side of the post and the plinth, a slightly deeper brown down the right side.
```
- **怎么裁**：按柱身宽 32 缩小；高了从**上面**裁，矮了只拉长柱身，石墩不拉。导出 48×472，底边放在 y 526（和现在一样）。
- **审图**：柱身上下一样宽；缩到 32 宽还看得出是木头；石墩底是平的。

##### E2-4　卷起来的竹帘
- 透明，STRETCH。比例 3:1（横）。2 张：`art_inbox/e2-4_blind_rolled_v1.png`、`_v2.png`
- 参考图（按顺序）：`art_inbox/d9-4e_ending_pavilion_v3.png`（亭子上挂着的就是这种）、`art_inbox/d6b-2_steamer_lid_v1.png`（竹子的颜色和画法）
```
One bamboo blind, completely rolled up into a single long, thin, tight horizontal roll, as it hangs under the beam of an open tea pavilion, seen straight from the front. Only the roll itself is drawn: no unrolled part above it or below it. The roll is a slender, perfectly straight, perfectly level cylinder, about fourteen times as long as it is thick, made of many very thin bamboo slats running left to right, in a pale, dry straw-gold color, clearly lighter and yellower than the brown wood of the pavilion. A soft highlight runs along its upper side and a gentle warm shade along its underside. Exactly two short loops of dark brown twine are tied around the roll to hold it, one near each end, each about one tenth of the length in from the end. The two ends are neat and flat. Between the two loops the roll is completely plain and even.
```
- **怎么裁**：缩到 36 高。横着分三段：两头各约 90（连着绳圈）不变形，中间一段拉长；长度 = 柱距 − 40（15 Plus 507、SE 467、最宽 760、iPad 341）。
- **怎么用**：卷好时中心在 y 80，和现在一样。最外面两根柱子的外侧也各挂一卷（循环从 3 卷改成 5 卷，位置接着往外排），不然 15 Plus 左右两头各有 98 宽没有帘子，开门前会先露出河来。

##### E2-5　放下来的竹帘（开门动画用）
- 透明，OBJECT。比例 4:3（横）。2 张：`art_inbox/e2-5_blind_down_v1.png`、`_v2.png`
- 参考图（1 张）：小克挑中的 `art_inbox/e2-4_blind_rolled_vN.png`（2 张都用同一张）
```
The bamboo blind in the attached image, now completely unrolled and hanging straight down: exactly the same blind, with the same thin bamboo slats, the same pale straw-gold color, the same dark brown twine, the same outline weight and the same painting style. Seen perfectly flat and straight from the front, with no perspective: one plain rectangle, about 1.2 times as wide as it is tall, its left and right sides exactly vertical, its top and bottom exactly level. It is made of about seventy very thin horizontal bamboo slats lying close together, all the same thickness, each running the full width. Four thin vertical lines of dark brown twine bind the slats from top to bottom: one near the left edge, one near the right edge and two evenly spaced between them. Along the bottom edge is one slightly thicker round bamboo rod that weighs the blind down; the top edge is simply the first slat. The slats hide everything behind them: no scenery and no gaps can be seen through the blind. The color is even all over, with only a very soft warm glow, because daylight is shining on the other side. No rolled-up part, no ropes hanging down, no tassels, no pattern, no picture painted on it.
```
- **怎么裁**：缩到 620×438；用的时候只横着拉到柱距 − 40，上下不拉。
- **怎么用**：上沿在 y 62，下沿在 y 500（石墩上面一点）。点「开门营业」以后，**那一卷（E2-4）从 y 500 往上走到 80，帘子只画那一卷上面的部分**（`setCrop` 从下往上收），看起来就是一圈一圈卷上去的。三卷错开约 0.12 秒，每卷约 0.9 秒。那一卷开始时竖着放 0.55 倍，边走边变粗到 1，因为卷得越多越粗。
- **审图**：和 E2-4 并排看，竹子的颜色、粗细要是同一张帘子。

---

#### 2. 船牌（E2-6、E2-7）

尺寸和留白照 `src/scenes/day/BoatCards.ts`。牌 290×108（SE 299、iPad 345，高都是 108），数字从牌的左上角量：

| 留给谁 | 横 | 竖 |
|---|---|---|
| 空白的纸面 | 9 ～ 281 | 9 ～ 99 |
| 小旗（29×42） | 13 ～ 42 | 10 ～ 52 |
| 三样东西的图标 | 38 ～ 278 | 11 ～ 69 |
| 水线和小船 | 15 ～ 268 | 69 ～ 97 |

所以边框只能有 9 格厚（高的十二分之一）。**纸面要是米白的宣纸，不能是木头色**：姜枣茶是深褐色的碗，放在木头色上看不清。

##### E2-6　船牌：空白木牌
- 透明，STRETCH。比例 2:1（横）。上下留得多，是给 E2-7 的提梁留地方。2 张：`art_inbox/e2-6_boat_card_v1.png`、`_v2.png`
- 参考图（按顺序）：`art_ref/btn_wood.png`（木边的画法）、`art_inbox/c6a-9_tea_table_v3.png`（旁边茶桌的木头）
```
A blank wooden order board for a teahouse counter, seen perfectly flat and straight from the front, with no perspective. A wide rectangle, 2.7 times as wide as it is tall, with small rounded corners, spanning about 80% of the width of the image and placed exactly in the center, with plenty of empty space above and below it. It has a slim, plain, smooth frame of honey-brown wood, the same thickness on all four sides: only about one twelfth of the height of the board. Everything inside the frame is one single smooth sheet of pale cream rice paper, pasted flat onto the board and reaching the frame on all four sides. The paper is completely blank and evenly colored from edge to edge, light and calm, because small pictures will be placed on it: no lines, no border, no stains, no shading in the corners. Copy only the wood of the first reference image: NO red knots, NO beads, NO tassels, NO leaves. No legs, no hooks, no rope, no nails.
```
- **怎么裁**：连描边一起缩到 300×108；用的时候直接设成牌的宽高（手机上最多拉 3%，看不出来）。
- **审图**：纸面从 9 格的地方就开始；放上姜枣茶、定胜糕、糖藕三种图标看一遍。

##### E2-7　被选中的那块变成提篮（改图：改挑中的那张 E2-6）
- 透明，OBJECT。比例 2:1（横）。2 张：`art_inbox/e2-7_boat_card_basket_v1.png`、`_v2.png`
- 参考图（按顺序）：`art_inbox/e2-6_boat_card_vN.png`（要改的原图；N 是挑中的号，两张都改这一张）、`art_inbox/d6b-2_steamer_lid_v1.png`（竹编的颜色和画法）
```
Edit the first attached image. Keep the blank sheet of cream rice paper exactly the same: the same shape, size, position and color, completely empty, and keep the framing of the picture the same. Change only the wooden board around it into the front of a wide, low, sturdy bamboo carrying basket seen straight from the front. The basket has exactly the same outer size and position as the board had. Where the wooden frame was, there is now a band of neatly woven golden-brown bamboo strips, with the color and weave of the bamboo steamer in the second attached image, finished along the top with a rim of tightly wrapped bamboo. A narrow fold of plain indigo-blue cotton cloth, the lining of the basket, shows as one thin even strip just along that top rim. One sturdy bamboo handle rises from the rim near the left end, curves over in a wide, low, smooth arch and comes down to the rim near the right end; its highest point is about one quarter of the basket's height above the rim. The space under the handle is completely empty. The handle and the cloth do not cover any part of the paper. The sheet of paper now looks like a blank label fixed to the front of the basket. No contents, no flags, no tag, no other decoration.
```
- **怎么裁**：和 E2-6 用**同一个缩放、同一个框**，提梁往上多出来的约 28 格另外算；贴的时候按篮身对齐，换图时纸面不跳。
- **怎么用**：接下的若是下面那块，提梁会伸到上面那块的位置；上面那块正好翻下去收走，不会撞。上面那块变提篮时，提梁顶在 y 370，还在船身下面。
- 装满以后的「满」字印、勾、小旗、水线都照旧由代码盖在纸面上。

##### 牌上的小旗（不用画，从船的原图上剪）
现在的临时 `flag_b` 是带白条的，和正式蓝旗船上那面素的方旗不一样。牌上的旗和船上的旗要是同一面，玩家才对得上，所以直接剪（试剪过，缩到牌上那么大也认得出：`check\flags.png`）：
- `flag_a`：`art_inbox/e1-4a_boat_red_v2.png` 横 322～545、竖 200～420；横 366 往右的只留竖 335 以上（旗面），下面是船。
- `flag_b`：`art_inbox/e1-4b_boat_blue_v2.png` 横 282～455、竖 172～400；横 325 往右的只留竖 338 以上。

---

#### 3. 提篮和担子（E2-8、E2-9）

##### E2-8　盖着蓝布的小提篮
- 透明，OBJECT。比例 1:1。2 张：`art_inbox/e2-8_basket_cloth_v1.png`、`_v2.png`
- 参考图（按顺序）：`art_inbox/e1-4a_boat_red_v2.png`（船上本来就有一只小竹篮，照它的画法和角度）、`art_ref/counter_angle.png`（角度）
- 样子和 `prompts_people.md` 里阿舟拎的那只（E2-53）写成一样：圆竹篮、高提梁、素面靛蓝布。**建议先画这一张，再给 E2-53 当参考图**。
```
One small, round, sturdy woven-bamboo carrying basket with one tall arched handle, packed full of tea snacks and completely covered with a plain indigo-blue cotton cloth. The cloth bulges up gently over the contents and is tucked in all around the rim, so nothing inside can be seen; it has two or three soft folds and no pattern at all. The basket is a little wider at the rim than at the bottom, golden-brown, in a simple, bold weave with only a few wide strips, and it stands on a flat, level base. The handle is thick and clear, rising to about the same height above the rim as the basket is tall. Including the handle, the whole basket is slightly taller than it is wide. Seen from the front and only slightly from above. Bold, very simple silhouette with a strong contrast between the blue cloth and the golden bamboo, still recognizable when shown only about 22 points wide on a phone.
```
- **怎么裁**：缩到 52×56 以内；放在船头时再乘 0.85。
- **怎么用**：红旗船放在（船身正中往左 70，吃水线往上 15），盖住原来的茶叶包和小篮；蓝旗船船头堆满了菜，放在菜的**前面**（往左 62，往上 12）。这两个数是从船的原图上量了换算的，装进去以后再看一眼。

##### E2-9　挑担大叔的担子（放在地上）
- 透明，OBJECT。比例 2:1（横）。2 张：`art_inbox/e2-9_shoulder_load_v1.png`、`_v2.png`
- 参考图（按顺序）：`art_inbox/c8-1_stool_v1.png`（地上的东西从多高看：圆凳面）、`art_inbox/e1-4b_boat_blue_v2.png`（瓜菜和竹编的画法）
- 现实里歇脚：两只箩筐挨着放稳，绳子松下来，扁担横着搁在两只筐口上。
```
A traveling peddler's shoulder load, put down on flat ground while its owner is resting: exactly two large round bamboo baskets and one carrying pole. The two baskets are the same size and stand side by side, almost touching, both flat and steady on their bases. They are deep, sturdy baskets of coarse golden-brown woven bamboo, a little wider at the rim than at the base. The left basket is filled to just below its rim with round, glossy orange persimmons; the right basket is filled to just below its rim with brown taro roots. The carrying pole is one long, smooth, slightly flattened strip of old honey-brown bamboo, straight and level. It lies across both baskets from left to right, resting firmly on the front parts of both rims, and its two ends stick out a little beyond the baskets on each side. Each basket has a sling of thick straw rope: the ropes are loose now, because nobody is lifting the load, and hang down softly over the outside of the basket, with the empty loop lying on the ground beside it. Nothing floats, nothing leans, nothing stands upright. Seen from the front and a little from above, at the same viewing angle as the round seat of the stool in the first reference image, so each basket opening is a flat ellipse about 0.4 times as tall as it is wide. The whole group is about twice as wide as it is tall. Bold, simple silhouette, recognizable when shown about 95 points wide on a phone. No person, no hat, no towel, no flag.
```
- **怎么裁**：宽 190（乘 `ss`），约 95 高。
- **放哪里**：第三张桌子右边和排队那位左边的正中间，底边在 y 505，也就是柱脚连线（526）外面一点，正好是檐外。中心 x：15 Plus 1466、SE 1267、最宽 1808、iPad 970。深度 6.6：在栏杆前面，在柱子、竹帘、客人和桌子的后面，所以开门前也被竹帘遮着。15 Plus 上两头各有一点被桌子和排队的人挡住，看得出是在他们后面。脚下加一块淡影。
- 大叔走到檐下时才放下来，走的时候挑起来带走：路上用的是另一张图，`prompts_people.md` 的 E2-56。它要拿这里挑中的那张当参考图，两张里的筐、柿子、芋头、扁担是同一副。

---

#### 4. 提议多画的 4 样

##### E2-10　船牌的小木架（建议画）
**为什么**：现在牌后面的架子是代码画的两根木条，牌换成正式的图以后，它会是柜台上唯一一件代码画的东西；提篮也需要有个地方坐，不然是浮着的。画成一个两层的小木架：牌立在层板上，提篮坐在层板上。架子一直摆着，不跟着船一起出现、消失。
- 透明，OBJECT。比例 1:1。2 张：`art_inbox/e2-10_card_rack_v1.png`、`_v2.png`
- 参考图（按顺序）：`art_inbox/c6a-9_tea_table_v3.png`、`art_ref/btn_wood.png`
```
A small, light, two-tier wooden display rack that stands on a teahouse counter, completely empty. It has only two slim, square, upright posts, one near the left end and one near the right end, joined by exactly two thin, straight, level shelves that run the full width of the rack: the upper shelf at exactly half of the height, the lower shelf just above the bottom. The posts are about one twentieth as wide as the rack, with softly rounded tops and small flat feet; the shelves are very thin, about one thirtieth as thick as the rack is wide. The spaces between the posts and the shelves are completely empty and see-through: no back panel, no cross braces, no middle post. Plain honey-brown wood, the same as the tea table in the first reference image; no carving and none of the red knots, beads, tassels or leaves of the second image. Seen perfectly straight from the front at eye level and perfectly symmetrical, so the shelves are simple level bars. The whole rack is about 1.15 times as wide as it is tall.
```
- **怎么裁**：缩到 290×252，左上角在（牌的左边，第一块牌的上沿 − 12）。两块层板的上沿要正好落在两块牌的下沿（15 Plus 是 y 506 和 622，厚 8，也就是两块牌之间的那条缝）；画得不准就由程序把立柱拉长或压短对准。

##### E2-11　亭子台基的边沿石（可画可不画）
**为什么**：第一章结尾那张图里，亭子建在高出街面的石台上。现在里外是同一片石板，柱子像直接立在街上。横着加一条边沿石，柱子就站在台子边上，桌子在亭子里、担子在街上，一眼分得清。**不加也不影响玩。** 样张里没有它，Fumi 也没说缺，所以请小克定。
- 透明，STRIP。比例 3:1（横）。2 张：`art_inbox/e2-11_floor_edge_v1.png`、`_v2.png`
- 参考图（按顺序）：`art_inbox/d9-4e_ending_pavilion_v3.png`（亭子的石台）、`art_inbox/e1-3_river_empty_v1.png`（石板的颜色）
```
One long, straight, level row of old edging stones: the outer edge of the raised stone floor of a tea pavilion, seen from inside by someone standing on that floor and looking out and down at it. Only the flat top faces of the stones are visible, because the drop on their far side is hidden from us. The row is one even band, about one twelfth as tall as the image is wide. It is made of long rectangular slabs of pale pinkish-tan stone laid end to end, all the same length, exactly three slabs across the picture, separated by thin, dark, vertical joints. The far (upper) edge of the band is one perfectly straight, crisp, dark tea-brown line with a narrow, soft highlight just below it; the near (lower) edge is a thin, straight joint line. The stone has a soft, worn surface in the same colors as the paving stones in the second reference image, only slightly lighter. No steps, no carving, no moss, no leaves, no other paving, nothing standing on it.
```
- **怎么裁**：在两条石缝上切一段，横着重复铺成 2560×30，放在 y 500～530，深度 6.7（栏杆、阿舟和担子的前面，飘叶和柱子的后面）。柱子的石墩就站在它上面。用了它，担子的底边改到 y 494。

##### E2-12　飘落的乌桕叶（第 4 天要用，建议画）
**为什么**：第 4 天要「飘几片叶子」，运动由代码做，叶子本身要有图（`STYLE.md` 第 1 节：动效用的小贴图也要画）。15 Plus 上对岸那棵红树几乎整棵被左上角的纸牌挡住，这一天的「乌桕最红」主要就靠飘下来的叶子。
- 透明，TRIO。比例 3:1（横）。2 张：`art_inbox/e2-12_tallow_leaves_v1.png`、`_v2.png`
- 参考图（1 张）：`art_inbox/e1-3_river_empty_v1.png`（左边红树的颜色）
```
Three separate single leaves of a Chinese tallow tree in late autumn, side by side in one row, drawn as small falling leaves for a game. Each leaf has the true shape of a tallow leaf: a broad, smooth-edged diamond, widest across the middle, narrowing to one slender, drawn-out pointed tip, with a thin stalk about as long as half the leaf and one clear central vein. They are NOT maple leaves: no lobes, no teeth, no extra points. The left leaf is bright crimson red, seen flat from the front, tip pointing down. The middle leaf is orange-red, turned half sideways and gently curled, so it looks narrower. The right leaf is golden orange with a red edge, tilted, with one side folded up a little. The colors match the red tree on the left side of the reference image. Simple, clear shapes, recognizable when shown only about 11 points wide on a phone.
```
- **怎么裁**：切成三片，每片缩到 24×24 以内。
- **要知道**：河的底图里，地上那几片落叶画得像枫叶（五个尖），和真的乌桕叶不一样。每片只有约 20 格大，不放大看不出来；想讲究，可以用程序把街上那 8 片换成这里画的叶子。

##### E2-13　檐下的小铜铃（建议画）
**为什么**：第 1 天小满翻出一只小铜铃，外婆说「挂檐下吧」（`text.md` 第 2 节），话说了，画面上就得真有一只。第 7、8 天还要用。它和船伯腰上那只（E2-42）是一对，两条提示词写成同一个样子。
- 透明，OBJECT。竖图，1:2 或更瘦。2 张：`art_inbox/e2-13_eave_bell_v1.png`、`_v2.png`
- 参考图（1 张）：`art_inbox/c6a-2_kettle_v3.png`（只看金属的画法和高光）
```
One small old brass bell hanging straight down from a piece of thin dark-brown twine, as it hangs under the beam of an old riverside tea pavilion. The bell has the shape of a tiny temple bell: a smooth, rounded top with one small loop, sides that widen gently downward, and a slightly flared, perfectly level rim. It is plain, warm golden old brass, a little worn, with one clear highlight on its left side and a deeper brown shade on its right side: clearly golden, not copper-red like the kettle in the reference image. No pattern, no letters, no engraving, no tassel, no ribbon and no paper strip. The twine is tied through the loop with one small, simple knot and rises from it exactly vertically; its upper end is a clean, straight cut, because a beam will cover it. The visible twine is about one and a half times as long as the bell is tall, and the bell with its twine is about three times as tall as it is wide. There is exactly one bell. Seen straight from the front, at the height of the bell, so only its outside is visible. Bold, very simple silhouette, recognizable when shown only about 14 points wide on a phone. No beam, no hook, no pillar.
```
- **怎么裁**：缩到 28×85 以内，乘 `ss`；铃身约 34 高。
- **挂哪里**：第一、二位客人的气泡中间那条空当，x = (seatX[0] + 267·ss + seatX[1] − 15·ss) / 2（15 Plus 865、SE 718），上沿 y 52，深度 8.2（竹帘前面、气泡后面）。挂在柱子边上或者两根柱子正中间，都会被气泡挡住。绳子要够长，铃身落在 y 103～137：再短就压在竹帘卷上（y 62～98），都是金黄色，分不出来。
- **什么时候有**：第 1 天小对话说完才挂上去，轻轻晃两下；以后每天一直在。
- **审图**：和 E2-42 挑中的那张并排看，两只铃是一对；缩到 28 宽还看得出是铃，不像葫芦、灯笼。

---

#### 5. 河怎么切层（不用重画）

量的都是 `art_inbox/e1-3_river_empty_v1.png`（2172×724）的像素。缩放 **S = 1864/2172 = 0.8582**，整幅往上挪 12，和 Fumi 说没问题的样张一模一样：画面里的 y = 原图 y × S − 12。

##### 5.1 切成三层

| 贴图 | 深度 | 里面有什么 | 大小 | 放在哪里 |
|---|---|---|---|---|
| `river_back`（不透明） | 0 | 天空、对岸、河水、整座桥、楼梯、近处的石板街。**近处的栏杆和埠头擦掉，补成水** | 2408×609，约 270 KB | x = backX − 544，y = 0 |
| 船 | 4 | | | |
| `river_stairs`（透明） | 5 | 桥这一头的楼梯和斜栏杆、楼梯口的大柱子、它左边的一根望柱和一格半栏杆 | 551×247，约 22 KB | x = backX + 1313，y = 158 |
| `river_rail`（透明） | 5 | 埠头、两根木桩、绳子、一长排栏杆 | 2260×87，约 43 KB | x = nearX，y = 318 |

- **船后面**：桥洞、桥洞左边的石墩、芦苇、对岸，全部。
- **船前面**：近处栏杆、埠头台面、木桩，还有楼梯那一边的斜栏杆。船就是从这道斜栏杆后面出来的，它的左边在原图里从（1889，353）斜着上到（2036，207）。
- 栏杆往右接长：把第 912～1788 列那三格再接一遍。最宽的屏幕要用。
- 后景往左接长：把原图左右翻过来接 544 格。只有比 1864 宽的屏幕才露出来；接缝在一间房子正中间，看着就是一间对称的房子。
- 石头的边连深色描边一起切；贴着石头的那一圈水用旁边的水抹过来，栏杆挪开时不会带出一圈金点。
- 脚本已经写好能跑：`scene\layers.py`（约 6 秒），成品在 `scene\layers\`。正式做时搬进 `tools/` 就行。

##### 5.2 怎么摆：后景跟着右边走，埠头跟着左边走

为什么能分开挪：近处栏杆的横栏上下都一样高，左右挪开以后接得上。

```
backX = W − 1864                                    // 后景和楼梯靠右
nearX = clamp(safe.left − 134, −40, 0)              // 埠头和栏杆靠左
望柱中心 = nearX + [101, 340, 542, 782, 1030, 1281, 1534, 1782, 2033]
postR = backX + 1534                                // 楼梯那一层自带的那根望柱
join  = postR − 30                                  // 两层栏杆在这里接：左边用 river_rail，右边用 river_stairs（都用 setCrop）
有一根望柱 p 满足 postR − 90 ≤ p < postR − 5 时：join = p − 30   // 免得两根柱子挤在一起
```

四种宽度算出来（画面里的 x）：

| | 15 Plus 1864 | SE 1530 | 最宽 2408 | iPad 1147 |
|---|---|---|---|---|
| 后景挪多少 backX | 0 | −334 | 544 | −717 |
| 埠头挪多少 nearX | 0 | −40 | −40 | −40 |
| 埠头台面（近处那条边） | 121～323 | 81～283 | 81～283 | 81～283 |
| 停着的船的中心 dockX | 262 | 190 | 187 | 222 |
| 船从这条线后面出来 | 1622 | 1288 | 2166 | 905 |
| 船整条藏好时的中心 | 1784 | 1450 | 2328 | 1067 |
| 茶馆的门 | 1067 | 733 | 1611 | 350 |
| 两层栏杆接在哪里 | 1504 | 1170 | 1963 | 712 |
| 最后一格栏杆多宽（平常 201～254） | 254 | 211 | 337 | 316 |
| 左右露边 | 没有 | 没有 | 没有（左边正好用完接长的 544） | 没有 |

- **15 Plus**：和样张比过四块没人挡的地方，平均差 0.6～2.6（满分 255），看不出区别。
- **SE 放得下**：埠头、茶馆的门、整个桥洞都在。桥洞正好在第三位客人和排队的人中间，比 15 Plus 还看得清楚。
- 16 Pro Max（1869）和 Safari 里（1842）也算过，没有问题。
- 接缝放大三倍看过，石栏杆上看不出来。
- 最宽的屏幕上有两处小毛病，手机从桌面打开时碰不到，我觉得不用管：左边石板街上的树影左右对称；茶馆的门被第三根柱子挡住一半。

##### 5.3 船怎么走（`BoatView.ts`、`dayLayout.ts` 要改的数）

现在的数是照临时图量的，换成正式的河以后全部要换：

| 现在 | 改成 |
|---|---|
| `waterY` 390 | 河中间的吃水线 **334** |
| `DOCK_TOP` 371（靠岸时 368） | 埠头远边 y 365，靠岸时吃水线 **360** |
| `dockX` = 安全线 + 150 | max(安全线 + 118 × boatScale, min(nearX + 262, 阿舟的 x − 38 − 118 × boatScale))：船尾摇橹的人不会被阿舟挡住，船头也不出安全线（Safari 里不加前面那一半会伸出去 5.5） |
| `bridgeX`（第三位和排队的中间） | backX + 1622，钱和东西冒出来的地方还是用它 |
| 藏好时的中心 = `bridgeX` + 76 + 128 | **backX + 1784** |
| 从头到尾一样高、一样大 | 刚出来时吃水线 300、大小 0.85；划到 backX + 1450 时变成 334、原大（两头慢中间快） |

- 上面这些和 `code_plan.md` 第 4.2 节写的是同一套，代码照那边的公式写。
- 最后一条是我加的：船从桥后面出来时远一点、小一点，看着才像是从桥洞里钻出来的（`scene\emerge.png`，六格都看过；一条横线平着滑出来就像从楼梯里冒出来）。
- 船身长 256（样张的大小）。船下面的倒影、暗影、水纹用 `compose.py` 的 `put_boat` 先算成一张贴图，不用画。
- 往左划走时从栏杆后面出画面，不用改。

##### 5.4 阿舟站哪里
- x = 埠头右边那根望柱（nearX + 359）和第一位客人左边的正中间：15 Plus 422、SE 346、最宽 343、iPad 359。
- 脚放在 **y 404**，不是 395：栏杆的底边在 y 400，放在 395 就踩在栏杆石头上了。深度 6.2：他在亭子外面，要在柱子、竹帘和客人的后面。iPad 上他右边半个身子会被第二根柱子挡住一点（手机上不会）；开门前他也被竹帘遮着，帘子卷上去才看见。
- 15 Plus 上，左边那只鞋会被上面那块船牌挡住一点点（牌在前面，是对的）。

##### 5.5 拼图（`F:\teahouse-tools\scratch\ch2\s2\scene\`）
- `fit_plus.png`、`fit_se.png`、`fit_wide.png`、`fit_ipad.png`：每张上半是空的河，下半摆了客人、桌子、气泡、船牌、柜台。蓝框是阿舟，红框是担子。柱子、屋檐、竹帘还是临时图，客人也是随便放的，只看位置。
- `emerge.png`：船从桥后面出来（上排 15 Plus，下排 SE）。
- `layers.py`、`fit.py`、`emerge.py`、`layouts.mjs`：重做这些图的脚本。

---

### 21.3　台面上的东西（E2-20～E2-28）
> 9 样，每样 2 张，一共 18 张，全部透明背景。
> 参考图我都打开看过：第一章的原图、`src/assets/day/` 里的成品、`art_ref/counter_angle.png`、`src/assets/later/ch2/` 里的临时图，还有试玩版的截图。

#### 0. 先说几件管全部的事

##### 分两轮画

| 轮 | 编号 | 为什么 |
|---|---|---|
| 第 1 轮（12 张） | E2-20、21、22、23、24、26 | 不等别的图，可以同时画 |
| 第 2 轮（6 张） | E2-25、27、28 | 等第 1 轮挑好：25 用挑中的 24，27、28 用挑中的 26，v1、v2 都用同一张（原来写「同号」，那样挑定以后每样只剩一张能用） |

##### 每条提示词怎么拼（中间空一行，每一段一字不改）

| 编号 | 拼法 |
|---|---|
| E2-20、E2-23、E2-28 | 内容段 + 第 18 节的「柜台 REFERENCE」+ 这一条自己写的那一句（The second attached image ...）+ 第 2 节 OBJECT RULES + 第 2 节 STYLE |
| E2-21 | 内容段 + 下面的「杯碗 REFERENCE」+ 第 4 节 B3-2 的 PAIR RULES + 第 2 节 STYLE |
| E2-22 | 内容段 + 下面的「杯碗 REFERENCE」+ 第 2 节 OBJECT RULES + 第 2 节 STYLE |
| E2-24、25、26、27（改图） | 内容段 + 第 2 节 OBJECT RULES + 第 2 节 STYLE（不用 REFERENCE 段，和 D6-3、D6b-3 一样） |

##### 角度

- 罐子、炉子、案板、碟子、蒸笼：照 `counter_angle.png`，圆口很扁，高约是宽的四分之一。
- **杯子和碗稍微高一点**：圆口的高约是宽的 0.45。在原图上量过：玻璃杯约 0.33，红茶杯约 0.57，小木桶也约 0.57。熏豆茶、姜枣茶要靠杯口里的豆子、姜片认，压到四分之一就只剩一条缝；0.45 夹在玻璃杯和红茶杯中间，和谁摆在一起都不突兀。

杯碗 REFERENCE（E2-21、E2-22 用）：
```
REFERENCE: The first attached image shows cups of tea that are already in the game. The second attached image shows a clay stove, a wooden tea tray, a glass of green tea and a wooden bucket from the same counter. The new drink will stand right next to them. Viewing angle: from the front and slightly from above, a little lower than the white cups in the first image and a little higher than the glass in the second image, so that the round mouth is a soft ellipse a little less than half as tall as it is wide: we can look inside and see what is in it, and the front side is still clearly visible. Match both images in art style: the same soft watercolor washes and rice-paper grain, the same thin dark tea-brown outline weight, the same warm upper-left afternoon light and the same palette. Do not copy the handles, the saucers, the lids or the painted flowers of the cups in the first image.
```

##### 在手机上多大（15 Plus，照临时图的大小算的；SE 再小一成）

| 贴图 | 柜台上 | 出餐台上 | 客人气泡里 | 船牌上（最小） |
|---|---|---|---|---|
| `canister_bean` | 约 42×54pt | — | — | — |
| `tea_bean`、`tea_bean_dry` | 约 40×44pt | 约 37×41pt | 约 35×38pt | 约 26×29pt |
| `ginger_tea` | — | 约 44×31pt | 约 52×37pt | 约 38×27pt |
| `clay_pot` | 约 66×62pt | — | — | — |
| `dingsheng`、`lotus`、`lotus_honey` | — | 约 44×23pt | 约 52×27pt | 约 38×20pt |
| `steamer_dingsheng` | 约 58×28pt | — | — | — |
| `lotus_board` | 约 66×40pt | — | — | — |

审图时先缩到**船牌那么大**看：38pt 宽时一眼认得出是什么，才算过。

##### 处理（`KINDS` 里新加三种，别的用现成的）

成品放 `src/assets/later/ch2/`，文件名就是贴图名。新加的都用 `aa: True`（平滑描边）、描边 2.0。

| 类别 | 框（pt） | 用在 | 水彩晕边 |
|---|---|---|---|
| `bowl`（新） | 60×50 | 姜枣茶 | 有 |
| `clay_pot`（新） | 80×75 | 泥炉陶壶 | 无 |
| `board`（新） | 80×46 | 藕案板 | 无 |

---

#### 第 1 轮

##### E2-20　熏豆罐
**现实里**：熏豆怕潮，放在有盖的瓷罐里。
**怎么和别的罐子分开**：绿茶是直筒加茶叶枝，红茶是圆肚子紫砂，菊花是圆罐加花盖。这一只是**宽肩、往下收的将军罐**，上半截烟褐色釉、下半截米白，画胖胖的毛豆荚；黑白看也是「上深下浅」。第一章的菊花罐画菊花、菊花茶碗也画菊花，这里照样：罐子和熏豆茶的杯子（E2-21）都画毛豆荚。
**参考图**（按顺序）：`art_ref/counter_angle.png`（角度）、`art_inbox/c6a-1_canisters_v1.png`（第一章的三只茶罐）。
透明背景，OBJECT。比例 1:1。2 张：`art_inbox/e2-20_canister_bean_v1.png`、`_v2.png`。

柜台 REFERENCE 后面加的一句：
```
The second attached image shows the three tea jars that are already in the game. The new jar is the fourth one of the same set: match their size, outline weight, painted decoration style and soft highlights, but do not repeat the shape, the color or the picture of any of the three.
```
内容段：
```
One lidded storage jar for smoked green soybeans, standing on a teahouse counter. Its shape is a classic Chinese ginger jar: broad, round shoulders high up, then the body tapers smoothly down to a narrower flat foot. A short neck is covered by a low, slightly domed lid, and the knob on the lid is a small plump green soybean pod lying on its side. The whole jar is about 1.3 times as tall as it is wide, and the shoulders are its widest part.
The glaze has two colors. The lid (except its green knob), the neck and the shoulders are a dark, smoky olive-brown glaze, which ends in one clean, level line just below the shoulders. Everything below that line is warm cream-white porcelain. The border between the two colors is smooth and even, with no drips.
On the front of the cream-white part is one large, simple hand-painted picture that fills most of it: two fat, fresh green soybean pods hanging from a short stem with one small rounded leaf, each pod with three round beans clearly bulging under its skin, and three loose round green beans beside them. The pods and beans are much bigger than the leaf, so it reads at once as beans and not as tea leaves.
The jar is closed; no beans lie outside it. Bold, simple silhouette, recognizable when shown about 42 points wide and 54 points tall on a phone.
```
**怎么用**：类别 `canister`（50×64，和三只茶罐一样），贴图 `canister_bean`，约 106×136。高度正好是排法里写的上限 136，不用改排法。
**审图看**：不能像绿茶罐（细长叶子），也不能像蜜罐（开口、流蜜）；罐底平、站得稳。

##### E2-21　熏豆茶一对（左边只放了料，右边泡好了）
**现实里**：嫩毛豆煮过、用炭火烘干，成了皱皱的橄榄绿小豆子；抓一把进杯，加几丝橘皮、一撮芝麻，冲开水。茶汤**清的**、淡黄绿，咸口。泡开后豆子变胖变绿，沉在水里；橘皮和芝麻浮在面上。
**杯子**：直身的高杯，没有把手、没有托、没有盖，和红茶杯（带把、有托）、姜枣茶碗（矮、宽、粗陶）一眼分得开。
**参考图**（按顺序）：`art_inbox/c6a-6_red_tea_pair_v2.png`（游戏里的红茶：瓷的颜色、绿线、一对的画法）、`art_ref/counter_angle.png`（角度，看那只玻璃杯）。
透明背景，PAIR。比例 2:1（横）。2 张：`art_inbox/e2-21_bean_tea_pair_v1.png`、`_v2.png`。
```
Two identical porcelain tea cups side by side, showing the same cup before and after hot water is poured in. The drink is smoked-bean tea, a savory country tea from the Jiangnan water towns.
The cup: an upright, nearly straight-sided cup, slightly wider at the mouth than at the foot, about as tall as it is wide, standing directly on its own flat foot, with no handle, no saucer and no lid. It is cream-white porcelain with one thin celadon-green line just below the rim and another just above the foot, and on its front one small hand-painted sprig: two plump green soybean pods with one small leaf. Both cups have exactly the same shape, size, angle and painting; only what is inside them is different.
LEFT cup, before the water: on the bottom lies a small heap of about ten dry smoked soybeans, small ovals with wrinkled skins in a dull olive green, together with four thin, short strips of dried orange peel and a pinch of tiny cream-colored sesame seeds. There is no water at all; the inside walls are clean and dry.
RIGHT cup, after the water: the same cup filled almost to the brim with thin, completely clear, pale yellow-green tea. The same soybeans have swelled up: plump, smooth, fresh-green ovals, piled up inside the cup so that about ten of them are clearly visible through the clear tea just below its surface. Four thin orange peel strips and a scattering of tiny cream-colored sesame seeds float on the surface, with one soft bright highlight on the tea.
Draw the beans large enough to recognize, each about one eighth as wide as the mouth of the cup. The liquid is thin and transparent like tea: not milky, not thick, no foam, not a soup. There are no tea leaves and no flowers in the cups. The cups must stay recognizable when shown about 35 points wide on a phone, and the green beans and orange strips must still be visible.
```
**怎么用**：类别 `food`，切成两块，左 `tea_bean_dry`、右 `tea_bean`，各约 105×120。
**审图看**：两张叠在一起，杯口和杯底差不超过 1 像素（泡茶时淡入淡出）；差得多就放进同样大的画布再对齐。右边的汤要清，不能像奶茶、豌豆汤。

##### E2-22　一碗姜枣茶
**现实里**：老姜切片和红枣一起在陶壶里煮，汤是**透亮的红褐色**，像红糖水。姜片是不规则的椭圆，淡黄，边上一圈薄薄的浅褐色皮，有细细的纤维；红枣煮胖了，暗红，皮上有细皱纹。
**特别防**：临时图缩小以后姜片像煎蛋，画图模型也容易画成柠檬片；红枣容易画成樱桃、番茄。
**参考图**（按顺序）：`art_inbox/c6a-7_chrys_tea_pair_v2.png`（游戏里的菊花茶：东西浮在茶面上的画法）、`art_ref/counter_angle.png`（角度）。
透明背景，OBJECT。比例 3:2（横）。2 张：`art_inbox/e2-22_ginger_tea_v1.png`、`_v2.png`。
```
Exactly one bowl of hot ginger and red-date tea, a homely cold-weather drink from a Jiangnan teahouse. It is served in a rustic pottery bowl with no handle, no lid and no saucer: wide and low, about 1.6 times as wide as it is tall, with thick, gently rounded sides and a small sturdy foot ring, so it stands level by itself.
The bowl is coarse, warm ochre-brown stoneware. A slightly lighter, softly shining honey-brown glaze covers the rim and the upper half of the outside and ends in a gently wavy natural edge; below it the bare clay is matte and a little rough, with a few tiny dark specks. There is no painted decoration.
The bowl is filled almost to the brim with thin, clear, deep reddish-brown tea, the color of brown-sugar water, with one soft bright highlight on its surface.
On the tea float exactly two slices of ginger and exactly three red dates, spread out so that the dark tea shows clearly between them. Each ginger slice is a thin, flat piece with an irregular, slightly bumpy oval outline, pale yellow all over, with a very thin light-brown skin around its edge and a few faint fine fibers; it is about one third as wide as the mouth of the bowl. It is plainly a slice of ginger root: no round citrus segments, no white ring and no darker yellow center. Each red date is a whole dried date softened by cooking: a plump oval, deep dark red, with fine wrinkles in its shiny wet skin and no stem or leaf, half sunk in the tea, about one quarter as wide as the mouth of the bowl.
Bold, simple silhouette, recognizable when shown about 38 points wide on a phone: a brown pottery bowl with two pale yellow slices and three dark red dates.
```
**怎么用**：新类别 `bowl`，贴图 `ginger_tea`，宽 120～128（框是 120 宽，描边另外算），高约 80。**宽要超过高的 1.4 倍**：气泡里的图标按这个数分「扁的」和「不扁的」（`CustomerView.ts` 的 `isWideIcon`），不到 1.4 倍就会从 52pt 宽变成 38pt 宽。提示词里写 1.6 倍，是留一点余量。

##### E2-23　泥炉上坐着陶壶（一张图）
**现实里**：小泥炉烧炭，炉口上有三个小疙瘩托着壶底（好通风），壶稳稳坐在上面。陶壶是粗陶的，深褐色，靠底一圈熏黑了一点。
**炉口画暗的炭**：火苗和火光由代码画（空着的时候没有火），图里画了红光就会一直像在烧。
**左右位置要紧**：代码把火画在整张图的正中，处理时又会裁掉四边空白。所以炉子必须是最宽的，壶嘴不能伸到炉子外面，不然裁完炉口就偏了。
**参考图**（按顺序）：`art_ref/counter_angle.png`（角度；左边那只泥炉是一家的）、`art_inbox/c6a-2_kettle_v3.png`（同一张柜台上的铜壶：要一眼分得开）。
透明背景，OBJECT。比例 1:1。2 张：`art_inbox/e2-23_clay_pot_v1.png`、`_v2.png`。

柜台 REFERENCE 后面加的一句：
```
The second attached image is the copper kettle that stands on the same counter. The new pot must be drawn in the same style but look clearly different at a glance: dark matte clay instead of shining copper, with a much shorter spout.
```
内容段：
```
A clay teapot sitting on a small charcoal stove, drawn together as one single object, for simmering ginger tea in an old teahouse.
THE STOVE is the lower half of the picture: a small, round, sturdy stove of warm terracotta clay, from the same family as the clay stove in the first reference image but smaller and without a wok, with a thick rounded rim at the top and a slightly narrower foot that stands flat. In the exact middle of its front is one arched opening, about one quarter as wide as the stove and about one third as tall as the stove. Inside the opening it is dark: a few lumps of cold black charcoal in deep brown shadow. Unlike the stove in the reference image, this fire is NOT lit: no glow, no red or orange light, no embers and no flames anywhere, because the game adds the fire itself.
THE POT is the upper half of the picture: a round-bellied teapot of coarse, dark grey-brown unglazed clay, matte, with only soft highlights and a little soot near its bottom. It has a low domed lid with a small round knob, one high arched handle of the same clay that rises over the top from the left shoulder to the right shoulder with clear open space between the handle and the lid, and one short, sturdy spout on the RIGHT side pointing up and to the right.
HOW THEY FIT: the pot sits firmly on the stove. Its rounded bottom sinks slightly into the round opening at the top of the stove and rests on three small clay lugs on the rim. It touches the stove; it does not float, and it does not tilt.
PROPORTIONS: the stove is the widest part of the whole object. The belly of the pot is about two thirds as wide as the stove and is centered exactly above it. Even the tip of the spout stays inside the width of the stove and does not reach past its right edge. The arched opening of the stove therefore lies exactly on the vertical center line of the whole object. The whole object is about as tall as it is wide.
Bold, simple silhouette, recognizable when shown about 66 points wide on a phone.
```
**怎么用**：新类别 `clay_pot`，贴图 `clay_pot`，约 165×158。
**换图以后要重新量** `CounterView.ts` 的 `POT_AT`：炉口（火）、壶嘴（热气）、提梁顶（进度圈）、「×3」的位置，现在的数是照临时图量的。
**审图看**：炉口里一点红都没有；炉口在正中（裁完以后量，偏 2 像素以内）；壶和炉子之间没有透明的缝；提梁里是透空的。

##### E2-24　一碟定胜糕（改图：把原味桂花糕那一碟上的糕换掉）
**现实里**：米粉加红曲粉，压进木头模子里蒸，粉红色，松软，面上是细细的粉粒，不反光。从上面看**两头宽、中间细**，像个蝴蝶结，有两指厚，糕面正中点一个红点。真的糕上常压着字，我们不要字。
**摆法**：平放的糕从柜台的角度看只剩一条边，看不出腰身。所以两块平放在后面，**前面一块斜靠着它们**，把整个糕面对着我们。
**为什么用改图**：碟子和第一章的一模一样，大小、角度都不用再对。提示词里没写「银锭」，免得画成元宝。
**参考图**（也是要改的原图）：`art_inbox/d6-6_cake_plain_v2.png`（第一章最后用的原味桂花糕）。
透明背景（一定要透明，粉红的糕碰上品红底，边不好抠）。比例和原图一样（2:1，横）。2 张：`art_inbox/e2-24_dingsheng_v1.png`、`_v2.png`。
```
Edit the attached image. Keep the plate exactly the same: the same shape, size, position, low viewing angle, celadon-green rim line, painted branches with green leaves and red berries, outline, highlights and colors, and the same canvas. Remove the three white cakes completely and put three pink dingsheng cakes on the plate in their place.
A dingsheng cake is a traditional Jiangnan steamed cake of rice flour, pressed in a wooden mold. Each one is a thick, solid little block. The outline of its flat top face is like a bow tie with wide, softly rounded ends: broad at the left end, clearly narrow at the waist in the middle, and broad again at the right end. The waist is only about half as wide as the two ends. The cake is about one and a half times as long as its ends are wide, and about as thick as two fingers, with straight sides and softly rounded edges.
The cakes are a clear, warm rose pink, a little paler on top and a little deeper on the sides. The surface is soft, matte and finely grainy, like fresh, fluffy steamed rice flour: not shiny, not like jelly, not like icing. In the exact center of each top face is one small, round, plain vermilion-red dot. There is no other decoration: no letters, no characters, no pattern, no flowers and no filling showing.
Arrangement: all three cakes are the same size, each about 40% as wide as the plate, with their long side running left to right. Two of them lie flat on the plate at the back, side by side. The third is in front of them, in the middle: it stands on its long lower edge, touching the plate with both of its wide ends, and leans back securely against the two cakes behind it, so that its whole bow-tie-shaped top face with the red dot is turned toward us and clearly visible. The two cakes behind can still be seen to the left, to the right and above it. All three rest firmly on the plate or on each other.
Nothing else changes. The dish must be recognizable when shown about 38 points wide on a phone: pink cakes, wide at both ends and narrow in the middle, each with a red dot.
```
**怎么用**：类别 `dish`，贴图 `dingsheng`，宽 152，高大约 65～75（临时图高 84，正式的会扁一点，和桂花糕一样是碟子的宽度定大小）。
**审图看**：前面那块腰身明显；没有字；碟子和 `d6-6` 叠起来一样。

##### E2-26　一碟原味糖藕（改图：把原味桂花糕那一碟上的糕换成藕片）
**现实里**：藕孔里塞满糯米，外婆前一晚煮好，今天切片。藕片浅褐粉色，边上一圈颜色深一点；孔里是白糯米，和切面一样平，**一个空孔都没有**。原味的不亮、没有汁，碟子是干净的。
**参考图**（也是要改的原图）：`art_inbox/d6-6_cake_plain_v2.png`。
透明背景。比例和原图一样（2:1，横）。2 张：`art_inbox/e2-26_lotus_plain_v1.png`、`_v2.png`。
```
Edit the attached image. Keep the plate exactly the same: the same shape, size, position, low viewing angle, celadon-green rim line, painted branches with green leaves and red berries, outline, highlights and colors, and the same canvas. Remove the three white cakes completely and put four slices of cooked lotus root stuffed with sticky rice on the plate in their place.
Each slice is a thick, round disc cut straight across a lotus root, about one sixth as thick as it is wide. Its flesh is a soft, matte, pale brownish pink, with a thin, slightly darker brown edge all the way around. In the cut face is one ring of eight large round holes, evenly spaced around one smaller hole in the center. Every single hole is packed full of ivory-white sticky rice, level with the cut face, with a faint texture of rice grains. No hole is empty and no hole is dark.
Arrangement: the four slices are the same size, each about one third as wide as the plate. They stand in one neat row from left to right, leaning back at a relaxed angle, with their round cut faces turned toward us. The leftmost slice is in front and completely visible; each of the others is tucked about halfway behind the slice on its left, so that at least three of its rice-filled holes can still be seen. The slices rest on the plate and lean back against a short end piece of the same lotus root, which lies behind them and is almost completely hidden. Nothing floats.
The dish is plain and dry: no honey, no syrup, no sauce, no juice, no drips, no shine and no flowers on the slices, and the plate around them is clean.
Nothing else changes. The dish must be recognizable when shown about 38 points wide on a phone: round pale brownish-pink slices with white dots.
```
**怎么用**：类别 `dish`，贴图 `lotus`，宽 152，高大约 65～75。
**审图看**：数一数孔，每片八个加中间一个，都是白的；孔的大小匀。

---

#### 第 2 轮

##### E2-25　笼里装着定胜糕（改图：把小笼包那一笼里的东西换掉）
**现实里**：笼里铺一块蒸布，糕摆成两排。后一排靠着笼壁立着，前一排平放。不能高出笼口太多，不然「双层蒸笼」叠起来会压扁。
**参考图**（按顺序）：`art_inbox/d6b-1_steamer_xlb_v1.png`（**要改的原图**：第一章最后用的那一笼；v1、v2 都改这一张，换图时笼子才不跳）、`art_inbox/e2-24_dingsheng_vN.png`（N 是挑中的号；只看糕长什么样）。
透明背景。比例和原图一样（2:1，横）。2 张：`art_inbox/e2-25_steamer_dingsheng_v1.png`、`_v2.png`。
```
Edit the first attached image. The second attached image only shows what the pink cakes look like; do not copy its plate.
Keep the round bamboo steamer basket exactly the same: the same shape, size, position, viewing angle, woven side wall, rim, clip, outline, highlights and colors, and the same framing and margins. Change only what is inside it: remove all of the dumplings and all of the cabbage leaves. Line the basket with a piece of pale steamed cotton cloth and put five freshly steamed pink dingsheng cakes on it.
The cakes are the same as in the second image: thick, soft, matte, finely grainy rose-pink rice-flour cakes, wide at both ends and clearly narrow in the middle, like a bow tie, each with one small, round, plain vermilion-red dot in the center of its top face, and no letters, characters or pattern.
Arrangement: three cakes stand side by side in the back row, leaning back against the inside of the back wall of the basket, so that their bow-tie-shaped top faces with the red dots are turned toward us. Two cakes lie flat in front of them, in the gaps between the three, partly hidden by the front rim of the basket. All of them have their long side running left to right. The tops of the cakes reach the height of the back rim and rise only very slightly above it, so that a second identical basket could be stacked on top without crushing them. A little of the pale cloth shows at the left and right.
Nothing else changes.
```
**怎么用**：类别 `steamer`，贴图 `steamer_dingsheng`，约 148×72，盖着的照旧用 `steamer_lid`。
**审图看**：和 `steamer_lid`、`steamer_xlb` 叠起来，笼壁差不超过 1 像素；锅前沿那层（`stove_front`）盖上去以后笼底不露。

##### E2-27　淋蜜糖藕（改图：在挑中的 E2-26 上加蜜）
**现实里**：桂花蜜从藕片顶上浇下来，金黄透亮，一道一道往下挂，在碟子里汪成一小滩，撒几朵桂花。
**和原味怎么分**：原味是「不亮的浅褐粉加白点」，淋蜜是「金黄发亮、往下淌、有小黄花」。黑白看靠高光、蜜滴和碟子里那一滩。
**参考图**（按顺序）：`art_inbox/e2-26_lotus_plain_vN.png`（**要改的原图**，N 是挑中的号，两张都改这一张）、`art_inbox/d6-5_cake_honey_v2.png`（第一章的淋蜜桂花糕；只看蜜和桂花的样子）。
透明背景。比例和原图一样。2 张：`art_inbox/e2-27_lotus_honey_v1.png`、`_v2.png`。
```
Edit the first attached image. The second attached image only shows what the osmanthus honey and the small golden flowers look like in this game; do not copy its cakes.
Keep the plate exactly the same: the same shape, size, position, viewing angle, rim line, painted branches, outline and colors, and the same framing and margins. Keep the lotus root slices in exactly the same number, shape, size and position, with the same rice-filled holes. Add only the honey and the flowers.
Thick, glossy, golden-amber osmanthus honey has been poured over the top of the row of slices. It covers roughly the upper half of every slice like a clear, shining golden coat, so the flesh there turns a rich warm golden amber, while the rice-filled holes can still be seen through it. From this coat several thick streams run down over the round cut faces to different heights, each ending in a heavy, rounded, shining drop. More honey has collected in a shallow, glossy golden pool on the plate around the bottom of the slices, well inside the green rim line. Clear, bright highlights show on the honey. Six or seven small golden four-petaled osmanthus flowers lie on top of the slices, and two or three more lie in the honey on the plate.
The lower half of the leftmost slice stays partly uncovered, so that its pale flesh and white rice-filled holes remain clearly recognizable.
Nothing else changes. When shown about 38 points wide on a phone, this dish must look clearly different from the plain one: golden, shining and dripping.
```
**怎么用**：类别 `dish`，贴图 `lotus_honey`，宽 152，高比 `lotus` 多两三个像素（顶上的花）。
**一定要改挑中的那张原味**：淋蜜时在原地换图，碟子和藕片不能跳。处理后底边对齐叠一下，碟子差不超过 1 像素。

##### E2-28　藕案板（一整节藕、一把刀，没有切好的片）
**规则**：糖藕要现切（试玩第 2 版起）。点一下案板切 2 秒，切好了程序把一碟糖藕（E2-26）**画在案板的前半边上**，所以图里不能有切好的片，前半边要空着放碟子。
**现实里**：厚木案板。一节煮好的藕横躺在后半边，左头是收圆的藕节，右头刚切开，看得见塞满糯米的孔；中式菜刀**平放**在它右边，刀刃朝里。
临时图里刀是斜着悬在后面的，正式的要实实在在躺在板上。藕的颜色和碟子里的一样。
**参考图**（按顺序）：`art_ref/counter_angle.png`（角度）、`art_inbox/e2-26_lotus_plain_vN.png`（N 是挑中的号；藕的颜色、孔）。
透明背景，OBJECT。比例 3:2（横）。2 张：`art_inbox/e2-28_lotus_board_v1.png`、`_v2.png`。

柜台 REFERENCE 后面加的一句：
```
The second attached image shows the finished dish that is cut on this board: the lotus root here must have exactly the same pale brownish-pink flesh, the same thin darker edge and the same holes packed with ivory-white sticky rice. Do not draw the plate and do not draw any loose slices.
```
内容段：
```
A small work station for slicing sweet lotus root on a teahouse counter: a wooden chopping board with one whole piece of cooked lotus root and one kitchen knife on it. Nothing has been sliced yet.
THE BOARD: one plain, thick rectangular chopping board of pale, warm wood with gentle grain, its long side facing us. We look at it from the front and only slightly from above, so its top is a fairly narrow band and its thick front edge is clearly visible below. It lies perfectly level and is the widest part of the whole object.
THE LOTUS ROOT lies on its side along the back of the board, on the left and in the middle, its length running left to right; it takes up a little more than half of the width of the board. It is one plump section, about twice as long as it is thick, already cooked and peeled, with a smooth, matte, pale brownish-pink surface and two or three faint darker lines around it. Its left end narrows into a small rounded joint. Its right end has been cut straight across; this cut end is turned slightly toward us, so we see it as a large round face with a ring of eight round holes around one smaller hole in the center, every hole packed full of ivory-white sticky rice, none of them empty or dark. It rests firmly on the board with a small soft contact shadow under it.
THE KNIFE: one traditional Chinese kitchen cleaver lies flat on its side on the back right part of the board, just to the right of the cut end of the lotus root and not touching it: a broad rectangular steel blade with a soft highlight, seen at a low angle as a narrow shape, its cutting edge pointing away from us, and a short round dark-wood handle pointing to the right. The whole knife, blade and handle, rests on the board; nothing hangs in the air, nothing leans, and the handle does not stick out past the edge of the board.
THE EMPTY PLACE: the front part of the top of the board, all the way from left to right in front of the lotus root and the knife, is clean, empty wood, because the game puts a plate there later.
There are no slices, no plate, no honey, no syrup, no flowers and no other food or tools. The whole object is about 1.7 times as wide as it is tall. Bold, simple silhouette, recognizable when shown about 66 points wide on a phone.
```
**怎么用**：新类别 `board`，贴图 `lotus_board`，约 168×100。切的时候案板轻轻压扁一下（`CounterView.syncBoard`），刀不单独动。
**换图以后要重新量** `CounterView.ts` 的 `BOARD_PLATE_UP`：碟子的盘底要落在藕前面的案板上，不能架在藕上，也不能压着刀。
**审图看**：一片切好的都没有；刀平躺、没悬空、不伸出板外；切面的孔都是白的；前半边空着；板子四角都在一个平面上。

---

### 21.4　人物（E2-40～E2-56）
> 参考图都打开看过。`art_ref/porter_wait.png`、`azhou_wait.png`、`boatman_wait.png` 三张还没有，等挑好标准形象再放进去；`student_sweater.png` 已经有了（暖黑色裤袜）。

#### 0. 总表和共用的规矩

| 批 | 编号 | 画什么 | 张数 | 等什么 |
|---|---|---|---|---|
| 一 | E2-40 | 挑担大叔·标准形象 | 3 | 现在就能画 |
| 一 | E2-41 | 阿舟·标准形象 | 3 | 现在就能画 |
| 一 | E2-42 | 船伯·标准形象 | 3 | 现在就能画 |
| 二 | E2-43～46 | 挑担大叔：走路、开心、不耐烦、生气走了 | 各 2 | `art_ref/porter_wait.png` |
| 二 | E2-47 | 挑担大叔坐着（一排三个） | 2 | 同上 |
| 二 | E2-56 | 挑担大叔：挑着担子走（提议） | 2 | 同上，还要等挑中的 E2-9（担子） |
| 二 | E2-48～51 | 学生妹妹（毛衣）：走路、开心、不耐烦、生气走了 | 各 2 | 不用等，参考图齐了 |
| 二 | E2-52 | 学生妹妹（毛衣）坐着（一排三个） | 2 | 不用等 |
| 二 | E2-53、54 | 阿舟：拎提篮、挥手 | 各 2 | `art_ref/azhou_wait.png`；E2-53 还要等挑中的 E2-8（提篮） |
| 二 | E2-55 | 改图：红旗船上的人换成船伯 | 2 | `art_ref/boatman_wait.png` |

第一批 9 张，第二批 28 张，一共 37 张。学生妹妹那 10 张可以和第一批一起画。

**怎么拼**（中间空一行，每段一字不改）：`内容段` + `REFERENCE 段` + `RULES 段` + `STYLE 段`。
- `REFERENCE 段`：每一组前面写了一段共用的，标着【REF-…】。
- `RULES 段`：写 OBJECT 的用 `ART_PROMPTS.md` 第 2 节的 OBJECT RULES；写 SHEET 的用第 9 节的 SHEET RULES。
- `STYLE 段`：第 2 节的 STYLE。
- E2-55 是改图，没有 REFERENCE 段。

**全部透明背景**（`transparent_background=true`）。站着的要 2:3 竖图，坐着的要 3:2 横图。工具以前给的是 1199×1312 和 1774×887，差不多就行。

**头身比**：前面几节写「about 2.5 heads tall」，可定稿的几张量出来，头连头发约占全身三分之一（奶奶、小哥、外婆都是 34% 左右）。新人物要和它们站在一起，所以这里直接写「the head takes up about one third of the total height」，不写 2.5。

**标准形象挑好以后，先对一遍文字**：第二批的【REF-…】是照第一批的提示词写的。选中的那张要是和文字不一样（比如腰带的结在另一边），改文字，不改图。

**四个人怎么分得开**（缩小、黑白也要认得出）：

| 谁 | 主色 | 剪影上的记号 |
|---|---|---|
| 挑担大叔 | 赭黄土褐短褂，浅色绑腿 | 敦实；背后一顶斗笠；脖子上白毛巾 |
| 阿舟 | 偏绿的青灰短褂，朱红布腰带 | 瘦、腿长；裤脚卷到小腿；短头发 |
| 船伯 | 素面深蓝棉袄 | 斗笠戴在头上；一大把白胡子；腰上一只铜铃 |
| 学生妹妹 | 米白毛衣、杏色围巾 | 双马尾、书包（不变） |

外婆是深栗色，奶奶是碎花，小哥是浅蓝衬衫，都不撞。

---

#### 1. 第一批：三个人的标准形象

三条都是 OBJECT，透明，2:3 竖，各画 3 张。

【REF-新人物】
```
REFERENCE: The two attached images show other characters from the same game. Match them exactly in art style and in proportions: the same chibi build, in which the head with its hair takes up about one third of the total height; the same face style with big gentle brown eyes and soft rosy cheeks; the same soft watercolor washes and rice-paper grain; the same thin dark tea-brown outline weight; the same warm upper-left afternoon light; the same warm, muted palette. Match their viewing angle exactly too: the body turned three-quarters toward the right side of the picture, the face looking toward the right and very slightly upward. Do NOT copy either of them: draw a completely different person, with a different face, different hair and different clothes.
```

##### E2-40　挑担大叔（标准形象，也是等着的样子）

四十来岁，赶路的，话短、爽气。担子已经放在亭子外面，所以身上什么都不拿。

现实里的样子：挑担的人肩宽、小臂粗；毛巾搭脖子上，擦汗也垫肩；绑腿从脚踝缠到膝盖下面，走远路腿不酸；进亭子歇脚，斗笠往后一推，用绳子挂在背上。斗笠一直挂在背后，走路、坐下都不用想它放哪儿，脸也全露出来，还和戴斗笠的船伯分得开。

- 参考图（按顺序）：`art_inbox/c6b-1_worker_wait_v3.png`、`art_ref/grandma_wait.png`
- 文件名：`art_inbox/e2-40_porter_wait_v1.png`～`_v3.png`
```
An original chibi character: a sturdy, good-natured carrying-pole porter in his forties from the Jiangnan countryside, who walks the roads all day and has stopped at a riverside tea pavilion for a quick drink. He is clearly a grown man in his forties, not a young man: a broad, square-jawed face with sun-tanned skin, a clear shade darker than the skin of the characters in the references; short-cropped black hair with a touch of grey at the temples; thick, straight black eyebrows; a broad nose; two short laugh lines at the outer corner of each eye and one light crease across the forehead; clean-shaven. He has an open, straightforward smile with closed lips. He is as tall as the characters in the references but noticeably stockier: broad shoulders, a thick neck, a solid chest, strong forearms and big hands.
He wears plain, clean, whole working clothes for a cool, dry day in early November: a hip-length jacket of plain ochre-brown homespun cotton, an earthy, slightly yellowish brown, with a small stand-up collar and four cloth frog buttons down the middle of the front, its sleeves rolled up neatly to just below the elbows; a wide dark-indigo cloth sash wound around the outside of the jacket at the waist and knotted at the side; loose dark grey-brown trousers tucked into pale hemp-cloth leg wraps, which are wound in neat, even bands from the ankles to just below the knees; black cloth shoes with white soles. A long plain white cotton towel lies around the back of his neck, with both ends hanging down in front of his chest.
His cone-shaped bamboo hat is NOT on his head. It hangs behind him on his upper back, held by a thin cord around his neck: the open side of the hat rests flat against his shoulder blades and its point faces away behind him, so from this angle it is seen from the side, as a pale golden cone standing out behind his shoulder at the left side of the picture. The hat reaches from the back of his neck down to his waist. His whole head is uncovered.
Full body, standing firmly with his feet shoulder-width apart and his weight evenly on both legs, both hands loosely holding the two hanging ends of the towel in front of his chest, relaxed but ready to set off again. He carries nothing: no carrying pole, no baskets, no bag, no bowl. Clear, readable silhouette and facial expression that stay recognizable when shown about 150 points tall on a phone. Character design sheet clarity, both feet fully visible.
```
- **用法**：贴图 `porter_wait`，`character` 框（110×150pt），从头顶到脚底 310 单位，和小哥一样高。排队、对话都用它。选中的放一份到 `art_ref/porter_wait.png`。
- **审图**：斗笠是不是贴着背（不能浮着，不能长在后脑勺上）；看着是四十来岁；衣服旧可以，破和脏不要；毛巾是一整条，绕在脖子后面。

##### E2-41　阿舟（标准形象，也是在埠头边等着的样子）

十八九岁，船伯的孙子，机灵、热心、嘴快。要和小哥一眼分得开。

现实里的样子：船上长大的孩子，裤脚卷到小腿，免得沾水；腰里扎布带，弯腰干活衣服不散。脚上画布鞋，不画草鞋：十一月了，学生妹妹都穿裤袜，光脚穿草鞋看着冷。布腰带用朱红，和他爷爷船上的红旗同一个颜色，缩到 160 高时也是最显眼的一点。

- 参考图（按顺序）：`art_inbox/c6b-1_worker_wait_v3.png`、`art_ref/xiaoman.png`
- 文件名：`art_inbox/e2-41_azhou_wait_v1.png`～`_v3.png`
```
An original chibi character: a quick, cheerful, helpful young man of eighteen or nineteen who grew up on his grandfather's river boat in a Jiangnan water town. He is clearly in his late teens: older than a schoolchild, younger than the man in the first reference. He is slim and wiry with slightly longer legs than the characters in the references. He has lightly sun-tanned skin, a lively oval face, bright, wide-open brown eyes, thin raised eyebrows and a wide, talkative, open-mouthed smile. His hair is pure black and very short, cropped close at the sides, with a few short tufts standing up at the front; it is clearly shorter and darker than the tousled brown hair of the man in the first reference.
He wears simple boat-work clothes: a waist-length jacket of plain blue-grey cotton with a greenish tinge, the color of wet slate, clearly darker and greener than the light-blue shirt in the first reference, with a small stand-up collar, cloth frog buttons down the front and sleeves rolled up to just below the elbows; a narrow edge of white undershirt shows at the collar. A bright vermilion-red cloth sash is tied around the outside of the jacket at the waist, with two short ends hanging at one side. Loose dark charcoal trousers are rolled up to the middle of his calves, showing his bare lower shins; black cloth shoes with white soles, no socks. No hat, no tie, no belt buckle, no wristwatch.
Full body, standing lightly with his feet a little apart and leaning forward very slightly, as if about to run and help: the hand at the left side of the picture is on his hip with the elbow pointing outward, leaving a clear open gap between his arm and his body; the other arm hangs loosely a little away from his body, the hand open. He carries nothing: no basket, no oar, no bag. Big, simple, clear silhouette that stays recognizable even when he is shown very small, about 80 points tall on a phone. Character design sheet clarity, both feet fully visible.
```
- **用法**：同一张原图出两种大小。
  - `azhou_wait`：对话用，`character` 框，310 高。
  - `azhou_far`：站在埠头边，从头顶到脚底 160 高，描边 1.5、带抗锯齿（照人物的 2.5 描会太粗；船上的人描的是 1.2）。脚放在 (422, 404)（15 Plus；别的屏见 `prompts_scene.md` 5.4。总说明写的 395 会踩在栏杆的石头上）。他的脸朝右；要他看左边的埠头时，由代码左右翻。
  - 选中的放一份到 `art_ref/azhou_wait.png`。
- **审图**：先缩到 160 高看，再放大看；和小哥并排，头发、衣服的颜色分不分得开；看着别像小孩。

##### E2-42　船伯（标准形象，对话用）

七十来岁，红旗船的主人，不着急、话少，有点神秘。

现实里的样子：老船工常年站船尾，脚站得稳，背有一点弓。棉袄外面扎布腰带，挡风也好干活。橹比人高得多，拿在手里对话框旁边放不下，所以手里画一只粗陶碗，正好对上他那句「姜多放些」。腰上**只有一只**铜铃，故事里另一只小时候换茶喝了。

- 参考图（按顺序）：`art_ref/waipo.png`、`art_inbox/c6b-1_worker_wait_v3.png`
- 文件名：`art_inbox/e2-42_boatman_wait_v1.png`～`_v3.png`
```
An original chibi character: an old river boatman of about seventy from a Jiangnan water town, calm and unhurried, a man of few words who seems to be keeping a small, happy secret. His most noticeable feature is his beard: a full, soft, rounded, snow-white beard and moustache, as wide as his face, covering his chin and reaching down to the top of his chest. He has thick, long, snow-white eyebrows that droop gently at their outer ends. The beard and eyebrows are clean white with only pale warm-grey shading, never yellow. His face is weathered and tanned, with fine wrinkles beside his eyes; his brown eyes are kind and slightly narrowed, with a twinkle, and a small knowing smile is half hidden in his beard.
On his head he wears a cone-shaped woven bamboo hat, tipped slightly back so that his whole face, both eyes and both eyebrows are completely visible; a little white hair shows under it above his ear. The shadow under the brim is soft and warm and does not darken his eyes. The brim is only a little wider than his shoulders: its full width is less than half of his total height. From his chin to the tip of the hat is about two fifths of the total height of the figure.
He wears a thick, softly padded, hip-length winter jacket of plain dark navy-blue cotton with no pattern at all, a small stand-up collar and dark cloth frog buttons; a dark-grey cloth belt tied around the outside of the jacket at the waist; loose charcoal-grey trousers and black padded cloth shoes. Exactly one small, old brass bell hangs on a short cord from the front of his belt: it has the shape of a tiny temple bell with a slightly flared rim, it is about two thirds as big as his fist, and it stands out clearly in warm gold against the dark blue jacket. There is only one bell.
Full body, standing steadily with his feet a little apart like a man used to a rocking boat, his shoulders very slightly rounded with age. He holds one rustic pottery bowl in both hands in front of his stomach, below the beard and above the bell, so that neither the beard nor the bell is hidden. The bowl is wide and low, made of coarse, warm ochre-brown stoneware, with a slightly lighter, softly shining honey-brown glaze on the rim and the upper half of the outside; it has no handle and no painted decoration. It is seen from the side: only its outside and its rim are visible, not what is inside. No oar, no boat, no pipe, no walking stick. Clear, readable silhouette and facial expression that stay recognizable when shown about 150 points tall on a phone. Character design sheet clarity, both feet fully visible.
```
- **用法**：贴图 `boatman_wait`，只在对话里用。**连斗笠约 340 高**（框 120×170pt）。照 310 缩的话斗笠会占掉高度，人比别人小一圈；缩好以后和外婆并排，看头是不是一样大。宽不超过 180，对话框左边放得下。选中的放一份到 `art_ref/boatman_wait.png`。
- **审图**：胡子要白，过了暖色调色以后也不能发黄；铃只有一只，看得见；眼睛没被帽檐挡住；碗和姜枣茶那只（E2-22）是同一种：赭黄褐的粗陶，上半截有蜜褐色的釉。

---

#### 2. 第二批：挑担大叔的动作

站着的四条是 OBJECT，2:3 竖；坐着的是 SHEET，3:2 横。都透明，各画 2 张。
朝向和标准形象一样（朝右），游戏里往左走时由代码翻过来。

E2-43～46 的参考图都是（按顺序）：`art_ref/porter_wait.png`、`art_ref/grandma_happy.png`（只当画风参考）。E2-56 的不一样，写在那一条里。

【REF-大叔】
```
Use the first attached reference image as the character model. Draw exactly the same character: the same sturdy porter in his forties with the same broad, square-jawed, sun-tanned face, the same short-cropped black hair with a touch of grey at the temples, the same thick straight eyebrows and laugh lines, the same ochre-brown cotton jacket with a stand-up collar, cloth frog buttons and sleeves rolled up to just below the elbows with cream-white turned-up cuffs, the same wide dark-indigo sash knotted near the right side of the picture, the same dark grey-brown trousers tucked into pale hemp leg wraps, the same black cloth shoes with white soles, the same long white towel around his neck, and the same cone-shaped bamboo hat hanging on his upper back by its cord, never on his head; the same colors, line style and stocky chibi proportions. He carries nothing else: no carrying pole, no baskets, no bag, no bowl. The second reference image is another character from the same game and is for art style only.
```

##### E2-43　挑担大叔：走路（从檐下到座位，喝好了走到担子边上）
担子已经放在檐外，空着手大步走进来。挑着担子的那一段用 E2-56。
- 文件名：`art_inbox/e2-43_porter_walk_v1.png`、`_v2.png`
```
Only his pose and expression change: he has just put his load down outside and is striding in for a quick drink, caught in the middle of a long, firm step with his front foot forward and the heel of the back foot lifted. Both arms swing naturally at his sides, and both hands are empty and loosely closed. The two ends of the towel swing a little with the movement; the hat stays flat against his upper back. A hearty, open smile. Full body, the same three-quarter view as the reference, facing and walking toward the right side of the picture, both feet fully visible. No motion lines.
```
- **用法**：贴图 `porter_walk`，`character` 框，310 高。

##### E2-44　挑担大叔：开心（站着，备用）
抱拳道谢，江湖人的爽气，和奶奶拍手、小哥竖大拇指、学生妹妹握拳都不一样。男子抱拳是左手包右拳。
- 文件名：`art_inbox/e2-44_porter_happy_v1.png`、`_v2.png`
```
Only his pose and expression change: he is thoroughly satisfied after a good hot drink and thanks his host in the traditional Chinese way, with a fist-and-palm salute: in front of his upper chest his right hand is closed into a fist, and his left hand is wrapped around the front of that fist, with both elbows pointing outward. His eyes are closed in happy crescents, he laughs heartily with his mouth open, his cheeks are rosy and his shoulders are lifted. The two ends of the towel hang down to the left and to the right of his hands. Exactly two hands, each with a thumb and four fingers. Full body, standing, the same three-quarter view as the reference, both feet flat and fully visible.
```
- **用法**：贴图 `porter_happy`，310 高。和第一章一样，店里开心时一定坐着，这张备用。

##### E2-45　挑担大叔：不耐烦（站着排队等久了）
- 文件名：`art_inbox/e2-45_porter_impatient_v1.png`、`_v2.png`
```
Only his pose and expression change: he has to get back on the road and has waited too long. His thick eyebrows are drawn together, his mouth is pressed into a firm, slightly crooked line, and he looks toward the right as if checking on the counter, leaning forward a little. With one hand he wipes the side of his neck with one end of the towel; his other hand is planted on his hip with the elbow pointing outward. The toes of his front foot are lifted, tapping the ground, while the heel stays down. Restless, but not angry. Full body, standing, the same three-quarter view as the reference, both feet fully visible. No motion lines, no sweat drops, no symbols.
```
- **用法**：贴图 `porter_impatient`，310 高。

##### E2-46　挑担大叔：生气走了（只在普通模式出现；温和）
等不及了，摆摆手就走。
- 文件名：`art_inbox/e2-46_porter_angry_v1.png`、`_v2.png`
```
Only his pose and expression change: he cannot wait any longer and is leaving, disappointed. His eyebrows are lowered, his lips are pressed together in a small frown and his cheeks are slightly puffed. He is already taking his first step toward the right side of the picture, with the heel of his back foot lifted. One hand grips an end of the towel at his chest; the other hand is lifted to shoulder height with an open palm in a short "never mind" wave. Clearly unhappy but still good-natured, not furious, not shouting. Full body, the same three-quarter view as the reference, both feet fully visible. No motion lines, no symbols.
```
- **用法**：贴图 `porter_angry`，310 高。

##### E2-47　挑担大叔坐着：等着、不耐烦、开心（一张图里三个）
SHEET，3:2 横。参考图（按顺序）：`art_ref/porter_wait.png`、`art_ref/grandma_happy.png`（只当画风参考）、`art_inbox/c8-1_stool_v1.png`（凳子）。
- 文件名：`art_inbox/e2-47_porter_sit_v1.png`、`_v2.png`
- REFERENCE 段用【REF-大叔】，后面空一格接这一句：
```
The last attached reference image is the stool he sits on.
```
- 内容段：
```
Draw him three times side by side in one row, as a pose sheet. In all three drawings he sits on the same small, low, round wooden stool shown in the last reference image, at exactly the same size and in exactly the same place on the stool: sitting upright and square, facing the viewer with a slight three-quarter turn toward the right side of the picture, his knees about a hand's width apart, both feet flat on the ground side by side, the bamboo hat still hanging on his upper back, as if sitting at a low tea table that faces the viewer (do not draw the table). His lower legs with the pale leg wraps, both feet and the feet of the stool are completely inside the picture. His hips, legs, feet, hat and the stool are identical in all three drawings; only his face, head tilt and arms change. Left: waiting, both hands resting on his knees with the elbows slightly out, an open, straightforward smile. Middle: impatient because he has to get back on the road, thick eyebrows drawn together, mouth pressed into a firm, slightly crooked line, craning his neck toward the right as if checking on the counter, one hand wiping the side of his neck with one end of the towel, the other hand on his hip with the elbow pointing outward; restless, not angry. Right: thoroughly satisfied after his drink, eyes closed in happy crescents, a hearty open-mouthed laugh, thanking his host with a fist-and-palm salute in front of his upper chest: his right hand closed into a fist, his left hand wrapped around the front of it, both elbows pointing outward. In the middle and right drawings the raised hands are clearly at chest height or higher. No motion lines, no symbols.
```
- **用法**：切三块，写进 `TRIOS`：`porter_sit_wait`、`porter_sit_impatient`、`porter_sit_happy`；等着那个从头顶到脚底 300。桌子会挡住大腿，桌下看得到绑腿、布鞋和凳子脚。
- **审图**：三个姿势的凳面、凳脚是不是一样高（一样高就不用 `SEAT_SQUASH`）；凳脚最外沿缩小后在 121～142 之间，空凳子约 135，越近越好。

##### E2-56　挑担大叔：挑着担子走（来的路上、喝好了离开）
OBJECT，透明，画 2 张。连担子差不多一样宽一样高，要方图（1:1）。

**为什么要这一张**：他是挑担的人，来和走都该看得见他挑着，不然地上那副担子像是自己冒出来的。画整个人，不画「一副担子叠在他肩上」：叠上去的扁担压不到肩、手也不扶着，看着是贴的，张数还一样多。

现实里挑担：扁担顺着走的方向搁在一边肩上，一头在身前、一头在身后，毛巾垫在下面；一只手扶着扁担；两只筐一样高，离地一拃，绳子绷得直直的；扁担两头被坠得往下弯一点。

- 参考图（按顺序）：`art_ref/porter_wait.png`、`art_inbox/e2-9_shoulder_load_vN.png`（挑中的那副担子）
- 文件名：`art_inbox/e2-56_porter_carry_v1.png`、`_v2.png`
- REFERENCE 段用【REF-大叔】，但是最后两句（He carries nothing else… 和 The second reference image…）换成这两句：
```
This time he carries his shoulder load, as described above. The second attached image shows exactly this load standing on the ground: take the look of the two bamboo baskets, the persimmons, the taro roots, the straw ropes and the carrying pole from it, but not the way they are standing.
```
- 内容段：
```
Only his pose changes: he is walking along the road with his load on his shoulder, caught in the middle of a short, firm, steady step toward the right side of the picture, with his front foot forward and the heel of the back foot lifted.
THE POLE: one long, slightly flattened bamboo carrying pole rests on the shoulder that is nearer to us, on top of the white towel. It runs from left to right in the picture, in the direction he is walking: one half sticks out in front of him, the other half behind him, and the balance point is exactly on his shoulder. It presses down firmly on the shoulder and does not float above it. It passes below his chin and in front of the bamboo hat on his back, and does not hide his face. Its two ends bend down very slightly under the weight. The hand nearer to us holds the pole just in front of the shoulder; his other arm swings freely.
THE BASKETS: exactly two, one hanging from each end of the pole, both the same size, each a little more than one third as wide as he is tall. The front basket, at the right side of the picture, is filled with orange persimmons; the back basket, at the left side, is filled with brown taro roots. Each basket hangs from its end of the pole by straw ropes that are pulled tight and straight by the weight. Both baskets hang level and at the same height, with their bottoms just above the ground: clearly not touching it, and not higher than his knees. There is a small open gap between each basket and his legs.
His face is calm and steady, looking ahead to the right, with a slight smile and closed lips. Full body, the same three-quarter view as the first reference, both feet fully visible. The whole picture, from basket to basket, is about 1.2 times as wide as he is tall. Bold, clear silhouette. No motion lines, no dust, no sweat drops.
```
- **用法**：贴图 `porter_carry`。**按人的头顶到脚底 310 缩**，不按整张图；两头的筐不一定一样远，所以导出时左右补一点空白，让两只脚的中间正好在图的正中，换图和左右翻的时候人就不会跳。描边和别的人物一样。从屏幕右边进来到檐下放下之前、挑起来到走出屏幕，用这一张；往左走时由代码翻过来。
  - 前面那只筐是柿子：进来时翻成朝左，柿子在左边，正好和放在地上的那副（E2-9，左柿子右芋头）对上。
  - 表情画得平常，是因为等不及走掉的时候也用这一张。
- **审图**：扁担有没有压在肩上（最容易画成浮着，或者从脖子里穿过去）；绳子是不是直的；两只筐离地一样高；只有两只手；筐和 E2-9 的是不是同一副。

---

#### 3. 第二批：学生妹妹（毛衣加围巾）

**动作照第一章 Fumi 选中的那几张**，只换衣服。用的号查过 `tools/day1_art.py`：走路 d8-1 v3、开心 d8-2 v2、不耐烦 d8-3 v1、生气 d8-4 v2；坐着的等着和开心用 d8-5 v3，不耐烦用 d8-5 v2。

站着的四条是 OBJECT，2:3 竖，透明，各画 2 张。参考图第 1 张都是 `art_ref/student_sweater.png`，第 2 张是动作，写在各条里。

裤袜颜色用小克选定的暖黑色，写法和 E2-1 的 a 色一字不差。

【REF-妹妹站着】
```
Use the first attached reference image as the character model. Draw exactly the same girl in exactly the same clothes: the same cheerful middle-school girl with the same round face, big sparkling brown eyes, rosy cheeks and straight fringe, the same fluffy dark-brown hair in two short, bouncy low pigtails tied with apricot-orange ribbons, the same chunky cream-white cable-knit sweater with long sleeves and ribbed cuffs and hem, the same soft, thick apricot-orange knitted scarf wrapped once around her neck with one short fringed end hanging down in front, the same navy-blue pleated skirt to just above the knee, the same tights, the same red-brown canvas high-top shoes with cream laces, and the same small apricot-colored canvas backpack on both shoulders with the little golden osmanthus-flower charm with a green leaf; the same colors, line style and proportions. Only the sweater and the scarf are knitted. Her tights are ordinary smooth, opaque, fine-knit school tights in one flat, even color, soft warm black, like dark charcoal with a hint of brown: completely plain and matte, with no knitted texture, no ribs, no lines, no folds and no socks, running without a break from under the skirt straight down into the shoes.
The second attached reference image shows the same girl in her old summer clothes. Take ONLY the pose, the facial expression, the viewing angle and the size of the figure from it. Do NOT take any clothing from it: no white short-sleeved shirt, no bow at the neck, no bare arms, no bare legs, no white socks, no low shoes.
```

##### E2-48　学生妹妹（毛衣）：走路（进门）
- 参考图第 2 张：`art_inbox/d8-1_student_walk_v3.png`
- 文件名：`art_inbox/e2-48_student_sweater_walk_v1.png`、`_v2.png`
```
She is skipping in happily after school, in the same pose as the girl in the second reference image: caught in mid-step with her front leg stretched forward and her back foot lifted off the ground behind her, both hands holding her backpack straps, her pigtails bouncing, a bright, excited, open-mouthed smile as if she can already smell the sweets. The fringed end of her scarf swings a little backward with the movement. The skirt swings only gently and stays down, covering her thighs. Full body, facing and moving toward the right side of the picture, both feet fully visible. No motion lines.
```
- **用法**：贴图 `student_sweater_walk`，`child` 框（110×135pt）。

##### E2-49　学生妹妹（毛衣）：开心（站着，备用）
- 参考图第 2 张：`art_inbox/d8-2_student_happy_v2.png`
- 文件名：`art_inbox/e2-49_student_sweater_happy_v1.png`、`_v2.png`
```
She is overjoyed because her sweets have arrived, in the same pose as the girl in the second reference image: eyes closed in big happy crescents, a wide open-mouthed smile, extra rosy cheeks, both hands raised in front of her shoulders in two small cheering fists, up on her toes, her pigtails bouncing. The ribbed cuffs of the sweater sit at her wrists, and the fringed end of the scarf hangs down between her two forearms. Full body, standing, the same three-quarter view, both feet fully visible.
```
- **用法**：贴图 `student_sweater_happy`，`child` 框。

##### E2-50　学生妹妹（毛衣）：不耐烦（等久了）
- 参考图第 2 张：`art_inbox/d8-3_student_impatient_v1.png`
- 文件名：`art_inbox/e2-50_student_sweater_impatient_v1.png`、`_v2.png`
```
She has waited a bit too long and is getting impatient in a childish, cute way, in the same pose as the girl in the second reference image: cheeks puffed up, lips pushed into a small pout, eyebrows drawn together, looking up toward the right as if peering at the counter, one hand holding a backpack strap and the other hand pressed flat against her tummy, over the sweater, because she is hungry. The fringed end of the scarf hangs down above that hand. Still sweet and polite, not angry. Full body, standing, the same three-quarter view, both feet fully visible.
```
- **用法**：贴图 `student_sweater_impatient`，`child` 框。

##### E2-51　学生妹妹（毛衣）：生气走了（只在普通模式出现；温和，有点委屈）
- 参考图第 2 张：`art_inbox/d8-4_student_angry_v2.png`
- 文件名：`art_inbox/e2-51_student_sweater_angry_v1.png`、`_v2.png`
```
She has to leave because she waited too long and is disappointed, in the same pose as the girl in the second reference image: her head droops forward so that her chin almost touches the scarf, her eyebrows are lowered and tilted, her mouth is a small, wavy, trembling pout, one tiny tear stands in the corner of each eye but no tears run down her cheeks, and both hands grip her backpack straps tightly in front of her chest. Clearly unhappy but gentle, not furious. Full body, standing, turned toward the right side of the picture, both feet fully visible.
```
- **用法**：贴图 `student_sweater_angry`，`child` 框。

##### E2-52　学生妹妹（毛衣）坐着：等着、不耐烦、开心（一张图里三个）
SHEET，3:2 横，透明，画 2 张。
参考图（按顺序）：`art_ref/student_sweater.png`、`art_inbox/d8-5_student_sit_v3.png`（等着、开心和凳子）、`art_inbox/d8-5_student_sit_v2.png`（只看中间托腮那个）。凳子这两张里都有，不另外带 c8-1。

第一章是从两张里拼的，换表情时凳子跳过一下，后来才修好。这次三个一起画在同一张里。
第一章坐着时裙子短，露出膝盖和大腿；这次裙子要盖到膝盖，两膝并拢，端端正正。

- 文件名：`art_inbox/e2-52_student_sweater_sit_v1.png`、`_v2.png`
- REFERENCE 段：【REF-妹妹站着】的**第一段**照抄，第二段（The second attached reference image…）换成这一段：
```
The second and third attached reference images show the same girl in her old summer clothes, sitting on a wooden stool. Take ONLY the poses, the facial expressions, the viewing angle, the size of the figures and the stool from them: the left and right drawings follow the left and right girls of the second image; the middle drawing follows the middle girl of the third image. Do NOT take any clothing from them: no white short-sleeved shirt, no bow at the neck, no bare arms, no bare legs, no white socks, no low shoes, and not the way the skirt lies.
```
- 内容段：
```
Draw her three times side by side in one row, as a pose sheet. In all three drawings she sits on the same small, low, round wooden stool as in the second reference image, at exactly the same size and in exactly the same place on the stool: sitting neatly and properly, facing the viewer with a slight three-quarter turn toward the right side of the picture, both knees pressed together, both feet flat on the ground side by side, her backpack still on her back, as if sitting at a low tea table that faces the viewer (do not draw the table). Her navy-blue pleated skirt lies smoothly over both thighs and covers them completely; its hem rests evenly across both knees, at the front and at the sides, so that below the skirt only her lower legs in the smooth, plain tights can be seen. Her lower legs, both shoes and the feet of the stool are completely inside the picture. Her hips, skirt, legs, feet, backpack and the stool are identical in all three drawings, and the seat of the stool is at exactly the same height in all three; only her face, head tilt and arms change. Left: waiting eagerly and happily, both hands resting together on her knees on top of the skirt, a bright, excited, open-mouthed smile. Middle: getting impatient in a cute way, cheeks puffed up in a small pout, eyebrows drawn together, her chin resting on both fists just above the loop of the scarf, her elbows on her knees on top of the skirt, the fringed end of the scarf hanging down between her forearms. Right: overjoyed after her sweets are served, eyes closed in big happy crescents, a wide open-mouthed smile, extra rosy cheeks, both hands raised in two small cheering fists at shoulder height. In the middle and right drawings her hands are clearly at chest or face height.
```
- **用法**：切三块，写进 `TRIOS`：`student_sweater_sit_wait`、`student_sweater_sit_impatient`、`student_sweater_sit_happy`；等着那个从头顶到脚底 270，和第一章一样。
- **审图**：先看裙子和膝盖，再看裤袜有没有又长出毛线纹；三个凳面一样高；凳脚最外沿缩小后约 121～123。

**学生妹妹整套要注意**：
- 站着「等着」那张不用画，就是 `art_ref/student_sweater.png`，贴图 `student_sweater_wait`，`child` 框。
- 代码现在是「客人种类 + 动作」拼贴图名（`student_walk`）。她按天换衣服，要让 `CustomerView` 能换前缀；以后的大衣那套用 `student_coat_`。

---

#### 4. 第二批：阿舟在埠头边的两个动作

两条都是 OBJECT，2:3 竖，透明，各画 3 张。参考图（按顺序）：`art_ref/azhou_wait.png`、`art_ref/grandma_happy.png`（只当画风参考）；E2-53 再加第 3 张 `art_inbox/e2-8_basket_cloth_v2.png`（挑中的那只提篮）。
他在画面里只有约 160 高（手机上 80pt），所以动作要大，手臂、篮子和身体之间要留空。

【REF-阿舟】
```
Use the first attached reference image as the character model. Draw exactly the same character: the same slim, wiry young man of eighteen or nineteen with the same lively oval face, bright brown eyes and lightly tanned skin, the same very short black hair with a few tufts standing up at the front, the same slate-colored jacket with a stand-up collar, four dusty sage-green cloth frog buttons, a narrow pale beige piping along the front opening and around the bottom hem, and sleeves rolled up to just below the elbows with cream-white turned-up cuffs, the same bright vermilion-red cloth sash tied around the outside of the jacket with two short ends hanging at the left side of the picture, the same dark charcoal trousers rolled up to the middle of his calves with cream-beige turned-up cuffs, and the same black cloth shoes with white soles and no socks; the same colors, line style and proportions. The second reference image is another character from the same game and is for art style only.
```

##### E2-53　阿舟：拎着提篮（接了船以后）
**这一版不用了**：Fumi 2026-12-23 说姿势有点奇怪。毛病在提示词：让他往另一边斜、张开手找平衡，画出来像弓步；篮子也被甩到身子外面，没有垂直往下坠。换成下面的「第二版」。

站着等东西装齐，不是在走路。一篮子茶点有分量，人往另一边斜一点，另一只手张开找平衡。
- 文件名：`art_inbox/e2-53_azhou_basket_v1.png`～`_v3.png`
```
Only his pose changes, and he now carries one basket. The basket is a round, sturdy woven-bamboo carrying basket with one tall arched handle; it is packed full and covered with a plain indigo-blue cotton cloth, which bulges up gently over the contents and is tucked in all around the rim, so nothing inside can be seen. The third attached reference image shows this very basket standing on the ground: draw the same weave, the same handle and the same blue cloth. In his hand the basket is big: about as wide as his body and, together with its handle, about one third of his height. He grips the top of the handle in the hand at the right side of the picture, with that arm stretched straight down. The basket hangs beside his legs at the right, with a clear open gap between the basket and his legs, and its bottom hangs just above the ground without touching it. Because the basket is heavy, he leans his upper body a little toward the left side of the picture and stretches his other arm out sideways to the left, slightly raised, with the hand open, to keep his balance. His feet are planted well apart, both flat on the ground: he is standing still, not walking. A proud, eager, open-mouthed smile. Full body, the same three-quarter view as the reference, both feet fully visible. Big, simple, clear silhouette, easy to read when he is shown about 80 points tall on a phone.
```
- **用法**：贴图 `azhou_far_basket`。和 `azhou_far` 用同一个缩放（头一样大），按脚底对齐，换图时人不跳。
- **审图**：篮子是手拎着的，不能悬空，也不能碰地；篮子和 E2-8 是同一只（装好以后它会从他手边飞到船头，图换成 E2-8 那张）。

##### E2-53 第二版　阿舟：拎着提篮（三种站法，各画 2 张）
人站直、站稳，篮子垂直往下坠，不斜身子、不张开手。三种都是现实里拎着东西等人的样子，Fumi 挑一种。
参考图和【REF-阿舟】同上（一共三张：`art_ref/azhou_wait.png`、`art_ref/grandma_happy.png`、`art_inbox/e2-8_basket_cloth_v2.png`）。

**E2-53甲　单手拎着，另一只手叉腰**
- 文件名：`art_inbox/e2-53_azhou_basket_v4.png`、`_v5.png`
```
Only his pose changes, and he now carries one basket. The basket is a round, sturdy woven-bamboo carrying basket with one tall arched handle; it is packed full and covered with a plain indigo-blue cotton cloth, which bulges up gently over the contents and is tucked in all around the rim, so nothing inside can be seen. The third attached reference image shows this very basket standing on the ground: draw the same weave, the same handle and the same blue cloth. The basket is about as wide as his hips and, together with its handle, a little less than one third of his height. He stands upright and at ease, just as in the first reference image: his feet the same small distance apart and flat on the ground, his back straight, and the hand at the left side of the picture still resting on his hip. The arm at the right side of the picture hangs straight down from the shoulder, close to his body, and that hand is closed around the top of the arched handle. Gravity pulls the basket straight down: the top of the handle, the hand and the shoulder are in one vertical line, and the basket hangs level, right beside his leg, covering a little of the trouser leg. Its bottom is at the height of the middle of his calves, clearly above the ground. The only signs of the weight are that this arm is completely straight and this shoulder is very slightly lower than the other. He looks toward the right side of the picture with a bright, friendly, open-mouthed smile. Relaxed, natural and believable: exactly how a real young man stands while he waits a moment with a full basket. He is standing still. He does not lean over to one side, does not step, lunge or squat, and does not stretch an arm out into the air. Full body, the same three-quarter view as the reference, both feet fully visible. Simple, clear silhouette, easy to read when he is shown about 80 points tall on a phone.
```

**E2-53乙　两只手一起提在身前**
- 文件名：`art_inbox/e2-53_azhou_basket_v6.png`、`_v7.png`
```
Only his pose changes, and he now carries one basket. The basket is a round, sturdy woven-bamboo carrying basket with one tall arched handle; it is packed full and covered with a plain indigo-blue cotton cloth, which bulges up gently over the contents and is tucked in all around the rim, so nothing inside can be seen. The third attached reference image shows this very basket standing on the ground: draw the same weave, the same handle and the same blue cloth. The basket is about as wide as his hips and, together with its handle, a little less than one third of his height. He stands upright with his feet a small, comfortable distance apart and flat on the ground. He holds the basket in front of himself with both hands: both arms hang down in front of his body, almost straight, and both hands are closed side by side around the top of the arched handle, just below his red sash. Gravity pulls the basket straight down: it hangs level in front of his thighs and knees, in the middle of his body, and its bottom is at the height of the top of his calves, clearly above the ground. His lower legs and both shoes can be seen below the basket. His shoulders are level, and his back is straight, leaning back only a tiny bit against the weight. The knot and the two short ends of the red sash stay visible beside the handle. He looks toward the right side of the picture with a bright, friendly, open-mouthed smile. Relaxed, natural and believable: exactly how a real young man stands while he waits a moment with a full basket. He is standing still. He does not lean over to one side, does not step, lunge or squat, and does not stretch an arm out into the air. Full body, the same three-quarter view as the reference, both feet fully visible. Simple, clear silhouette, easy to read when he is shown about 80 points tall on a phone.
```

**E2-53丙　挎在臂弯里**
- 文件名：`art_inbox/e2-53_azhou_basket_v8.png`、`_v9.png`
```
Only his pose changes, and he now carries one basket. The basket is a round, sturdy woven-bamboo carrying basket with one tall arched handle; it is packed full and covered with a plain indigo-blue cotton cloth, which bulges up gently over the contents and is tucked in all around the rim, so nothing inside can be seen. The third attached reference image shows this very basket standing on the ground: draw the same weave, the same handle and the same blue cloth. The basket is about as wide as his hips and, together with its handle, a little less than one third of his height. He stands upright and at ease with his feet a small, comfortable distance apart and flat on the ground, his back straight and his shoulders level. He carries the basket on his arm: the arm at the right side of the picture is bent at the elbow, with the upper arm close to his body and the forearm held level in front of him, and the top of the arched handle rests in the crook of that elbow. Gravity pulls the basket straight down from the elbow: it hangs level beside his hip, covering a little of his jacket and trouser leg, and its bottom is at about the height of his knee. His other hand rests lightly on the near edge of the basket's rim to keep it steady. All the fingers of both hands are simple and clear. He looks toward the right side of the picture with a bright, friendly, open-mouthed smile. Relaxed, natural and believable: exactly how a real young man stands while he waits a moment with a full basket. He is standing still. He does not lean over to one side, does not step, lunge or squat, and does not stretch an arm out into the air. Full body, the same three-quarter view as the reference, both feet fully visible. Simple, clear silhouette, easy to read when he is shown about 80 points tall on a phone.
```

- **用法**：同上，贴图还是 `azhou_far_basket`。换了姿势，`AzhouView.ts` 的 `HAND`（提篮飞出去的位置）要跟着量。
- **审图**：篮子垂直往下，不能悬空、不能碰地；手真的握着（或挎着）提梁；人站直。

##### E2-54　阿舟：挥手（船走的时候）
篮子已经上船了，手空着。
- 文件名：`art_inbox/e2-54_azhou_wave_v3.png`～`_v5.png`（v1、v2 是照阿舟 1 号画的，Fumi 选了 3 号以后重画）
```
Only his pose and expression change: he is waving goodbye with his whole arm to a boat far away on the river. The arm at the right side of the picture is stretched straight up; his whole open hand, with the fingers spread, is higher than the top of his hair and well to the right of his head, so there is a clear open gap between the raised arm and his head. His other hand is on his hip with the elbow pointing outward, leaving a clear open gap between that arm and his body. He stretches upward with his chest out, both feet on the ground a little apart, eyes bright, mouth wide open as he calls out cheerfully. He holds nothing: no basket, no cloth. Full body, the same three-quarter view as the reference, both feet fully visible. Big, simple, clear silhouette, easy to read when he is shown about 80 points tall on a phone. No motion lines, no speech bubble.
```
- **用法**：贴图 `azhou_far_wave`。**不要按整张图的高度缩**，举起来的手比头高，那样人会变小；按头顶（头发最高处）到脚底 160 算。船往左走，代码把他翻成朝左；想让他摆手，左右轻轻转两三度就够。

---

#### 5. 第二批：红旗船上的人换成船伯

船伯不另外画动作：对话用标准形象，坐下喝茶是第 8 天的事，下一步再画。

##### E2-55　红旗船：年轻船夫换成船伯（改图）
OBJECT，透明，画 2 张。比例和原图一样（3:1 横，2172×724）。
参考图（按顺序）：`art_inbox/e1-4a_boat_red_v2.png`（要改的原图）、`art_ref/boatman_wait.png`（船伯本人）。
拼法：内容段 + OBJECT RULES + STYLE。

游戏里船身约 256 宽，船上的人连斗笠只有约 70 高，铃铛更小，所以靠白胡子认人，胡子要大。原来那顶斗笠可以留着，换人就只动斗笠下面那一块。

- 文件名：`art_inbox/e2-55_boat_red_old_v1.png`、`_v2.png`
```
Edit the first attached image. Replace only the young boatman standing at the stern (the right end of the boat) with the old boatman shown in the second attached image; everything else stays exactly as it is.
The new boatman has a weathered, tanned old face, thick white eyebrows, a little white hair above his ear, and a full, rounded, snow-white beard and moustache. The beard is big and bright: as wide as his face, covering his chin and collar and reaching the top of his chest, so that it is the first thing one notices even when the boat is shown very small. He smiles calmly with his eyes gently narrowed. He wears a thick, padded, plain dark navy-blue jacket with a dark-grey cloth belt tied around the outside of it, charcoal-grey trousers and black cloth shoes. One tiny brass bell hangs on a short red cord from his belt, just below the hand that is lower on the oar.
He takes exactly the place of the young man: the same size, the same height, both feet on the same two spots on the deck, his body and face turned toward the LEFT side of the picture just like the young man (in the second image he is turned to the right; mirror him), both hands gripping the oar at the same two points. The cone-shaped bamboo hat stays exactly as it is in the first image, in the same position and at the same angle. He does not hold a bowl. Draw him with the same amount of detail and the same line thickness as the young man he replaces.
Everything else must stay exactly the same and in exactly the same place: the hull, the bow and the stern, the woven-bamboo canopy, the pole with the vermilion-red triangular pennant, the two wrapped tea bundles, the small wicker basket, the deck, the oar with its angle and its blade, the clean waterline at the bottom, the outlines, the light, the colors, the framing and the margins. There is only one person on the boat. No water, no ripples, no reflection, no text.
```
- **用法**：贴图 `boat_a`。照 `STYLE.md` 第 6 节「只改一小块」的办法，只把船尾的人取下来拼回原图，船身、旗子、吃水线都用原图的，量好的数不用重量（船身左右 208～1812，吃水线 598）。
  - 人在原图里的范围：左 1430、上 65、右 1730、下 510。右手下面伸出去的橹用原图的。
  - 拼之前先对一下船沿和篷子有没有挪位。两腿之间看得到甲板，接缝放在裤子和鞋的描边上。
- **审图**：先缩到船身 256 宽，一眼看得出是白胡子老人；再放大看两只手握橹的地方有没有断开。

---

#### 6. 和别的稿子要对上的地方

| 东西 | 这里怎么写的 | 要和谁对 |
|---|---|---|
| 铜铃 | 小铜钟的样子，口微微张开，暖金色旧铜，素面 | 檐下挂的那只（E2-13，已经写成一样）。故事里是一对 |
| 提篮 | 圆竹篮、一根高提梁、素面靛蓝布盖着 | 船上的那只（E2-8，拿它当参考图）；船牌变成的提篮（E2-7）是扁长的，只有竹编的颜色和蓝布一样 |
| 粗陶碗 | 赭黄褐粗陶，口沿和上半截蜜褐色釉，素面，矮而宽 | 姜枣茶的碗（E2-22，已经写成一样） |
| 大叔的担子 | 只有 E2-56 挑着，别的五张都空着手 | 檐外地上的那副（E2-9）：同一副筐、柿子、芋头、扁担 |

大叔走的时候「把担子挑走」：加了 E2-56，建议画。小克要是不想画，去掉那一条就行，代码会让地上的担子渐显、渐隐，他自己照 E2-43 空着手走。
