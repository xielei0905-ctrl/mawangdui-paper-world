---
name: han-paper-diorama
description: >-
  Build a museum-grade Three.js 3D handcrafted papercraft miniature world from any Chinese
  cultural-heritage, museum, or historical theme — modeled on the v61 Mawangdui production
  pipeline (《漆上狸猫》): 2×2 four-quadrant stitched world with cross avenues & ring road,
  locked matte-cardstock color board, real-world meter scale, historical anachronism redlines,
  dual side-profile cutout bridges, 5 seamless feathered ground tiles, 4-direction living NPCs,
  in-world 3D puzzles & traditional minigames, zero-black-screen WebGL safeguards, double-click
  offline single-file HTML bundling, and companion 11-board horizontal interactive portfolio.
  Use when the user asks to turn a museum relic, dynasty, ancient city, or cultural IP into an
  interactive 3D papercraft miniature world (纸艺微缩世界 / 立体书沙盘 / 数字人文交互场景) or
  reuse the 《漆上狸猫》 workflow on a new theme.
---

# 汉风纸艺 3D 微缩世界全流程技能（`han-paper-diorama`）

将《漆上狸猫 · 马王堆 3D 纸艺微缩世界》（`v1 → v61`）沉淀的完整设计规范、素材生产管线、工程防黑屏铁律与单文件打包工具封装为可复用的标准作业流程，适用于任意博物馆文物、历史朝代、古建园林或非遗主题的 3D 纸艺交互沙盘创作。

