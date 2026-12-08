# Changelog

## 2026-12-08 — Ink preset 还原度四轮：注入生命周期 + 节奏校准

### Changed

- **Ink 场景结构再重写**：对照 `demo/v2glsl-fidelity/extraction.md` 的 v1 差距清单，把「圆形噪声团 + 平行窗帘柱」改为「一次注入—伞盖扩张—下沉—汇入底部」的循环叙事：
  - 中央墨团有显式下沉轨迹、横向伞盖、菜花底缘、内部纤维与孔洞
  - 左侧长期粗墨轨、中央 feeder column、右侧 sepia 分枝柱分离；柱体加粗糙边缘、束状内纹与低频游走
  - 残墨改为区域性 cloudWeb（低频云为主、纤维为辅，mask 限制分布），减少全屏毛线噪声
  - 底部 murk 保留团块、透光洞和蓝灰阴影；水体改冷蓝灰玻璃容器感
- **Ink 时间节奏校准**：`getShaderLoopTime` 仅对 Ink 使用 1/8 scene clock；默认 8s timeline 下播放 1 个无缝注入循环，16s timeline 更接近参考片段真实节奏。preview 与 PNG/JPG export 使用同一时间映射
- **同步** `public/shaders/ink-in-water.frag` 与 app 内嵌 Ink fragment 分支；补齐 ink 噪声函数的 octaves 重载，修复内嵌版编译失败
- **证据随仓落地**：`demo/v2glsl-fidelity/` 包含参考抽帧、v1 对照、v2 独立/app 最终帧、三方对照图、量化表、交互 preview 与 ux-gate 走查证据

### Known limitations

- 残墨 L<180 覆盖率仍高于参考（standalone 88–94%、app 84–90%，reference 61–80%）；本轮停在「长期脏水感」与「不过度糊灰」的折中点
- 参考视频是持续积累的单向沉降，shader 必须无缝循环；循环末尾回到较干净状态是本质限制，不假装等于真实 74s 积累
- app 内嵌 valueNoise 版与独立 `.frag` gradient/Shadertoy 风格版结构一致但不是像素一致；真实流体分叉与湍流细节只能风格化近似

### Verification

- `npx tsc --noEmit` 0 错误
- vitest `src/app`：683 passed / 4 failed；4 个失败均为本轮前既有基线失败（Settings section 命名契约 2 个、section-title fixture 1 个、control applicability fixture 1 个），Ink 相关 worklog contract 单测通过
- headless Chrome + SwiftShader：独立 `.frag` 与 app 内嵌版编译链接通过，最终批量截帧 `ready=true`、`shaderError=null`
- Yab 真浏览器打开 `demo/v2glsl-fidelity/ink-preview.html` 确认非黑屏，拖动 time 滑杆后画面与 label 更新；验证 tab 已关闭
- ux-gate：Cold flow 3 步与 normal/error 截图在 `demo/v2glsl-fidelity/ux/`；empty/loading/overflow 不适用原因记录在 `ux-walkthrough.json`

## 2026-11-13 — Ink preset 还原度三轮：密度层重组 + 双墨色

### Changed

- **`Ink` 场景分层再重组**：对照参考段（58–74s）并排迭代 7 版，修正二轮遗留的形态差距：
  - **墨柱改显式轨道法**：左侧粗黑主墨轨 + 墨团喂入柱 + sepia 细柱共用 `trailLane`（低频 fbm 游走 + 下沉加宽 + 束状内纹 + 宽蕾丝 margin），替代此前弱不可见的 dripColumns
  - **墨团改纤维质**：内部换高对比 ridged 丝缕（透光不再实心黑），黑芯只留墨柱喂入的顶部，低频 fbm+ridged 扰动双瓣剪影出菜花底缘；**新增 grow 生命周期门控**——循环开头几乎无墨团、中段盛放、尾段沉降
  - **发丝改稀疏挂丝**：6 根限定 y-range 的显式细轨道（替代碎点状 hairs）
  - **新增缠丝残留 cloudWeb**：fbm 零等值线缠丝网套软边界 mask，只长在墨团周围/左下残留区/上缘（全局等值线会糊成毛线球）
  - **新增 sepia 第二墨色**：右侧分枝墨柱独立密度通道与褐色 Beer 上色，还原参考片右侧明显的褐墨柱
  - 顶部墨池收窄为按泳道加权的挂边墨带（不再全宽黑幕）；帘幕/底积墨加左侧偏置
