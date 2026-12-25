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

## 22. E3：第二章后四天的图（2026-12-24 起，第二章第 ③ 步）

写稿的是三位帮手，另一位挑过错，小克改过再发。每条真正发出去的整段英文，都是用脚本从这一节拼好的。
比稿子改了的：风灯画不亮的（白天也挂着，亮光由代码加）；地图草图里乌桕站到岸上；四张剧情图写明埠头那里栏杆有开口；E3-9（傍晚另画一张）和 E3-34 没发；E3-9 这个号后来给了「喝空了的碗」（照 E2-22 改的，提示词在 `art_ref/e3_prompts/e3-9.txt`，全文在 `ART_LOG.md` 的「卡 E3 第一批」）。

### 22.1　场景、地图、小铺（E3-1～E3-9）

> 每条都是拼好的整段，直接复制。公共段（REFERENCE、OBJECT RULES、MAP RULES、STYLE）是用脚本从 `ART_PROMPTS.md` 原样取的。
> E3-20 起是画人物那位用的号，这里不碰。
> 位置、大小在 `layout.md`；游戏里的样子见同一个文件夹里的 png。

#### 0. 总表

| 编号 | 画什么 | 贴图名 | 游戏里多大 | 参考图 | 比例 | 张数 | 等什么 |
|---|---|---|---|---|---|---|---|
| E3-1 | 蓝印花布檐帘 | `valance` | 520×56（一格一幅；宽跟着柱距走，高不变） | `art_inbox/d9-4e_ending_pavilion_v3.png`、`art_ref/bg_teahouse.png` | 3:1 横 | 2 | 不用等 |
| E3-2 | 芦花陶瓮 | `reed_urn` | 120×236（瓮身 76×80） | `art_inbox/d9-4e_ending_pavilion_v3.png`、`art_inbox/e1-3_river_empty_v1.png` | 2:3 竖 | 2 | 不用等 |
| E3-3 | 风灯（一盏） | `wind_lamp` | 34×52 画出来，贴图留两倍大（68×104），小铺里直接用 | `art_inbox/d9-4e_ending_pavilion_v3.png`、`art_ref/bg_teahouse.png` | 2:3 竖 | 2 | 不用等 |
| E3-4 | 埠头长凳 | `dock_bench` | 104×40 画出来，贴图留两倍大（208×80） | `art_inbox/c6a-9_tea_table_v3.png`、`art_inbox/e1-3_river_empty_v1.png` | 3:2 横 | 2 | 不用等 |
| E3-5 | 棉罩子（掀开的样子） | `warm_cover` | 400×92（乘柜台缩放，立在出餐台托盘后面） | `art_ref/counter_angle.png`、`art_ref/bg_teahouse.png` | 3:1 横 | 2 | 不用等 |
| E3-6 | 好炭（小铺里的图） | `good_charcoal` | 约 200×150，只在小铺里 | `art_ref/counter_angle.png`、`art_ref/xiaolongbao.png` | 1:1 | 2 | 不用等 |
| E3-7 | 空的红旗船（改图，去掉船伯） | `boat_a_empty` | 355×124，和 `boat_a` 一模一样大 | `art_inbox/e2-55_boat_red_old_v2.png`（只放这一张） | 和参考图一样 | 2 | 不用等 |
| E3-8 | 第二章的地图（甲、乙两种光，各 2 张） | `map2` | 1774×887，铺满整个屏幕 | 见下面 | 2:1 横，**不透明** | 4 | 不用等 |
| E3-9 | 傍晚的河（**备用，先不发**） | — | — | 见下面 | 3:1 横，不透明 | 2 | 代码染色 Fumi 不满意才画 |

要发的一共 **18 张**：物件 14 张、地图 4 张。除了地图全部透明背景（`transparent_background=true`）；不收品红底的。可以分两张卡同时发：

| 卡 | 画什么 | 次数 |
|---|---|---|
| 景甲 | E3-1～E3-7 | 14 |
| 景乙 | E3-8 | 4 |

**不用画的**（用现成的图或者代码）：

| 东西 | 从哪里来 |
|---|---|
| 「阿舟看火」的小铺图 | 人物那边的 E3-35（扇火），取上半身：`setCrop` 到腰 |
| 傍晚：亮的窗、门、灯笼 | `river_back` 自己那几块不染色盖上去 |
| 光晕 | 现成的 `glow`（代码画的） |
| 水里的灯影、雾、长影子、水滴、水花 | 代码生成的小图，一共约 25 KB |
| 湿石板 | 从 `river_street` 那一条改颜色，约 29 KB |
| 船灯 | `wind_lamp` 缩小 |
| 地图的铅笔线稿、八块遮罩 | 从 E3-8 用脚本做（`work/map_line.py`） |
| 好炭在营业画面里 | 陶壶炉门里的火光画亮一点，不另外画 |

共同的审图办法：先缩到「游戏里多大」那么大看，再放大看边；和柜台上、街上现有的东西并排比角度。

#### E3-1　蓝印花布檐帘

- 参考图（按顺序）：`art_inbox/d9-4e_ending_pavilion_v3.png`、`art_ref/bg_teahouse.png`
- 比例：3:1 横；透明背景；画 2 张
- 文件名：`art_inbox/e3-1_valance_v1.png`、`_v2.png`
- 用在：`valance`，520×56（一格一幅；宽跟着柱距走，高不变）

```
One long, narrow cotton valance, the short decorative curtain that hangs under the eave of an open pavilion, seen exactly from the front. It is made of traditional Chinese hand-printed indigo cotton: a deep, slightly faded indigo-blue cloth with small creamy-white resist-printed flowers and dots, a round five-petalled flower in the middle of each section, a few tiny flowers around it, and one row of small white dots along the lower hem. The valance is one straight horizontal band, nine times as wide as it is tall, made of six equal sections with a small slit between them; each section hangs straight down with only a very slight, soft wave at the lower edge. A thin dark wooden rod runs along the whole top edge. The cloth is matte and soft, lit evenly from end to end. The pattern is simple and bold with few, clearly separated flowers, because the valance is shown very small in the game. There are no characters, no symbols and no letters in the pattern.

REFERENCE: The first attached image shows, on its right side, a small open riverside tea pavilion seen from outside in the evening. The part to draw belongs to that same pavilion: keep its warm honey-brown wood, its pale pinkish-grey stone and its straw-colored bamboo blinds, but draw it in soft daytime light, not in evening light. Use the other attached image, and the first one, for the art style: the same soft watercolor washes and rice-paper grain, the same thin dark tea-brown outline weight and the same palette. The valance itself is new and does not appear in the image. Draw only the one part described above: do not draw the people, the lanterns, the river, the houses or the rest of the pavilion.

OBJECT RULES: a single isolated subject, centered, with about 10% empty margin on every side; nothing cut off by the edges. A clean, closed dark tea-brown outline around the whole silhouette so it can be cut out cleanly. No cast shadow, no ground, no table surface, no steam or smoke. Background: transparent if possible; otherwise a perfectly flat solid magenta #FF00FF, with no gradient, no texture and no vignette.

STYLE: warm Chinese picture-book illustration in soft watercolor. Gentle watercolor washes with soft pigment blooms and a visible fine rice-paper grain. Thin, even outlines in dark tea-brown (#4A2E1C), never pure black. Lighting: warm golden afternoon sunlight coming from the upper left; shadows are warm brown, never grey or black. Palette: tea brown, warm honey wood, apricot yellow, rice-paper cream, with small accents of celadon / jade green and a little vermilion red. Cozy, nostalgic, gentle. NOT photorealistic, NOT a 3D render, no hard cel-shaded shadows, no glossy anime look. Absolutely no text, letters, numbers, calligraphy, seal characters, signature, watermark or frame anywhere in the image.
```

**挑图看什么**
- 左右两头一样高、整条是平的，没有中间垂下去
- 花别太密：缩到 56 高还看得出是花；没有像字的花纹（囍、福、寿）
- 蓝色是发旧的靛蓝，别成鲜亮的宝蓝；和暖木色放在一起看
- 布是布，不要丝绸那样反光

#### E3-2　芦花陶瓮

- 参考图（按顺序）：`art_inbox/d9-4e_ending_pavilion_v3.png`、`art_inbox/e1-3_river_empty_v1.png`
- 比例：2:3 竖；透明背景；画 2 张
- 文件名：`art_inbox/e3-2_reed_urn_v1.png`、`_v2.png`
- 用在：`reed_urn`，120×236（瓮身 76×80）

```
One rough old stoneware jar standing on the ground, with a big, airy bunch of dried reeds in it. The jar is a plain, slightly uneven, dark tea-brown country storage jar with a round belly, a narrower foot and a short, open neck; its glaze is matte, with one soft highlight on the upper left and a slightly lighter band around its shoulder. In it stand about nine tall reeds of different heights, with thin straw-colored stalks and soft, feathery, creamy-white plumes that lean gently outward to both sides, light and full. The jar takes up the lower third of the picture; the reeds rise to twice the height of the jar. The widest part of the reeds is about one and a half times as wide as the jar. Seen from the front and only very slightly from above, so the opening of the jar is a thin flat ellipse. The plumes form clear, soft, closed shapes with an outline, not loose single hairs, so that they can be cut out cleanly.

REFERENCE: Match the attached reference images exactly in art style: the same soft watercolor washes and rice-paper grain, the same thin dark tea-brown outline weight, the same warm upper-left afternoon light and the same palette. Use them for style only; do not copy their subjects unless asked.

OBJECT RULES: a single isolated subject, centered, with about 10% empty margin on every side; nothing cut off by the edges. A clean, closed dark tea-brown outline around the whole silhouette so it can be cut out cleanly. No cast shadow, no ground, no table surface, no steam or smoke. Background: transparent if possible; otherwise a perfectly flat solid magenta #FF00FF, with no gradient, no texture and no vignette.

STYLE: warm Chinese picture-book illustration in soft watercolor. Gentle watercolor washes with soft pigment blooms and a visible fine rice-paper grain. Thin, even outlines in dark tea-brown (#4A2E1C), never pure black. Lighting: warm golden afternoon sunlight coming from the upper left; shadows are warm brown, never grey or black. Palette: tea brown, warm honey wood, apricot yellow, rice-paper cream, with small accents of celadon / jade green and a little vermilion red. Cozy, nostalgic, gentle. NOT photorealistic, NOT a 3D render, no hard cel-shaded shadows, no glossy anime look. Absolutely no text, letters, numbers, calligraphy, seal characters, signature, watermark or frame anywhere in the image.
```

**挑图看什么**
- 茎真的从瓮口里长出来，没有悬在瓮外面
- 芦花散开的宽不超过瓮身的一倍半（再宽就碰到两边的桌子）
- 瓮口是扁的椭圆，和桌子一个角度
- 抠图：花穗的边不能是一根根碎毛

#### E3-3　风灯（一盏）

- 参考图（按顺序）：`art_inbox/d9-4e_ending_pavilion_v3.png`、`art_ref/bg_teahouse.png`
- 比例：2:3 竖；透明背景；画 2 张
- 文件名：`art_inbox/e3-3_wind_lamp_v1.png`、`_v2.png`
- 用在：`wind_lamp`，34×52 画出来，贴图留两倍大（68×104），小铺里直接用

```
One small traditional Chinese wooden wind lantern hanging straight down, seen exactly from the front. A simple upright box: a dark-brown wooden frame with a small sloping wooden cap on top, a wooden base, and three flat panes of plain cream rice paper visible on the front, divided by two thin upright wooden bars and one crossbar. The lantern is not lit: the rice paper is matte, plain cream and unlit, with only a soft shading at its edges; it is paper, not glass: no reflections and no transparency, and no candle or bulb is visible. A small iron ring and a short hook at the very top. A tiny, short vermilion tassel under the base. The lantern is about one and a half times as tall as it is wide. The paper is completely plain, with no writing and no picture. No light, no light rays, no halo and no glow: it hangs there in daytime, and the game adds the light itself in the evening. Bold, simple shapes with few lines, because it is shown very small.

REFERENCE: Match the attached reference images exactly in art style: the same soft watercolor washes and rice-paper grain, the same thin dark tea-brown outline weight, the same warm upper-left afternoon light and the same palette. Use them for style only; do not copy their subjects unless asked.

OBJECT RULES: a single isolated subject, centered, with about 10% empty margin on every side; nothing cut off by the edges. A clean, closed dark tea-brown outline around the whole silhouette so it can be cut out cleanly. No cast shadow, no ground, no table surface, no steam or smoke. Background: transparent if possible; otherwise a perfectly flat solid magenta #FF00FF, with no gradient, no texture and no vignette.

STYLE: warm Chinese picture-book illustration in soft watercolor. Gentle watercolor washes with soft pigment blooms and a visible fine rice-paper grain. Thin, even outlines in dark tea-brown (#4A2E1C), never pure black. Lighting: warm golden afternoon sunlight coming from the upper left; shadows are warm brown, never grey or black. Palette: tea brown, warm honey wood, apricot yellow, rice-paper cream, with small accents of celadon / jade green and a little vermilion red. Cozy, nostalgic, gentle. NOT photorealistic, NOT a 3D render, no hard cel-shaded shadows, no glossy anime look. Absolutely no text, letters, numbers, calligraphy, seal characters, signature, watermark or frame anywhere in the image.
```

**挑图看什么**
- 是纸，不是玻璃：没有反光、看不见里面的蜡烛
- 外面没有画出来的光晕（光晕由代码加）
- 缩到 52 高：木框、纸分得开；纸是不亮的（白天也挂着，亮光由代码加）
- 挂得正，没有歪

#### E3-4　埠头长凳

- 参考图（按顺序）：`art_inbox/c6a-9_tea_table_v3.png`、`art_inbox/e1-3_river_empty_v1.png`
- 比例：3:2 横；透明背景；画 2 张
- 文件名：`art_inbox/e3-4_dock_bench_v1.png`、`_v2.png`
- 用在：`dock_bench`，104×40 画出来，贴图留两倍大（208×80）

```
One plain old wooden bench without a backrest, the kind that stands on a small river jetty for boatmen to sit down and rest: one thick, long, slightly worn plank as the seat, four sturdy legs that spread slightly outward, and one simple stretcher bar joining them. Warm honey-brown wood, a little faded by sun and water, with a few soft lines of wood grain. The bench stands perfectly level, seen exactly from its long side and only slightly from above, so that a thin strip of the top of the seat is visible. It is about two and a half times as wide as it is tall. All four feet stand on one level line. Bold, simple shapes: it is shown very small in the game.

REFERENCE: Match the attached reference images exactly in art style: the same soft watercolor washes and rice-paper grain, the same thin dark tea-brown outline weight, the same warm upper-left afternoon light and the same palette. Use them for style only; do not copy their subjects unless asked.

OBJECT RULES: a single isolated subject, centered, with about 10% empty margin on every side; nothing cut off by the edges. A clean, closed dark tea-brown outline around the whole silhouette so it can be cut out cleanly. No cast shadow, no ground, no table surface, no steam or smoke. Background: transparent if possible; otherwise a perfectly flat solid magenta #FF00FF, with no gradient, no texture and no vignette.

STYLE: warm Chinese picture-book illustration in soft watercolor. Gentle watercolor washes with soft pigment blooms and a visible fine rice-paper grain. Thin, even outlines in dark tea-brown (#4A2E1C), never pure black. Lighting: warm golden afternoon sunlight coming from the upper left; shadows are warm brown, never grey or black. Palette: tea brown, warm honey wood, apricot yellow, rice-paper cream, with small accents of celadon / jade green and a little vermilion red. Cozy, nostalgic, gentle. NOT photorealistic, NOT a 3D render, no hard cel-shaded shadows, no glossy anime look. Absolutely no text, letters, numbers, calligraphy, seal characters, signature, watermark or frame anywhere in the image.
```

**挑图看什么**
- 四只脚在一条线上，不悬空
- 从长的那一边正着看，上面只露一点点凳面
- 缩到 104 宽还看得出是长凳，不像桌子（桌子有雕花牙板，凳子没有）

#### E3-5　棉罩子（掀开的样子）

- 参考图（按顺序）：`art_ref/counter_angle.png`、`art_ref/bg_teahouse.png`
- 比例：3:1 横；透明背景；画 2 张
- 文件名：`art_inbox/e3-5_warm_cover_v1.png`、`_v2.png`
- 用在：`warm_cover`，400×92（乘柜台缩放，立在出餐台托盘后面）

```
One quilted cotton food cover, the padded cover that is put over dishes to keep them warm, shown standing open like the raised lid of a long box, seen exactly from the front. We look at its inside. It is one wide, low arch with rounded upper corners: four and a half times as wide as it is tall. The rim is thick, soft and padded, made of deep indigo-blue cotton printed with small creamy-white dots and stitched in a diamond quilting pattern; the inside is lined with plain cream-colored cotton, quilted with a few simple upright seams, softly shaded toward the top as if it were gently hollow. In the middle of the upper rim sits one small vermilion cloth loop as a handle. The lower edge is one perfectly straight, level line from end to end. The cover stands upright by itself; it is empty: no tray, no food and no dishes are drawn. Soft, warm and homely, with bold, simple shapes.

REFERENCE: The first attached image shows four objects that are already in the game: a clay stove, a wooden tea tray, a glass of green tea and a wooden bucket. Match them exactly in viewing angle: seen from the front and only slightly from above (about 20 degrees), so every round opening or rim appears as a thin, flat ellipse only about one quarter as tall as it is wide, and the front side of each object is clearly visible. Match them also in art style: the same soft watercolor washes and rice-paper grain, the same thin dark tea-brown outline weight, the same warm upper-left afternoon light and the same palette.

OBJECT RULES: a single isolated subject, centered, with about 10% empty margin on every side; nothing cut off by the edges. A clean, closed dark tea-brown outline around the whole silhouette so it can be cut out cleanly. No cast shadow, no ground, no table surface, no steam or smoke. Background: transparent if possible; otherwise a perfectly flat solid magenta #FF00FF, with no gradient, no texture and no vignette.

STYLE: warm Chinese picture-book illustration in soft watercolor. Gentle watercolor washes with soft pigment blooms and a visible fine rice-paper grain. Thin, even outlines in dark tea-brown (#4A2E1C), never pure black. Lighting: warm golden afternoon sunlight coming from the upper left; shadows are warm brown, never grey or black. Palette: tea brown, warm honey wood, apricot yellow, rice-paper cream, with small accents of celadon / jade green and a little vermilion red. Cozy, nostalgic, gentle. NOT photorealistic, NOT a 3D render, no hard cel-shaded shadows, no glossy anime look. Absolutely no text, letters, numbers, calligraphy, seal characters, signature, watermark or frame anywhere in the image.
```

**挑图看什么**
- 下边是一条平的直线（藏在托盘后面）
- 一眼看得出是厚棉布，不是木头屏风、不是床头板
- 里子干净、颜色浅：碗和点心放在它前面要看得清
- 比例差不多 4.5:1，太高会挡到客人的脚

#### E3-6　好炭（小铺里的图）

- 参考图（按顺序）：`art_ref/counter_angle.png`、`art_ref/xiaolongbao.png`
- 比例：1:1；透明背景；画 2 张
- 文件名：`art_inbox/e3-6_good_charcoal_v1.png`、`_v2.png`
- 用在：`good_charcoal`，约 200×150，只在小铺里

```
One small round woven-bamboo basket filled with good charcoal for a tea stove. About ten short, straight sticks of hardwood charcoal, neatly stacked, matte grey-black with a slightly silvery bark and clean round cut ends that show fine cracks spreading from the center like a chrysanthemum. The basket is low and wide, honey-colored, with a simple weave and a thicker rim. The charcoal rises a little above the rim, so its black sticks and round ends are easy to recognize. Nothing is burning: no fire, no embers, no ash, no smoke. Cozy and clean, with bold, simple shapes.

REFERENCE: The first attached image shows four objects that are already in the game: a clay stove, a wooden tea tray, a glass of green tea and a wooden bucket. Match them exactly in viewing angle: seen from the front and only slightly from above (about 20 degrees), so every round opening or rim appears as a thin, flat ellipse only about one quarter as tall as it is wide, and the front side of each object is clearly visible. Match them also in art style: the same soft watercolor washes and rice-paper grain, the same thin dark tea-brown outline weight, the same warm upper-left afternoon light and the same palette.

OBJECT RULES: a single isolated subject, centered, with about 10% empty margin on every side; nothing cut off by the edges. A clean, closed dark tea-brown outline around the whole silhouette so it can be cut out cleanly. No cast shadow, no ground, no table surface, no steam or smoke. Background: transparent if possible; otherwise a perfectly flat solid magenta #FF00FF, with no gradient, no texture and no vignette.

STYLE: warm Chinese picture-book illustration in soft watercolor. Gentle watercolor washes with soft pigment blooms and a visible fine rice-paper grain. Thin, even outlines in dark tea-brown (#4A2E1C), never pure black. Lighting: warm golden afternoon sunlight coming from the upper left; shadows are warm brown, never grey or black. Palette: tea brown, warm honey wood, apricot yellow, rice-paper cream, with small accents of celadon / jade green and a little vermilion red. Cozy, nostalgic, gentle. NOT photorealistic, NOT a 3D render, no hard cel-shaded shadows, no glossy anime look. Absolutely no text, letters, numbers, calligraphy, seal characters, signature, watermark or frame anywhere in the image.
```

**挑图看什么**
- 看得出是炭，不像巧克力、不像木柴
- 没有火、没有烟（火光由代码画在炉门里）
- 炭是灰黑带一点暖，不是死黑

#### E3-7　空的红旗船（改图，去掉船伯）

- 参考图（按顺序）：`art_inbox/e2-55_boat_red_old_v2.png`（只放这一张）
- 比例：和参考图一样；透明背景；画 2 张
- 文件名：`art_inbox/e3-7_boat_red_empty_v1.png`、`_v2.png`
- 用在：`boat_a_empty`，355×124，和 `boat_a` 一模一样大

```
Edit the attached image. Remove the old boatman at the stern (the right end of the boat) completely: his body, his bamboo hat, his clothes, his shoes, the bell on his belt and both of his hands. Nothing of him may remain. Where he stood, show what was hidden behind him: the same flat plank deck of the stern, the same low stern edge of the hull and the back opening of the woven-bamboo canopy, continued naturally in the same wood, the same color and the same line weight; above the deck there is only empty transparent background.
The long wooden oar is no longer held by anyone. It has been laid down: it now rests flat along the stern deck, almost horizontal, its handle just inside the back opening of the canopy and its blade reaching a little beyond the right end of the boat. It lies firmly on the deck and on the stern edge; it does not float in the air and it does not hang down below the waterline.
Everything else must stay exactly the same and in exactly the same place: the hull, the bow, the canopy, the pole with the vermilion-red triangular pennant, the two wrapped tea bundles, the small wicker basket, the clean waterline at the bottom, the outlines, the light, the colors, the framing and the margins. There is nobody on the boat. No water, no ripples, no reflection, no rope, no text.

STYLE: warm Chinese picture-book illustration in soft watercolor. Gentle watercolor washes with soft pigment blooms and a visible fine rice-paper grain. Thin, even outlines in dark tea-brown (#4A2E1C), never pure black. Lighting: warm golden afternoon sunlight coming from the upper left; shadows are warm brown, never grey or black. Palette: tea brown, warm honey wood, apricot yellow, rice-paper cream, with small accents of celadon / jade green and a little vermilion red. Cozy, nostalgic, gentle. NOT photorealistic, NOT a 3D render, no hard cel-shaded shadows, no glossy anime look. Absolutely no text, letters, numbers, calligraphy, seal characters, signature, watermark or frame anywhere in the image.
```

**挑图看什么**
- 人、斗笠、铃、两只手都没有了，篷子后面那个口补得顺
- 橹平放着，搁在船板和船尾上，没有悬空、没有伸到吃水线下面
- 别的一点没挪：先和原图叠起来看
- 处理时照 `with_old_man` 的办法，**只取船尾那一块拼回原图**：船身（208～1812）、吃水线（598）的数不用重量

#### E3-8　第二章的地图：画画姑娘的写生

- 参考图（按顺序）：`art_inbox/d10-1_map_v2.png`（第一章的地图：画风、角度）、`art_inbox/d9-4e_ending_pavilion_v3.png`（茶亭）、`art_inbox/e1-3_river_empty_v1.png`（桥、埠头、石岸）、`art_ref/ch2_map_comp.png`（构图草图，只看位置）
- 比例 2:1 横，**不透明**，画到边。甲、乙各 2 张
- 文件名：甲 `art_inbox/e3-8_map2_v1.png`、`_v2.png`；乙 `_v3.png`、`_v4.png`
- 甲：整张一个光（傍晚前的暖光），和第一章地图是一对。乙：从左到右由早晨慢慢到黄昏，八天画在一张纸上，过一天亮一块的时候变化更好看。**我偏向乙**，但它难画，所以两种都要

