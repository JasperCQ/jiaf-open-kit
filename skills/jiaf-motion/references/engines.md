# 方案 A：引擎无关协议（Engines）

`jiaf-motion` 将**视觉世界、空间运镜、定量物理、个人审美库与质量体检**彻底抽离于具体渲染引擎之外。无论你从零写原生 HTML，还是在既有 Remotion / HyperFrames 工程中开发，规则与验收标准完全一致。

---

## 1. 默认零依赖引擎（HTML / CSS / SVG / Canvas / Three.js / GSAP）

当项目没有指定特定框架时，默认采用单页自包含 HTML（可配合外部本地静态资源与图片/SVG），由本 Skill 自带的 `scripts/motion-render.mjs` 驱动本地 Chrome 确定性逐帧渲染，**零 npm 依赖**。

### 核心时间协议：`window.__seek(t)`

为了让渲染器与体检器能够确定性地跳到任意秒数 `t`（单位：秒，浮点数，`0 <= t <= duration`），场景页面**必须遵守以下 3 条协议**：

1. **暴露同步时间推进入口**：
   ```js
   window.__seek = function (t) {
     // 根据绝对时间 t（秒）确定性更新 DOM / SVG / Canvas / Three.js / GSAP 状态
     // 禁止依赖 Date.now()、performance.now() 或自由奔跑的 requestAnimationFrame 决定画面位置
   };
   ```
   - 若页面使用 GSAP 全局时间轴且未自定义 `window.__seek`，`motion-render.mjs` 与 `motion-audit.mjs` 会自动回退调用 `gsap.globalTimeline.pause(t)`（同时尝试暂停/定位原生 CSS Web Animations：`document.getAnimations().forEach(a => { a.pause(); a.currentTime = t * 1000; })`）。
   - **强烈建议始终显式实现 `window.__seek(t)`**，保证跨浏览器与 Canvas/WebGL 场景 100% 确定性复现。
2. **可选导出元数据**：
   ```js
   window.__MOTION_META__ = {
     duration: 6,       // 秒
     fps: 30,           // 帧率
     width: 1920,
     height: 1080,
     joints: [0.2, 1.8, 3.6, 5.4] // 推荐抽帧检查的转场交界秒数
   };
   ```
3. **默认预览自播放兼容性**：
   - 人眼直接在浏览器双击打开 HTML 预览时，可以用 `requestAnimationFrame` 循环调用 `window.__seek((elapsed % duration))`；
   - 当检测到 `window.__MOTION_HEADLESS__ === true`（由 `motion-render.mjs` / `motion-audit.mjs` 自动注入）时，停止自由 `rAF` 循环，完全交由外部精确步进 `window.__seek(t)`，避免渲染撕裂或帧漂移。

### 确定性渲染命令示例

```bash
# 1) 方向未定时：只出静帧 PNG 用于 3 方向风格关键帧拍板
node <jiaf-motion>/scripts/motion-render.mjs scene.html --still 0.5,2.4,4.8 --out ./stills

# 2) 标准 1080p 30fps MP4 渲染 + Frame 0 封面帧烘焙（取 1.2s 画面烘焙为第 0 帧）
node <jiaf-motion>/scripts/motion-render.mjs scene.html --fps 30 --duration 6 --size 1920x1080 --poster-time 1.2 --out ./out/scene.mp4

# 3) 输出带透明通道的叠加层素材（供剪映 / DaVinci / Screen Studio 叠加口播）
node <jiaf-motion>/scripts/motion-render.mjs scene.html --fps 30 --duration 6 --alpha prores --out ./out/overlay.mov
node <jiaf-motion>/scripts/motion-render.mjs scene.html --fps 30 --duration 6 --alpha webm   --out ./out/overlay.webm
```

---

## 2. 无缝接入 Remotion 项目

如果目标仓库已经是 Remotion（`remotion.config.*` / `@remotion/cli`），**不要改写为原生 HTML**，直接沿用 Remotion 渲染管线并映射以下契约：

- **物理曲线映射**：将 `craft-physics.md` 的 10–12 帧入场、58% 落地减速（`Easing.bezier(0.16, 1, 0.3, 1)`）、37% 离场加速（`Easing.bezier(0.7, 0, 0.84, 0)`）与 `scale >= 0.86` 起步封装为项目内 helper，禁用默认弹性过冲乱晃的通用 `spring()`；
- **空间运镜映射**：外层使用单一 `<CameraRig>` 容器驱动全局 `translate3d` / `scale` / `rotate`，所有内容节点挂在空间坐标下，替代一幕一 `<Sequence>` 固定清屏弹字；
- **真实产品截图豁免**：真实产品截图/录屏外包容器加 `data-ui="captured"`；
- **质量体检接入**：
  - 渲染前可在 Remotion Studio URL 或静态预览页上用 `motion-audit.mjs` 跑 DOM 去 PPT 味门禁；
  - 渲染出 `output.mp4` 后，**必跑** `node <jiaf-motion>/scripts/motion-audit.mjs --video output.mp4 --fps 30 --duration <sec> --out ./audit` 做帧级死帧、结尾干晾与 Frame 0 非黑屏体检。

---

## 3. 无缝接入 HyperFrames / 其他 HTML 视频引擎

若项目采用 HyperFrames 或其他基于浏览器帧步进的视频工作流：

- 将 `MOTION-BRIEF.md` 作为场景设计与分镜的唯一输入契约；
- 保证时间轴暴露同步 seek 接口（或通过 `--video` 直接对导出的 MP4 运行 `motion-audit.mjs`）；
- 所有反 Page Chrome 红线（`C1–C7`、`D1`、`P1`、`T1`、`V1–V5`、`O1`）与连续帧联系表评审标准完全一致。