- **同步** `public/shaders/ink-in-water.frag` 与 app 内嵌版，结构一一对应
- **对比物料随仓落地**：`docs/video2glsl/`（compare-v3.mp4 16s 并排、comparison-grid-v3.png 三时点、comparison-still-v3.png）——此前 /tmp 产物会被系统清理
- **新增复刻手册** `docs/video2glsl/ink-fidelity.md`：管线步骤 + 「怎么提高还原度」对照清单 + 排过的坑

### Fixed

- 补齐 v2 worklog 条目缺失的必填字段（product-worklog 契约测试 5th failure → 回到 4 项基线既有失败）

### Verification

- `npx tsc --noEmit` 0 错误
- 独立 .frag 与 app 内嵌版均在 headless Chrome + SwiftShader 下编译渲染通过
- 循环首尾 mean diff 0.41/255 无缝
- vitest `src/app`：682 passed / 4 failed（均为基线既有失败）

## 2026-11-03 — Ink preset 还原度二轮返工

### Changed

- **`Ink` 场景结构整体重写**：对照参考段（58–74s 水墨扩散）逐帧并排迭代 6 轮，从「各向同性大理石纹」改为符合重力驱动的分层结构：
  - 新增**顶部墨池**：挂边墨带（左重右轻）+ 蕾丝溶解下缘 + 悬挂细齿，作为墨柱的供给源
  - **墨柱**改为束状结构：显式轨道下坠加宽 + 内部平行丝束纹理 + 蕾丝边缘 + 沿柱漂移的断裂缺口
  - **墨团**改为双瓣菜花轮廓（min 合并两个形体场）+ 轮廓环带内的须状 rim + 高频斑点 fringe + 内部 lace 镂空透光
  - **发丝须缕**改为各向异性 fbm 零等值线 + curlNoise 域扭曲 + 稀疏门控（替代原 ridged 全网状纹理）
  - 新增**帘幕弥散**：低频线性响应灰洗 + 垂直沉降条纹，不产生细胞边界
  - **水面**提亮 + 右上暖色 bokeh 高光点漂移；薄墨区域呈暖褐 sepia 调
  - Beer 吸收指数 3.2 → 4.2，墨芯达到参考的纯黑密度
- **同步更新** `public/shaders/ink-in-water.frag`（新增 curlNoise 原语）与 `shader-effects.ts` 内嵌 ink 效果，两侧结构保持一致

### Verification

- `npx tsc --noEmit` 0 错误。
- 离线 WebGL2 渲染：独立 .frag 与 app 内嵌版均编译通过、按相同分层渲染；128 帧循环图集首尾连续无跳变。
- 并排对比产出在 `/tmp/video2glsl/v2/`（compare.mp4 16s、comparison-still.png、grid.png、报告 report.md），结构/运动/色彩三维度对齐参考段。

## 2026-11-03 — Ink 程序化水墨 preset（22 → 23 种，video→GLSL 复刻）

### Added

- **`Ink` preset**：复刻 gokayfem「Video 2 GLSL」工作流 —— 把一段真实视频（Wikimedia Commons《Ink drops in water》，截取 58–74s 水墨扩散段）重建成单个自包含片元 shader，不采样任何纹理、纯数学、无缝循环：
  - 悬挂墨丝：4 条显式墨丝轨道，x 位置随 y 做 fbm 游走、随时间周期摆动，lane 0 为加粗主墨柱喂入墨团
  - 细絮丝缕：各向异性 ridged 噪声（x 向高频 → 垂直拉丝）+ domain warp + 高阈值雕刻
  - 团状扩散：低频形体场 + billow 羽化边缘 + 内部镂空 + 硬核心达到纯黑，随 sin(a) 呼吸胀缩
  - 底部沉淀 + 中层横向淡墨带 + 全局薄雾
  - 所有动画项均为 `a = (u_phase + u_time) * TAU` 的周期函数；噪声演化走 2D orbit 圆路径，天然无缝