**甲（整张一个光）**
```
A picture-book illustrated map of one stretch of a Jiangnan river in late autumn, for the second chapter map of a cozy teahouse game: a painting made by a young woman who comes to the river every morning. Seen from high above at a steep three-quarter bird's-eye angle, looking across the river at the far bank, on which everything stands. The jade-green river fills the lower part of the picture from the left edge to the right edge; the far bank is one continuous pale stone-paved riverside street with a low stone embankment, running gently across the middle of the picture. Behind the street lie only soft rows of white walls, grey-tiled roofs, autumn trees and distant hazy hills.
From left to right, clearly separated from one another, each easy to recognize at a glance on a phone screen:
(0) at the far left, a tall arched stone bridge with steps crosses from the lower left corner over the river to the far street; its highest point is one eighth of the way across the picture and just above the middle of its height. In the lower left corner, below the bridge, only the corner of a small teahouse shows: a grey tiled roof end, a cream wall and one plain round red lantern.
(1) one third of the way across: the small open riverside tea pavilion, the biggest and most important building, with a grey tiled roof with upturned ends, four wooden posts, rolled-up bamboo blinds under the eave, three small square tables with stools, one tiny brass bell hanging under the eave, standing on a low stone platform directly on the street.
(2) just right of the pavilion and lower, reaching out from the embankment into the water: a flat wooden jetty with two mooring posts, and one small boat with a woven-bamboo canopy moored beside it.
(3) a little past the middle, behind the street: a short flight of broad old stone steps under a willow, a place to rest, with a porter's shoulder pole and its two round baskets, one with orange persimmons and one with brown chestnuts, set down on the lowest step.
(4) three fifths of the way across and low in the picture, at the water's edge: a small lotus pond closed off by a low ring of stones, with late-autumn lotus: curled brown-green leaves, a few dry seed pods, and a small round tub with fresh pale lotus roots beside it.
(5) two thirds of the way across and high in the picture: the river's distant bend, seen through a gap between the houses, wrapped in soft white mist, with one small canopied boat half hidden in the mist and one tiny warm lamp shining from its canopy.
(6) three quarters of the way across, on a broad stone-paved point where the bank juts out a little into the river: one big Chinese tallow tree in full vermilion-orange autumn color, with a small folding stool under it and a flat drawing board of pale honey-colored wood leaning against its trunk; the drawing board is plain and closed.
(7) near the right, high on the street: a long open covered walkway with a grey tiled roof and wooden posts along the street; the paving in front of it is still wet from the rain, darker and gently shining, with a few shallow puddles.
(8) at the right, on the open water just off the bank and above the bottom fifth of the picture: five small canopied boats at rest, spaced apart, each with one small warm lamp hanging at the front of its canopy and a soft golden reflection below it.
Everything stands on solid ground: the street is continuous, each building can be reached on foot, the bridge really lands on the street, and the boats float on the water without touching the banks. No people anywhere.
Light: one calm, warm late-afternoon light over the whole picture, the same from the left edge to the right edge.

REFERENCE: The first attached image is the finished map of the previous chapter of the same game. Match it exactly in art style, in viewing angle, in the size and simplicity of its buildings, in line weight and in the amount of detail: the new map must look like its companion page. The second image shows the riverside tea pavilion as it really looks: keep its long grey tiled roof with upturned ends, its warm honey-brown posts, its straw-colored rolled bamboo blinds, its three small square tables and its low stone platform. The third image shows the arched stone bridge, the flat wooden jetty with two mooring posts and the stone embankment of the same river: keep their shapes and materials. The fourth image is only a rough layout sketch in flat colors: take from it nothing but the position and the size of each place; do not copy its flat colors, its simplified shapes or its emptiness.

MAP RULES: one finished, full-bleed illustration for a game's chapter map screen: a wide landscape picture exactly twice as wide as it is tall (2:1), opaque, painted edge to edge, with no border, no frame and no scroll edges. The top 15% of the picture holds only soft, distant rooftops, treetops and warm hazy sky; the bottom 20% holds only calm water or plain stone paving, because buttons will be placed there. Keep the outer 8% on the left and right free of anything important, because narrow phones crop the sides. There is no writing of any kind anywhere: every lantern is completely plain; no signboards, plaques, couplets, banners or flags with writing; no map labels, no compass rose, no legend, no numbers.

STYLE: warm Chinese picture-book illustration in soft watercolor. Gentle watercolor washes with soft pigment blooms and a visible fine rice-paper grain. Thin, even outlines in dark tea-brown (#4A2E1C), never pure black. Lighting: warm golden afternoon sunlight coming from the upper left; shadows are warm brown, never grey or black. Palette: tea brown, warm honey wood, apricot yellow, rice-paper cream, with small accents of celadon / jade green and a little vermilion red. Cozy, nostalgic, gentle. NOT photorealistic, NOT a 3D render, no hard cel-shaded shadows, no glossy anime look. Absolutely no text, letters, numbers, calligraphy, seal characters, signature, watermark or frame anywhere in the image.
```

**乙（从左到右，早晨到黄昏）**：只有 Light 那一句不一样
```
A picture-book illustrated map of one stretch of a Jiangnan river in late autumn, for the second chapter map of a cozy teahouse game: a painting made by a young woman who comes to the river every morning. Seen from high above at a steep three-quarter bird's-eye angle, looking across the river at the far bank, on which everything stands. The jade-green river fills the lower part of the picture from the left edge to the right edge; the far bank is one continuous pale stone-paved riverside street with a low stone embankment, running gently across the middle of the picture. Behind the street lie only soft rows of white walls, grey-tiled roofs, autumn trees and distant hazy hills.
From left to right, clearly separated from one another, each easy to recognize at a glance on a phone screen:
(0) at the far left, a tall arched stone bridge with steps crosses from the lower left corner over the river to the far street; its highest point is one eighth of the way across the picture and just above the middle of its height. In the lower left corner, below the bridge, only the corner of a small teahouse shows: a grey tiled roof end, a cream wall and one plain round red lantern.
(1) one third of the way across: the small open riverside tea pavilion, the biggest and most important building, with a grey tiled roof with upturned ends, four wooden posts, rolled-up bamboo blinds under the eave, three small square tables with stools, one tiny brass bell hanging under the eave, standing on a low stone platform directly on the street.
(2) just right of the pavilion and lower, reaching out from the embankment into the water: a flat wooden jetty with two mooring posts, and one small boat with a woven-bamboo canopy moored beside it.
(3) a little past the middle, behind the street: a short flight of broad old stone steps under a willow, a place to rest, with a porter's shoulder pole and its two round baskets, one with orange persimmons and one with brown chestnuts, set down on the lowest step.
(4) three fifths of the way across and low in the picture, at the water's edge: a small lotus pond closed off by a low ring of stones, with late-autumn lotus: curled brown-green leaves, a few dry seed pods, and a small round tub with fresh pale lotus roots beside it.
(5) two thirds of the way across and high in the picture: the river's distant bend, seen through a gap between the houses, wrapped in soft white mist, with one small canopied boat half hidden in the mist and one tiny warm lamp shining from its canopy.
(6) three quarters of the way across, on a broad stone-paved point where the bank juts out a little into the river: one big Chinese tallow tree in full vermilion-orange autumn color, with a small folding stool under it and a flat drawing board of pale honey-colored wood leaning against its trunk; the drawing board is plain and closed.
(7) near the right, high on the street: a long open covered walkway with a grey tiled roof and wooden posts along the street; the paving in front of it is still wet from the rain, darker and gently shining, with a few shallow puddles.
(8) at the right, on the open water just off the bank and above the bottom fifth of the picture: five small canopied boats at rest, spaced apart, each with one small warm lamp hanging at the front of its canopy and a soft golden reflection below it.
Everything stands on solid ground: the street is continuous, each building can be reached on foot, the bridge really lands on the street, and the boats float on the water without touching the banks. No people anywhere.
Light: the painting was made over eight days, so the time of day changes very gradually from left to right: soft golden morning light at the left, a clear warm afternoon in the middle, and early dusk with a dusty rose and lavender sky at the far right, where the lamps of the boats begin to glow. The change is slow and smooth, with no visible border; the right side is still light enough to see every shape clearly.

REFERENCE: The first attached image is the finished map of the previous chapter of the same game. Match it exactly in art style, in viewing angle, in the size and simplicity of its buildings, in line weight and in the amount of detail: the new map must look like its companion page. The second image shows the riverside tea pavilion as it really looks: keep its long grey tiled roof with upturned ends, its warm honey-brown posts, its straw-colored rolled bamboo blinds, its three small square tables and its low stone platform. The third image shows the arched stone bridge, the flat wooden jetty with two mooring posts and the stone embankment of the same river: keep their shapes and materials. The fourth image is only a rough layout sketch in flat colors: take from it nothing but the position and the size of each place; do not copy its flat colors, its simplified shapes or its emptiness.

MAP RULES: one finished, full-bleed illustration for a game's chapter map screen: a wide landscape picture exactly twice as wide as it is tall (2:1), opaque, painted edge to edge, with no border, no frame and no scroll edges. The top 15% of the picture holds only soft, distant rooftops, treetops and hazy sky; the bottom 20% holds only calm water or plain stone paving, because buttons will be placed there. Keep the outer 8% on the left and right free of anything important, because narrow phones crop the sides. There is no writing of any kind anywhere: every lantern is completely plain; no signboards, plaques, couplets, banners or flags with writing; no map labels, no compass rose, no legend, no numbers.

STYLE: warm Chinese picture-book illustration in soft watercolor. Gentle watercolor washes with soft pigment blooms and a visible fine rice-paper grain. Thin, even outlines in dark tea-brown (#4A2E1C), never pure black. Lighting: soft light coming from the upper left, changing as described above; shadows are warm brown, never grey or black. Palette: tea brown, warm honey wood, apricot yellow, rice-paper cream, with small accents of celadon / jade green and a little vermilion red. Cozy, nostalgic, gentle. NOT photorealistic, NOT a 3D render, no hard cel-shaded shadows, no glossy anime look. Absolutely no text, letters, numbers, calligraphy, seal characters, signature, watermark or frame anywhere in the image.
```

**挑图看什么**
- 先把 `map_sketch.png` 的印章按 `layout.md` 第 7 节的数盖上去看：每枚小尖指着的东西对不对；印章和星星挡没挡住茶亭
- 八处一眼分得开；缩到手机大小（932 宽）还认得出
- 茶亭和第一章结尾那张是同一座：四根柱子、灰瓦、卷起来的竹帘、三张桌
- 路走得通：桥真的落在街上，廊棚、石阶都在街边；船不碰岸
- 画板是合着的、素的，上面没有画（第 6 天才说破）
- 没有人、没有字；最下面两成只有水
- 位置和草图差一点没关系，数跟着画改（`fx`、`fy`、`map_line.py` 里的 `SPOTS`）；差很多才重画

#### E3-9　傍晚的河（备用，先不发）

现在选的是「代码染色加几块亮灯」（样子见 `dusk_15plus.png`）。Fumi 看了觉得还是要画一张，再发这个。

- 参考图（只放这一张）：`art_inbox/e1-3_river_empty_v1.png`；比例和它一样（3:1 横），不透明；画 2 张
- 文件名：`art_inbox/e3-9_river_dusk_v1.png`、`_v2.png`

```
Repaint the reference image exactly as it is, with one single change: the time of day. It is now dusk on a clear late-autumn evening, shortly after sunset. The sky, the far houses, the trees and the paving are washed in soft dusty violet and muted blue-mauve, still light enough to see every shape clearly; nothing is black. The rice-paper windows of the houses glow warm yellow from inside, the open door of the teahouse shines with warm light, and its two round red lanterns are lit. Below every light a long, soft, broken golden reflection lies on the calm, darker green water. The near paving at the bottom stays a little lighter and warmer than the far bank.
Everything else must stay exactly the same and in exactly the same place, line for line: the framing and proportions, every house, roof, window and door, the teahouse, the trees, the opposite street, both stone balustrades and every one of their posts, the flat jetty with its two wooden mooring posts at the left, the arched bridge with all its steps at the right, the reeds and the joints between the paving slabs. Do not move, add, remove, enlarge or redraw any object. There is nobody and no boat anywhere in the picture. No text anywhere.

STYLE: warm Chinese picture-book illustration in soft watercolor. Gentle watercolor washes with soft pigment blooms and a visible fine rice-paper grain. Thin, even outlines in dark tea-brown (#4A2E1C), never pure black. Lighting: soft dusk light with warm window light; shadows are muted violet-brown, never black. Palette: tea brown, warm honey wood, apricot yellow, rice-paper cream, with small accents of celadon / jade green and a little vermilion red. Cozy, nostalgic, gentle. NOT photorealistic, NOT a 3D render, no hard cel-shaded shadows, no glossy anime look. Absolutely no text, letters, numbers, calligraphy, seal characters, signature, watermark or frame anywhere in the image.
```

**怎么验对得齐**
1. 缩到和 `e1-3` 一样大，切成 12×4 块，每块和白天那张各求一次边缘图，用相位相关量出挪了多少。
2. 每块都 ≤ 1.5 像素（换算到游戏的 1864 格子）才算齐。重点看望柱、埠头的桩、桥的台阶：它们是切成三层的地方。
3. 用同一套切法切三层，和白天的叠在一起来回切换，用眼看一遍。

**对不齐怎么救**
- 1.5～6 像素：照量出来的各块位移把图拉回去（PIL 的 `Image.transform(MESH)`），再验一遍。
- 超过 6 像素、或者东西变了样：不用它的线条，只用它的颜色。把两张都模糊（半径约 24 像素），`白天 × 傍晚的模糊 ÷ 白天的模糊`，得到的图线条全是白天那张的，一个像素都不会挪；亮窗、倒影再照现在的办法盖上去。

**代价**：多约 337 KB（后景 273、栏杆 43、台阶 21，照现在三层的大小估）；日落到点灯要两层叠着淡过去，那几十秒里多铺约 0.7 个画面。

---

### 22.2　人物（E3-20～E3-36）

> 2026-12-24，给小克。格式照 `ART_PROMPTS.md` 第 21.4 节。`art_ref/` 里的人物、毛衣和大叔两套成品、阿舟拎篮子选中的 4 号，都打开看过。
> `art_ref/painter_wait.png` 还没有，等 E3-20 挑好了再放进去。
> 发卡用的表在 `art_list_people.md`。

#### 0. 总表和共用的规矩

| 批 | 编号 | 画什么 | 张数 | 等什么 |
|---|---|---|---|---|
| 一 | E3-20 | 画画姑娘·标准形象（甲、乙、丙三个不同的人，各 1 张） | 3 | 现在就能画 |
| 一 | E3-26～29 | 学生妹妹（大衣）：走路、开心、不耐烦、生气走了 | 各 2 | 现在就能画 |
| 一 | E3-30 | 学生妹妹（大衣）坐着（一排三个） | 2 | 现在就能画 |
| 一 | E3-31 | 船伯：走路 | 2 | 现在就能画 |
| 一 | E3-32 | 船伯坐着（一排四个：等着、稍微等久了、开心、慢慢喝） | 2 | 现在就能画 |
| 一 | E3-33 | 船伯：站着开心 | 2 | 现在就能画 |
| 一 | E3-34 | 船伯：空着手站着等（提议） | 2 | 现在就能画 |
| 一 | E3-35 | 阿舟：在炉子边（甲扇火、乙看着火，各 2 张） | 4 | 现在就能画 |
| 一 | E3-36 | 阿舟：快步走（去埠头、回来） | 2 | 现在就能画 |
| 二 | E3-21～24 | 画画姑娘：走路、开心、不耐烦、生气走了 | 各 2 | `art_ref/painter_wait.png` |
| 二 | E3-25 | 画画姑娘坐着画画（一排三个） | 2 | 同上 |

第一批 27 张，第二批 10 张，一共 37 张。只有画画姑娘的动作要等。

**怎么拼**（中间空一行，每段一字不改）：`内容段` + `REFERENCE 段` + `RULES 段` + `STYLE 段`，和 21.4 一样。
- `RULES 段`：OBJECT 用 `ART_PROMPTS.md` 第 2 节的 OBJECT RULES；SHEET 用第 9 节的 SHEET RULES；只有 E3-32 用它自己下面写的 SHEET4 RULES。
- `STYLE 段`：第 2 节的 STYLE。
- 画画姑娘的 REFERENCE 段由两块拼成：【REF-姑娘】（甲、乙、丙选中哪个用哪个）空一格接【画板-背着】或【画板-用着】。

**全部透明背景**（`transparent_background=true`）。站着的 2:3 竖，坐着的 3:2 横，E3-32 是 3:1 横。工具实际给的是 1199×1312、1774×887、2172×724 这几种，差不多就行。

**处理以后多大**

| 谁 | 站着（`tools/ch2_art.py` 的规格） | 坐着（一排图里「等着」那个的高） | `figures.ts` 的 `KIND_SIZE` |
|---|---|---|---|
| 画画姑娘 | `GROWN`（310 高），`center="feet"` | 300 | 0.97 改成 1（和小满、大叔一样是大人） |
| 学生妹妹（大衣） | `CHILD`（280 高） | 270 | 0.9 不变 |
| 船伯 | `HATTED`（350 高，连斗笠） | 335（连斗笠，头才和站着时一样大） | 1 不变，见第 4 节 |
| 阿舟（炉子边、快步走） | `GROWN`（310 高），`center="feet"` | 没有 | 不是客人，不用 |

**宽度有两条线**：排队的人从正中往两边各不超过 94（`dayLayout.ts` 的 `PAV_QUEUE_HALF`）；小对话里站在左边的人，贴图不超过约 188 宽（大叔现在就是 188）。画画姑娘背着画板，最容易超。

**七个会同时出现的人怎么分得开**（缩小、黑白也要认得出）

| 谁 | 主色 | 剪影上的记号 |
|---|---|---|
| 画画姑娘 | 藕荷紫（甲）／孔雀青（乙）／豆沙粉（丙），都没人用过 | 背上一块竖着的木画板；头发上插（夹）一支铅笔 |
| 学生妹妹（大衣） | 砖红大衣 | 双马尾、橘黄头绳、书包；矮一截 |
| 小满 | 豆绿上衣、棕围裙 | 一条侧辫垂在身前 |
| 阿舟 | 灰青短褂、朱红腰带 | 短头发、裤脚卷起、蒲扇 |
| 船伯 | 深蓝棉袄 | 斗笠戴头上、大白胡子、腰上铜铃 |
| 挑担大叔 | 赭黄短褂 | 斗笠背在背上、白毛巾 |
| 奶奶／小哥／外婆 | 蓝底碎花／浅蓝衬衫／深栗色 | 不变 |

---

#### 1. 画画姑娘：标准形象（E3-20）

二十二三岁，沿着江南的河到处写生，爱看景，慢悠悠的。

**先想清楚的几件事**
- **画板多大**：现实里的八开画板（约 45×30 厘米）。长边约是她身高的三分之一不到，正好从肩膀到胯。
- **走路怎么背**：竖着平贴在背上，一条宽布带斜挎在身前，两只手空着。画纸夹在朝背的那一面，不会蹭脏，我们看到的是光木板的背面，不用操心纸上画了什么。露出来的宽度只有头的三分之一。
- **坐着靠在哪**：从背上取下来，横着放。下边搁在大腿上，上边往前倾，靠在桌沿上（桌子不画）。这是写生的人最常见的坐法。
- **笔在哪只手**：右手，也就是画面左边那只。坐着的图在游戏里不翻面，所以她一直是右手画。站着的图会左右翻，所以站着、走路时手里不拿笔。
- **桌上放得下茶点吗**：放得下，用现成的图量过，见 `_board_table.png`。桌面线在她脚底往上 117 单位的地方，画板下半截藏在桌子后面，露出来约 50 高、96 宽。她最多三样（两样点心加续的红茶），摆在画板前面，像真的放在桌上。上边不能高过胸口，不然挡脸。
- **为什么有一支笔在头发上**：没有画板的时候（比如只看得到头）也认得出她是画画的。坐着画画用的是另一支，头发上那支不动。

- 参考图（按顺序）：`art_inbox/c6b-1_worker_wait_v3.png`、`art_ref/xiaoman.png`
- OBJECT，透明，2:3 竖。甲、乙、丙**各画 1 张**
- 文件名：甲 `art_inbox/e3-20_painter_wait_v1.png`，乙 `_v2.png`，丙 `_v3.png`

【REF-新姑娘】（三条共用）
```
REFERENCE: The two attached images show other characters from the same game. Match them exactly in art style and in proportions: the same chibi build, in which the head with its hair takes up about one third of the total height; the same face style with big gentle brown eyes and soft rosy cheeks; the same soft watercolor washes and rice-paper grain; the same thin dark tea-brown outline weight; the same warm upper-left afternoon light; the same warm, muted palette. Match their viewing angle exactly too: the body turned three-quarters toward the right side of the picture, the face looking toward the right and very slightly upward. Do NOT copy either of them: draw a completely different person, with a different face, different hair and different clothes. In particular she must not be mistaken for the young woman in the second image: no braid, no apron, no sage-green blouse, no cloth in her hands.
```

##### E3-20甲　高丸子头，铅笔当簪子，藕荷紫长外套（我推荐这个）
丸子头在一群人里只有她有，缩到很小也认得出；紫色没人用过，和红大衣、蓝棉袄放在一起都不混。
```
An original chibi character: a quiet, friendly young woman of about twenty-two who travels along the rivers of Jiangnan to sketch old bridges and boats, and who forgets the time when she looks at a beautiful view. She is clearly a grown young woman, not a schoolgirl: as tall as the two characters in the references, slender, with longer arms and legs than a child. She has a soft oval face, completely smooth skin without any lines, slim, gently curved eyebrows, and calm brown eyes that look dreamily into the distance, with a soft, warm smile.
Her hair is black-brown. All of it is gathered up into one loose, round bun that sits high at the back of her head, its top only slightly higher than the top of her head. One plain wooden pencil with ochre-yellow paint is pushed straight through the bun like a hairpin, with both ends sticking out clearly. A few soft, short strands fall in front of her ear and over her forehead. No fringe, no braid, no pigtails, no ribbon, no hat, no beret, no glasses, no earrings.
She wears clean, simple clothes for a cool, dry day in November: a loose, straight coat of soft, smooth woollen cloth in dusty mauve, a muted greyish purple, plain and without any pattern, reaching to just above her knees and closed at the front with three large round buttons covered in the same cloth, with a small flat collar and long sleeves; the soft rolled collar of a cream-white top shows at her neck; straight dark charcoal-grey trousers; plain dark-brown leather lace-up shoes.
On her back she carries her drawing board: a thin, flat, rectangular board of pale honey-colored wood with slightly rounded corners, standing upright with its long side vertical. Its long side is a little less than one third of her total height, so that it reaches from her shoulders down to her hips; its short side is about three quarters of the long side. It lies flat against her back. Some sheets of cream-white paper are clipped to the side that faces her back, so from outside we see only the plain wooden back of the board, the thin cream edges of the paper along its rim and two small brass clips at its top edge. Nothing is drawn, painted or written on the board. Because she is turned three-quarters, the board is seen at a steep angle, and it stands out behind her back at the left side of the picture by only about one third of the width of her head. One wide, plain strap of natural linen, fixed to the board, runs diagonally across her chest, from her shoulder at the right side of the picture to her hip at the left side, and holds the board firmly on her back.
Full body, standing at ease with her feet a small, comfortable distance apart, both flat on the ground, her weight even and her back straight. The hand at the left side of the picture rests lightly on the strap in front of her chest; her other arm hangs relaxed beside her body with the hand open and empty. She holds nothing in her hands. Relaxed, natural and believable: exactly how a real young woman stands while she enjoys a view. Clear, readable silhouette and facial expression that stay recognizable when shown about 150 points tall on a phone. Character design sheet clarity, both feet fully visible.
```

##### E3-20乙　齐下巴短发，铅笔夹在耳朵上，孔雀青短外套
利落一点。短直发别人都没有。青色要比小满、阿舟的绿更蓝更深。
```
An original chibi character: a quiet, friendly young woman of about twenty-two who travels along the rivers of Jiangnan to sketch old bridges and boats, and who forgets the time when she looks at a beautiful view. She is clearly a grown young woman, not a schoolgirl: as tall as the two characters in the references, slender, with longer arms and legs than a child. She has a slightly pointed, delicate face, completely smooth skin without any lines, straight, soft eyebrows, and bright, observant brown eyes that study the view in the distance, with a small, contented smile.
Her hair is black-brown, straight and smooth, cut in a neat bob that ends exactly at her chin with an even edge. It is parted at the side; on the side nearer to us it is tucked behind her ear, so that the whole ear is visible. One plain wooden pencil with ochre-yellow paint is tucked behind that ear, with its front end pointing toward her temple. No fringe across the whole forehead, no braid, no pigtails, no bun, no ribbon, no hat, no beret, no glasses, no earrings.
She wears clean, simple clothes for a cool, dry day in November: a short, roomy, straight jacket of soft corduroy in deep peacock teal, a dark blue-green that is clearly bluer and deeper than the blouse in the second reference, plain and without any pattern, reaching to her hips, buttoned up with four round brown buttons, with a small pointed collar, long sleeves and two large patch pockets; the soft rolled collar of a cream-white top shows at her neck; loose, straight oatmeal-beige woollen trousers turned up once at the ankles; plain brown leather lace-up shoes.
On her back she carries her drawing board: a thin, flat, rectangular board of pale honey-colored wood with slightly rounded corners, standing upright with its long side vertical. Its long side is a little less than one third of her total height, so that it reaches from her shoulders down to her hips; its short side is about three quarters of the long side. It lies flat against her back. Some sheets of cream-white paper are clipped to the side that faces her back, so from outside we see only the plain wooden back of the board, the thin cream edges of the paper along its rim and two small brass clips at its top edge. Nothing is drawn, painted or written on the board. Because she is turned three-quarters, the board is seen at a steep angle, and it stands out behind her back at the left side of the picture by only about one third of the width of her head. One wide, plain strap of natural linen, fixed to the board, runs diagonally across her chest, from her shoulder at the right side of the picture to her hip at the left side, and holds the board firmly on her back.
Full body, standing at ease with her feet a small, comfortable distance apart, both flat on the ground, her weight even and her back straight. The hand at the left side of the picture rests lightly on the strap in front of her chest; her other arm hangs relaxed beside her body with the hand open and empty. She holds nothing in her hands. Relaxed, natural and believable: exactly how a real young woman stands while she enjoys a view. Clear, readable silhouette and facial expression that stay recognizable when shown about 150 points tall on a phone. Character design sheet clarity, both feet fully visible.
```

##### E3-20丙　蓬松的及肩卷发，豆沙粉针织开衫，长裙
最温柔的一个。粉色和学生妹妹的砖红要并排看一眼，别太近。
```
An original chibi character: a quiet, friendly young woman of about twenty-two who travels along the rivers of Jiangnan to sketch old bridges and boats, and who forgets the time when she looks at a beautiful view. She is clearly a grown young woman, not a schoolgirl: as tall as the two characters in the references, slender, with longer arms and legs than a child. She has a soft heart-shaped face, completely smooth skin without any lines, fine, gently arched eyebrows, and warm brown eyes with slightly lowered lids that look dreamily into the distance, with a soft, gentle smile.
Her hair is black-brown, thick, fluffy and softly wavy. She wears it loose; it ends at her shoulders and swings outward a little at the ends. It is parted at the side and swept away from her forehead. One plain wooden pencil with ochre-yellow paint is tucked behind the ear that is nearer to us, with its front end pointing toward her temple. No fringe across the whole forehead, no braid, no pigtails, no bun, no ribbon, no headband, no hat, no beret, no glasses, no earrings.
She wears clean, simple clothes for a cool, dry day in November: a soft, warm, hip-length cardigan in dusty rose, a pale, greyish pink like sweet bean paste mixed with milk, in a fine, smooth, plain knit without cables or patterns, buttoned up with four small round wooden buttons, with long sleeves; a small, flat, cream-white collar shows at her neck; below the cardigan a plain, long oatmeal-cream skirt of heavy cotton falls straight down to her ankles; plain brown leather ankle boots.
On her back she carries her drawing board: a thin, flat, rectangular board of pale honey-colored wood with slightly rounded corners, standing upright with its long side vertical. Its long side is a little less than one third of her total height, so that it reaches from her shoulders down to her hips; its short side is about three quarters of the long side. It lies flat against her back, below her hair. Some sheets of cream-white paper are clipped to the side that faces her back, so from outside we see only the plain wooden back of the board, the thin cream edges of the paper along its rim and two small brass clips at its top edge. Nothing is drawn, painted or written on the board. Because she is turned three-quarters, the board is seen at a steep angle, and it stands out behind her back at the left side of the picture by only about one third of the width of her head. One wide, plain strap of natural linen, fixed to the board, runs diagonally across her chest, from her shoulder at the right side of the picture to her hip at the left side, and holds the board firmly on her back.
Full body, standing at ease with her feet a small, comfortable distance apart, both flat on the ground, her weight even and her back straight. The hand at the left side of the picture rests lightly on the strap in front of her chest; her other arm hangs relaxed beside her body with the hand open and empty. She holds nothing in her hands. Relaxed, natural and believable: exactly how a real young woman stands while she enjoys a view. Clear, readable silhouette and facial expression that stay recognizable when shown about 150 points tall on a phone. Character design sheet clarity, both feet fully visible.
```

