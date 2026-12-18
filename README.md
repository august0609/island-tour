# 浮岛漫游 · Island Tour

一个二次元（动画风）3D 小岛风景 App，面向 Android 16（API 36）。

![wide preview](docs/preview-wide.png)

- 小岛、红顶小屋、树、花、码头、云朵、烟囱炊烟
- 卡通分层着色（toon shading）+ 描边
- 水面平面反射、波纹、浅水渐变、岸边泡沫、太阳高光
- 实时阴影（缓存一次，节省性能）
- 拖动旋转 / 双指缩放 / 自动巡航 / 三个预设机位
- 内置自适应分辨率：帧率过低时自动降档

## 结构

```
web/                 three.js 场景源码（esbuild 打包成 app.js）
android/             原生 Android 外壳（WebView + 全屏沉浸）
.github/workflows/   推送后自动云端编译 APK 并发布 Release
scripts/smoke.mjs    在电脑 / 手机上做的几何体冒烟测试（不渲染）
```

## 怎么出安装包

把代码推送到 GitHub 的 `main` 分支（或手动点 Actions → Build APK → Run workflow）。
GitHub Actions 会自动：

1. 打包 web 场景（`npm ci && npm run build`）
2. 用 Android SDK 36 + Gradle 编译 debug APK
3. 上传到 Actions 产物，并自动发布到 **Releases**（直接下载 `IslandTour-v1.0.apk`）

## 本地预览场景（可选）

```bash
cd web
npm install
npm run build
# 用浏览器打开 android/app/src/main/assets/index.html
```

## 调整画面

- 配色、雾、相机机位：`web/src/main.js`
- 小岛地形、草地/沙滩/小路颜色：`web/src/terrain.js`
- 水面参数（深浅色、反射、泡沫）：`web/src/water.js`
- 小屋：`web/src/house.js`；树、石头、码头：`web/src/nature.js`
- 天空：`web/src/sky.js`；云：`web/src/clouds.js`
