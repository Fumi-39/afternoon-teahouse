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