- **用法**：贴图 `painter_wait`；第 6 天小对话的头像也是它。选中的放一份到 `art_ref/painter_wait.png`。
- **舒服吗**：舒服。一手搭着背带看风景，板子的重量在肩上，两只脚站平。
- **审图**
  - 缩到 310 高，和学生妹妹大衣、小满、阿舟并排：是不是一眼四个人；看着是二十出头，不像中学生，也不像小满换了衣服。
  - 画板贴着背，不能浮着、不能插在肩膀里；背带真的连到板子上；板子上没有字、没有画。
  - 从两脚正中到画板最外沿，缩小以后不超过 94；整张不超过 188 宽。
  - 甲：丸子头高出头顶多少。高出不到 10 单位就不管；再多，几张站姿统一用高一点的规格（例如 `(325, 6, 5)`，坐着的也加同样多），不然她的脸会比别人小一圈。不要用 `BODY_ROWS` 单独改，几张图会不一样高。
- **请 Fumi 先挑**：阿舟就是先画了动作、Fumi 再换号，结果重画了 6 张。这次 3 张先给 Fumi 看，定了再发第二批。

---

#### 2. 画画姑娘的动作（第二批，等 E3-20）

站着的四条是 OBJECT，2:3 竖；坐着的是 SHEET，3:2 横。都透明，各画 2 张。
参考图（按顺序）：`art_ref/painter_wait.png`、`art_ref/grandma_happy.png`（只当画风参考）；E3-25 再加 `art_inbox/c8-1_stool_v1.png`（凳子）。

**挑好以后先对一遍文字**：下面是照提示词写的，选中的那张要是不一样（扣子几颗、背带朝哪边），改文字，不改图。

【REF-姑娘甲】
```
Use the first attached reference image as the character model. Draw exactly the same character: the same quiet, friendly young woman of about twenty-two with the same soft oval face, smooth skin and calm brown eyes, the same black-brown hair gathered into one loose, round bun high at the back of her head with the same ochre-yellow pencil pushed through it and a few short loose strands beside her face, the same plain dusty-mauve woollen coat to just above the knees with three large cloth-covered buttons, the same cream-white rolled collar, the same straight charcoal-grey trousers and the same dark-brown leather lace-up shoes; the same colors, line style, height and proportions. No hat, no beret. The pencil in her hair always stays where it is. The second reference image is another character from the same game and is for art style only.
```
【REF-姑娘乙】
```
Use the first attached reference image as the character model. Draw exactly the same character: the same quiet, friendly young woman of about twenty-two with the same delicate face, smooth skin and bright, observant brown eyes, the same straight black-brown bob that ends at her chin, parted at the side and tucked behind the ear nearer to us, with the same ochre-yellow pencil behind that ear, the same plain hip-length corduroy jacket in deep peacock teal with four round brown buttons and two large patch pockets, the same cream-white rolled collar, the same loose oatmeal-beige trousers turned up once at the ankles and the same brown leather lace-up shoes; the same colors, line style, height and proportions. No hat, no beret. The pencil behind her ear always stays where it is. The second reference image is another character from the same game and is for art style only.
```
【REF-姑娘丙】
```
Use the first attached reference image as the character model. Draw exactly the same character: the same quiet, friendly young woman of about twenty-two with the same soft heart-shaped face, smooth skin and warm brown eyes, the same loose, fluffy, softly wavy black-brown hair that ends at her shoulders, parted at the side, with the same ochre-yellow pencil behind the ear nearer to us, the same plain, finely knitted dusty-rose cardigan with four small wooden buttons, the same small cream-white collar, the same plain, straight oatmeal-cream skirt down to her ankles and the same brown leather ankle boots; the same colors, line style, height and proportions. No hat, no beret. The pencil behind her ear always stays where it is. The second reference image is another character from the same game and is for art style only.
```
【画板-背着】（E3-21～24）
```
She carries her drawing board exactly as in the first reference image: the same thin rectangular board of pale honey-colored wood with two small brass clips and thin cream paper edges, upright and flat against her back, standing out behind her at the left side of the picture by exactly as much as in the reference, held by the same wide linen strap running diagonally across her chest. Nothing is drawn or written on it. She holds no pencil and no paper in her hands.
```
【画板-用着】（E3-25）
```
This time the drawing board is NOT on her back and there is no strap across her chest: she has taken the board off and is using it, as described above. It is the same thin rectangular board of pale honey-colored wood with two small brass clips and thin cream paper edges as in the first reference image. The last attached reference image is the stool she sits on.
```

##### E3-21　走路（进门、离开）
- 文件名：`art_inbox/e3-21_painter_walk_v1.png`、`_v2.png`
```
Only her pose and expression change: she is strolling in from the bridge without any hurry, enjoying the view, caught in the middle of one short, easy step: the front foot is set down in front of her, the heel of the back foot is just lifting off the ground. Her back is straight. The hand at the left side of the picture holds the strap in front of her chest; her other arm swings a little, with the hand open and empty. The drawing board stays flat against her back and does not swing. She looks ahead and slightly upward to the right with quiet delight and a warm smile. Full body, the same three-quarter view as the reference, facing and walking toward the right side of the picture, both feet fully visible. No motion lines.
```
- **用法**：贴图 `painter_walk`，310 高，按两脚正中对齐。
- **舒服吗**：舒服，散步的步子，一手扶背带，板子不晃。
- **审图**：步子小；板子和标准形象露出一样宽。

##### E3-22　站着开心（备用）
- 文件名：`art_inbox/e3-22_painter_happy_v1.png`、`_v2.png`
```
Only her pose and expression change: she is happily touched by something lovely. Her eyes are closed in gentle, happy crescents, she laughs softly with her mouth open, and her cheeks are rosy. Both hands are brought together in front of her upper chest, one laid over the other, close to her body and just in front of the strap, with relaxed shoulders. She stands with her feet a small distance apart, both flat on the ground, her back straight. Exactly two hands, each with a thumb and four fingers. Full body, standing, the same three-quarter view as the reference, both feet fully visible.
```
- **用法**：贴图 `painter_happy`，310 高。店里开心时都坐着，这张备用（对话也能用）。
- **舒服吗**：舒服，两手叠在胸口，胳膊贴着身子。

##### E3-23　站着不耐烦（在檐下排队等久了）
- 文件名：`art_inbox/e3-23_painter_impatient_v1.png`、`_v2.png`
```
Only her pose and expression change: she has waited for a while and is a little worried that the lovely light will be gone before she can draw. Her eyebrows are raised and drawn together a little, her lips are pushed forward in a very small pout, and she looks toward the right as if checking whether a seat is free. The hand at the left side of the picture holds the strap in front of her chest; her other hand rests loosely on her hip. She stands upright with a little more weight on one leg, both feet flat on the ground. Restless but gentle, not angry. Full body, standing, the same three-quarter view as the reference, both feet fully visible. No motion lines, no sweat drops, no symbols.
```
- **用法**：贴图 `painter_impatient`，310 高。
- **舒服吗**：舒服，排队的人就这样，重心换到一条腿上，一手松松叉着腰。

##### E3-24　生气走了（只在普通模式出现；温和）
- 文件名：`art_inbox/e3-24_painter_angry_v1.png`、`_v2.png`
```
Only her pose and expression change: she cannot wait any longer and is leaving, disappointed. Her head is lowered a little, her eyebrows are tilted, and her mouth is a small, sad frown. She is taking a small, slow step toward the right side of the picture: the front foot is on the ground, the heel of the back foot is just lifting. Both hands hold the strap in front of her chest. Clearly disappointed but gentle, not furious, no tears. Full body, the same three-quarter view as the reference, both feet fully visible. No motion lines, no symbols.
```
- **用法**：贴图 `painter_angry`，310 高。
- **舒服吗**：舒服，两手抓着背带低头走，是真人失望时的样子。

##### E3-25　坐着画画：等着、不耐烦、开心（一张图里三个）
SHEET，3:2 横。
- 文件名：`art_inbox/e3-25_painter_sit_v1.png`、`_v2.png`
- REFERENCE 段用【REF-姑娘】+【画板-用着】
```
Draw her three times side by side in one row, as a pose sheet. In all three drawings she sits on the same small, low, round wooden stool shown in the last reference image, at exactly the same size and in exactly the same place on the stool: sitting upright and comfortably, facing the viewer with a slight three-quarter turn toward the right side of the picture, her knees close together, both feet flat on the ground side by side, as if sitting at a low tea table that faces the viewer (do not draw the table).
THE DRAWING BOARD: it is turned so that its long side is horizontal, and it is about as wide as her shoulders. Its lower edge rests on her thighs, close to her body. From there the board slopes up and forward, away from her and toward the viewer, as if its back were leaning on the edge of the table in front of her. The paper is on the side that faces her, so we look at the plain wooden back of the board, with the thin cream edge of the paper and the two small brass clips along its top edge. The top edge reaches only up to the middle of her chest: her collar, her shoulders and her whole face stay completely free. It is clearly a wooden drawing board with visible wood grain; it does not look like a book, a tray or a computer. Its strap is folded away behind it and cannot be seen. Nothing is drawn or written on the side we see.
HER HANDS: the hand at the right side of the picture holds the board steady at its upper right corner, with the four fingers folded over the top edge toward us. The other hand, at the left side of the picture, holds a second ochre-yellow pencil in the normal way for drawing. Exactly two hands.
Her hips, legs, feet, the stool, the drawing board and the hand that holds the board are identical in all three drawings, and her head is at the same height in all three; only her face, the turn of her head and the hand with the pencil change.
Left: absorbed in her drawing while she waits. Her eyes look down at the paper, but they are still open and clearly visible, and her head is bent only very slightly; a soft, contented smile. The pencil hand is drawing on the upper left part of the paper: the hand and most of the pencil are clearly visible just above the top edge of the board, with the tip of the pencil pointing down behind the edge.
Middle: she has stopped drawing and looks up toward the right, as if checking on the counter. Her eyebrows are raised and drawn together a little, and her lips are pushed forward in a very small pout. The pencil hand is lifted, and the blunt end of the pencil rests lightly against her chin. A little impatient, not angry.
Right: delighted because her treats have arrived. Her eyes are closed in gentle, happy crescents, she laughs softly with her mouth open, and her cheeks are extra rosy. The pencil hand is lifted to the height of her shoulder at the left side of the picture, close to her body, the pencil held loosely between her fingers.
In all three drawings the pencil hand is clearly above the top edge of the board. No motion lines, no symbols.
```
- **用法**：切三块 `painter_sit_wait`、`painter_sit_impatient`、`painter_sit_happy`；等着那个从头顶到脚底 300。
- **舒服吗**：舒服。板子的重量在腿上和桌沿上，左手只是扶着，右手画；抬笔的手贴着身子，不举高。
- **审图**
  - 等着那个的头不能低太多：整排按她的高度缩，头低了整排人会变大。
  - 画板三个一样高一样斜。上边在桌面线上面约 50（脚底往上 165～170），不挡下巴。
  - 像不像画板。最怕像笔记本电脑：看木纹、夹子、纸边三样在不在，再看笔有没有露出来。
  - 一共两只手；扶板子那只手的手指是弯过来搭在板沿上的，不是贴在板子前面。
  - 头发上那支笔还在；背上没有第二块板子，胸前没有背带。
  - 拼上桌子和三样茶点看一眼（照 `_board.py`）。

---

#### 3. 学生妹妹（大衣）（E3-26～30）

**姿势直接照毛衣那一套选中的图**：走路 e2-48 v2、开心 e2-49 v1、不耐烦 e2-50 v1、生气 e2-51 v2、坐着 e2-52 v2（查过 `tools/ch2_art.py` 的 `PICKS`）。毛衣那套已经是裤袜、坐着膝盖并拢，比第一章的夏装更接近，而且坐着三个本来就在同一张里，凳子不会跳。

站着的四条是 OBJECT，2:3 竖；坐着的是 SHEET，3:2 横。都透明，各画 2 张。参考图第 1 张都是 `art_ref/student_coat.png`，第 2 张写在各条里。

【REF-妹妹大衣】
```
Use the first attached reference image as the character model. Draw exactly the same girl in exactly the same clothes: the same cheerful middle-school girl with the same round face, big sparkling brown eyes, rosy cheeks and straight fringe, the same fluffy dark-brown hair in two short, bouncy low pigtails tied with apricot-orange ribbons, the same warm brick-red duffel coat of thick, smooth woollen cloth, closed at the front and reaching to the middle of her thighs, with its hood lying flat at the back of her neck above the backpack, exactly three golden wooden toggles on cream cord loops down the front and two patch pockets with flaps, the same cream-white ribbed roll collar at her neck, the same cream-white ribbed cuffs peeking out of the coat sleeves, the same navy-blue pleated skirt of which only a narrow, even strip shows below the hem of the coat, the same tights, the same round-toed warm-brown leather ankle boots with a small strap and a brass buckle, and the same small apricot-colored canvas backpack on both shoulders with the little golden osmanthus-flower charm with a green leaf; the same colors, line style and proportions. Only the collar and the cuffs are knitted. Her tights are ordinary smooth, opaque, fine-knit school tights in one flat, even color, soft warm black, like dark charcoal with a hint of brown: completely plain and matte, with no knitted texture, no ribs, no lines, no folds and no socks, running without a break from under the skirt straight down into the boots.
The second attached reference image shows the same girl on a warmer day, in a sweater and a scarf. Take ONLY the pose, the facial expression, the viewing angle and the size of the figure from it. Do NOT take any clothing from it: no scarf, no cable-knit sweater, no wide uncovered skirt, no canvas shoes with laces.
```

##### E3-26　走路（进门）
- 参考图第 2 张：`art_inbox/e2-48_student_sweater_walk_v2.png`
- 文件名：`art_inbox/e3-26_student_coat_walk_v1.png`、`_v2.png`
```
She is running in happily after school, in the same pose as the girl in the second reference image: caught in mid-step with her front leg stretched forward and her back foot lifted off the ground behind her, both hands holding her backpack straps, her pigtails bouncing, a bright, excited, open-mouthed smile as if she can already smell the sweets. The coat is thick and heavy: it stays closed, swings only a little at the hem and covers her thighs; the hood stays flat at the back of her neck. Nothing flutters behind her. Full body, facing and moving toward the right side of the picture, both feet fully visible. No motion lines.
```
- **用法**：贴图 `student_coat_walk`，`CHILD`，280 高。
- **舒服吗**：小孩子跑两步，和毛衣那张一样的姿势，Fumi 看过没问题。

##### E3-27　开心（站着，备用）
- 参考图第 2 张：`art_inbox/e2-49_student_sweater_happy_v1.png`
- 文件名：`art_inbox/e3-27_student_coat_happy_v1.png`、`_v2.png`
```
She is overjoyed because her sweets have arrived, in the same pose as the girl in the second reference image: eyes closed in big happy crescents, a wide open-mouthed smile, extra rosy cheeks, both hands raised in front of her shoulders in two small cheering fists. The cream ribbed cuffs sit at her wrists, and all three toggles of the coat can be seen between her two forearms. Her feet stand exactly as in the second reference image. Full body, standing, the same three-quarter view, both feet fully visible.
```
- **用法**：贴图 `student_coat_happy`。
- **舒服吗**：舒服，两只小拳头举在肩前，胳膊贴着身子。

##### E3-28　不耐烦（等久了）
- 参考图第 2 张：`art_inbox/e2-50_student_sweater_impatient_v1.png`
- 文件名：`art_inbox/e3-28_student_coat_impatient_v1.png`、`_v2.png`
```
She has waited a bit too long and is getting impatient in a childish, cute way, in the same pose as the girl in the second reference image: cheeks puffed up, lips pushed into a small pout, eyebrows drawn together, looking up toward the right as if peering at the counter, one hand holding a backpack strap and the other hand laid flat on her tummy, on the outside of the closed coat, because she is hungry. Her forehead stays smooth, without any lines. Still sweet and polite, not angry. Full body, standing, the same three-quarter view, both feet fully visible.
```
- **用法**：贴图 `student_coat_impatient`。
- **舒服吗**：舒服，站直了摸肚子。
- **审图**：毛衣那张眉心有几道细线，这次写了额头要光滑，放大看一眼。

##### E3-29　生气走了（只在普通模式出现；温和，有点委屈）
- 参考图第 2 张：`art_inbox/e2-51_student_sweater_angry_v2.png`
- 文件名：`art_inbox/e3-29_student_coat_angry_v1.png`、`_v2.png`
```
She has to leave because she waited too long and is disappointed, in the same pose as the girl in the second reference image: her head droops forward so that her chin almost touches the cream roll collar, her eyebrows are lowered and tilted, her mouth is a small, wavy pout, one tiny tear stands in the corner of each eye but no tears run down her cheeks, and both hands hold her backpack straps in front of her chest. Her forehead stays smooth, without any lines. Clearly unhappy but gentle, not furious. Full body, standing, turned toward the right side of the picture, both feet fully visible.
```
- **用法**：贴图 `student_coat_angry`。
- **舒服吗**：舒服，低着头抓紧书包带，站得稳。

##### E3-30　坐着：等着、不耐烦、开心（一张图里三个）
SHEET，3:2 横。参考图第 2 张：`art_inbox/e2-52_student_sweater_sit_v2.png`（三个姿势和凳子都在里面，不另外带凳子）。
- 文件名：`art_inbox/e3-30_student_coat_sit_v1.png`、`_v2.png`
- REFERENCE 段：【REF-妹妹大衣】的**第一段**照抄，第二段换成这一段：
```
The second attached reference image shows the same girl on a warmer day, in a sweater and a scarf, sitting on a wooden stool three times. Take ONLY the three poses, the facial expressions, the viewing angle, the size of the figures and the stool from it, in the same order from left to right. Do NOT take any clothing from it: no scarf, no cable-knit sweater, no wide uncovered skirt, no canvas shoes with laces.
```
- 内容段：
```
Draw her three times side by side in one row, as a pose sheet. In all three drawings she sits on the same small, low, round wooden stool as in the second reference image, at exactly the same size and in exactly the same place on the stool: sitting neatly and properly, facing the viewer with a slight three-quarter turn toward the right side of the picture, both knees pressed together, both feet flat on the ground side by side, her backpack still on her back, as if sitting at a low tea table that faces the viewer (do not draw the table). Her coat stays closed. Its lower part lies smoothly over both thighs, and a narrow, even strip of the navy-blue pleated skirt shows below its hem and covers both knees, so that below the skirt only her lower legs in the smooth, plain tights can be seen. Her lower legs, both boots and the feet of the stool are completely inside the picture. Her hips, coat, skirt, legs, feet, backpack and the stool are identical in all three drawings, and the seat of the stool is at exactly the same height in all three; only her face, head tilt and arms change. Left: waiting eagerly and happily, both hands resting together on her knees, a bright, excited, open-mouthed smile. Middle: getting impatient in a cute way, cheeks puffed up in a small pout, eyebrows drawn together, a smooth forehead without lines, her chin resting on both fists just above the cream roll collar, her elbows on her knees. Right: overjoyed after her sweets are served, eyes closed in big happy crescents, a wide open-mouthed smile, extra rosy cheeks, both hands raised in two small cheering fists at shoulder height. In the middle and right drawings her hands are clearly at chest or face height.
```
- **用法**：切三块 `student_coat_sit_wait`、`_impatient`、`_happy`，270 高。
- **舒服吗**：舒服，和毛衣那张同一个坐法；大衣厚，盖在腿上，不会往上翻。
- **审图**：大衣下摆、裙边盖住膝盖；裤袜没有毛线纹；三个凳面一样高；凳脚最外沿缩小后约 121～123。

**整套要注意**
- 站着「等着」不用画，就是 `art_ref/student_coat.png`，贴图 `student_coat_wait`，也是小对话的头像。
- 每张都数一遍：牛角扣三颗；帽子在书包上面；靴子有扣带；**没有围巾**（第 2 张参考图里有，最容易带进来）。

---

#### 4. 船伯上岸当客人（E3-31～34）

**斗笠一直戴着**。河上那个他、小对话里那个他都戴着，走上岸才一眼认得出是同一个人；摘了要另外想一套发型，剧情插图也得跟着对。四面敞开的亭子，坐下不摘也说得通。
气泡会盖住斗笠尖的一小块，脸不受影响（拼过，见 `_hat_bubble.png` 中间那个）。不建议为他把气泡抬高：抬 37 就钻到上面的提示条底下去了。

**铜铃**：每张只有一只，用红绳挂在腰带上，照 `art_ref/boatman_wait.png`（看得见铃舌）。坐着时铃在桌面线附近，会被桌子和碟子挡住大半，所以要靠走进来那一段让人看见。

参考图（按顺序）：`art_ref/boatman_wait.png`、`art_ref/grandma_happy.png`（只当画风参考）；E3-32 再加 `art_inbox/c8-1_stool_v1.png`。各画 2 张，都透明。

【REF-船伯】
```
Use the first attached reference image as the character model. Draw exactly the same character: the same old river boatman of about seventy with the same kind, tanned face and gently narrowed brown eyes, the same long, thick, snow-white eyebrows that droop at their outer ends, the same full, soft, rounded, snow-white beard and moustache, as wide as his face and reaching down to the top of his chest, the same white hair above his ear, the same cone-shaped woven bamboo hat on his head, tipped slightly back so that his whole face and both eyebrows are visible, the same thick, softly padded, plain dark navy-blue jacket with a small stand-up collar, dark cloth frog buttons and cream inner cuffs, the same dark-grey cloth belt knotted toward the right side of the picture with two hanging ends, the same loose charcoal-grey trousers gathered at the ankles, and the same black cloth shoes with white soles; the same colors, line style and proportions. Exactly one small old brass bell hangs on a short red cord from his belt, to the left of the knot, exactly as in the reference; there is no second bell. The beard and the eyebrows are clean white, never yellow. No more wrinkles than in the reference. No oar, no pipe, no walking stick. The second reference image is another character from the same game and is for art style only.
```

##### E3-31　走路（上岸进亭子、喝好了离开）
- OBJECT，2:3 竖。文件名：`art_inbox/e3-31_boatman_walk_v1.png`、`_v2.png`
```
Only his pose changes, and his hands are empty: he does not hold a bowl. He has just stepped ashore and walks in slowly and steadily, like a man who has spent his life on a rocking boat, caught in the middle of one short step: the front foot is flat on the ground, the heel of the back foot is just lifting. His shoulders are very slightly rounded with age. Both arms hang down relaxed at his sides and swing only a little, with the hands loosely closed. The little brass bell hangs straight down from his belt and is completely visible, not hidden by an arm or by the belt ends. He looks ahead to the right with a calm, small smile. Full body, the same three-quarter view as the reference, facing and walking toward the right side of the picture, both feet fully visible. No motion lines.
```
- **用法**：贴图 `boatman_walk`，`HATTED`，`center="feet"`。
- **舒服吗**：舒服，老人家的小步子，两臂自然垂着。
- **审图**：铃看不看得见；步子别大。

##### E3-32　坐着：等着、稍微等久了、开心、慢慢喝（一张图里四个）
3:1 横。
- 文件名：`art_inbox/e3-32_boatman_sit_v1.png`、`_v2.png`
- REFERENCE 段用【REF-船伯】，后面空一格接这一句：
```
The last attached reference image is the stool he sits on.
```
- 内容段：
```
Draw him four times side by side in one row, as a pose sheet. In all four drawings he sits on the same small, low, round wooden stool shown in the last reference image, at exactly the same size and in exactly the same place on the stool: sitting comfortably and steadily, facing the viewer with a slight three-quarter turn toward the right side of the picture, his knees about a hand's width apart, both feet flat on the ground side by side, the bamboo hat on his head, the little brass bell hanging at the front of his belt, as if sitting at a low tea table that faces the viewer (do not draw the table). His lower legs, both feet and the feet of the stool are completely inside the picture. His hips, legs, feet, belt, bell and the stool are identical in all four drawings, and his head and hat are at the same height in all four; only his face and arms change.
First from the left: waiting calmly, both hands resting on his knees, looking toward the right with a small, patient smile. His hands are empty.
Second: still in a good mood, only a little curious whether his ginger tea is ready. He looks toward the right with one white eyebrow raised a little, the same small smile, one hand slowly stroking his beard, the other hand resting on his knee. Not annoyed at all, no frown.
Third: warmed through by a good bowl of tea. His eyes are closed in happy crescents, and he laughs warmly with his mouth open between moustache and beard. One hand is laid flat on his chest, just below his beard, the other hand rests on his knee. His hands hold nothing.
Fourth: drinking slowly. He holds one wide, low bowl of coarse ochre-brown pottery, the same bowl as in the first reference image, in both hands, with his upper arms close to his body, and has raised it to his mouth. The rim of the bowl touches his lower lip just below the moustache, the bowl is tilted only slightly, and it covers a part of his beard. His eyes are half closed with contentment. We see the bowl from the side, not what is inside. Only this fourth drawing has a bowl.
No motion lines, no steam, no symbols.
```
- RULES 段（代替 SHEET RULES）【SHEET4 RULES】：
```
SHEET RULES: exactly four separate figures of the same character in one row, evenly spaced, at exactly the same size, with about 8% empty margin on every side and clear empty space between them; nothing cut off by the edges; each figure, together with its stool, has its own clean, closed dark tea-brown outline. No cast shadow, no ground, no floor, no table, no steam or smoke. Background: transparent if possible; otherwise a perfectly flat solid magenta #FF00FF, with no gradient, no texture and no vignette.
```
- **用法**：切四块 `boatman_sit_wait`、`boatman_sit_impatient`、`boatman_sit_happy`、`boatman_sit_sip`；等着那个连斗笠 335 高。
- **舒服吗**：舒服。手搁膝盖、捋胡子、手按胸口、两手捧碗胳膊夹着身子，都是老人家坐着喝茶的样子。
- **审图**：四个凳子、腿、斗笠一样高；第二个不能皱眉；喝茶的碗挨着嘴，不是端在胸口；每人只有一只铃；只有第四个有碗。
- **退路**：四个画不匀（少一个、大小不一）就改成一排三个（去掉 `Fourth`，用第 9 节的 SHEET RULES，3:2），慢慢喝的那张另发一条「改图」：以挑中的那张为底，只把左边那个的胳膊换成捧碗喝。

##### E3-33　站着开心
- OBJECT，2:3 竖。文件名：`art_inbox/e3-33_boatman_happy_v1.png`、`_v2.png`
```
Only his face and his arms change, and he does not hold a bowl. He is warm and content after a good bowl of tea: his eyes are closed in happy crescents, and he laughs warmly with his mouth open between moustache and beard. One hand strokes the lower end of his beard; his other arm hangs relaxed beside his body, the hand open and empty. He stands exactly as in the first reference image: his feet a little apart and flat on the ground, steady, his shoulders very slightly rounded. The little brass bell hangs straight down from his belt and is completely visible. Exactly two hands. Full body, standing, the same three-quarter view as the reference, both feet fully visible.
```
- **用法**：贴图 `boatman_happy`，`HATTED`。店里开心都坐着；第 8 天打烊前后的小对话可以拿它当头像。
- **舒服吗**：舒服，站稳了捋胡子笑。

##### E3-34　空着手站着等
**没画**：规则改成「有空桌、檐下没人排队他才上岸」，他从来不用站着等。

---

#### 5. 阿舟：看火、快步走（E3-35、E3-36）

上次拎篮子被退，是因为提示词自己写了「往一边斜、张开手找平衡、两脚分开」。这次反过来：**腿、身子都和标准形象一样，只动一只胳膊和头**；不写任何用力、找平衡的话。