- **自包含 shader 文件**：`public/shaders/ink-in-water.frag`（Shadertoy `mainImage` 约定，可直接粘贴运行；由 gokayfem/shader-skills 原语库 bundle 生成，16KB）
- **渲染管线**：`shader-gl.ts` 支持程序化 preset —— `ink` 效果在无 source 纹理时也照常渲染（`u_hasSource=0`），Image 模式未上传图片时不再黑屏
- **Amount / Scale 映射**：Amount 控制整体墨浓度，Scale 控制絮丝空间频率，Phase 偏移循环相位

### Verification

- `npx tsc --noEmit` 通过。
- 离线 WebGL2（chrome-headless-shell + SwiftShader）：app fragment shader 编译链接通过，effect 22 渲染 183600 lit / 13898 dark 像素非空。
- 独立 .frag 经 `glsl_tools.py check` lint 通过、同 harness 渲染 128 帧循环图集验证首尾无缝。
- 与参考片段并排对比视频：左实拍右 shader，同类视觉语言（亮水背景 + 悬挂墨丝 + 团状扩散）。
- vitest `src/app`：683 passed / 4 failed —— 失败项均为本仓既有失败（stash 基线同样 4 个），与本次改动无关。

## 2026-09-21 — Ascension 镀铬液态金属字 preset（21 → 22 种）

### Added

- **`Ascension` preset**：复刻 https://ascension.pegassi.be/ 专辑封面 hero 字效（Pegassi Ascension EP 封面即 WebGL 场景渲染）。单纹理 strip-space 实现：
  - 拱形排布：`su.y -= arch * (1 - cx²)` 抛物线抬升中段
  - 熔边波动：多频正弦扰动采样坐标，边缘呈液态熔化感
  - 镀铬填充：`pow(cos, 3.5)` 锐利明暗条纹 + 纵向亮度包络（顶亮底暗）+ 源色 30% 染色
  - 彩虹色散边缘：alpha 梯度方向驱动的虹彩描边
  - 外发光：四向 alpha 膨胀采样减去本体，淡蓝白 halo
  - 动画项全部为周期函数，时间轴循环无缝
- 参考站为整页 WebGL2 canvas（自研引擎 + 字形曲线纹理渲染）；封面字效本身是专辑美术资产，本实现提取其视觉语言（拱形 + 铬金属 + 虹彩边缘 + 熔边）转写为通用 shader。

### Verification

- `npx tsc --noEmit` 通过；聚焦测试 25 passed。
- Playwright 离屏 WebGL2：effect 21 编译链接通过，`ASCENSION` 文字渲染 238255 lit 像素，截图确认拱形铬字 + 虹彩边缘 + 外发光。

## 2026-09-21 — Space Type Generator 风格四效果（Cylinder/Flag/Coil/Stripes）

### Added

- **STG 复刻第一批**（preset 17 → 21 种），参考已下载的 spacetypegenerator.com 源码（p5.js），把其「逐字形 3D 摆放」转写为单纹理 strip-space UV 重映射：
  - `Cylinder`：文字环绕旋转圆柱 —— `θ = asin(x/R)` 前后两面投影、多环垂直堆叠（scale 控制环数）、逐环相位偏移、角向波浪起伏、背面镜像透显变暗
  - `Flag`：飘旗 —— 波幅向旗尾递增、水平前缩、褶皱明暗
  - `Coil`：侧视弹簧 —— 文字条带沿正弦轨迹盘绕、圆管明暗
  - `Stripes`：竖条百叶窗 —— 逐条 Y 向波浪 + 剪切 + 明暗交替
- **`u_band` uniform**：文字栅格化时回传字形带实际高度占比（宽度适配后实测），strip 效果据此精确裁剪文字条带；图片源恒为 1。

### Verification

- `npx tsc --noEmit` 通过；聚焦测试全过。
- Playwright 离屏 WebGL2：fragment shader 编译链接通过，effect 17–20 渲染像素量验证非空（cylinder 51332 / flag 34499 / coil 10787 / stripes 31911）。

## 2026-09-21 — Randomize / Copy params 按钮 + 3 个可读性新效果

### Added