> **标杆参考实机**：[在线 3D 世界](https://xielei0905-ctrl.github.io/mawangdui-paper-world/) · [11 块全流程作品集展板](https://xielei0905-ctrl.github.io/mawangdui-paper-world/portfolio.html) · [开源仓库](https://github.com/xielei0905-ctrl/mawangdui-paper-world)

---

## 一、开场前必做（先定规矩再动手）

启动任何新主题前，必须先与用户确认并锁定 4 项基线（详见 [风格板与史实规范](./references/style-and-history.md)）：

1. **主题与四境分区**：按 `2×2` 四宫格 + 十字大道 + 环路组织 4 个辨识度鲜明的叙事区（示例：生活烟火区 / 核心府邸区 / 园林游赏区 / 礼制终章区），参考 [四宫格空间蓝图](./resources/starter-layout.json)。
2. **锁定 6 色哑光卡纸色板**：奶油纸底、夯土/地面主色、主礼仪色（如朱红）、水系青绿、墨黑轮廓、暖金点缀；统一左上光源与纸层厚度。
3. **统一真实米制标尺（`1m = 1.8u`）**：严禁凭感觉缩放——小动物 `0.45m`、灯炉 `0.55m`、器皿 `0.8m`、人物 `1.7m`、服饰 `1.8m`、厢房 `4.2m`、正厅 `5.5m`、地标双阙/主塔 `7.0m`。
4. **时代禁区与三色学术标注**：明确列出目标朝代的**后世禁区清单**，全图文物图鉴与文案严格区分 `[真文物]`（朱红）、`[史实推断]`（青绿）、`[艺术演绎]`（鎏金）。

---

## 二、七步标准制作流程

### Step 1 · AI 套图生成与双底色抠图去白边
- 严格按照 [提示词模板与抠图质检手册](./references/asset-prompts-and-cutout.md) 生成分批套图：建筑、街道设施、四向 NPC（正/侧/背一致）、树木（建议 ≥12 种混种）、草花（建议 ≥16 种混种）、远山山石、**纯正侧面正视图桥梁**、以及 5 组 6m 无缝地面贴图。
- 运行抠图脚本处理单件或桥梁正侧面立牌（自动打穿栏杆/门洞封闭白块、1px 收边压暗、3 轮 RGB 色彩外扩防白晕，并输出深青水面 + 暖黄夯土双底验收图）：
  ```bash
  python "<SKILL_DIR>/scripts/cutout_sheet.py" "<input_image>" "<output.webp>" --bg white --max-width 1024 --check "<qa_contact.png>"
  ```
- **验收门禁**：绝不在白底上验图，必须人工或视觉审阅 `qa_contact.png` 在深青与暖黄双底均无白边方可使用。

### Step 2 · 地面分层与水系构建
- 禁止整张纯色底图。使用 4 块 `1024×1024` 二次幂 `MeshLambertMaterial` 瓦片拼接全域（底层垫无贴图安全底板防黑屏），按 ~6m 尺度平铺 5 类无缝地砖，交界一律用径向羽化遮罩柔化过渡，杜绝硬切矩形边界。
- 河流与池塘采用浅深渐变水色 + 流动纹理偏移，禁止画白色虚线波纹；岸线做有机不规则沙土过渡。

### Step 3 · 建筑、桥梁与生态落地
- **立牌铁律**：建筑、树、草、NPC 一律单片立牌，宽 = 高 × 真实宽高比，锚点落底居中，仅绕竖轴朝相机，`alphaTest: 0.35`、`transparent: false`、`depthWrite: true`，脚下配椭圆接触阴影；道路净宽 `≥ 3.5u`，重要文物前 `7u` 不放高物。
- **双侧面立牌桥梁**：删掉程序化纯色方块桥，用**左右两片正侧面透明立牌 + 中间原木板缝/汉石桥面**拼装，桥宽齐平路宽、桥桩入水、桥头石坡道齐平路面；由同一 `evalBridgeDeckY` 同时驱动 3D 桥面几何与角色过桥起伏物理，并加侧栏碰撞。
- **生态与远山**：零代码树、零代码草、零代码山包；按四区生态权重随机混种防成片同色；远山退居可走区外 `≥ 10u` 并叠淡雾远淡近浓。

### Step 4 · 互动玩法、视听与视线治理
- 搭建开场仪式（封面 → 高空缓降 + 60ms 波次弹起 → 主角落地）、伴行伙伴、可推开大门/交互机关、10 件文物图鉴册 + `localStorage` 存档、主线任务链 + 3D 场景解谜 + 时代传统小游戏、昼夜与五态天气（雨天涟漪严格限定在水面）、五区环境音与拍照模式。
- **防遮挡机制**：主角走近大型双阙/门楼等高大建筑时，靠近相机的立牌克隆独立材质设 `alphaTest: 0.05`，平滑淡出至 `opacity = 0.36` 柔和虚影（避免 `0.35` 裁切导致凭空消失），走出自动恢复实体；进入礼制宏大区域时相机平滑拉远实现一框全景。

### Step 5 · 工程防黑屏与改前备份门禁
- 每次重大改动前先将 `index.html` 与 `src/*.js` 备份至 `_backup_vN/`。
- 严格遵守 [工程架构与避坑铁律](./references/engineering-safeguards.md)：默认直连原生 MSAA、全场景 `≤ 1` 盏 `PointLight`（其余灯火全用共享 `AdditiveBlending` 光晕精灵）、草丛不开阴影投射、修改后必跑 `node --check` 语法检查。

### Step 6 · 零依赖单文件 HTML & 离线 ZIP 打包
- 运行通用单文件打包脚本，将全部 ES 模块转 Base64 `importmap`、全部图片转 Base64 Data URI，自动校验 `0` 相对路径残留：
  ```bash
  python "<SKILL_DIR>/scripts/bundle_single_html.py" "<project_dir>" "<out_single.html>" --zip "<out_offline.zip>"
  ```

### Step 7 · 浏览器实拍验收与配套作品集展板
- 启动本地 HTTP 预览服务，在 `1280×800` 分辨率实拍验收四区白昼/夜景、过桥行走、开关门、半透明淡出与 `0` 控制台报错。
- 使用实机截图（零 AI 假图）编写 `project.json`，调用配套展板编译器一键生成同风格 11 块横版交互作品集单文件 HTML：
  ```bash
  python "<SKILL_DIR>/scripts/build_portfolio_boards.py" "<portfolio_dir>/project.json" "<out_portfolio.html>"
  ```

---

## 三、目录资源索引
- [风格板、米制标尺与史实规范](./references/style-and-history.md)
- [AI 套图提示词与四步去白边手册](./references/asset-prompts-and-cutout.md)
- [工程架构与四大高频避坑铁律](./references/engineering-safeguards.md)
- [通用透明抠图与双底验收脚本](./scripts/cutout_sheet.py)
- [通用单文件 HTML / 离线 ZIP 打包脚本](./scripts/bundle_single_html.py)
- [11 块横版作品集展板编译脚本](./scripts/build_portfolio_boards.py)
- [卡纸风 11 块展板网页模板](./resources/portfolio-template.html)
- [2×2 四宫格世界空间布局蓝图](./resources/starter-layout.json)