**站的地方**（15 Plus 上算过）：第三张桌子右边到排队的人左边只有约 136 宽，正中在 1482。左前方是陶壶（1392），右前方是蒸笼（1545），两个火他都够得着。所以整个人连蒲扇，看得见的宽要在 140 以内，扇子放在身前，不往外伸。

**蒲扇**：整片蒲葵叶做的，差不多圆，有放射的叶脉，边上包一圈布，柄就是叶柄，比脸大不了多少。

参考图（按顺序）：`art_ref/azhou_wait.png`、`art_ref/grandma_happy.png`（只当画风参考）。OBJECT，2:3 竖，透明。REFERENCE 段用 21.4 的【REF-阿舟】，一字不改。

##### E3-35甲　扇火
- 2 张：`art_inbox/e3-35_azhou_fire_v1.png`、`_v2.png`
```
He is looking after a small charcoal stove that stands low in front of him (do not draw the stove, no fire, no pot, no smoke). His trunk, his legs and both feet stay exactly as in the first reference image: he stands upright and at ease, his feet the same small distance apart and flat on the ground, his weight even, and the hand at the left side of the picture still rests on his hip. Only his head, his face and the arm at the right side of the picture change.
This arm is bent at the elbow, with the upper arm close to his body and the hand in front of him at the height of his red sash. The hand is closed around the short stalk of one round palm-leaf fan and holds it with the leaf pointing down and forward, its broad side toward us, in front of his thigh. He fans the stove gently, only from the wrist. The fan is one whole dried palm leaf in pale straw color, almost round, a little larger than his face, with fine ribs spreading from the stalk and a narrow plain cloth binding around its edge; no pattern and no writing on it.
His head is bent forward only a little, and his eyes look down to the lower right, past the fan, at the stove. An attentive, friendly face with a small smile. He does not lean, bend at the waist, step or squat, and the other arm does not stretch out. Relaxed, natural and believable: exactly how a real young man stands while he keeps an eye on a fire. The whole figure together with the fan is less than half as wide as it is tall. Exactly two hands and one fan. Full body, the same three-quarter view as the reference, both feet fully visible. No motion lines.
```
- **舒服吗**：舒服，大臂贴着身子，只用手腕轻轻扇，另一只手叉腰。

##### E3-35乙　看着火，扇子垂着
- 2 张：`art_inbox/e3-35_azhou_fire_v3.png`、`_v4.png`
```
He is keeping an eye on a small charcoal stove that stands low in front of him (do not draw the stove, no fire, no pot, no smoke). His trunk, his legs and both feet stay exactly as in the first reference image: he stands upright and at ease, his feet the same small distance apart and flat on the ground, his weight even, and the hand at the left side of the picture still rests on his hip. Only his head, his face and the arm at the right side of the picture change.
This arm hangs straight down, relaxed and close to his body. The hand is closed around the short stalk of one round palm-leaf fan; the fan simply hangs down from the hand beside his leg, with its broad side toward us, its lower edge at the height of his knee, clearly above the ground. The fan is one whole dried palm leaf in pale straw color, almost round, a little larger than his face, with fine ribs spreading from the stalk and a narrow plain cloth binding around its edge; no pattern and no writing on it.
His head is bent forward only a little, and his eyes look down to the lower right, at the stove. A calm, friendly face with a small smile. He does not lean, bend at the waist, step or squat. Relaxed, natural and believable: exactly how a real young man stands while he waits for a pot to boil. The whole figure together with the fan is less than half as wide as it is tall. Exactly two hands and one fan. Full body, the same three-quarter view as the reference, both feet fully visible.
```
- **舒服吗**：最省力的一种，胳膊直直垂着，扇子自己往下坠。

- **用法**：甲贴图 `azhou_fire`，乙贴图 `azhou_stove`；都是 `GROWN`、`center="feet"`、310 高。
  **建议两张都用**：平时是乙，自动续上的那一刻换成甲扇两秒再换回来，玩家就看得出「是阿舟续的」。两张的腿和身子都照同一张参考图，换的时候不跳。只想用一张就用甲。
- **审图**：先和 `azhou_wait` 叠在一起看，脚、身子、腰带有没有挪；眼睛是不是往下看；扇子像蒲扇，不像荷叶、羽毛球拍；盘扣四颗；整个人是直的。

##### E3-36　快步走（去埠头、回来）
现实里：扇子往后腰带里一插，两手空着就走了。到了埠头他正面对着我们，扇子在背后看不见，和埠头那三张没有扇子的图接得上；回到炉子边再抽出来。
- 2 张：`art_inbox/e3-36_azhou_walk_v1.png`、`_v2.png`
```
Only his pose changes: he is walking briskly to the boat landing to help, caught in the middle of one quick, ordinary step: the front foot is flat on the ground, the heel of the back foot is lifted. His step is no longer than the width of his shoulders. His back is straight. Both arms are bent lightly at the elbows and swing close to his body, and both hands are loosely closed and empty. He looks ahead to the right with a bright, eager, open-mouthed smile.
A round palm-leaf fan is tucked by its stalk into the back of his red sash. It sits behind his lower back, flat against his jacket, with the leaf pointing upward, so that only its outer half is visible, at the left side of the picture, between his waist and his shoulder blade. The fan is one whole dried palm leaf in pale straw color, almost round, a little larger than his face, with fine ribs spreading from the stalk and a narrow plain cloth binding around its edge. The two short ends of the red sash stay visible in front.
He is walking, not running: he does not lean forward, does not leap, and one foot is always firmly on the ground. Relaxed, natural and believable. Exactly two hands and one fan. Full body, the same three-quarter view as the reference, facing and walking toward the right side of the picture, both feet fully visible. No motion lines.
```
- **用法**：一张原图出两种大小：`azhou_walk`（310 高，`GROWN`，`center="feet"`）、`azhou_far_walk`（160 高，和 `azhou_far` 同一个函数、同一块画布）。他从炉子边（原大）走到埠头（约 0.44 倍），一路变小；缩到七成以下换成小的那张，边才不会一格一格的。去埠头朝左，代码翻过来；回来朝右，不翻。
- **舒服吗**：舒服，平常人赶两步的样子，前脚踩实，手贴着身子摆。
- **审图**：扇子是插在腰带里的，不能浮在背后；前脚要平；不能像弓步、像跑。
- **扇子画不好的话**：删掉第二段和 `and one fan`，再画一次；这样代码要在炉子边留一把靠着的扇子，另画一张小图。

---

#### 6. 小对话的头像

| 谁 | 有没有 | 说明 |
|---|---|---|
| 画画姑娘 | 缺，用 E3-20 | 第 6 天要说话。`lines.ts` 的 `StoryLine.who` 和 `panels.ts` 的 `PORTRAIT` 都还没有她 |
| 学生妹妹（大衣） | 有原图，没处理 | `student_coat_wait`，从 `art_ref/student_coat.png` 出，不用画 |
| 船伯 | 有 | `boatman_wait`（端着碗）；想要他笑，用 E3-33 |
| 阿舟、大叔、外婆、小满、奶奶 | 有 | 不用动 |
| 上班小哥 | 图有（`worker_wait`），代码里没接 | 他从来没在小对话里说过话；写话的人要让他开口，`PORTRAIT` 加一行 |
| 蓝旗船的船家 | 没有 | 只在河上喊话。写话的人别让她进小对话，不然要另画 |

---

### 22.3　剧情插图（E3-60～E3-66）

给小克看的稿子，项目里的文件一个没动。七张：开头 2、中间 1、结尾 4，每张画 2 个候选，一共 14 张。台词照 `第二章的剧情稿` 第 2.1、4、5 节。

- `plan_story.png`：平面示意图。茶亭、埠头、桥、两边的街、清风茶馆在哪里，七张各从哪里看。
- `blocks.png`：照平面图搭的方块，从七个机位看过去的样子。红线下面是对话纸盖住的三成，两条淡红竖线中间是 iPad 看得见的部分，右上角白块是「跳过」。只用来核对左右和谁挡谁，**不要传给 Astra**。
- `ref_pavilion_day.png`、`ref_pavilion_night.png`：第二章营业画面去掉人、界面、柜台以后的干净底图，白天和夜里各一张，**要传给 Astra**，这样左右不会画反。
- `full\e3-60.txt` ～ `e3-66.txt`：七条拼好的完整英文，发卡时直接用。
- `build.py`：上面两样都由它写出来，改字改它，再跑一次。

---

#### 0. 先看这里

##### 发卡之前
1. 把两张底图复制成 `art_ref/ch2_pavilion_day.png`、`art_ref/ch2_pavilion_night.png`（E3-62 用白天的，E3-63～66 用夜里的）。
2. **E3-64 要等 E3-63 挑好再画**：第 5 张参考图就是挑中的 E3-63，同一张桌子才接得上。别的六条没有先后。

##### 地方怎么摆（七张都照这个，`plan_story.png`）
站在茶亭里往外看（营业画面就是这个方向，朝北）：
- 茶亭在街边的干地上，前面敞开对着河；亭子前是两三级宽石阶，下来就是石板街，街那边是不断开的石栏杆，栏杆外面才是河。
- **左边**是埠头，阿舟的船停在那儿；**对岸中间偏右**是清风茶馆；**右边**是石拱桥，下桥的石阶到这边街上。
- 小满和外婆过来的路：出清风茶馆，沿对岸的街往东，过桥，下石阶，往回走几步到茶亭。
- 船从右边桥洞底下出来，往左划到埠头，所以船头都朝左。
- 从河那边、从街上往亭子里看的两张（E3-60、61），左右正好反过来：茶柜、茶罐在右，铜壶在中间，和第一章最后那张一样。

##### 七张都一样的规矩
- **要花钱买的东西一样不画**：蓝印花布檐帘、芦花陶瓮、一串风灯、埠头长凳、棉罩子、双层蒸笼、长嘴铜壶、瓜子小碟、留声机、画眉。妈妈不一定买了，画进去就对不上。亭子里的灯放在画面上沿外面，只画光。
- **船伯的斗笠一直戴着**，坐着喝茶也戴，和人物那份稿子（`people\prompts_people.md`）说好的一样。
- **铃**：第 1 天早上在小满手里；第 5 天在檐下（画面外）；第 8 天一只在檐下（画面外）、一只在船伯腰上；E3-65 两只都在檐下；E3-66 船伯腰上没有了。
- **紫砂壶**七张都不画。E3-60 外婆走台阶要扶栏杆，E3-63、64 手里是陶壶，画上紫砂壶反而容易弄混。
- **脸**：小满、阿舟写明圆、光滑、没有细纹、不抿嘴（第一章「第一口茶」就是这里返工的）；外婆、船伯的皱纹不比标准形象多。
- **对话纸**：要紧的都在上面七成；上面一成和右上角（「跳过」）、左右各一成也不放要紧的。

##### 怎么拼（中间空一行，一字不改）
`内容段` + `PLACE` + `REFERENCE 段` + `SCENE RULES` + `STYLE`。E3-65 不加 PLACE（只画两只铃，说多了它会把桌子也画进来）。
不用 `ART_PROMPTS.md` 第 2 节的通用 STYLE（那是下午的太阳），也不加 OBJECT RULES。比例 2:1，不透明，不要边框。STYLE 有三种：晨雾、雾天傍晚、夜；夜是照第 15 节的傍晚 STYLE 改了光和配色两句，别的一字没动。

---

#### E3-60　过桥来看老茶亭（开头第 1 页，第 1 天清早，薄雾）

- 贴图名 `story_c2_bridge`；原图 `art_inbox/e3-60_story_bridge_v1.png`、`_v2.png`；STYLE 用「晨雾」
- 参考图（按顺序，4 张）：`art_ref/xiaoman.png`、`art_ref/waipo.png`、`art_inbox/d9-4e_ending_pavilion_v3.png`、`art_inbox/e1-3_river_empty_v1.png`
- 整条拼好的在 `full\e3-60.txt`

内容段：
```
Early on a cool late-autumn morning, on top of the arched stone bridge that crosses the canal a short walk from the old tea pavilion. We stand on the bridge just behind and a little above the two characters and look over them, down the far side of the bridge, toward the near street and the pavilion.
Xiaoman has just reached the level top of the bridge. She stands at the left, at about 20-32% of the picture width, both feet flat on the top paving slabs, her two hands loosely together in front of her apron, carrying nothing. She is seen almost in profile, facing right, so that her eye, her rosy cheek and her small, happy, open smile are clearly visible; she is looking past her grandmother at the pavilion with bright, curious eyes.
Her grandmother is leading the way. She is two steps lower on the broad, shallow stone stairs that lead down the far side of the bridge, at about 37-48% of the picture width. She has stopped with both feet side by side on the same stair tread, one hand resting on the stone rail at the right side of the stairs, and has turned her head and shoulders back to look up at Xiaoman, so her whole smiling face is turned toward us. Her other hand is held out low toward the pavilion with the palm up, an easy, inviting gesture that says "come along"; she is not pointing with a finger. She carries nothing, no teapot. Both faces are at about 30-50% of the picture height, and there is a clear gap between the two of them.
On the right, clearly separate from the grandmother's head, stands the old tea pavilion, at about 52-84% of the picture width, its roof at about 22-35% of the picture height, seen from its front corner so that all four front posts and the long open front, which faces the canal, can be seen. It is empty and has not been opened yet: no lamp is lit, the stove is cold, the small round stools stand upside-down on the three tea tables, the blinds are rolled up, nothing hangs under the front beam, and a few yellow willow leaves lie on its steps. It is old but tidy and sound. Behind it are a willow with thin yellow autumn leaves and white-walled houses.
The way there is easy to see and easy to walk: the bridge stairs come down onto the wide, level stone street, and the street runs straight past the pavilion's wide front steps. The stone balustrade starts at the foot of the bridge and runs unbroken along the edge of the street to the right edge of the picture; the calm grey-green canal lies on the other side of it, below the embankment, in the lower right. No boats are in view. Thin white mist lies only low on the water and between the far houses; the bridge, both characters and the pavilion are clear and easy to see. It is late autumn and the osmanthus season is over: there are no blossoms anywhere. The bottom 30% is only the broad paving slabs on top of the bridge, its low stone parapet and calm, misty water.
```

REFERENCE 段：
```
REFERENCE: The first attached reference image shows Xiaoman, the young keeper of the teahouse: a cheerful girl with soft, wavy dark-brown hair and loose strands around her round face, one loose braid hanging over her right shoulder tied with a small vermilion-red cord and tassel, big warm brown eyes and rosy cheeks; a celadon-green Chinese jacket with a standing collar, cloth frog buttons and sleeves pushed up to show cream cuffs, a long tea-brown work apron with a front pocket, loose oatmeal-cream trousers gathered at the ankles, black cloth shoes. Her face is round, smooth and fresh like a child's, with a small, simple, gently curved mouth and no lines anywhere on it: no lines under her eyes, no creases beside her nose or mouth, no pressed or wavy lips. The second attached reference image shows Xiaoman's grandmother: fluffy, softly waved snow-white hair gathered up, with a small dark wooden comb on one side; no glasses; kind brown eyes and rosy cheeks, with only the few light laugh lines of the reference image and no more; a chestnut-brown Chinese jacket with a standing collar, a golden cloud pattern, cream trim and frog buttons; a pale jade bangle on her wrist; a long charcoal-grey skirt and black cloth shoes. Draw both of them exactly as in those images, with the same faces, hair, clothes, colors and chibi proportions of about 3 heads tall. The third attached reference image shows a picture of the same place on another evening: on its right side, across the canal, stands the very same tea pavilion. Match that pavilion exactly: its square honey-brown posts, dark grey tiled roof, rolled straw-colored blinds, square tea tables, wooden counter with the round copper kettle, tea shelf with four round clay jars and white cups, low stone base with wide steps, and the stone balustrade and street in front of it. Do not copy its evening light, its lanterns, its framing or its two people. The fourth attached reference image shows the canal as it is seen from the pavilion: match the look of the pale stone balustrade, the grey-green water, the white-walled houses with dark tiled roofs and the arched stone bridge, but not its light or its framing. Take the art style from the reference images too: the same soft watercolor washes, the same visible rice-paper grain and the same thin dark tea-brown outlines, so that the picture looks as if the same hand painted it.
```

**现实里走得通吗**
- **怎么走的**：出清风茶馆，沿对岸的街往东，上桥，下桥就是这边的街，再往回走几步到茶亭。图里能从她们脚下一路看到茶亭的台阶，中间没有断开的地方。
- **站得稳**：小满站在桥顶的平石板上；外婆两只脚踩在同一级台阶上，扶着栏杆回头。老人家下台阶时停下、扶稳了再回头，才像真的。两手空着，也是为了走台阶。
- **看得见吗**：桥顶比街面高三米左右，越过外婆的头顶正好看得到茶亭。茶亭离桥脚十来米，画里不会很小。
- **清风茶馆在哪儿**：在镜头背后（河的北岸），所以图里没有。埠头在茶亭更西边，也在画面外。
- **天色**：太阳刚从东边出来。这张往西南看，左边是东，光从左上来，和游戏里别的图一样。
- **和第一章最后那张不一样在哪儿**：那张是傍晚，隔着河，两个背影，外婆伸手指；这张是清早，在桥上，外婆回头，脸朝着我们，只摊开手。
- 小满站的位置要真的看茶亭，其实会更背对我们一点。这里写成侧脸，和第一章那张用的是同一个办法，看着自然就行。

**挑图先看这三件**
1. 外婆的两只脚在同一级台阶上，下桥的石阶一直通到街上，没有一脚踩空、台阶通到水里的地方。
2. 茶亭和第一章那张是同一座：四根方柱、三张桌、凳子倒扣在桌上、没点灯；前面隔着一条宽街和一排不断开的栏杆，不碰水。檐下**还没有铃**。
3. 小满是侧脸、脸上没有细纹、眼睛看着茶亭；外婆是回头看着小满，不是两个人都只有后脑勺。

---

#### E3-61　茶柜里的小铜铃（开头第 2 页，同一个早上，走进茶亭以后）

- 贴图名 `story_c2_bell`；原图 `art_inbox/e3-61_story_bell_v1.png`、`_v2.png`；STYLE 用「晨雾」
- 参考图（按顺序，5 张）：`art_ref/xiaoman.png`、`art_ref/waipo.png`、`art_inbox/d9-4e_ending_pavilion_v3.png`、`art_inbox/e2-13_eave_bell_v1.png`、`art_inbox/c8-1_stool_v1.png`
- 整条拼好的在 `full\e3-61.txt`

内容段：
```
The same early morning, a little later, inside the old tea pavilion. We stand on the street in front of it and look in through its open middle bay toward the counter and the cream wall at the back; one front post stands at the far left edge of the picture, partly cut off.
Her grandmother is getting the place ready. She stands on the stone floor beside a tea table at the left, at about 22-35% of the picture width, seen in three-quarter view. The small round stools were left upside-down on the tea tables, and she has just lifted one of them off the tabletop: she holds the light little stool in front of her chest with both hands, one hand on each of two of its legs, the stool still upside-down with its round seat below and its legs pointing up, well clear of the table. She is not looking at the stool: she has turned her head to the right, toward Xiaoman and the little bell, with a quiet, tender smile, as if she had just met an old friend again. On the next tea table another stool still stands upside-down.
Xiaoman stands behind the long wooden counter, at about 57-70% of the picture width, visible from the waist up, facing us and turned a little toward her grandmother. Just behind her against the wall stands an old wooden tea cabinet: on its open shelves are four plain round clay jars and a stack of white cups, and one small cabinet door hangs open. She has just found one small old brass bell in there. It lies in the open palms of her two cupped hands, held at chest height above the counter so that we can see it clearly, with a short end of old dark-brown twine hanging over her fingers. The bell is small, about as long as her palm. She looks down at it in delighted surprise, with raised eyebrows, wide shining eyes and a small open mouth. There is exactly one bell in the picture, the one in her hands; none hangs under the eave.
On the counter, in the middle between the two of them, the round copper kettle sits on a small clay charcoal stove. The stove is cold: no fire, no glow, no steam. Nothing else is on the counter. Both faces are at about 25-46% of the picture height, and the stool, the hands and the bell are all above 64%.
Past the open left end of the pavilion we see a willow with thin yellow leaves and a neighbour's white wall in thin morning mist. Pale golden sunlight comes in from the upper left and lies across the floor, the counter and the two of them. The bottom 30% is only the near edge of a tea table and the plain stone floor.
```

REFERENCE 段：
```
REFERENCE: The first attached reference image shows Xiaoman, the young keeper of the teahouse: a cheerful girl with soft, wavy dark-brown hair and loose strands around her round face, one loose braid hanging over her right shoulder tied with a small vermilion-red cord and tassel, big warm brown eyes and rosy cheeks; a celadon-green Chinese jacket with a standing collar, cloth frog buttons and sleeves pushed up to show cream cuffs, a long tea-brown work apron with a front pocket, loose oatmeal-cream trousers gathered at the ankles, black cloth shoes. Her face is round, smooth and fresh like a child's, with a small, simple, gently curved mouth and no lines anywhere on it: no lines under her eyes, no creases beside her nose or mouth, no pressed or wavy lips. The second attached reference image shows Xiaoman's grandmother: fluffy, softly waved snow-white hair gathered up, with a small dark wooden comb on one side; no glasses; kind brown eyes and rosy cheeks, with only the few light laugh lines of the reference image and no more; a chestnut-brown Chinese jacket with a standing collar, a golden cloud pattern, cream trim and frog buttons; a pale jade bangle on her wrist; a long charcoal-grey skirt and black cloth shoes. Draw both of them exactly as in those images, with the same faces, hair, clothes, colors and chibi proportions of about 3 heads tall. The third attached reference image shows a picture of the same place on another evening: on its right side, across the canal, stands the very same tea pavilion. Match that pavilion exactly: its square honey-brown posts, dark grey tiled roof, rolled straw-colored blinds, square tea tables, wooden counter with the round copper kettle, tea shelf with four round clay jars and white cups, low stone base with wide steps, and the stone balustrade and street in front of it. Do not copy its evening light, its lanterns, its framing or its two people. The fourth attached reference image shows a small old brass bell on a piece of dark-brown twine: match its shape, its color and its twine exactly. The fifth attached reference image shows one small round wooden stool: match it. Take the art style from the reference images too: the same soft watercolor washes, the same visible rice-paper grain and the same thin dark tea-brown outlines, so that the picture looks as if the same hand painted it.
```

**现实里走得通吗**
- **她们在哪儿**：外婆在亭子前半截，桌子旁边；小满在柜台里面，背后就是茶柜。两个人隔着柜台，说话听得见。
- **拿得动吗**：是店里那种小圆凳，很轻。倒扣在桌上的凳子，手能抓的就是朝上的凳腿，抓住两条腿往上一提就下来了。画的是刚提起来、还没翻过来那一下，这样「桌子板凳都还在」也看得懂。
- **铃从哪儿来**：茶柜的小门开着，铃就是从那里面翻出来的。这时候还没挂上去，第 1 天的小对话才说「把铜铃挂檐下吧」。
- **炉子**：好几年没人用了，不能有火、有热气。
- **左右**：从街上往里看，柜台上的东西和营业画面左右正好反过来。茶柜和茶罐在右边、铜壶在中间，和第一章最后那张（也是从河那边看过来的）一样。
- **天色**：和上一张同一个早上，光还是从左上（东边）斜着照进来。雾只在外面。

**挑图先看这三件**
1. 凳子拿得像真的：两只手各抓一条凳腿，凳面朝下，手指没有穿过木头，也没有多出来的腿。
2. 铃只有一只，在小满手心里，大小像能攥在手里；样子和檐下那只一样（金黄旧铜、口沿外撇、深褐麻绳）。
3. 外婆看着铃，是温柔地笑，不是吃惊、难过；小满脸圆、年轻，没有细纹。

---

#### E3-62　还是不够辣（中间 1 张，第 5 天打烊以后，雾天傍晚）

- 贴图名 `story_c2_note`；原图 `art_inbox/e3-62_story_note_v1.png`、`_v2.png`；STYLE 用「雾天傍晚」
- 参考图（按顺序，5 张）：`art_ref/xiaoman.png`、`art_ref/waipo.png`、`art_ref/azhou_wait.png`、`art_inbox/e2-8_basket_cloth_v2.png`、`art_ref/ch2_pavilion_day.png`
- 整条拼好的在 `full\e3-62.txt`

内容段：
```
The end of a foggy late-autumn day; the tea pavilion has just closed and all the customers have gone. We look from behind the counter, from slightly above eye level, out through the open middle bay toward the canal. The middle tea table stands in the center of the picture, its top at about 52-68% of the picture height and fully visible. Three people stand around the far side and the two ends of this table, close together but with a clear gap between each of them, all three faces at about 15-38% of the picture height.
At the left end of the table, at about 19-34% of the picture width, stands Azhou, who has just brought the boat basket back. The basket stands on the table in front of him. It is empty except for what lies at the bottom: its indigo-blue cloth is folded back over the rim, and inside we can clearly see a small handful of knobbly, pale-brown whole ginger roots. One of his hands is on the basket's tall arched handle; the other is open beside it in a small, puzzled gesture. He looks down into the basket with raised eyebrows and an amused grin.
Behind the middle of the table, at about 42-57% of the picture width, Xiaoman holds up one small slip of plain paper in front of her chest with both hands and reads it. We see only the back of the paper: it is completely blank, plain cream paper. Her eyes are lowered to it and she has a small, puzzled, amused smile.
At the right end of the table, at about 65-80% of the picture width, the grandmother is laughing heartily, turned toward the other two: her eyes are closed in two happy curves, her mouth is open in a laugh, and one hand is raised to her cheek without covering her mouth. Her other hand rests on the rim of a low, wide, brown earthenware crock that stands on her end of the table; in it lie two whole cooked lotus roots, glossy warm reddish-brown, their cut ends showing a ring of round holes filled with white sticky rice. She has brought them for tomorrow.
Nothing else is on the table. The front beam with the rolled-up blind and the bell is just above the top edge of the picture. Behind the three people we see two of the pavilion's square wooden posts, the empty stone street and the stone balustrade; beyond the balustrade the thick, soft, pale fog hides the canal and the whole opposite bank completely. Only at the far left, low in the fog, one small warm lamp of a waiting boat glows as a soft round spot of light. The people, the table and everything inside the pavilion are clear, with no fog in front of them. The bottom 30% is only the front of the table, its legs and the plain stone floor.
```

