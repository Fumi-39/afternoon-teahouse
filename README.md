# 午后茶馆

一款在 iPhone 上横着玩的国风茶馆经营小游戏：江南老街上，小满接手外婆的老茶馆，泡茶、蒸点心、招呼街坊。

- 在线玩：https://fumi-39.github.io/afternoon-teahouse/
- 没有广告、没有内购、不用注册。

## 开发

```
npm install
npm run dev      # 本地预览：http://localhost:5173/afternoon-teahouse/
npm run build    # 打包到 dist/，并生成离线脚本 dist/sw.js
npm run check:size   # 检查体积：首次能玩 ≤ 3MB，总共 ≤ 15MB
```

推送到 `main` 后，GitHub Actions 会自动构建并发布到 GitHub Pages。

工具见 `TOOLS.md`，素材来源见 `CREDITS.md`，更新记录见 `CHANGELOG.md`。