- **Randomize 按钮**（sticky footer）：随机切换 preset 并生成 amount（0.15–0.9，保住文字可读区间）、scale、phase、speed（0.15–1.25）的新组合，一次 `controls.apply` 提交，画面立即更新且动画不中断。
- **Copy params 按钮**（sticky footer）：把当前配方 `{preset, amount, scale, phase, speed, text, typography}` 序列化为 JSON 写入剪贴板，可直接粘贴存档作为 preset；成功/失败均走 Toolcraft action feedback 提示。
- **3 个新 preset**（14 → 17 种），全部以源亮度/alpha 为遮罩、只强化轮廓与氛围而不破坏字形内部：
  - `Liquid`：fbm domain-warp 彩虹流体混色
  - `Aura`：Sobel 边缘检测驱动的彩色辉光
  - `Prism`：梯度方向驱动的棱镜边缘着色

### Changed

- 产品 `panelActions` 声明在专用 `actionGroup` section，runtime 将其与 Export PNG 合并为单一 footer 控件（target `actions.shader`）；export acceptance 行与 performance export 场景同步 retarget。

### Verification

- `npx tsc --noEmit` 通过；schema 解析确认 footer 合并为 `panelActions[shader.randomize, shader.copy-params, export.png]`。
- Playwright 离屏 WebGL2 编译验证：含 3 个新 effect 的 fragment shader 编译链接通过。
- app-schema / acceptance / performance-gates 聚焦测试全过；worklog 校验补齐上轮 entry 缺失字段后归零。
- **线上验证**：部署 <https://shader-forge-liidsgh6x-yi-ming-zhangs-projects.vercel.app> 后实测 — footer 三个按钮可见；点击 Randomize 后 preset（Flow→Chromatic）与四个参数全部更新且画布像素变化；Copy params 后剪贴板读出完整配方 JSON（preset/amount/scale/phase/speed/text/typography）；随机化后动画继续逐帧播放；无 JS 错误。

## 2025-09-19 — 连续动画 + 14 种 shader 模式 + 时间轴播放

### Added

- **Runtime timeline 驱动动画**：启用 `timelineModule({ mode: "playback", defaultDurationSeconds: 8 })`；预览渲染消费 `state.timeline`（`getToolcraftTimelineLoopProgress`），播放/暂停/拖拽 scrub/时长编辑全部由顶部 Timeline 面板控制；导出走同一时间轴取当前帧。
- **无缝前向循环**：shader 时间语义改为「周期数」—— `u_time = loopProgress × cycles`，`cycles = round(speed × duration)` 恒为整数，首帧与末帧严格缝合；时长编辑后仍无缝（`reproved-after-edit` 语义）。
- **Speed 控件**（`effect.speed`，0–2，默认 0.5 周/秒）：调节一个循环内的动画周期数；0 冻结画面。
- **preset 从 4 种扩到 14 种**：新增 Wave、Swirl、Kaleido、Chromatic、Pixelate、Dither、Posterize、Edge（Sobel 霓虹描边）、Chrome（梯度金属色带）、Grain（颗粒噪点）。
- 视口交互（拖拽/缩放）期间暂停动画渲染，松开恢复，不改变播放状态。
- 验收数据：animationIntent `timeline-playback` + 产品派生 loopDuration（8s）；timeline.playback runtime 覆盖行（pause-resume/scrub/duration/loop/rendered-frame + forward-only loop proof）；renderScaleCoverage states 增加 `playback`。
- Pipeline：`timeline-playback`/`timeline-scrub` 交互仅失效 shader-frame pass（kind 调整为 `composite`，符合高频交互不得失效昂贵 pass 的约束）。

### Verification

- `npx tsc --noEmit` 通过；`validateProductAcceptanceCoverage` 仅剩已知上游 "Settings" 缺陷；app-schema/acceptance/performance 聚焦测试全过。
- Playwright 离屏编译验证：14 种 effect 的 fragment shader 全部编译链接成功，逐 effect 渲染取样（Edge 对纯色源输出透明属预期）。
- **线上验证**：部署 <https://shader-forge-rku7o88yp-yi-ming-zhangs-projects.vercel.app>（alias <https://shader-forge.vercel.app>）后实测 — 画布默认逐帧动画（两帧截图不同）；顶部 "Pause playback" 暂停后帧完全一致（冻结）；恢复播放后帧继续变化；Effect 面板含 Speed 控件、Settings 含 Timeline 开关。

