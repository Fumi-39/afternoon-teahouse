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