REFERENCE 段：
```
REFERENCE: The first attached reference image shows Xiaoman, the young keeper of the teahouse: a cheerful girl with soft, wavy dark-brown hair and loose strands around her round face, one loose braid hanging over her right shoulder tied with a small vermilion-red cord and tassel, big warm brown eyes and rosy cheeks; a celadon-green Chinese jacket with a standing collar, cloth frog buttons and sleeves pushed up to show cream cuffs, a long tea-brown work apron with a front pocket, loose oatmeal-cream trousers gathered at the ankles, black cloth shoes. Her face is round, smooth and fresh like a child's, with a small, simple, gently curved mouth and no lines anywhere on it: no lines under her eyes, no creases beside her nose or mouth, no pressed or wavy lips. The second attached reference image shows Xiaoman's grandmother: fluffy, softly waved snow-white hair gathered up, with a small dark wooden comb on one side; no glasses; kind brown eyes and rosy cheeks, with only the few light laugh lines of the reference image and no more; a chestnut-brown Chinese jacket with a standing collar, a golden cloud pattern, cream trim and frog buttons; a pale jade bangle on her wrist; a long charcoal-grey skirt and black cloth shoes. The third attached reference image shows Azhou, a slim, quick young man of about eighteen who works on his grandfather's boat: very short black hair with a few tufts standing up at the front, a smooth, lightly tanned young face without any lines, bright brown eyes; a plain greenish blue-grey jacket with frog buttons and sleeves rolled to the elbows, a vermilion-red cloth sash around his waist, dark charcoal trousers rolled up to mid-calf, black cloth shoes. He is about half a head taller than Xiaoman. Draw all three of them exactly as in those images, with the same faces, hair, clothes, colors and chibi proportions of about 3 heads tall. The fourth attached reference image shows Azhou's boat basket covered with its blue cloth: match the golden bamboo weave, the tall arched handle and the plain indigo-blue cloth. The fifth attached reference image shows the plain view from inside the pavilion toward the canal, exactly as it is laid out: match the wooden posts, the tea tables and round stools, the stone street, the balustrade and which thing is on the left and which on the right. It is only a layout guide: do not copy its flat look, its daylight or its framing. Take the art style from the reference images too: the same soft watercolor washes, the same visible rice-paper grain and the same thin dark tea-brown outlines, so that the picture looks as if the same hand painted it.
```

**现实里走得通吗**
- **篮子怎么回来的**：红旗船最后一趟把空篮子还给阿舟，阿舟从左边的埠头几步走进亭子，搁在桌上。他站左边，正好是埠头那一头。船还等在埠头，所以雾里左边留一点灯光。
- **外婆为什么在**：第 4 天说过糖藕是她前一晚煮好的，这会儿送明天的来。整节的藕煮好了放在粗陶盆里，明天再切片，和游戏里的藕案板接得上。
- **桌面看得全吗**：镜头要高一点，桌面才不会被对话纸挡住。镜头一高，后面看到的就是街、栏杆和雾，看不到对岸，雾天正好。
- **纸条**：小满自己在看，所以朝着我们的是背面，是空白的，不会出现字。
- **铃**：在檐下，画面上沿再高一点的地方，这张不画，省得多出一只。
- **天色**：雾天傍晚，外面是发亮的白雾，不是黑夜；灯在画面上沿外面，暖光照着三个人。
- 剧情稿写的是篮子搁在柜台上。放柜台上，人就得背对着我们或者站到柜台里去，三张脸不好看全，所以改成中间那张桌子。台词里没提柜台，不用改。

**挑图先看这三件**
1. 纸条朝我们这面是空白的，一个笔画都没有。
2. 看得出是生姜（疙疙瘩瘩的老姜，躺在篮子底）和两节整藕（切口有孔，孔里是白糯米），没有画成土豆、香肠。
3. 外婆是真的哈哈笑；三个人的手没有多手指、没有接错；小满、阿舟的脸年轻，没有细纹。

---

#### E3-63　来，给您续上（结尾第 1 页，第 8 天夜里，打烊以后）

- 贴图名 `story_c2_refill`；原图 `art_inbox/e3-63_story_refill_v1.png`、`_v2.png`；STYLE 用「夜」
- 参考图（按顺序，4 张）：`art_ref/waipo.png`、`art_ref/boatman_wait.png`、`art_ref/ch2_pavilion_night.png`、`art_inbox/e2-23_clay_pot_v2.png`
- 整条拼好的在 `full\e3-63.txt`

内容段：
```
A few days later, on a clear, calm night, in the same tea pavilion after closing time. The customers have gone; only one guest is still sitting there. We look from behind the counter, from slightly above eye level, out through the open middle bay toward the canal. The middle tea table stands in the center of the picture, its top at about 50-66% of the picture height and fully visible.
The old boatman sits on a small round stool at the left end of the table, at about 18-34% of the picture width, his body turned in three-quarter view toward the right, sitting steadily with both feet on the floor. With both hands he holds out his wide, low, ochre-brown pottery bowl over the edge of the table, level, asking for more. He looks up at the grandmother, calm and kind, with a small smile half hidden in his white beard. His bamboo hat is tipped back, so both of his eyes are in full light.
The grandmother stands at the right end of the table, at about 62-80% of the picture width, turned toward him. She has come over to fill his bowl. She holds the big, dark clay pot by its high arched handle with one hand, a folded cream cloth between her hand and the hot handle, and steadies the lid with a second folded cloth in her other hand. The pot is turned so that its short spout points left, toward the bowl, and hangs just above it: she is just about to pour. Nothing is flowing yet, there is no stream of tea in the air, and the pot is almost level; one thin wisp of steam rises from the spout. She looks down at him with a friendly, polite smile, the way one looks at a guest one does not know well. Her small purple-clay teapot is not in the picture.
The two faces are at about 14-46% of the picture height, hers a little higher than his because she is standing; the bowl and the pot are in the middle of the picture, at about 38-60%. Nothing else is on the table.
The front beam with the rolled-up blind and the bell is just above the top edge of the picture. Behind them we see two of the square wooden posts, the empty street, the balustrade and the dark, calm canal, where a few small canopied boats rest far apart, each with one small round warm lamp and a long golden reflection. Along the top of the picture, across the canal and a little right of center, is the lower front of the Qingfeng teahouse, its double door wide open and glowing, a plain round red lantern on each side of it. The bottom 30% is only the front of the table, its legs and the plain stone floor.
```

REFERENCE 段：
```
REFERENCE: The first attached reference image shows Xiaoman's grandmother: fluffy, softly waved snow-white hair gathered up, with a small dark wooden comb on one side; no glasses; kind brown eyes and rosy cheeks, with only the few light laugh lines of the reference image and no more; a chestnut-brown Chinese jacket with a standing collar, a golden cloud pattern, cream trim and frog buttons; a pale jade bangle on her wrist; a long charcoal-grey skirt and black cloth shoes. The second attached reference image shows the old river boatman: a full, soft, rounded snow-white beard and moustache, thick drooping white eyebrows, a tanned face with only the light wrinkles of the reference image; a cone-shaped woven bamboo hat tipped slightly back so that his whole face and both eyes are clearly visible; a thick, plain dark navy-blue padded jacket with frog buttons, a dark-grey cloth belt around the waist, loose charcoal-grey trousers and black padded cloth shoes. He keeps his bamboo hat on in this picture. Draw both of them exactly as in those images, with the same faces, hair, clothes, colors and chibi proportions of about 3 heads tall. The third attached reference image shows the plain view from the pavilion toward the canal at night, exactly as it is laid out: match the wooden posts, the tea tables and round stools, the stone street, the balustrade, the glowing teahouse with its two red lanterns across the canal and which thing is on the left and which on the right. It is only a layout guide: do not copy its flat look or its framing. The fourth attached reference image shows the dark clay pot: match its round, dark grey-brown, unglazed body, flat lid with a round knob, high arched clay handle and short spout. Draw only the pot, without the small red clay stove under it. Take the art style from the reference images too: the same soft watercolor washes, the same visible rice-paper grain and the same thin dark tea-brown outlines, so that the picture looks as if the same hand painted it.
```

**现实里走得通吗**
- **船伯怎么来的**：他的船停在左边的埠头，上岸走几步进亭子，坐在桌子左头。阿舟在埠头看着船，在画面左边外面，所以这张没有他。小满也没画：开头、中间都有她，这一段先只看两位老人。
- **外婆从哪儿拿的壶**：煮姜枣茶的泥炉在柜台右头，她从右边过来，站桌子右头，顺手。壶离开炉子了，炉子在镜头背后，不会出现第二只陶壶。
- **烫不烫**：陶壶的提梁是陶的，刚离火，要垫布。一手提、一手按住盖子，碗伸到壶嘴底下。人是真的这样续茶的。
- **为什么停在要倒没倒的那一下**：一画水流，就要对准碗、对准壶嘴，十张里八张会歪。
- **表情**：这时候外婆还没认出他，是招呼客人的笑，客气。认出来留给下一张。
- **铃**：船伯腰上那只被桌子挡着，不用看见；檐下那只在画面上沿外面。
- **对岸**：镜头高，清风茶馆只看得到下半截，亮着灯、开着门，在中间偏右。它的位置和营业画面一样。

**挑图先看这三件**
1. 壶是那只深灰褐的陶壶、提梁高、手上垫着布；壶嘴朝着碗，没有水流，壶底下没有带着红泥炉。
2. 船伯是坐在凳子上的，不是悬着；帽檐没有挡住眼睛；碗是他那只赭黄粗陶碗。
3. 外婆是客气的笑，看着船伯；对岸的清风茶馆在中间偏右、亮着灯，灯笼上没有字。

---

#### E3-64　你就是那个小船娃（结尾第 2 页，紧接着上一张）

- 贴图名 `story_c2_know`；原图 `art_inbox/e3-64_story_know_v1.png`、`_v2.png`；STYLE 用「夜」
- 参考图（按顺序，5 张）：`art_ref/waipo.png`、`art_ref/boatman_wait.png`、`art_ref/ch2_pavilion_night.png`、`art_inbox/e2-23_clay_pot_v2.png`、挑中的 E3-63（`art_inbox/e3-63_story_refill_v?.png`）
- 整条拼好的在 `full\e3-64.txt`

内容段：
```
A moment later at the same tea table, on the same night, from the same side but a little closer. The two old people have just recognized each other: many years ago, when they were both children, she gave a freezing little boat boy his first bowl of hot tea right here, and he ran off after leaving her his bell.
The old boatman is still sitting on his small round stool at the left end of the table, at about 17-36% of the picture width, but he has turned on the stool toward us and toward the grandmother, so that the table does not hide the front of his jacket and his belt. One small old brass bell hangs from the front of his belt on a short red cord. He has lifted it a little with one hand and lets it rest in his open palm to show it to her, still fastened to his belt, at about 56-66% of the picture height, bright gold against his dark blue jacket. His other hand rests on his knee. He looks up at her with a shy, very happy smile, his cheeks pink, his eyes narrowed with joy, like a boy who has been found out.
The grandmother stands at the right end of the table, at about 58-78% of the picture width, and has bent forward toward him in delighted surprise: her eyebrows are raised, her eyes are wide and shining, her mouth is open in a laugh. One hand is pressed to her chest; the other is held out toward him, open, with the palm up, as if to say "so it was you!"; she is not pointing with a finger. She has put the pot down. They look straight at each other. Both are full of joy; there are no tears.
Both faces are at about 14-46% of the picture height. On the table between them, at about 48-64%, the big dark clay pot stands on a small round woven straw mat, with its lid on, and next to it stands his ochre-brown pottery bowl, now full of clear amber ginger tea with a thin wisp of steam. Nothing else is on the table. There is only one pot and only one bell in the picture: the front beam with the other bell is above the top edge.
Behind them, the same as in the fifth reference image: two square wooden posts, the empty street, the balustrade and the dark, calm canal with a few small lamp-lit boats, and across the canal, a little right of center along the top of the picture, the glowing open door of the teahouse with its two plain red lanterns. The bottom 30% is only the front of the table, its legs and the plain stone floor.
```

REFERENCE 段：
```
REFERENCE: The first attached reference image shows Xiaoman's grandmother: fluffy, softly waved snow-white hair gathered up, with a small dark wooden comb on one side; no glasses; kind brown eyes and rosy cheeks, with only the few light laugh lines of the reference image and no more; a chestnut-brown Chinese jacket with a standing collar, a golden cloud pattern, cream trim and frog buttons; a pale jade bangle on her wrist; a long charcoal-grey skirt and black cloth shoes. The second attached reference image shows the old river boatman: a full, soft, rounded snow-white beard and moustache, thick drooping white eyebrows, a tanned face with only the light wrinkles of the reference image; a cone-shaped woven bamboo hat tipped slightly back so that his whole face and both eyes are clearly visible; a thick, plain dark navy-blue padded jacket with frog buttons, a dark-grey cloth belt around the waist, loose charcoal-grey trousers and black padded cloth shoes. He keeps his bamboo hat on in this picture. Draw both of them exactly as in those images, with the same faces, hair, clothes, colors and chibi proportions of about 3 heads tall. The third attached reference image shows the plain view from the pavilion toward the canal at night, exactly as it is laid out: match the wooden posts, the tea tables and round stools, the stone street, the balustrade, the glowing teahouse with its two red lanterns across the canal and which thing is on the left and which on the right. It is only a layout guide: do not copy its flat look or its framing. The fourth attached reference image shows the dark clay pot: match its round, dark grey-brown, unglazed body, flat lid with a round knob, high arched clay handle and short spout. Draw only the pot, without the small red clay stove under it. The fifth attached reference image shows the moment just before this one: keep the same table, the same two people, the same clothes, the same light and the same view, but change their poses and faces as described above. Take the art style from the reference images too: the same soft watercolor washes, the same visible rice-paper grain and the same thin dark tea-brown outlines, so that the picture looks as if the same hand painted it.
```

**现实里走得通吗**
- **接得上吗**：同一张桌子、同一个方向，外婆还在右、船伯还在左。壶放下了，底下垫个草垫（刚离火，不能直接搁桌上），碗里满了。
- **铃看得见吗**：坐在桌子后面，腰会被桌子挡住。所以写明他在凳子上转过身来，手心把铃托起一点。绳子短，不用解下来。解下来是下一张的事。
- **铃的绳子**：这时候还是他自己的短红绳，和标准形象一样。
- **外婆**：站着往前探，比坐下再起来自然，也来得及。手掌摊开，不用手指头指着人，长辈之间这样客气。剧情稿写的是「指着船伯」，这里改成摊手。
- **不煽情**：写明了没有眼泪。

**挑图先看这三件**
1. 一眼看得到船伯手心里那只铃，还连在腰带上；全图只有一只铃、一只壶。
2. 两个人眼睛对着眼睛；外婆是又惊又喜，船伯是不好意思地笑，没有眼泪，皱纹没有比标准形象多。
3. 和 E3-63 放在一起看：桌子、柱子、对岸、衣服、光都是同一处；左右没有换。

---

#### E3-65　两只铃挂在一起（结尾第 3 页，过了一会儿）

- 贴图名 `story_c2_bells`；原图 `art_inbox/e3-65_story_bells_v1.png`、`_v2.png`；STYLE 用「夜」
- 参考图（按顺序，2 张）：`art_inbox/e2-13_eave_bell_v1.png`、`art_ref/ch2_pavilion_night.png`
- 整条拼好的在 `full\e3-65.txt`

内容段：
```
A quiet close view of two small bells, a little later on the same night. We are inside the tea pavilion, just behind its open front, with our eyes a little lower than the bells, looking out and slightly upward toward the canal.
Two small old brass bells hang side by side from the underside of the pavilion's front beam, at about 36% and 53% of the picture width, both at exactly the same height, their bodies at about 24-46% of the picture height. Each bell is about one tenth of the picture width, and between the two there is a gap about as wide as one bell, so they do not touch. The two bells are twins: exactly the same size, the same small temple-bell shape with a softly flared rim, the same ring at the top, the same warm, golden, slightly worn old brass. Each hangs from its own small, dark iron hook by its own short piece of dark-brown twine; the two pieces of twine are the same color, the same thickness and the same length, and both hang perfectly straight down. Because we look from slightly below, a narrow dark oval of the opening shows under each rim, and in each of them the same small, round brass clapper peeks out. There are no red cords, no tassels, no paper strips and no marks on the bells. They hang still; the lamplight from inside the pavilion puts a soft golden highlight on each of them. There are exactly two bells.
Along the top edge of the picture runs the honey-brown wooden beam, with the straw-colored bamboo blind rolled up tight against its outer side, behind the twine. Part of one square wooden post stands at the far left edge.
Behind the bells everything is softer, paler and a little less detailed, so that the bells stand out clearly: the soft indigo night sky with its last narrow band of apricot glow; across the canal, a little right of center at about 50-72% of the picture width and 44-64% of the picture height, the Qingfeng teahouse with its double door wide open and glowing, one plain round red lantern on each side of the door and warm paper windows; low white-walled houses left and right of it; and below them the calm dark canal with five or six small canopied boats, each with one small round warm lamp and a long golden reflection. The bottom 30% is only calm dark water with soft golden reflections and the plain stone rail of the balustrade.
```

REFERENCE 段：
```
REFERENCE: The first attached reference image shows a small old brass bell on a piece of dark-brown twine: match its shape, its color and its twine exactly. The second attached reference image shows the plain view from the pavilion toward the canal at night, exactly as it is laid out: match the wooden posts, the tea tables and round stools, the stone street, the balustrade, the glowing teahouse with its two red lanterns across the canal and which thing is on the left and which on the right. It is only a layout guide: do not copy its flat look or its framing. Take the art style from the reference images too: the same soft watercolor washes, the same visible rice-paper grain and the same thin dark tea-brown outlines, so that the picture looks as if the same hand painted it.
```

**现实里走得通吗**
- **挂在哪儿**：中间那一间的檐下，前面那根横梁底下，和营业画面里那只同一个地方。原来那只往旁边让一点，两只并排。
- **够得着吗**：横梁离地两米多，外面走路的人碰不到头；站在店里的小圆凳上，伸手就挂上了。第 1 天那只也是这么挂的。
- **绳子**：船伯腰上那根红绳太短，挂在梁上会贴着梁，所以换成一根一样的麻绳。「一模一样！」才说得过去。红绳去哪儿了，台词没提，不用解释。
- **铃舌**：现在两张图不一样，檐下那只看不见铃舌，船伯那只露出一点。这张从下面往上看，两只都露一点，正好都讲得通：平着看就看不见，从下面看就看得见。
- **左右**：往外看，清风茶馆在中间偏右，和营业画面一样。
- 没有风，两只都直直地垂着。不画人，最稳：小满、阿舟说话，他们在镜头旁边。

**挑图先看这三件**
1. 两只铃**真的一模一样**：并排放大看大小、口沿、圆环、铃舌、颜色、绳子的长短粗细。
2. 两根绳子都挂在横梁上、直直往下，没有挂在空气里、挂在竹帘上。
3. 只有两只；铃身上没有花纹、没有字；后面比前面淡，铃一眼就看得见。

---

#### E3-66　满河的船灯（结尾第 4 页，最后一张）

- 贴图名 `story_c2_lights`；原图 `art_inbox/e3-66_story_lights_v1.png`、`_v2.png`；STYLE 用「夜」
- 参考图（按顺序，4 张）：`art_ref/xiaoman.png`、`art_ref/waipo.png`、`art_ref/boatman_wait.png`、`art_ref/ch2_pavilion_night.png`
- 整条拼好的在 `full\e3-66.txt`

内容段：
```
The last picture of the chapter, a little later on the same night. We stand in front of the tea pavilion, on its steps, from slightly above eye level, and look across the street and the canal; the pavilion itself is behind us and is not in the picture, but its warm lamplight falls from behind us onto the paving and onto the three people.
The three of them stand in a row on the level paving of the street, right beside the stone balustrade, in the left half of the picture, close together like family but with a small clear gap between their heads. Their heads are at about 30-52% of the picture height and the rail reaches to about their waists.
Farthest left, at about 16-28% of the picture width, stands the old boatman in his bamboo hat, in three-quarter view facing right, holding his ochre-brown pottery bowl in both hands in front of his chest and looking at the other two with a quiet, contented smile. His dark-grey belt is plain: there is no bell and no cord on it any more.
In the middle, at about 31-42%, stands Xiaoman, in three-quarter view facing right, so that her whole happy face is visible. She has just understood something and is delighted: her eyes are wide and shining, her smile is open. One of her hands rests lightly on her grandmother's arm, the other lies on the stone rail. She is looking across the water at the teahouse.
On the right of the group, at about 44-55%, stands the grandmother, nearly in profile, facing right, so that her eye, her cheek and her soft smile are clearly visible. One hand rests on the stone rail, the other hangs relaxed at her side; she carries nothing. She too looks across the water at the teahouse, fondly, remembering. Nothing stands between her and the teahouse.
Across the canal, at about 57-82% of the picture width and 16-38% of the picture height, stands the Qingfeng teahouse they are looking at: a low white-walled house with a dark tiled roof, its double door wide open with warm light pouring out, one plain round red lantern on each side of the door, warm paper windows and a completely blank wooden board above the door. It is clearly the brightest house on the opposite bank; the other houses have only a few softly glowing paper windows.
The canal between is full of light: eight to ten small canopied boats come drifting in from the right edge, well spaced out across the water, all with their bows pointing left, each with one small round warm lamp hanging at the front of its bamboo canopy and a tiny faceless rower at the stern. The lamps and the bright door throw long, golden, softly rippling reflections across the dark water, at about 40-68% of the picture height. No boat is tied up on the near side in the picture, and none carries a flag. The sky above is soft indigo with a few faint stars. The feeling is peaceful, warm and full of promise. The bottom 30% is only level stone paving in warm lamplight and the foot of the balustrade.
```

REFERENCE 段：
```
REFERENCE: The first attached reference image shows Xiaoman, the young keeper of the teahouse: a cheerful girl with soft, wavy dark-brown hair and loose strands around her round face, one loose braid hanging over her right shoulder tied with a small vermilion-red cord and tassel, big warm brown eyes and rosy cheeks; a celadon-green Chinese jacket with a standing collar, cloth frog buttons and sleeves pushed up to show cream cuffs, a long tea-brown work apron with a front pocket, loose oatmeal-cream trousers gathered at the ankles, black cloth shoes. Her face is round, smooth and fresh like a child's, with a small, simple, gently curved mouth and no lines anywhere on it: no lines under her eyes, no creases beside her nose or mouth, no pressed or wavy lips. The second attached reference image shows Xiaoman's grandmother: fluffy, softly waved snow-white hair gathered up, with a small dark wooden comb on one side; no glasses; kind brown eyes and rosy cheeks, with only the few light laugh lines of the reference image and no more; a chestnut-brown Chinese jacket with a standing collar, a golden cloud pattern, cream trim and frog buttons; a pale jade bangle on her wrist; a long charcoal-grey skirt and black cloth shoes. The third attached reference image shows the old river boatman: a full, soft, rounded snow-white beard and moustache, thick drooping white eyebrows, a tanned face with only the light wrinkles of the reference image; a cone-shaped woven bamboo hat tipped slightly back so that his whole face and both eyes are clearly visible; a thick, plain dark navy-blue padded jacket with frog buttons, a dark-grey cloth belt around the waist, loose charcoal-grey trousers and black padded cloth shoes. He keeps his bamboo hat on in this picture. Draw all three of them exactly as in those images, with the same faces, hair, clothes, colors and chibi proportions of about 3 heads tall. The fourth attached reference image shows the plain view from the pavilion toward the canal at night, exactly as it is laid out: match the wooden posts, the tea tables and round stools, the stone street, the balustrade, the glowing teahouse with its two red lanterns across the canal and which thing is on the left and which on the right. It is only a layout guide: do not copy its flat look or its framing. Its posts, eave, bell, tables and stools are behind us in this picture and must not appear. Take the art style from the reference images too: the same soft watercolor washes, the same visible rice-paper grain and the same thin dark tea-brown outlines, so that the picture looks as if the same hand painted it.
```

**现实里走得通吗**
- **他们站在哪儿**：出茶亭、过街、到栏杆边，六米，几步路。脚下是平的街，不是桥，也不是水边的台子。
- **看得到清风茶馆吗**：它就在河对岸，中间偏右。三个人站在画面左半边，往右前方看，中间只隔着栏杆和河。外婆站最右头，前面没有人挡着。
- **为什么说「从前守着炉子，就老望着对岸」**：茶亭正对着河，坐在里面抬头就是那间铺子。这张从茶亭台阶上看出去，正好是她当年看见的样子。
- **船从哪儿来**：从右边桥那头划过来，船头都朝左，和游戏里一样。桥在画面右边外面；要是画出来，只能在最右边。
- **铃**：船伯腰上**没有铃了**，两只都在身后的檐下。这张不画铃。
- **埠头**：在画面左边外面，阿舟在那儿看着船，不画。
- **天色**：和前三张同一个晚上。身后茶亭的灯照在他们背上和地上，对岸和船灯照着脸，脸不会黑。

**挑图先看这三件**
1. 船伯腰上没有铃、没有红绳，斗笠还戴着；三个人都站在平的街上，栏杆连着不断。
2. 清风茶馆在右边、最亮、门开着，三个人（尤其外婆和小满）是真的朝它看；匾是空的，没有字。
3. 船都是船头朝左、一船一盏灯、倒影在灯的正下方；没有两条叠在一起、没有船横在栏杆上。

---

#### 共用的几段

PLACE（E3-65 不用，别的六条都用）：
```
THE PLACE, the same in every picture of this chapter: a small old open-sided tea pavilion standing on dry ground beside a canal in a Jiangnan water town. Its long front is open and faces the canal, with four square honey-brown wooden posts on square stone footings making three equal bays; a straw-colored bamboo blind is rolled up tight under the front beam of each bay. Just inside the front stand three small square honey-brown tea tables in a row, one in each bay, with small round wooden stools. At the back is a long wooden counter, and behind it a plain cream plaster wall. In front of the pavilion, two or three wide stone steps lead down to a level stone-paved street about as wide as the pavilion is deep; on the far side of the street an unbroken, waist-high stone balustrade with square posts and one smooth rail runs along the top of the stone embankment; below it lies the calm canal. The opposite bank is built the same way: embankment, balustrade, wide level street, then low white-walled houses with dark grey tiled roofs.
```

E3-62、63、64、66 带的底图左边有埠头，这两句改成：PLACE 的 `an unbroken, waist-high stone balustrade … embankment;` → `a waist-high stone balustrade … embankment, open only at the small boat landing far to the left;`；SCENE RULES 的 `no gap in the balustrade` 后面加 `other than the small boat landing at the far left shown in the layout reference`。

SCENE RULES（`{people}` 那一处按每张换：
- E3-60、61、62：`Each character described appears exactly once, and nobody else is anywhere in the picture.`
- E3-63、64、66：`Each character described appears exactly once; the only other people are tiny, faceless rowers on the distant boats.`
- E3-65：`There are no people in the picture, except for tiny, faceless rowers on the distant boats.`）
```
SCENE RULES: one finished, full-bleed story illustration for a game: a wide landscape picture exactly twice as wide as it is tall (2:1), opaque, painted edge to edge, with no border or frame. The bottom 30% of the picture will be covered by a dialogue box, so every face, every hand and every important object must be in the upper 70%; the bottom 30% holds only calm, simple ground, floor, table front or water. Keep the outer 10% on the left and right and the top right corner free of anything important. {people} Everything stands on something real: feet rest flat on level paving, on a stair tread or on the pavilion floor, and nothing floats. There are no narrow paths or ledges along the water, no steps leading down into the water and no gap in the balustrade. Do not add decorations that are not described: no strings of lanterns, no cloth valance under the eave, no flower pots or vases, no bench by the water, no birdcage, no gramophone, no quilted covers, no bamboo steamers. Paper windows glow softly and are not glass. There is no writing of any kind anywhere: no couplets, banners or labels, and no characters or symbols on boards, lanterns, jars, bells, paper or boats.
```

