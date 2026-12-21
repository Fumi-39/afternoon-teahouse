# 午后茶馆

一款在 iPhone 上横着玩的国风茶馆经营小游戏：江南老街上，小满接手外婆的老茶馆，泡茶、蒸点心、招呼街坊。

- 在线玩：https://fumi-39.github.io/afternoon-teahouse/
- 没有广告、没有内购、不用注册。
- 画面是 AI 画的（OpenAI 的图像模型，由小克写提示词、挑选和加工），音乐是 AI 生成的（Suno），音效有代码合成的和 Kenney 的 CC0 音效。详细来源见 `CREDITS.md`。

## 开发

```
npm install
npm run dev      # 本地预览：http://localhost:5173/afternoon-teahouse/
npm run build    # 打包到 dist/，并生成离线脚本 dist/sw.js（调试开关 ?debug=1 能用）
npm run build:release   # 正式版打包：调试开关都关掉，线上用的就是它
npm run check:size   # 检查体积：首次能玩 ≤ 8MB，总共 ≤ 40MB
npm test         # 规则、存档、离线缓存等的单元测试
npm run e2e:install   # 第一次跑浏览器测试前：装 WebKit（约 66MB 下载，装在项目里的 .pw-browsers/）
npm run e2e      # 浏览器测试：WebKit 模拟 iPhone 15 Plus 横屏，从标题一路玩到结尾；最后留下正式版打包
```

推送到 `main` 后，GitHub Actions 会自动跑单元测试、正式版打包并发布到 GitHub Pages（浏览器测试只在电脑上跑）。

工具见 `TOOLS.md`，素材来源见 `CREDITS.md`，更新记录见 `CHANGELOG.md`。