## 2025-09-19 — 修复线上黑屏（第二轮：根因确认）

### Fixed

- **`sourcePass` kẹt "pending" vĩnh viễn → canvas không bao giờ vẽ（黑屏根因）**：`useToolcraftPipelinePass` 的 cacheInput `"text.typography"` 用 `getShaderTypography(state)` —— 每次 render 返回新 object，`hasEqualCacheInput`（Object.is 逐 key 比较）永不成立 → `request` 每 render 新建 → `runPass` 每 render 重跑 → `resolved.request` 永远落后于当前 request → status 永远 "pending" → draw() early-return 于 `sourcePass.status !== "success"` → canvas 停留在默认 300×150 全透明。修复：`"text.typography"` cache key 改为 `JSON.stringify(state.values["text.typography"])`（stable-by-content）；`params` 改 `useMemo([state])` 避免每 render 重跑 draw。
- `SHADER_FRAGMENT_SOURCE` 中 `glitchUv` 使用 GLSL ES 3.00 保留字 `active` 作为变量名，导致 fragment shader 编译失败、`createShaderRenderer` 返回 null、画布永不渲染（第一层故障）。改名 `rowActive`，浏览器内实测编译/链接通过。
- 诊断路径：Playwright 直连线上页面 — `data-renderer="webgl2"`、`data-toolcraft-product-scene-status="ready"`、canvas rect 1080×1080 但 backing 300×150 → 锁定 pass 状态卡点。
- **线上验证通过**：部署后 canvas backing = 2160×2160（1080 × renderScale 2），预览渲染出 "SHADER" 文字 + Flow 扭曲效果可见；Export PNG 下载 741KB 且签名合法。

## 2025-09-19 — 交付上线

### Added

- 创建 GitHub 仓库并推送 `main`：<https://github.com/yymmm9/shader-forge>。
- Vercel 项目 `shader-forge` 连接 GitHub 仓库并完成首个生产部署：<https://shader-forge.vercel.app>（HTTP 200，页面标题 Shader Forge）。
- `.gitignore` 增加 `.claude`（环境符号链接目录，不入库）。

## 2025-09-19 — shader-forge first delivery

### Added

- Toolcraft（`npx @pixel-point/toolcraft create`）脚手架上的 shader 编辑器产品实现：
  - Source 区：Text/Image 双源切换，文字输入、图片 fileDrop 上传（rotate/flip/remove/reset）。
  - Typography 区：fontPicker 复合控件（字体、字号、字重、间距、行高、透明度、大小写、颜色）。
  - Effect 区：Flow/Ripple/Halftone/Glitch 四种 fragment shader preset + amount/scale/phase 参数。
  - 标准 Background 对与 Image Export 设置由 runtime 收编；Export PNG/JPG（2K/4K/8K）。
- WebGL2 渲染管线：source-texture（结构化 descriptor）→ shader-frame（GPU 预览）→ shader-export（离屏导出）。
- 验收数据（app-acceptance-data.ts）：全部可见控件覆盖、control section inventory、有限选择器分类、typed export action 覆盖。
- 性能数据（app-performance.ts）：workload envelope 三维度、fixture adapters、派生 performance paths/scenarios。
- docs/toolcraft/agent-worklog.md 替换为产品决策记录。

### Fixed

- 产品边界合规：移除 `document.createElement`/`on*` DOM 属性/深路径 UI import；canvas 一律 `new OffscreenCanvas`，图片解码 `fetch` + `createImageBitmap`，字体加载 `fetch` + `FontFace`；`gl.ONE*` 常量改数值；async 函数不直接返回 DOM 值。
- `@base-ui/react` 钉回脚手架兼容的 1.4.x（vendored composite 代码的版本要求）。
- viewport-zoom 不再失效 GPU pixel-transform pass（输出为固定分辨率光栅，zoom 只影响显示）。

### Known issues

- 4 个受保护测试失败为脚手架上游缺陷（未修改的 vendored 文件在同类生成应用上复现）：
  - "Settings is too generic"（Background 对归一化进 runtime Setup 触发 generic-title 规则）。
  - `control-applicability-cases` "Expected normalized Setup background control"。
  - `section-titles` "untitled section 3" vs 断言 "section 2"（runtime.defaults 插入导致索引漂移）。