STYLE「晨雾」：
```
STYLE: warm Chinese picture-book illustration in soft watercolor. Gentle watercolor washes with soft pigment blooms and a visible fine rice-paper grain. Thin, even outlines in dark tea-brown (#4A2E1C), never pure black. Lighting: a clear, cool early morning in late autumn, just after sunrise: pale golden sunlight comes in low from the upper left, the sky is a soft cream-white fading into very pale blue, and thin white mist lies low on the water and between the far houses; shadows are light, warm brown, never grey or black. Palette: tea brown, warm honey wood, apricot yellow, rice-paper cream and pearly mist white, with small accents of celadon / jade green and a little vermilion red. Cozy, nostalgic, gentle. NOT photorealistic, NOT a 3D render, no hard cel-shaded shadows, no glossy anime look. Absolutely no text, letters, numbers, calligraphy, seal characters, signature, watermark or frame anywhere in the image.
```

STYLE「雾天傍晚」：
```
STYLE: warm Chinese picture-book illustration in soft watercolor. Gentle watercolor washes with soft pigment blooms and a visible fine rice-paper grain. Thin, even outlines in dark tea-brown (#4A2E1C), never pure black. Lighting: a quiet, foggy dusk in late autumn: outside, thick soft fog fills the air, cream-white with a faint tint of apricot and lavender and gently glowing, never dark and never cold grey; inside, warm golden lamplight falls from a lamp just above the top edge of the picture onto the people and the table, bright enough to see every face clearly; shadows are warm brown or soft violet, never grey or black. Palette: tea brown, warm honey wood, apricot yellow, rice-paper cream and misty white, with small accents of celadon / jade green and vermilion red. Cozy, nostalgic, gentle. NOT photorealistic, NOT a 3D render, no hard cel-shaded shadows, no glossy anime look. Absolutely no text, letters, numbers, calligraphy, seal characters, signature, watermark or frame anywhere in the image.
```

STYLE「夜」：
```
STYLE: warm Chinese picture-book illustration in soft watercolor. Gentle watercolor washes with soft pigment blooms and a visible fine rice-paper grain. Thin, even outlines in dark tea-brown (#4A2E1C), never pure black. Lighting: a calm, clear night in late autumn, never pitch dark: the sky is soft indigo and lavender with a last narrow band of apricot-and-rose glow low above the roofs, and the main light is warm and golden: lamplight inside the pavilion from a lamp just above the top edge of the picture, the glowing paper windows and open door of the teahouse across the canal, and the small lamps of the boats with their long reflections on the water. Faces and hands are warmly and clearly lit; shadows are warm brown or soft violet, never grey or black. Palette: tea brown, warm honey wood, apricot yellow, rice-paper cream, glowing lamp gold, with small accents of celadon / jade green, a little vermilion red and soft indigo in the sky. Cozy, nostalgic, gentle. NOT photorealistic, NOT a 3D render, no hard cel-shaded shadows, no glossy anime look. Absolutely no text, letters, numbers, calligraphy, seal characters, signature, watermark or frame anywhere in the image.
```

---

### 22.4　看过第一批以后，重画、只改一处的，和画画姑娘的动作

#### E3-1 v3、v4：重画，只画一条布，只带画风参考

```
A single piece of cloth and nothing else: one long, narrow cotton valance, the short decorative curtain that hangs under an eave, shown on its own on an empty background, seen exactly from the front. Only the cloth and the thin rod it hangs on are drawn. There is no building, no roof, no eave, no post, no bamboo blind, no furniture, no jar and no person in the picture.
The cloth is traditional Chinese hand-printed indigo cotton: a deep, slightly faded indigo blue with small creamy-white resist-printed flowers and dots: one round five-petalled flower in the middle of each section, two or three tiny flowers around it, and one row of small white dots along the lower hem. The valance is one perfectly straight, level, horizontal band, nine times as wide as it is tall, and it stretches across almost the whole width of the picture. It is made of six equal sections with a small slit between them; each section hangs straight down with only a very slight, soft wave at the lower edge. A thin dark-brown wooden rod runs along the whole top edge, level from end to end, and ends exactly with the cloth on both sides. The cloth is matte and soft, lit evenly from end to end. The pattern is simple and bold with few, clearly separated flowers, because the valance is shown very small in the game. There are no characters, no symbols and no letters in the pattern.

REFERENCE: Use the attached reference image for the art style only: the same soft watercolor washes and rice-paper grain, the same thin dark tea-brown outline weight, the same warm upper-left afternoon light and the same palette. Do not copy anything that is shown in it.

OBJECT RULES: a single isolated subject, centered, with about 10% empty margin on every side; nothing cut off by the edges. A clean, closed dark tea-brown outline around the whole silhouette so it can be cut out cleanly. No cast shadow, no ground, no table surface, no steam or smoke. Background: transparent if possible; otherwise a perfectly flat solid magenta #FF00FF, with no gradient, no texture and no vignette.

STYLE: warm Chinese picture-book illustration in soft watercolor. Gentle watercolor washes with soft pigment blooms and a visible fine rice-paper grain. Thin, even outlines in dark tea-brown (#4A2E1C), never pure black. Lighting: warm golden afternoon sunlight coming from the upper left; shadows are warm brown, never grey or black. Palette: tea brown, warm honey wood, apricot yellow, rice-paper cream, with small accents of celadon / jade green and a little vermilion red. Cozy, nostalgic, gentle. NOT photorealistic, NOT a 3D render, no hard cel-shaded shadows, no glossy anime look. Absolutely no text, letters, numbers, calligraphy, seal characters, signature, watermark or frame anywhere in the image.
```

#### E3-2 v3、v4：重画，收窄

```
One rough old stoneware jar standing on the ground, with a slender, tall bunch of dried reeds in it. The jar is a plain, slightly uneven, dark tea-brown country storage jar with a round belly, a narrower foot and a short, open neck; its glaze is matte, with one soft highlight on the upper left and a slightly lighter band around its shoulder. In it stand seven tall reeds of different heights, close together, with thin straw-colored stalks that rise almost straight up out of the opening, and soft, feathery, creamy-white plumes that droop only a little at their tips. The whole picture is tall and narrow: the bunch of reeds is NOT spread out like a fan. At its widest point the bunch is only a little wider than the belly of the jar, about one and a quarter times. The jar takes up the lower third of the height; the reeds rise to twice the height of the jar. Seen from the front and only very slightly from above, so the opening of the jar is a thin flat ellipse. The plumes form clear, soft, closed shapes with an outline, not loose single hairs, so that they can be cut out cleanly. No long leaves.

REFERENCE: Use the attached reference image for the art style only: the same soft watercolor washes and rice-paper grain, the same thin dark tea-brown outline weight, the same warm upper-left afternoon light and the same palette. Do not copy anything that is shown in it.

OBJECT RULES: a single isolated subject, centered, with about 10% empty margin on every side; nothing cut off by the edges. A clean, closed dark tea-brown outline around the whole silhouette so it can be cut out cleanly. No cast shadow, no ground, no table surface, no steam or smoke. Background: transparent if possible; otherwise a perfectly flat solid magenta #FF00FF, with no gradient, no texture and no vignette.

STYLE: warm Chinese picture-book illustration in soft watercolor. Gentle watercolor washes with soft pigment blooms and a visible fine rice-paper grain. Thin, even outlines in dark tea-brown (#4A2E1C), never pure black. Lighting: warm golden afternoon sunlight coming from the upper left; shadows are warm brown, never grey or black. Palette: tea brown, warm honey wood, apricot yellow, rice-paper cream, with small accents of celadon / jade green and a little vermilion red. Cozy, nostalgic, gentle. NOT photorealistic, NOT a 3D render, no hard cel-shaded shadows, no glossy anime look. Absolutely no text, letters, numbers, calligraphy, seal characters, signature, watermark or frame anywhere in the image.
```

#### E3-8 v5、v6：拿 v3 改，石阶通到院门、扁担放好

```
Edit the attached picture. It is a finished map painting of a water town. Keep the whole picture exactly as it is: the same framing and size, the same sky, hills, mist, roofs, tea pavilion with its bell and three tables, bridge, wooden landing and boat, lotus pond with its basket on the stone rim, big red tree with the folding stool and the drawing board, covered walkway with the wet ground in front of it, the five small lamp-lit boats, the river and the house corner with the red lantern in the lower left. Change only these two things, both in the area between the tea pavilion and the red tree:

1. The stone steps. In the picture they lead up to the trunk of the willow tree, so nobody could walk there. Change this: the same wide stone steps, in the same place and of the same size, now lead up to an open lane between two white-walled houses: at the top of the steps there is a flat stone landing, and behind it a plain open gateway in the white wall with a small tiled roof, through which the stone-paved lane goes on. The willow tree stands beside the steps, to the right of them, with its trunk growing out of the ground next to the steps, and its soft yellow-green branches still hang over the upper right part of the steps. Nothing blocks the way up.

2. The two baskets with the carrying pole. In the picture the bamboo pole hovers in the air above the baskets with nobody holding it. Change this: the two round baskets, one full of oranges and one full of chestnuts, stand side by side flat on the paving at the foot of the steps, a little to the right so that the way up stays free, and the bamboo carrying pole has been laid down: it rests across the rims of the two baskets, touching both, with its short ropes hanging loosely down the sides of the baskets. Nothing hovers in the air.

There are no people in the picture. Everything else stays unchanged.

STYLE: warm Chinese picture-book illustration in soft watercolor. Gentle watercolor washes with soft pigment blooms and a visible fine rice-paper grain. Thin, even outlines in dark tea-brown (#4A2E1C), never pure black. Lighting: soft light coming from the upper left, changing as described above; shadows are warm brown, never grey or black. Palette: tea brown, warm honey wood, apricot yellow, rice-paper cream, with small accents of celadon / jade green and a little vermilion red. Cozy, nostalgic, gentle. NOT photorealistic, NOT a 3D render, no hard cel-shaded shadows, no glossy anime look. Absolutely no text, letters, numbers, calligraphy, seal characters, signature, watermark or frame anywhere in the image.
```

#### E3-8 v7、v8：拿 v5 改，扁担靠着柳树干

```
Edit the attached picture. It is a finished picture-book illustration. Keep everything exactly as it is, in the same place and at the same size: the framing, the sky, hills, mist, roofs, tea pavilion with its bell and three tables, stone steps with the open gateway and the lane behind it, willow, bushes and stones, bridge, wooden landing and boat, lotus pond with its basket, red tree with the folding stool and the drawing board, covered walkway with the wet ground, the five small lamp-lit boats, the river and the house corner with the red lantern, all colors, the light and the paper grain. Change only what is described here:

The two baskets with the carrying pole at the foot of the stone steps. In the picture the bamboo pole hovers above the baskets, held up by stiff ropes, which is not possible. Change this: take the pole and all the ropes away from the baskets. The two round baskets, one full of oranges and one full of chestnuts, stand on the paving in the same place as before, each with one low, arched bamboo handle and nothing above them. The bamboo carrying pole now leans against the trunk of the willow: its lower end stands on the ground beside the trunk and its upper end rests against the trunk, slightly slanted. Nothing hovers in the air.

Do not add any people, objects or writing. Everything else stays unchanged.

STYLE: warm Chinese picture-book illustration in soft watercolor. Gentle watercolor washes with soft pigment blooms and a visible fine rice-paper grain. Thin, even outlines in dark tea-brown (#4A2E1C), never pure black. Lighting: soft light coming from the upper left, changing as described above; shadows are warm brown, never grey or black. Palette: tea brown, warm honey wood, apricot yellow, rice-paper cream, with small accents of celadon / jade green and a little vermilion red. Cozy, nostalgic, gentle. NOT photorealistic, NOT a 3D render, no hard cel-shaded shadows, no glossy anime look. Absolutely no text, letters, numbers, calligraphy, seal characters, signature, watermark or frame anywhere in the image.
```

#### E3-60 v3、v4：拿 v2 改，桥顶是平的

```
Edit the attached picture. It is a finished picture-book illustration. Keep everything exactly as it is, in the same place and at the same size: the framing, both people with their faces, hair, clothes, hands and poses, the tea pavilion with its tables and shelves, the willow, the street, the houses, the far bridge, the water and the stone railings, all colors, the light and the paper grain. Change only what is described here:

The floor of the bridge they are standing on. In the picture there are stone steps behind the young woman and under the grandmother that seem to climb upward, which is wrong. Take these steps away. The two women now stand on the flat top of the stone bridge: the whole floor between the two stone railings is one level surface of large, smooth, pale stone paving slabs, seen slightly from above, from the bottom edge of the picture up to about the second small railing post on the left. There the level floor simply ends in one straight stone edge; beyond that edge the bridge goes down to the street, so nothing more of it can be seen between the railings except the tops of the railings sloping down. There is not a single step or stair anywhere on the bridge floor. The grandmother stands with both feet flat on the same level paving as the young woman, just a little farther back, one hand on the railing as before. Both have soft shadows on the paving.

Do not add any people, objects or writing. Everything else stays unchanged.

STYLE: warm Chinese picture-book illustration in soft watercolor. Gentle watercolor washes with soft pigment blooms and a visible fine rice-paper grain. Thin, even outlines in dark tea-brown (#4A2E1C), never pure black. Lighting: a clear, cool early morning in late autumn, just after sunrise: pale golden sunlight comes in low from the upper left, the sky is a soft cream-white fading into very pale blue, and thin white mist lies low on the water and between the far houses; shadows are light, warm brown, never grey or black. Palette: tea brown, warm honey wood, apricot yellow, rice-paper cream and pearly mist white, with small accents of celadon / jade green and a little vermilion red. Cozy, nostalgic, gentle. NOT photorealistic, NOT a 3D render, no hard cel-shaded shadows, no glossy anime look. Absolutely no text, letters, numbers, calligraphy, seal characters, signature, watermark or frame anywhere in the image.
```

#### E3-61 v3、v4：拿 v1 改，石栏杆站在街上、凳子四条腿

```
Edit the attached picture. It is a finished picture-book illustration. Keep everything exactly as it is, in the same place and at the same size: the framing, both people with their faces, hair, clothes, hands and poses, the bell with its cord, the counter, the copper kettle, the stove, the cupboard with its jars and bowls, the tables, the rolled-up blinds, the wall, the floor and the willow branches, all colors, the light and the paper grain. Change only what is described here:

1. The view outside on the left. In the picture the stone balustrade stands in the water. Change this: the level, stone-paved street continues from the pavilion floor all the way to the foot of the balustrade, and the balustrade stands on this dry stone street along its far edge. The misty water is visible only beyond the balustrade, above its rail and through its openings, never in front of it.
2. The two stools that are upside down: the one in the grandmother's hands and the one on the table. Each of these round wooden stools has four round legs, exactly like the stools standing on the floor. Show all four legs of each, pointing up, joined by the same ring of thin wooden bars. Her two hands stay where they are, each closed around one leg.

Do not add any people, objects or writing. Everything else stays unchanged.

STYLE: warm Chinese picture-book illustration in soft watercolor. Gentle watercolor washes with soft pigment blooms and a visible fine rice-paper grain. Thin, even outlines in dark tea-brown (#4A2E1C), never pure black. Lighting: a clear, cool early morning in late autumn, just after sunrise: pale golden sunlight comes in low from the upper left, the sky is a soft cream-white fading into very pale blue, and thin white mist lies low on the water and between the far houses; shadows are light, warm brown, never grey or black. Palette: tea brown, warm honey wood, apricot yellow, rice-paper cream and pearly mist white, with small accents of celadon / jade green and a little vermilion red. Cozy, nostalgic, gentle. NOT photorealistic, NOT a 3D render, no hard cel-shaded shadows, no glossy anime look. Absolutely no text, letters, numbers, calligraphy, seal characters, signature, watermark or frame anywhere in the image.
```

#### E3-62 v3、v4：拿 v2 改，桌子底下看得到三个人的腿

```
Edit the attached picture. It is a finished picture-book illustration. Keep everything exactly as it is, in the same place and at the same size: the framing, all three people with their faces, hair, clothes, hands and poses, the basket with ginger and blue cloth, the sheet of paper, the brown bowl with the two lotus roots, the table with its four legs, the wooden posts, the blinds, the balustrade, the mist, the boat and the street, all colors, the light and the paper grain. Change only what is described here:

The space under the table. In the picture nobody's legs can be seen there, as if the three people had no legs. Take away the round stool that stands under the table. Behind the table, between its front legs and under its front board, we now see the lower legs and feet of the three people, who stand on the paving behind the table, each directly below his or her own body: on the left the young man's dark-brown trousers rolled up below the knee, his bare lower legs and his flat black cloth shoes; in the middle the young woman's loose cream-white trousers gathered at the ankles and her flat black cloth shoes; on the right the lower part of the grandmother's long charcoal-grey skirt and the tips of her black cloth shoes. They are softly shaded by the table above, and all six shoes stand flat on the stone paving.

Do not add any people, objects or writing. Everything else stays unchanged.

STYLE: warm Chinese picture-book illustration in soft watercolor. Gentle watercolor washes with soft pigment blooms and a visible fine rice-paper grain. Thin, even outlines in dark tea-brown (#4A2E1C), never pure black. Lighting: a quiet, foggy dusk in late autumn: outside, thick soft fog fills the air, cream-white with a faint tint of apricot and lavender and gently glowing, never dark and never cold grey; inside, warm golden lamplight falls from a lamp just above the top edge of the picture onto the people and the table, bright enough to see every face clearly; shadows are warm brown or soft violet, never grey or black. Palette: tea brown, warm honey wood, apricot yellow, rice-paper cream and misty white, with small accents of celadon / jade green and vermilion red. Cozy, nostalgic, gentle. NOT photorealistic, NOT a 3D render, no hard cel-shaded shadows, no glossy anime look. Absolutely no text, letters, numbers, calligraphy, seal characters, signature, watermark or frame anywhere in the image.
```

#### E3-64 v3、v4：拿 v1 改，壶嘴朝左、铃在手心

```
Edit the attached picture. It is a finished picture-book illustration. Keep everything exactly as it is, in the same place and at the same size: the framing, both people with their faces, hair, hat, clothes, hands and poses, the bowl with the steam, the woven mat, the table, the stool, the posts, the balustrade, the boats, the teahouse with its lanterns, the houses, the trees and the bridge, all colors, the light and the paper grain. Change only what is described here:

1. The dark clay pot on the woven mat is turned around: its short spout now points to the left, toward the bowl, and there is nothing on its right side. Its size, its place on the mat, its lid, its high arched handle, its color and the highlight on its upper left stay the same. It has exactly one spout.
2. The old man's open hand is a little closer under the small bell, so that the bell clearly rests in his palm; its short red cord still ties it to his belt.

Do not add any people, objects or writing. Everything else stays unchanged.

STYLE: warm Chinese picture-book illustration in soft watercolor. Gentle watercolor washes with soft pigment blooms and a visible fine rice-paper grain. Thin, even outlines in dark tea-brown (#4A2E1C), never pure black. Lighting: a calm, clear night in late autumn, never pitch dark: the sky is soft indigo and lavender with a last narrow band of apricot-and-rose glow low above the roofs, and the main light is warm and golden: lamplight inside the pavilion from a lamp just above the top edge of the picture, the glowing paper windows and open door of the teahouse across the canal, and the small lamps of the boats with their long reflections on the water. Faces and hands are warmly and clearly lit; shadows are warm brown or soft violet, never grey or black. Palette: tea brown, warm honey wood, apricot yellow, rice-paper cream, glowing lamp gold, with small accents of celadon / jade green, a little vermilion red and soft indigo in the sky. Cozy, nostalgic, gentle. NOT photorealistic, NOT a 3D render, no hard cel-shaded shadows, no glossy anime look. Absolutely no text, letters, numbers, calligraphy, seal characters, signature, watermark or frame anywhere in the image.
```

#### E3-21：画画姑娘走路（照 1 号；衣服扣子照图改成四颗）

```
Only her pose and expression change: she is strolling in from the bridge without any hurry, enjoying the view, caught in the middle of one short, easy step: the front foot is set down in front of her, the heel of the back foot is just lifting off the ground. Her back is straight. The hand at the left side of the picture holds the strap in front of her chest; her other arm swings a little, with the hand open and empty. The drawing board stays flat against her back and does not swing. She looks ahead and slightly upward to the right with quiet delight and a warm smile. Full body, the same three-quarter view as the reference, facing and walking toward the right side of the picture, both feet fully visible. No motion lines.

Use the first attached reference image as the character model. Draw exactly the same character: the same quiet, friendly young woman of about twenty-two with the same soft oval face, smooth skin and calm brown eyes, the same black-brown hair gathered into one loose, round bun high at the back of her head with the same ochre-yellow pencil pushed through it and a few short loose strands beside her face, the same plain dusty-mauve woollen coat to just above the knees with four large cloth-covered buttons, the same cream-white rolled collar, the same straight charcoal-grey trousers and the same dark-brown leather lace-up shoes; the same colors, line style, height and proportions. No hat, no beret. The pencil in her hair always stays where it is. The second reference image is another character from the same game and is for art style only. She carries her drawing board exactly as in the first reference image: the same thin rectangular board of pale honey-colored wood with two small brass clips and thin cream paper edges, upright and flat against her back, standing out behind her at the left side of the picture by exactly as much as in the reference, held by the same wide linen strap running diagonally across her chest. Nothing is drawn or written on it. She holds no pencil and no paper in her hands.

OBJECT RULES: a single isolated subject, centered, with about 10% empty margin on every side; nothing cut off by the edges. A clean, closed dark tea-brown outline around the whole silhouette so it can be cut out cleanly. No cast shadow, no ground, no table surface, no steam or smoke. Background: transparent if possible; otherwise a perfectly flat solid magenta #FF00FF, with no gradient, no texture and no vignette.

STYLE: warm Chinese picture-book illustration in soft watercolor. Gentle watercolor washes with soft pigment blooms and a visible fine rice-paper grain. Thin, even outlines in dark tea-brown (#4A2E1C), never pure black. Lighting: warm golden afternoon sunlight coming from the upper left; shadows are warm brown, never grey or black. Palette: tea brown, warm honey wood, apricot yellow, rice-paper cream, with small accents of celadon / jade green and a little vermilion red. Cozy, nostalgic, gentle. NOT photorealistic, NOT a 3D render, no hard cel-shaded shadows, no glossy anime look. Absolutely no text, letters, numbers, calligraphy, seal characters, signature, watermark or frame anywhere in the image.
```

#### E3-22：画画姑娘站着开心

```
Only her pose and expression change: she is happily touched by something lovely. Her eyes are closed in gentle, happy crescents, she laughs softly with her mouth open, and her cheeks are rosy. Both hands are brought together in front of her upper chest, one laid over the other, close to her body and just in front of the strap, with relaxed shoulders. She stands with her feet a small distance apart, both flat on the ground, her back straight. Exactly two hands, each with a thumb and four fingers. Full body, standing, the same three-quarter view as the reference, both feet fully visible.

Use the first attached reference image as the character model. Draw exactly the same character: the same quiet, friendly young woman of about twenty-two with the same soft oval face, smooth skin and calm brown eyes, the same black-brown hair gathered into one loose, round bun high at the back of her head with the same ochre-yellow pencil pushed through it and a few short loose strands beside her face, the same plain dusty-mauve woollen coat to just above the knees with four large cloth-covered buttons, the same cream-white rolled collar, the same straight charcoal-grey trousers and the same dark-brown leather lace-up shoes; the same colors, line style, height and proportions. No hat, no beret. The pencil in her hair always stays where it is. The second reference image is another character from the same game and is for art style only. She carries her drawing board exactly as in the first reference image: the same thin rectangular board of pale honey-colored wood with two small brass clips and thin cream paper edges, upright and flat against her back, standing out behind her at the left side of the picture by exactly as much as in the reference, held by the same wide linen strap running diagonally across her chest. Nothing is drawn or written on it. She holds no pencil and no paper in her hands.

OBJECT RULES: a single isolated subject, centered, with about 10% empty margin on every side; nothing cut off by the edges. A clean, closed dark tea-brown outline around the whole silhouette so it can be cut out cleanly. No cast shadow, no ground, no table surface, no steam or smoke. Background: transparent if possible; otherwise a perfectly flat solid magenta #FF00FF, with no gradient, no texture and no vignette.

STYLE: warm Chinese picture-book illustration in soft watercolor. Gentle watercolor washes with soft pigment blooms and a visible fine rice-paper grain. Thin, even outlines in dark tea-brown (#4A2E1C), never pure black. Lighting: warm golden afternoon sunlight coming from the upper left; shadows are warm brown, never grey or black. Palette: tea brown, warm honey wood, apricot yellow, rice-paper cream, with small accents of celadon / jade green and a little vermilion red. Cozy, nostalgic, gentle. NOT photorealistic, NOT a 3D render, no hard cel-shaded shadows, no glossy anime look. Absolutely no text, letters, numbers, calligraphy, seal characters, signature, watermark or frame anywhere in the image.
```

#### E3-23：画画姑娘站着不耐烦

```
Only her pose and expression change: she has waited for a while and is a little worried that the lovely light will be gone before she can draw. Her eyebrows are raised and drawn together a little, her lips are pushed forward in a very small pout, and she looks toward the right as if checking whether a seat is free. The hand at the left side of the picture holds the strap in front of her chest; her other hand rests loosely on her hip. She stands upright with a little more weight on one leg, both feet flat on the ground. Restless but gentle, not angry. Full body, standing, the same three-quarter view as the reference, both feet fully visible. No motion lines, no sweat drops, no symbols.

Use the first attached reference image as the character model. Draw exactly the same character: the same quiet, friendly young woman of about twenty-two with the same soft oval face, smooth skin and calm brown eyes, the same black-brown hair gathered into one loose, round bun high at the back of her head with the same ochre-yellow pencil pushed through it and a few short loose strands beside her face, the same plain dusty-mauve woollen coat to just above the knees with four large cloth-covered buttons, the same cream-white rolled collar, the same straight charcoal-grey trousers and the same dark-brown leather lace-up shoes; the same colors, line style, height and proportions. No hat, no beret. The pencil in her hair always stays where it is. The second reference image is another character from the same game and is for art style only. She carries her drawing board exactly as in the first reference image: the same thin rectangular board of pale honey-colored wood with two small brass clips and thin cream paper edges, upright and flat against her back, standing out behind her at the left side of the picture by exactly as much as in the reference, held by the same wide linen strap running diagonally across her chest. Nothing is drawn or written on it. She holds no pencil and no paper in her hands.

OBJECT RULES: a single isolated subject, centered, with about 10% empty margin on every side; nothing cut off by the edges. A clean, closed dark tea-brown outline around the whole silhouette so it can be cut out cleanly. No cast shadow, no ground, no table surface, no steam or smoke. Background: transparent if possible; otherwise a perfectly flat solid magenta #FF00FF, with no gradient, no texture and no vignette.

STYLE: warm Chinese picture-book illustration in soft watercolor. Gentle watercolor washes with soft pigment blooms and a visible fine rice-paper grain. Thin, even outlines in dark tea-brown (#4A2E1C), never pure black. Lighting: warm golden afternoon sunlight coming from the upper left; shadows are warm brown, never grey or black. Palette: tea brown, warm honey wood, apricot yellow, rice-paper cream, with small accents of celadon / jade green and a little vermilion red. Cozy, nostalgic, gentle. NOT photorealistic, NOT a 3D render, no hard cel-shaded shadows, no glossy anime look. Absolutely no text, letters, numbers, calligraphy, seal characters, signature, watermark or frame anywhere in the image.
```

