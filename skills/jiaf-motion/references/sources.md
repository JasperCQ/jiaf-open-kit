# 开源灵感致谢与独立编写边界声明（Sources）

`jiaf-motion` 全部规范文档、风格契约卡与零依赖 Node.js 脚本均为**独立原创编写**，不复制、不打包任何第三方开源仓库源码，也不引入第三方 npm 运行时依赖。以下记录我们在设计方法论阶段研究与致敬的公开开源项目及其借鉴边界：

- **motionmaxxing**：启发了定量动效物理底座的核心思路——从大规模真实专业动效中提炼入场/退场帧数、落地减速与离场加速比例、位移主导（6:1）、动势硬切（96%）、禁用 `scale: 0`、反 Page Chrome（`C1–C7` / `D1` / `P1` / `T1` / `V1–V5` / `O1`）DOM 门禁，以及基于帧差检测静止死帧与结尾干晾的理念。`jiaf-motion` 的 `scripts/motion-audit.mjs` 仅用 Node.js 22+ 原生模块、Chrome CDP 与系统 FFmpeg 独立实现。
- **motion-showreel**：启发了「叙事用途（Formats）」与「视觉风格世界（Styles）」彻底解耦的架构，以及方向未定时先产出多方向风格关键帧供人眼直觉拍板的工作流。`jiaf-motion` 将其精简为 6 类用途 + 8 大视觉世界短契约卡（40–60 行按需加载）+ 1 页 `MOTION-BRIEF.md`。
- **HyperFrames**：启发了「参考视频拆解必须在切镜与动作起止处抽取连续帧（严禁隔秒盲抽）」的方法论，以及将 HTML 确定性时间轴与工程渲染分离的思路。`jiaf-motion` 通过方案 A 保持引擎无关，既提供默认零依赖 `window.__seek(t)` 管线，也无缝兼容 HyperFrames 与 Remotion 既有项目。
- **brag-slim**：启发了真实产品界面/素材优先、转场交界帧防双曝光叠字检查（联系表 `contact-sheet.png`）以及 Frame 0 封面帧烘焙（`--poster-time`）的工程实用主义实践。
- **herk-edit-kit**：启发了口播剪辑与包装的两条实战铁律——核心爆点**视觉领先听觉 0.2 秒（约 6 帧）**与**单幕一色原则**。
- **lemo-opuscar** 与 **claude-animation-skills**：启发了打破“纯前端科技风 UI 卡片”思维定式，广泛吸收手绘速写、纸艺拼贴、像素复古、定格手作、漫画波普、空间地图模拟与电影实证等真实内容创作者喜爱的多元视觉世界。

## `jiaf-motion` 的独立架构设计

1. **四层清晰解耦**：任务路由（`SKILL.md`）× 用途与风格空间（`formats.md` + `styles/`）× 客观定量物理底座（`craft-physics.md`）× 用户主观动效审美库（`~/.jiaf-motion/`）。
2. **空间运镜一等公民**：明确建立 4 种空间运镜语法（无限画布 / 2.5D 景深舞台 / 对象连续变形 / 3D 机位穿梭），从结构上根治口播插片退化为静态清屏 PPT 的顽疾。
3. **零 npm 依赖双脚本工程**：`_cdp.mjs`、`motion-render.mjs`（含 `--poster-time`、`--alpha`、`--still`）与 `motion-audit.mjs`（DOM 门禁 + 联系表 + FFmpeg 帧级视频体检）完全独立编写，开箱即跑、自带离线端到端自测夹具。
4. **用户主导的个人审美库与 Opt-In 每日投喂**：与姊妹 Skill `jiaf-ui` 保持一致的干净空模板初始化、4 步注入链路、候选偏好分层升级与默认关闭的每日 3 动效投喂规范。