#### E3-24：画画姑娘失望地走

```
Only her pose and expression change: she cannot wait any longer and is leaving, disappointed. Her head is lowered a little, her eyebrows are tilted, and her mouth is a small, sad frown. She is taking a small, slow step toward the right side of the picture: the front foot is on the ground, the heel of the back foot is just lifting. Both hands hold the strap in front of her chest. Clearly disappointed but gentle, not furious, no tears. Full body, the same three-quarter view as the reference, both feet fully visible. No motion lines, no symbols.

Use the first attached reference image as the character model. Draw exactly the same character: the same quiet, friendly young woman of about twenty-two with the same soft oval face, smooth skin and calm brown eyes, the same black-brown hair gathered into one loose, round bun high at the back of her head with the same ochre-yellow pencil pushed through it and a few short loose strands beside her face, the same plain dusty-mauve woollen coat to just above the knees with four large cloth-covered buttons, the same cream-white rolled collar, the same straight charcoal-grey trousers and the same dark-brown leather lace-up shoes; the same colors, line style, height and proportions. No hat, no beret. The pencil in her hair always stays where it is. The second reference image is another character from the same game and is for art style only. She carries her drawing board exactly as in the first reference image: the same thin rectangular board of pale honey-colored wood with two small brass clips and thin cream paper edges, upright and flat against her back, standing out behind her at the left side of the picture by exactly as much as in the reference, held by the same wide linen strap running diagonally across her chest. Nothing is drawn or written on it. She holds no pencil and no paper in her hands.

OBJECT RULES: a single isolated subject, centered, with about 10% empty margin on every side; nothing cut off by the edges. A clean, closed dark tea-brown outline around the whole silhouette so it can be cut out cleanly. No cast shadow, no ground, no table surface, no steam or smoke. Background: transparent if possible; otherwise a perfectly flat solid magenta #FF00FF, with no gradient, no texture and no vignette.

STYLE: warm Chinese picture-book illustration in soft watercolor. Gentle watercolor washes with soft pigment blooms and a visible fine rice-paper grain. Thin, even outlines in dark tea-brown (#4A2E1C), never pure black. Lighting: warm golden afternoon sunlight coming from the upper left; shadows are warm brown, never grey or black. Palette: tea brown, warm honey wood, apricot yellow, rice-paper cream, with small accents of celadon / jade green and a little vermilion red. Cozy, nostalgic, gentle. NOT photorealistic, NOT a 3D render, no hard cel-shaded shadows, no glossy anime look. Absolutely no text, letters, numbers, calligraphy, seal characters, signature, watermark or frame anywhere in the image.
```

#### E3-25：画画姑娘坐着画画，一排三个

```
Draw her three times side by side in one row, as a pose sheet. In all three drawings she sits on the same small, low, round wooden stool shown in the last reference image, at exactly the same size and in exactly the same place on the stool: sitting upright and comfortably, facing the viewer with a slight three-quarter turn toward the right side of the picture, her knees close together, both feet flat on the ground side by side, as if sitting at a low tea table that faces the viewer (do not draw the table).
THE DRAWING BOARD: it is turned so that its long side is horizontal, and it is about as wide as her shoulders. Its lower edge rests on her thighs, close to her body. From there the board slopes up and forward, away from her and toward the viewer, as if its back were leaning on the edge of the table in front of her. The paper is on the side that faces her, so we look at the plain wooden back of the board, with the thin cream edge of the paper and the two small brass clips along its top edge. The top edge reaches only up to the middle of her chest: her collar, her shoulders and her whole face stay completely free. It is clearly a wooden drawing board with visible wood grain; it does not look like a book, a tray or a computer. Its strap is folded away behind it and cannot be seen. Nothing is drawn or written on the side we see.
HER HANDS: the hand at the right side of the picture holds the board steady at its upper right corner, with the four fingers folded over the top edge toward us. The other hand, at the left side of the picture, holds a second ochre-yellow pencil in the normal way for drawing. Exactly two hands.
Her hips, legs, feet, the stool, the drawing board and the hand that holds the board are identical in all three drawings, and her head is at the same height in all three; only her face, the turn of her head and the hand with the pencil change.
Left: absorbed in her drawing while she waits. Her eyes look down at the paper, but they are still open and clearly visible, and her head is bent only very slightly; a soft, contented smile. The pencil hand is drawing on the upper left part of the paper: the hand and most of the pencil are clearly visible just above the top edge of the board, with the tip of the pencil pointing down behind the edge.
Middle: she has stopped drawing and looks up toward the right, as if checking on the counter. Her eyebrows are raised and drawn together a little, and her lips are pushed forward in a very small pout. The pencil hand is lifted, and the blunt end of the pencil rests lightly against her chin. A little impatient, not angry.
Right: delighted because her treats have arrived. Her eyes are closed in gentle, happy crescents, she laughs softly with her mouth open, and her cheeks are extra rosy. The pencil hand is lifted to the height of her shoulder at the left side of the picture, close to her body, the pencil held loosely between her fingers.
In all three drawings the pencil hand is clearly above the top edge of the board. No motion lines, no symbols.

Use the first attached reference image as the character model. Draw exactly the same character: the same quiet, friendly young woman of about twenty-two with the same soft oval face, smooth skin and calm brown eyes, the same black-brown hair gathered into one loose, round bun high at the back of her head with the same ochre-yellow pencil pushed through it and a few short loose strands beside her face, the same plain dusty-mauve woollen coat to just above the knees with four large cloth-covered buttons, the same cream-white rolled collar, the same straight charcoal-grey trousers and the same dark-brown leather lace-up shoes; the same colors, line style, height and proportions. No hat, no beret. The pencil in her hair always stays where it is. The second reference image is another character from the same game and is for art style only. This time the drawing board is NOT on her back and there is no strap across her chest: she has taken the board off and is using it, as described above. It is the same thin rectangular board of pale honey-colored wood with two small brass clips and thin cream paper edges as in the first reference image. The last attached reference image is the stool she sits on.

SHEET RULES: exactly three separate figures of the same character in one row, evenly spaced, at exactly the same size, with about 8% empty margin on every side and clear empty space between them; nothing cut off by the edges; each figure, together with its stool, has its own clean, closed dark tea-brown outline. No cast shadow, no ground, no floor, no table, no steam or smoke. Background: transparent if possible; otherwise a perfectly flat solid magenta #FF00FF, with no gradient, no texture and no vignette.

STYLE: warm Chinese picture-book illustration in soft watercolor. Gentle watercolor washes with soft pigment blooms and a visible fine rice-paper grain. Thin, even outlines in dark tea-brown (#4A2E1C), never pure black. Lighting: warm golden afternoon sunlight coming from the upper left; shadows are warm brown, never grey or black. Palette: tea brown, warm honey wood, apricot yellow, rice-paper cream, with small accents of celadon / jade green and a little vermilion red. Cozy, nostalgic, gentle. NOT photorealistic, NOT a 3D render, no hard cel-shaded shadows, no glossy anime look. Absolutely no text, letters, numbers, calligraphy, seal characters, signature, watermark or frame anywhere in the image.
```

### 22.5　Fumi 试玩以后重画的三样（2026-12-25）

> 真正发出去的整段英文。为什么重画、挑了哪张，见 ART_LOG.md 的「卡 E3 重画」。

#### E3-60：过桥看茶亭，从河上看（重画，v5～v7）

参考图：`art_ref/e3-60_layout_side.png`（只管东西摆在哪里）、两个人的标准像、茶亭的正式图、画风

```
Early on a cool late-autumn morning in a Jiangnan water town. We look across the canal, from a little above the water, at an old stone bridge on the left and, on the other bank, at the old open tea pavilion it leads to.

LAYOUT GUIDE: the first attached image is a rough block model of this scene, built to scale. Follow its composition and its perspective exactly: where every thing stands, how large it is, how the bridge crosses the water and where it comes down, and what is in front of what. The green block figure is Xiaoman and the brown block figure is her grandmother. It is only a guide for the places and sizes: do not copy its flat colors, its hard straight lines, its plain blocks or its faceless figures; paint each block as the real thing described below.

THE BRIDGE is low and wide, a gently arched old bridge of pale stone with a low, solid stone parapet on each side. It comes in from the lower left corner of the picture, crosses the canal and comes down onto the street in front of the pavilion at about 48% of the picture width. Its arch, with the water flowing through it, can be seen from the side.

THE WAY FROM THE BRIDGE TO THE PAVILION must be plain to see at one glance. The bridge spans the canal from one bank to the other. At its far end its stone floor slopes gently down and joins the wide, level, dry, stone-paved street directly: the floor of the bridge simply becomes the street. Between the end of the bridge and the street there is no water, no gap, no edge and no wall. From there the street runs on to the right, straight past the front steps of the pavilion. The two low stone parapets of the bridge end at the street in square stone posts; from the post on the pavilion's side the stone balustrade of the street runs on unbroken along the edge of the embankment to the right edge of the picture. The grey-green canal lies only below: it flows underneath the bridge and along the foot of the embankment. No water can be seen beyond the end of the bridge; there stand only the street, a willow with thin yellow autumn leaves and low white-walled houses with dark tiled roofs. No other bridge, no boats.

THE TWO WOMEN have just walked over the top of the bridge and have stopped for a moment to look. Both stand on the floor of the bridge behind the nearer parapet, which hides them from the thighs down; from the thighs up they are clearly visible. Xiaoman is on the left, at about 10-20% of the picture width, her hands folded loosely on top of the parapet; she smiles openly, bright-eyed and curious. Her grandmother is beside her on the right, at about 23-32% of the picture width; one hand rests on the parapet, the other is held out toward the pavilion at the height of her chest, palm up, an easy, inviting gesture, not a pointing finger; her smile is warm and a little proud. There is a clear gap between them. Both are seen in three-quarter view, facing right, so that both eyes and the whole face of each can be seen. Both hold their heads upright with level chins and look straight ahead along the bridge at the pavilion, a little downward, never up at the sky.

THE TWO WOMEN ARE EXACTLY THE SAME HEIGHT. They stand side by side on the same level part of the bridge floor, at the same distance from us. The tops of their hair are level, their eyes are on one horizontal line and their shoulders are on one horizontal line. The grandmother is a grown woman, not a child: she is not shorter, not lower, not farther away and not drawn smaller; her head is exactly as large as Xiaoman's.

THE PAVILION is old but tidy, and has not been opened yet: no lamp is lit, the blinds are rolled up, nothing hangs under the front beam, and a few yellow willow leaves lie on its steps. Just inside the front stand three small square wooden tea tables in a row, one between each pair of posts. THE STOOLS, exactly the same small round wooden stool every time, with a flat round seat and four short round legs: on each table exactly one stool has been put away upside-down, with its flat round seat lying flat on the table top and its four legs pointing straight up into the air; on the floor beside each table exactly two more of the same round stools stand the right way up on their four legs, one at the left and one at the right of the table, clearly separate from the table's own legs. Every table has four straight legs. There are no benches, no chairs, no square stools and no loose pieces of wood anywhere. Behind the tables is the long wooden counter with the round copper kettle on its small clay stove, and at the right a tea shelf with four round clay jars and stacks of white bowls. Two or three broad, shallow stone steps lead up from the street to the floor of the pavilion.

REFERENCES: The second attached image shows Xiaoman, the young keeper of the teahouse: a cheerful girl with soft, wavy dark-brown hair and loose strands around her round face, one loose braid over her shoulder tied with a small vermilion-red cord and tassel, big warm brown eyes and rosy cheeks; a celadon-green Chinese jacket with a standing collar, cloth frog buttons and sleeves pushed up to show cream cuffs, a long tea-brown work apron with a front pocket, loose oatmeal-cream trousers gathered at the ankles, black cloth shoes. Her face is round, smooth and fresh, with a small, simple, gently curved mouth and no lines anywhere on it. The third attached image shows Xiaoman's grandmother: fluffy, softly waved snow-white hair gathered up, with a small dark wooden comb on one side; no glasses; kind brown eyes and rosy cheeks, with only the few light laugh lines of the reference image and no more; a chestnut-brown Chinese jacket with a standing collar, a golden cloud pattern, cream trim and frog buttons; a pale jade bangle on her wrist; a long charcoal-grey skirt and black cloth shoes. Draw both of them exactly as in those images, with the same faces, hair, clothes, colors and proportions of about 3 heads tall, but with empty hands: no cloth and no teapot. The fourth attached image shows a picture of the same place on another evening: across the canal, on its right side, stands the very same tea pavilion. Match its building: its square honey-brown posts, dark grey tiled roof with gently raised corners, rolled straw-colored blinds, wooden counter, copper kettle, tea shelf and low stone base. Do not copy its stools and benches, its evening light, its lanterns, its framing or its two people. The fifth attached image shows the inside of the same pavilion on this very morning: match its small round stools with four legs, its square tables, its counter, kettle, jars and bowls, and its soft morning light. Do not copy its framing or its people. Take the art style from the reference images too: the same soft watercolor washes, the same visible rice-paper grain and the same thin dark tea-brown outlines, so that the picture looks as if the same hand painted it.

It is late autumn and the osmanthus season is over: no blossoms anywhere. Thin white mist lies only low on the water and between the far houses; the bridge, both women and the pavilion are clear and easy to see.

SCENE RULES: one finished, full-bleed story illustration for a game: a wide landscape picture exactly twice as wide as it is tall (2:1), opaque, painted edge to edge, with no border or frame. The bottom 30% of the picture will be covered by a dialogue box, so every face, every hand and every important object must be in the upper 70%; the bottom 30% holds only calm, simple ground, floor, table front or water. Keep the outer 10% on the left and right and the top right corner free of anything important. Each character described appears exactly once, and nobody else is anywhere in the picture. Everything stands on something real: feet rest flat on level paving, on a stair tread or on the pavilion floor, and nothing floats. There are no narrow paths or ledges along the water, no steps leading down into the water and no gap in the balustrade. Do not add decorations that are not described: no strings of lanterns, no cloth valance under the eave, no flower pots or vases, no bench by the water, no birdcage, no gramophone, no quilted covers, no bamboo steamers. Paper windows glow softly and are not glass. There is no writing of any kind anywhere: no couplets, banners or labels, and no characters or symbols on boards, lanterns, jars, bells, paper or boats.

STYLE: warm Chinese picture-book illustration in soft watercolor. Gentle watercolor washes with soft pigment blooms and a visible fine rice-paper grain. Thin, even outlines in dark tea-brown (#4A2E1C), never pure black. Lighting: a clear, cool early morning in late autumn, just after sunrise: pale golden sunlight comes in low from the upper left, the sky is a soft cream-white fading into very pale blue, and thin white mist lies low on the water and between the far houses; shadows are light, warm brown, never grey or black. Palette: tea brown, warm honey wood, apricot yellow, rice-paper cream and pearly mist white, with small accents of celadon / jade green and a little vermilion red. Cozy, nostalgic, gentle. NOT photorealistic, NOT a 3D render, no hard cel-shaded shadows, no glossy anime look. Absolutely no text, letters, numbers, calligraphy, seal characters, signature, watermark or frame anywhere in the image.
```

#### E3-60：过桥看茶亭，站在桥面上看（重画，v8～v10）

参考图：`art_ref/e3-60_layout_deck.png`，别的同上

```
Early on a cool late-autumn morning in a Jiangnan water town. We stand on an old stone bridge just behind two women and look along the bridge, over to the other bank, at the old open tea pavilion the bridge leads to.

LAYOUT GUIDE: the first attached image is a rough block model of this scene, built to scale. Follow its composition and its perspective exactly: where every thing stands, how large it is, how the bridge crosses the water and where it comes down, and what is in front of what. The green block figure is Xiaoman and the brown block figure is her grandmother. It is only a guide for the places and sizes: do not copy its flat colors, its hard straight lines, its plain blocks or its faceless figures; paint each block as the real thing described below.

THE BRIDGE is low and wide, a gently arched old bridge of pale stone. Its floor of large, smooth, pale paving slabs, seen from above, begins at the whole bottom edge of the picture and runs away from us between its two low, solid stone parapets, becoming narrower with the distance and sloping gently down, until it reaches the street on the other bank, just to the left of the pavilion, at about 40-48% of the picture width. There are no steps on it.

THE WAY FROM THE BRIDGE TO THE PAVILION must be plain to see at one glance. The bridge spans the canal from one bank to the other. At its far end its stone floor slopes gently down and joins the wide, level, dry, stone-paved street directly: the floor of the bridge simply becomes the street. Between the end of the bridge and the street there is no water, no gap, no edge and no wall. From there the street runs on to the right, straight past the front steps of the pavilion. The two low stone parapets of the bridge end at the street in square stone posts; from the post on the pavilion's side the stone balustrade of the street runs on unbroken along the edge of the embankment to the right edge of the picture. The grey-green canal lies only below: it flows underneath the bridge and along the foot of the embankment. No water can be seen beyond the end of the bridge; there stand only the street, a willow with thin yellow autumn leaves and low white-walled houses with dark tiled roofs. No other bridge, no boats.

THE TWO WOMEN have stopped side by side on the left half of the bridge floor, both feet flat on the paving. Xiaoman is on the left, at about 16-28% of the picture width, her two hands loosely together in front of her apron; she smiles openly, bright-eyed and curious. Her grandmother is beside her on the right, at about 35-46% of the picture width; one arm hangs relaxed at her side, the other hand is held out toward the pavilion at the height of her chest, palm up, an easy, inviting gesture, not a pointing finger; her smile is warm and a little proud. There is a clear gap between them, and through this gap and to the right of the grandmother the floor of the bridge can be followed with the eye all the way down to the street. Both are seen in three-quarter view, facing right, so that both eyes and the whole face of each can be seen. Both hold their heads upright with level chins and look straight ahead along the bridge at the pavilion, a little downward, never up at the sky.

THE TWO WOMEN ARE EXACTLY THE SAME HEIGHT. They stand side by side on the same level part of the bridge floor, at the same distance from us. The tops of their hair are level, their eyes are on one horizontal line and their shoulders are on one horizontal line. The grandmother is a grown woman, not a child: she is not shorter, not lower, not farther away and not drawn smaller; her head is exactly as large as Xiaoman's.

THE PAVILION is old but tidy, and has not been opened yet: no lamp is lit, the blinds are rolled up, nothing hangs under the front beam, and a few yellow willow leaves lie on its steps. Just inside the front stand three small square wooden tea tables in a row, one between each pair of posts. THE STOOLS, exactly the same small round wooden stool every time, with a flat round seat and four short round legs: on each table exactly one stool has been put away upside-down, with its flat round seat lying flat on the table top and its four legs pointing straight up into the air; on the floor beside each table exactly two more of the same round stools stand the right way up on their four legs, one at the left and one at the right of the table, clearly separate from the table's own legs. Every table has four straight legs. There are no benches, no chairs, no square stools and no loose pieces of wood anywhere. Behind the tables is the long wooden counter with the round copper kettle on its small clay stove, and at the right a tea shelf with four round clay jars and stacks of white bowls. Two or three broad, shallow stone steps lead up from the street to the floor of the pavilion.

REFERENCES: The second attached image shows Xiaoman, the young keeper of the teahouse: a cheerful girl with soft, wavy dark-brown hair and loose strands around her round face, one loose braid over her shoulder tied with a small vermilion-red cord and tassel, big warm brown eyes and rosy cheeks; a celadon-green Chinese jacket with a standing collar, cloth frog buttons and sleeves pushed up to show cream cuffs, a long tea-brown work apron with a front pocket, loose oatmeal-cream trousers gathered at the ankles, black cloth shoes. Her face is round, smooth and fresh, with a small, simple, gently curved mouth and no lines anywhere on it. The third attached image shows Xiaoman's grandmother: fluffy, softly waved snow-white hair gathered up, with a small dark wooden comb on one side; no glasses; kind brown eyes and rosy cheeks, with only the few light laugh lines of the reference image and no more; a chestnut-brown Chinese jacket with a standing collar, a golden cloud pattern, cream trim and frog buttons; a pale jade bangle on her wrist; a long charcoal-grey skirt and black cloth shoes. Draw both of them exactly as in those images, with the same faces, hair, clothes, colors and proportions of about 3 heads tall, but with empty hands: no cloth and no teapot. The fourth attached image shows a picture of the same place on another evening: across the canal, on its right side, stands the very same tea pavilion. Match its building: its square honey-brown posts, dark grey tiled roof with gently raised corners, rolled straw-colored blinds, wooden counter, copper kettle, tea shelf and low stone base. Do not copy its stools and benches, its evening light, its lanterns, its framing or its two people. The fifth attached image shows the inside of the same pavilion on this very morning: match its small round stools with four legs, its square tables, its counter, kettle, jars and bowls, and its soft morning light. Do not copy its framing or its people. Take the art style from the reference images too: the same soft watercolor washes, the same visible rice-paper grain and the same thin dark tea-brown outlines, so that the picture looks as if the same hand painted it.

It is late autumn and the osmanthus season is over: no blossoms anywhere. Thin white mist lies only low on the water and between the far houses; the bridge, both women and the pavilion are clear and easy to see.

SCENE RULES: one finished, full-bleed story illustration for a game: a wide landscape picture exactly twice as wide as it is tall (2:1), opaque, painted edge to edge, with no border or frame. The bottom 30% of the picture will be covered by a dialogue box, so every face, every hand and every important object must be in the upper 70%; the bottom 30% holds only calm, simple ground, floor, table front or water. Keep the outer 10% on the left and right and the top right corner free of anything important. Each character described appears exactly once, and nobody else is anywhere in the picture. Everything stands on something real: feet rest flat on level paving, on a stair tread or on the pavilion floor, and nothing floats. There are no narrow paths or ledges along the water, no steps leading down into the water and no gap in the balustrade. Do not add decorations that are not described: no strings of lanterns, no cloth valance under the eave, no flower pots or vases, no bench by the water, no birdcage, no gramophone, no quilted covers, no bamboo steamers. Paper windows glow softly and are not glass. There is no writing of any kind anywhere: no couplets, banners or labels, and no characters or symbols on boards, lanterns, jars, bells, paper or boats.

STYLE: warm Chinese picture-book illustration in soft watercolor. Gentle watercolor washes with soft pigment blooms and a visible fine rice-paper grain. Thin, even outlines in dark tea-brown (#4A2E1C), never pure black. Lighting: a clear, cool early morning in late autumn, just after sunrise: pale golden sunlight comes in low from the upper left, the sky is a soft cream-white fading into very pale blue, and thin white mist lies low on the water and between the far houses; shadows are light, warm brown, never grey or black. Palette: tea brown, warm honey wood, apricot yellow, rice-paper cream and pearly mist white, with small accents of celadon / jade green and a little vermilion red. Cozy, nostalgic, gentle. NOT photorealistic, NOT a 3D render, no hard cel-shaded shadows, no glossy anime look. Absolutely no text, letters, numbers, calligraphy, seal characters, signature, watermark or frame anywhere in the image.
```

#### E3-60：只把两个人的头放平（改 v8 得 v11、v12；改 v5 得 v13）

参考图：只带要改的那一张

```
Edit the attached picture. It is a finished picture-book illustration. Keep everything exactly as it is, in the same place and at the same size: the framing, the stone bridge, the canal and its reflections, the mist, the tea pavilion with its roof, posts, tables, stools, kettle and shelves, the stone railing along the street, the houses, the trees, the sky, the clothes, arms, hands and bodies of the two women, all colors, the light and the paper grain. Change only what is described here:

THE DIRECTION IN WHICH THE TWO WOMEN LOOK. In the picture their chins are raised and their faces are tilted back, as if they were watching something in the sky. They are really looking across at the tea pavilion, straight at its tables and its kettle, which are level with their eyes. Turn each of the two heads a little forward and down, so that the chin is level and close above the collar and the face is upright. Their eyes look straight ahead to the right, level, at the inside of the pavilion under the roof: the brown irises sit toward the right in the eyes and in the middle of their height. No face points upward any more and no throat can be seen. The young woman keeps her open, delighted smile and her large round eyes; the grandmother keeps her soft, contented smile and her warm, open eyes, with the same few fine wrinkles as now and not one more. Their faces, hair, braid and comb stay the same in every other way: the same people, the same size, the same colors. The two heads stay at the same height as each other.

Do not add any people, objects or writing. Everything else stays unchanged.
```

#### E3-60：只补茶亭里的竹帘、壶嘴（改 v13 得 `e3-60g_pavilion_v1`、`_v2`）

参考图：`art_inbox/e3-60_story_bridge_v13.png`、`art_inbox/e3-60_story_bridge_v3.png`（只看竹帘）

```
Edit the first attached picture. It is a finished picture-book illustration. Keep everything exactly as it is, in the same place and at the same size: the framing, the two women, the stone bridge, the canal, the railing, the street, the houses, the trees, the sky, and the tea pavilion itself with its roof, its posts, its stone base, its three tables, the six stools standing on the floor, the shelves with jars and bowls, all colors, the light and the paper grain. Change only these three things, all of them inside the tea pavilion:

1. THE BAMBOO BLINDS. Under the front beam of the pavilion, high up between the four front posts, hang three rolled-up bamboo blinds, one in each of the three openings, exactly like the three blinds in the second attached picture: a thick horizontal roll of thin, straw-yellow bamboo slats, tied with two thin cords, the round spiral end of the roll visible at its right side. Each roll is fastened directly below the front beam, straight and level, a little narrower than its opening, so that it ends just before the posts on both sides, and it is only about as high as the front beam itself. The kettle, the shelves, the jars and the bowls below stay completely visible.

2. THE THREE STOOLS THAT LIE UPSIDE DOWN ON THE TABLES. There is exactly one on each table, in the same place and at the same size as now. All three are the same: a round wooden seat lying flat, upside down, on the table top, with exactly four short, round legs of equal length pointing straight up, two at the front and two a little behind them, spread evenly around the seat, and one thin wooden ring joining the four legs at half height. All four legs are clearly visible and separate. There is no fifth stick in the middle.

3. THE COPPER KETTLE. It keeps its place, size and color on its small stove and its round handle over the top; it now has one short, curved spout on its right side and nothing on its left side.

Do not add any other objects, people or writing. Everything else stays unchanged. The second attached picture is only there to show what the blinds look like; do not copy anything else from it.
```

#### E3-60：只改桥洞右边的水线（改 v13 得 `e3-60h_arch_v1`、`_v2`）

参考图：只带要改的那一张

```
Edit the attached picture. It is a finished picture-book illustration. Keep everything exactly as it is, in the same place and at the same size: the framing, the two women, the bridge with its parapet and its arch, the canal, the railing, the street, the tea pavilion, the houses, the trees, the sky, all colors, the light and the paper grain. Change only what is described here:

THE STONE SUPPORT AT THE RIGHT END OF THE BRIDGE ARCH, WHERE IT STANDS IN THE WATER. At the moment the inner side wall of the arch and the block at its front corner end at two different heights, so that the water line has a step in it. Make it one single, simple block of masonry: the inner side wall of the arch is one flat stone wall that runs straight back under the bridge from the front corner. It meets the water in one single straight line that starts at the front corner and rises only gently as it goes back into the shade under the arch, without any step or notch. The outer front face of the block meets the water in a line that continues from the same front corner to the right, up to the embankment wall. The stones of the inner wall are in the shade under the arch, with calm, continuous horizontal joints. Below, the water shows a soft, dark reflection of the block.

Do not add any people, objects or writing. Everything else stays unchanged.
```

#### E3-60：把茶亭放大了，只改三只倒扣的凳子（得 `e3-60i_stools_v1`～`_v3`）

参考图：`art_ref/e3_prompts/e3-60i_crop.png`（`e3-60g_pavilion_v2` 的 1130,205～1650,465，放大到 1774×887）

```
Edit the attached picture. It is an enlarged detail of a finished picture-book illustration: an open wooden tea pavilion with three tables. Keep everything exactly as it is, in the same place and at the same size: the framing, the roof edge, the beam, the posts, the three rolled bamboo blinds, the kettle on its stove, the shelves with jars and bowls, the walls, the three tables, the six stools standing on the floor, the stone base and steps, all colors, the line style, the light and the soft paper grain. Change only the three small stools that lie upside down on top of the three tables.

Redraw these three stools. There is exactly one on each table, in the same place as now and about the same width and height as now. All three look the same, and each is simply one of the floor stools turned upside down: the round wooden seat lies flat on the table top, and exactly four round wooden legs of equal thickness and equal length stand straight up from it, spreading very slightly outwards. Two legs stand at the front, near the left and the right edge of the seat; the other two stand behind them, a little closer together, so that from left to right one sees: front leg, back leg, back leg, front leg, with clear gaps between all four. At half height the four legs are joined by thin horizontal wooden rungs, one between the two front legs and one between the two back legs. There is nothing else between the legs: no short stick in the middle, no fifth leg. Through the gaps one sees the wall behind.

Do not add any other objects, people or writing. Everything else stays unchanged.
```

#### E3-66：只把三个人的头放平（改 v2 得 v3、v4）

参考图：只带要改的那一张

```
Edit the attached picture. It is a finished picture-book illustration. Keep everything exactly as it is, in the same place and at the same size: the framing, the river, every boat and its lamp, the reflections, the teahouse with its open door and two red lanterns, the houses, the trees, the bridge, the sky, the stone balustrade, the street, the clothes, arms, hands, bodies and feet of the three people, the bowl, all colors, the light and the paper grain. Change only what is described here:

THE DIRECTION IN WHICH THE THREE PEOPLE LOOK. In the picture their chins are raised and their faces are tilted back, as if they were watching something in the sky. They are really watching the boats on the river. Turn each of the three heads a little forward and down, so that the chin is level and close above the collar and the face is upright. Their eyes look out over the stone rail to the right, across the water and slightly downward, at the boats with the small lamps: the brown irises sit toward the right and a little low in the eyes, and the upper eyelids are lowered a little. No face points upward any more and no throat can be seen. The old man with the bamboo hat looks at the boats too; his hat follows his head and sits level, and his whole face stays visible under the brim. The girl keeps her open, delighted smile, the grandmother and the old man keep their soft, contented smiles. Their faces, hair, comb, beard and hat stay the same in every other way: the same people, the same size, the same colors.

Do not add any people, objects or writing. Everything else stays unchanged.

STYLE: warm Chinese picture-book illustration in soft watercolor. Gentle watercolor washes with soft pigment blooms and a visible fine rice-paper grain. Thin, even outlines in dark tea-brown (#4A2E1C), never pure black. Lighting: a calm, clear night in late autumn, never pitch dark: the sky is soft indigo and lavender with a last narrow band of apricot-and-rose glow low above the roofs, and the main light is warm and golden: lamplight inside the pavilion from a lamp just above the top edge of the picture, the glowing paper windows and open door of the teahouse across the canal, and the small lamps of the boats with their long reflections on the water. Faces and hands are warmly and clearly lit; shadows are warm brown or soft violet, never grey or black. Palette: tea brown, warm honey wood, apricot yellow, rice-paper cream, glowing lamp gold, with small accents of celadon / jade green, a little vermilion red and soft indigo in the sky. Cozy, nostalgic, gentle. NOT photorealistic, NOT a 3D render, no hard cel-shaded shadows, no glossy anime look. Absolutely no text, letters, numbers, calligraphy, seal characters, signature, watermark or frame anywhere in the image.
```

#### E3-66：满河的船灯，重画（v5～v7）

参考图：v2 和三个人的标准像

```
The last picture of the chapter: a calm, clear night in late autumn beside the canal of a Jiangnan water town. The market is over, and all the small boats are coming home with their lamps lit. Three people stand at the stone balustrade on the near street and watch them.

THE THREE PEOPLE stand close together like family on the level paving of the street, right behind one another along the stone balustrade, in the left half of the picture; the rail reaches to about their waists. All three are seen in three-quarter view, facing right, so that both eyes and the whole face of each can be seen. They are all about the same height; a small clear gap separates their heads. Their heads are at about 28-50% of the picture height.

THEY ARE LOOKING DOWN AT THE RIVER, not at the sky. The nearest boat glides past just below them, and all three look at it over the rail: heads upright, chins level or a little lowered toward the collar, faces turned toward the water, irises toward the lower right of the eyes, upper eyelids slightly lowered. No chin is raised, no face points upward and no throat can be seen.

Farthest left, at about 14-26% of the picture width, stands the old boatman in his bamboo hat. In one hand he holds his ochre-brown pottery bowl in front of his belt; his other arm is stretched out over the rail toward the boats at the height of his chest, with an open hand, as if he were saying "look, they are all coming home". He smiles into his beard. His dark-grey belt is plain: there is no bell and no cord on it. In the middle, at about 29-39%, stands Xiaoman, leaning forward a little with both forearms resting on the stone rail, smiling openly, her eyes wide and shining with the light of the lamps. On the right of the group, at about 42-53%, stands the grandmother, upright, one hand on the stone rail, the other on Xiaoman's back, with a soft, happy smile; she carries nothing.

THE RIVER fills the middle of the picture: nine or ten small canopied boats drift in from the right, well spaced out, all with their bows pointing left, each with one small round warm lamp hanging at the front of its bamboo canopy and a tiny faceless rower in a bamboo hat at the stern. The nearest boat is the largest, at about 60-80% of the picture width and 52-64% of the picture height; the farther ones become smaller. Each lamp throws one long, golden, softly rippling reflection straight down on the dark water. No boat is tied up and none carries a flag. On the opposite bank, at about 58-80% of the picture width and 14-34% of the picture height, stands the Qingfeng teahouse, clearly the brightest house: low, white-walled, with a dark tiled roof, its double door wide open with warm light pouring out, one plain round red lantern on each side of the door and a completely blank wooden board above it. The other houses have only a few softly glowing paper windows. At the far right an arched stone bridge crosses the canal. The sky is soft indigo with a few faint stars. The feeling is peaceful, warm and full of promise. The bottom 30% is only level stone paving in warm lamplight and the foot of the balustrade.

REFERENCES: The first attached image shows Xiaoman, the young keeper of the teahouse: a cheerful girl with soft, wavy dark-brown hair and loose strands around her round face, one loose braid over her shoulder tied with a small vermilion-red cord and tassel, big warm brown eyes and rosy cheeks; a celadon-green Chinese jacket with a standing collar, cloth frog buttons and sleeves pushed up to show cream cuffs, a long tea-brown work apron with a front pocket, loose oatmeal-cream trousers gathered at the ankles, black cloth shoes. Her face is round, smooth and fresh, with a small, simple, gently curved mouth and no lines anywhere on it. The second attached image shows Xiaoman's grandmother: fluffy, softly waved snow-white hair gathered up, with a small dark wooden comb on one side; no glasses; kind brown eyes and rosy cheeks, with only the few light laugh lines of the reference image and no more; a chestnut-brown Chinese jacket with a standing collar, a golden cloud pattern, cream trim and frog buttons; a pale jade bangle on her wrist; a long charcoal-grey skirt and black cloth shoes. The third attached image shows the old river boatman: a full, soft, rounded snow-white beard and moustache, thick drooping white eyebrows, a tanned face with only the light wrinkles of the reference image; a cone-shaped woven bamboo hat tipped slightly back so that his whole face and both eyes are clearly visible; a thick, plain dark navy-blue padded jacket with frog buttons, a dark-grey cloth belt around the waist, loose charcoal-grey trousers and black padded cloth shoes. He keeps his bamboo hat on. Draw all three of them exactly as in those images, with the same faces, hair, clothes, colors and proportions of about 3 heads tall; do not copy the raised chins and the upward glance of the reference images, and leave out the cloth, the teapot and the bell. The fourth attached image is another picture of the same place and the same night: match its river, boats, lamps, reflections, houses, teahouse, trees, bridge, balustrade, colors and light, but not its three people and not the way they look upward. Take the art style from the reference images too: the same soft watercolor washes, the same visible rice-paper grain and the same thin dark tea-brown outlines, so that the picture looks as if the same hand painted it.

SCENE RULES: one finished, full-bleed story illustration for a game: a wide landscape picture exactly twice as wide as it is tall (2:1), opaque, painted edge to edge, with no border or frame. The bottom 30% of the picture will be covered by a dialogue box, so every face, every hand and every important object must be in the upper 70%; the bottom 30% holds only calm, simple ground, floor, table front or water. Keep the outer 10% on the left and right and the top right corner free of anything important. Each character described appears exactly once; the only other people are tiny, faceless rowers on the distant boats. Everything stands on something real: feet rest flat on level paving, on a stair tread or on the pavilion floor, and nothing floats. There are no narrow paths or ledges along the water, no steps leading down into the water and no gap in the balustrade other than the small boat landing at the far left shown in the layout reference. Do not add decorations that are not described: no strings of lanterns, no cloth valance under the eave, no flower pots or vases, no bench by the water, no birdcage, no gramophone, no quilted covers, no bamboo steamers. Paper windows glow softly and are not glass. There is no writing of any kind anywhere: no couplets, banners or labels, and no characters or symbols on boards, lanterns, jars, bells, paper or boats.

STYLE: warm Chinese picture-book illustration in soft watercolor. Gentle watercolor washes with soft pigment blooms and a visible fine rice-paper grain. Thin, even outlines in dark tea-brown (#4A2E1C), never pure black. Lighting: a calm, clear night in late autumn, never pitch dark: the sky is soft indigo and lavender with a last narrow band of apricot-and-rose glow low above the roofs, and the main light is warm and golden: lamplight inside the pavilion from a lamp just above the top edge of the picture, the glowing paper windows and open door of the teahouse across the canal, and the small lamps of the boats with their long reflections on the water. Faces and hands are warmly and clearly lit; shadows are warm brown or soft violet, never grey or black. Palette: tea brown, warm honey wood, apricot yellow, rice-paper cream, glowing lamp gold, with small accents of celadon / jade green, a little vermilion red and soft indigo in the sky. Cozy, nostalgic, gentle. NOT photorealistic, NOT a 3D render, no hard cel-shaded shadows, no glossy anime look. Absolutely no text, letters, numbers, calligraphy, seal characters, signature, watermark or frame anywhere in the image.
```

#### E3-25：坐着、抬眼看风景（单张，2 张）

参考图：`art_ref/e3-25_body_wait.png`、`art_ref/painter_wait.png`

```
The first attached picture shows a young woman who sits on a small round stool and draws. The second attached picture is the official picture of the same young woman, standing. In the first picture her head came out wrong: her face is too narrow, too flat and too small-eyed, and she looks like somebody else. Draw the first picture again with the right head.

HER HEAD must be the head of the second picture, as if it had been lifted from there and set on the sitting body: the same broad, soft, round-cheeked face with the same small rounded chin, the same outline of cheek and jaw, the same distance between the eyes, the same large, round, warm brown eyes with the same dark upper lashes and white highlights, the same thin arched eyebrows, the same tiny nose, the same rosy blush, the same visible ear, the same thick, softly waved dark-brown hair with its warm golden light at the left, the same loose strands beside the face, the same big round bun high at the back of the head with the same ochre-yellow pencil pushed through it from left to right. The same three-quarter view, turned to the right. The head has the same size compared with the shoulders as in the second picture: it is large, as in all pictures of this character, wider than her shoulders.

HER EXPRESSION: exactly the calm, friendly, slightly dreamy face of the second picture, with the same small closed smile. Both eyes are open and look ahead to the right: she is looking at the view she is drawing, while her pencil stays on the paper.

EVERYTHING BELOW THE CHIN stays exactly as in the first picture, in the same place and at the same size: the cream-white rolled collar, the dusty-mauve woollen coat, both arms, both hands and how they hold the pencil and the board, the wooden drawing board with its two brass clips resting on her lap, the dark trousers, the knees close together, the brown lace-up shoes flat on the ground, and the small round wooden stool with its four legs. Exactly two hands. There is no board on her back and no strap across her chest. Nothing is drawn or written on the board.

OBJECT RULES: a single isolated subject, centered, with about 8% empty margin on every side; nothing cut off by the edges. A clean, closed dark tea-brown outline around the whole silhouette, the stool included, so it can be cut out cleanly. No cast shadow, no ground, no floor, no table, no steam or smoke. Background: transparent if possible; otherwise a perfectly flat solid magenta #FF00FF, with no gradient, no texture and no vignette.

STYLE: warm Chinese picture-book illustration in soft watercolor. Gentle watercolor washes with soft pigment blooms and a visible fine rice-paper grain. Thin, even outlines in dark tea-brown (#4A2E1C), never pure black. Lighting: warm golden afternoon sunlight coming from the upper left; shadows are warm brown, never grey or black. Palette: tea brown, warm honey wood, apricot yellow, rice-paper cream, with small accents of celadon / jade green and a little vermilion red. Cozy, nostalgic, gentle. NOT photorealistic, NOT a 3D render, no hard cel-shaded shadows, no glossy anime look. Absolutely no text, letters, numbers, calligraphy, seal characters, signature, watermark or frame anywhere in the image.
```

#### E3-25：坐着、看着纸（单张，2 张）

参考图：同上

```
The first attached picture shows a young woman who sits on a small round stool and draws. The second attached picture is the official picture of the same young woman, standing. In the first picture her head came out wrong: her face is too narrow, too flat and too small-eyed, and she looks like somebody else. Draw the first picture again with the right head.

HER HEAD must be the head of the second picture, as if it had been lifted from there and set on the sitting body: the same broad, soft, round-cheeked face with the same small rounded chin, the same outline of cheek and jaw, the same distance between the eyes, the same large, round, warm brown eyes with the same dark upper lashes and white highlights, the same thin arched eyebrows, the same tiny nose, the same rosy blush, the same visible ear, the same thick, softly waved dark-brown hair with its warm golden light at the left, the same loose strands beside the face, the same big round bun high at the back of the head with the same ochre-yellow pencil pushed through it from left to right. The same three-quarter view, turned to the right. The head has the same size compared with the shoulders as in the second picture: it is large, as in all pictures of this character, wider than her shoulders.

HER EXPRESSION: the calm, friendly face of the second picture with the same small closed smile, absorbed in her drawing. Her head is bent forward only a little, and her eyes look down to the right at the paper on the board. The eyes stay large and open: the large brown irises are clearly visible below slightly lowered upper eyelids. The shape of the face does not change.

EVERYTHING BELOW THE CHIN stays exactly as in the first picture, in the same place and at the same size: the cream-white rolled collar, the dusty-mauve woollen coat, both arms, both hands and how they hold the pencil and the board, the wooden drawing board with its two brass clips resting on her lap, the dark trousers, the knees close together, the brown lace-up shoes flat on the ground, and the small round wooden stool with its four legs. Exactly two hands. There is no board on her back and no strap across her chest. Nothing is drawn or written on the board.

OBJECT RULES: a single isolated subject, centered, with about 8% empty margin on every side; nothing cut off by the edges. A clean, closed dark tea-brown outline around the whole silhouette, the stool included, so it can be cut out cleanly. No cast shadow, no ground, no floor, no table, no steam or smoke. Background: transparent if possible; otherwise a perfectly flat solid magenta #FF00FF, with no gradient, no texture and no vignette.

STYLE: warm Chinese picture-book illustration in soft watercolor. Gentle watercolor washes with soft pigment blooms and a visible fine rice-paper grain. Thin, even outlines in dark tea-brown (#4A2E1C), never pure black. Lighting: warm golden afternoon sunlight coming from the upper left; shadows are warm brown, never grey or black. Palette: tea brown, warm honey wood, apricot yellow, rice-paper cream, with small accents of celadon / jade green and a little vermilion red. Cozy, nostalgic, gentle. NOT photorealistic, NOT a 3D render, no hard cel-shaded shadows, no glossy anime look. Absolutely no text, letters, numbers, calligraphy, seal characters, signature, watermark or frame anywhere in the image.
```

#### E3-25：坐着、等久了（单张，2 张）

参考图：`art_ref/e3-25_body_impatient.png`、`art_inbox/e3-23_painter_impatient_v1.png`

```
The first attached picture shows a young woman who sits on a small round stool and draws. The second attached picture is the official picture of the same young woman, standing. In the first picture her head came out wrong: her face is too narrow, too flat and too small-eyed, and she looks like somebody else. Draw the first picture again with the right head.

HER HEAD must be the head of the second picture, as if it had been lifted from there and set on the sitting body: the same broad, soft, round-cheeked face with the same small rounded chin, the same outline of cheek and jaw, the same distance between the eyes, the same large, round, warm brown eyes with the same dark upper lashes and white highlights, the same thin arched eyebrows, the same tiny nose, the same rosy blush, the same visible ear, the same thick, softly waved dark-brown hair with its warm golden light at the left, the same loose strands beside the face, the same big round bun high at the back of the head with the same ochre-yellow pencil pushed through it from left to right. The same three-quarter view, turned to the right. The head has the same size compared with the shoulders as in the second picture: it is large, as in all pictures of this character, wider than her shoulders.

HER EXPRESSION: exactly the face of the second picture, where she has waited a little too long: the same raised eyebrows drawn together a little, the same large eyes glancing to the right, the same very small pout. A little impatient, not angry.

EVERYTHING BELOW THE CHIN stays exactly as in the first picture, in the same place and at the same size: the cream-white rolled collar, the dusty-mauve woollen coat, both arms, both hands and how they hold the pencil and the board, the wooden drawing board with its two brass clips resting on her lap, the dark trousers, the knees close together, the brown lace-up shoes flat on the ground, and the small round wooden stool with its four legs. Exactly two hands. There is no board on her back and no strap across her chest. Nothing is drawn or written on the board.

OBJECT RULES: a single isolated subject, centered, with about 8% empty margin on every side; nothing cut off by the edges. A clean, closed dark tea-brown outline around the whole silhouette, the stool included, so it can be cut out cleanly. No cast shadow, no ground, no floor, no table, no steam or smoke. Background: transparent if possible; otherwise a perfectly flat solid magenta #FF00FF, with no gradient, no texture and no vignette.

STYLE: warm Chinese picture-book illustration in soft watercolor. Gentle watercolor washes with soft pigment blooms and a visible fine rice-paper grain. Thin, even outlines in dark tea-brown (#4A2E1C), never pure black. Lighting: warm golden afternoon sunlight coming from the upper left; shadows are warm brown, never grey or black. Palette: tea brown, warm honey wood, apricot yellow, rice-paper cream, with small accents of celadon / jade green and a little vermilion red. Cozy, nostalgic, gentle. NOT photorealistic, NOT a 3D render, no hard cel-shaded shadows, no glossy anime look. Absolutely no text, letters, numbers, calligraphy, seal characters, signature, watermark or frame anywhere in the image.
```

#### E3-25：坐着、开心（单张，2 张）

参考图：`art_ref/e3-25_body_happy.png`、`art_inbox/e3-22_painter_happy_v1.png`

```
The first attached picture shows a young woman who sits on a small round stool and draws. The second attached picture is the official picture of the same young woman, standing. In the first picture her head came out wrong: her face is too narrow, too flat and too small-eyed, and she looks like somebody else. Draw the first picture again with the right head.

HER HEAD must be the head of the second picture, as if it had been lifted from there and set on the sitting body: the same broad, soft, round-cheeked face with the same small rounded chin, the same outline of cheek and jaw, the same distance between the eyes, the same large, round, warm brown eyes with the same dark upper lashes and white highlights, the same thin arched eyebrows, the same tiny nose, the same rosy blush, the same visible ear, the same thick, softly waved dark-brown hair with its warm golden light at the left, the same loose strands beside the face, the same big round bun high at the back of the head with the same ochre-yellow pencil pushed through it from left to right. The same three-quarter view, turned to the right. The head has the same size compared with the shoulders as in the second picture: it is large, as in all pictures of this character, wider than her shoulders.

HER EXPRESSION: exactly the laughing face of the second picture: the same happy, closed, curved eyes with their lashes, the same open, laughing mouth, the same extra-rosy cheeks.

EVERYTHING BELOW THE CHIN stays exactly as in the first picture, in the same place and at the same size: the cream-white rolled collar, the dusty-mauve woollen coat, both arms, both hands and how they hold the pencil and the board, the wooden drawing board with its two brass clips resting on her lap, the dark trousers, the knees close together, the brown lace-up shoes flat on the ground, and the small round wooden stool with its four legs. Exactly two hands. There is no board on her back and no strap across her chest. Nothing is drawn or written on the board.

OBJECT RULES: a single isolated subject, centered, with about 8% empty margin on every side; nothing cut off by the edges. A clean, closed dark tea-brown outline around the whole silhouette, the stool included, so it can be cut out cleanly. No cast shadow, no ground, no floor, no table, no steam or smoke. Background: transparent if possible; otherwise a perfectly flat solid magenta #FF00FF, with no gradient, no texture and no vignette.

STYLE: warm Chinese picture-book illustration in soft watercolor. Gentle watercolor washes with soft pigment blooms and a visible fine rice-paper grain. Thin, even outlines in dark tea-brown (#4A2E1C), never pure black. Lighting: warm golden afternoon sunlight coming from the upper left; shadows are warm brown, never grey or black. Palette: tea brown, warm honey wood, apricot yellow, rice-paper cream, with small accents of celadon / jade green and a little vermilion red. Cozy, nostalgic, gentle. NOT photorealistic, NOT a 3D render, no hard cel-shaded shadows, no glossy anime look. Absolutely no text, letters, numbers, calligraphy, seal characters, signature, watermark or frame anywhere in the image.
```

#### E3-25：一排三个，整个重画（v6、v7）

参考图：三张站着的、小圆凳

```
Draw her three times side by side in one row, as a pose sheet. In all three drawings she sits on the same small, low, round wooden stool shown in the last reference image, at exactly the same size and in exactly the same place on the stool: sitting upright and comfortably, facing the viewer with a slight three-quarter turn toward the right side of the picture, her knees close together, both feet flat on the ground side by side, as if sitting at a low tea table that faces the viewer (do not draw the table).
THE DRAWING BOARD: it is turned so that its long side is horizontal, and it is about as wide as her shoulders. Its lower edge rests on her thighs, close to her body. From there the board slopes up and forward, away from her and toward the viewer, as if its back were leaning on the edge of the table in front of her. The paper is on the side that faces her, so we look at the plain wooden back of the board, with the thin cream edge of the paper and the two small brass clips along its top edge. The top edge reaches only up to the middle of her chest: her collar, her shoulders and her whole face stay completely free. It is clearly a wooden drawing board with visible wood grain; it does not look like a book, a tray or a computer. Its strap is folded away behind it and cannot be seen. Nothing is drawn or written on the side we see.
HER HANDS: the hand at the right side of the picture holds the board steady at its upper right corner, with the four fingers folded over the top edge toward us. The other hand, at the left side of the picture, holds a second ochre-yellow pencil in the normal way for drawing. Exactly two hands.
Her hips, legs, feet, the stool, the drawing board and the hand that holds the board are identical in all three drawings, and her head is at the same height in all three; only her face, the turn of her head and the hand with the pencil change.
Left: absorbed in her drawing while she waits. Her eyes look down at the paper, but they are still open and clearly visible, and her head is bent only very slightly; a soft, contented smile. The pencil hand is drawing on the upper left part of the paper: the hand and most of the pencil are clearly visible just above the top edge of the board, with the tip of the pencil pointing down behind the edge.
Middle: she has stopped drawing and looks up toward the right, as if checking on the counter. Her eyebrows are raised and drawn together a little, and her lips are pushed forward in a very small pout. The pencil hand is lifted, and the blunt end of the pencil rests lightly against her chin. A little impatient, not angry.
Right: delighted because her treats have arrived. Her eyes are closed in gentle, happy crescents, she laughs softly with her mouth open, and her cheeks are extra rosy. The pencil hand is lifted to the height of her shoulder at the left side of the picture, close to her body, the pencil held loosely between her fingers.
In all three drawings the pencil hand is clearly above the top edge of the board. No motion lines, no symbols.

THE FACE IS THE MOST IMPORTANT THING IN THIS PICTURE. The first three attached images are the official pictures of this character: calm, a little impatient, and laughing. Her head in this sheet must be the same head as there: the same broad, soft, round-cheeked face with a small rounded chin, the same large, round, warm brown eyes with dark upper lashes and white highlights, the same thin eyebrows, tiny nose and rosy blush, the same thick hair with the big bun and the pencil, the same three-quarter view to the right, and the same large size compared with her shoulders. The left figure has the calm face of the first image, the middle figure the impatient face of the second image, the right figure the laughing face of the third image. Do not make the face narrower, flatter or older and do not make the eyes smaller.

Use the first attached reference image as the character model. Draw exactly the same character: the same quiet, friendly young woman of about twenty-two with the same soft, round-cheeked face, smooth skin and calm brown eyes, the same black-brown hair gathered into one loose, round bun high at the back of her head with the same ochre-yellow pencil pushed through it and a few short loose strands beside her face, the same plain dusty-mauve woollen coat to just above the knees with four large cloth-covered buttons, the same cream-white rolled collar, the same straight charcoal-grey trousers and the same dark-brown leather lace-up shoes; the same colors, line style, height and proportions. No hat, no beret. The pencil in her hair always stays where it is. This time the drawing board is NOT on her back and there is no strap across her chest: she has taken the board off and is using it, as described above. It is the same thin rectangular board of pale honey-colored wood with two small brass clips and thin cream paper edges as in the first reference image. The last attached reference image is the stool she sits on.

SHEET RULES: exactly three separate figures of the same character in one row, evenly spaced, at exactly the same size, with about 8% empty margin on every side and clear empty space between them; nothing cut off by the edges; each figure, together with its stool, has its own clean, closed dark tea-brown outline. No cast shadow, no ground, no floor, no table, no steam or smoke. Background: transparent if possible; otherwise a perfectly flat solid magenta #FF00FF, with no gradient, no texture and no vignette.

STYLE: warm Chinese picture-book illustration in soft watercolor. Gentle watercolor washes with soft pigment blooms and a visible fine rice-paper grain. Thin, even outlines in dark tea-brown (#4A2E1C), never pure black. Lighting: warm golden afternoon sunlight coming from the upper left; shadows are warm brown, never grey or black. Palette: tea brown, warm honey wood, apricot yellow, rice-paper cream, with small accents of celadon / jade green and a little vermilion red. Cozy, nostalgic, gentle. NOT photorealistic, NOT a 3D render, no hard cel-shaded shadows, no glossy anime look. Absolutely no text, letters, numbers, calligraphy, seal characters, signature, watermark or frame anywhere in the image.
```
