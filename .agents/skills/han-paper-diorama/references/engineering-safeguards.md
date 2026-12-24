# 工程架构与四大高频避坑铁律

## 1. 推荐 7 模块解耦架构

| 模块 | 职责 |
|---|---|
| `src/main.js` | WebGL2 渲染循环、开场演出、相机控制（含礼制区自动拉远与俯角抬升）、角色/伙伴跟随、点击绕障寻路、小地图与 `localStorage` 存档 |
| `src/world.js` | 4×`1024²` 无缝地面合成、流动水系、双侧面立牌桥梁与起伏物理、围合府邸与开关门动画、礼制中轴与双阙半透明淡出、林草远山分布、天气与 3D 解谜 |
| `src/cutouts.js` | 图集裁切、白底/暗灰底去背、单面立牌工厂（共享纹理池与材质池） |
| `src/streetscape.js` | 路缘花草带、不规则夯土排水渠与石墩石板桥、里坊矮墙、灯柱旗幡、市集摊位排、巡逻马车、行人 NPC 与惊鸟群 |
| `src/minigames.js` | 时代传统交互游艺（如投壶、马王堆六博棋、漆盘捞瓜子） |
| `src/audio.js` | Web Audio 程序化合成五区分区环境音交叉淡化与纸艺翻折/木门/脚步音效 |
| `src/art.js` | 旋转机关牌、动态小配件等轻量手工纸艺组件 |

## 2. 四大高频技术坑与永久解决方案

### 铁律 1 · 彻底根治 Windows GPU 黑屏
- **默认直连原生 MSAA 渲染**：`usePost = false`，关闭默认离屏后处理 FBO；**严禁开启 `preserveDrawingBuffer: true`**（拍照导出前即时调用一次 `renderFrame()` 再 `toDataURL()` 即可）。
- **全场景严控 `≤ 1` 盏 `PointLight`**：仅保留主角夜间脚下照明灯；所有街灯、灯笼、博山炉、雁鱼灯、天门柔光全部改用共享 `THREE.SpriteMaterial({ blending: THREE.AdditiveBlending, depthWrite: false })`，零着色器膨胀。
- **地面双保险**：4 块 `1024×1024` 二次幂 `MeshLambertMaterial` 瓦片 + 底层无贴图 `#d4be96` 兜底平面，确保任何显卡驱动均不黑屏。
- **草丛与远山零阴影投射**：800+ 棵草丛与远山全部设置 `castShadow = false` 并复用同一几何体与材质池。

### 铁律 2 · 半透明淡出被 `alphaTest` 裁切消失
- **坑点**：Three.js 片元着色器执行 `if (tex.a * opacity < alphaTest) discard;`。当立牌 `alphaTest = 0.35` 且动态淡出 `opacity = 0.24` 时，整栋建筑会被 100% 裁切消失，只剩地面影子。
- **解法**：对需要动态淡出的大型建筑（如双阙）克隆独立材质，将 `alphaTest` 设为 `0.05`，淡出目标 `opacity = 0.36`，并同步切换 `transparent = isFaded`、`depthWrite = !isFaded`，即可稳定呈现柔和的 36% 半透明虚影。

### 铁律 3 · 斜角桥梁局部坐标与起伏高度统一
- **坑点**：Three.js 绕 Y 轴旋转 `rotY` 的正向变换为 `dx = lx*cos(r) + lz*sin(r)`、`dz = -lx*sin(r) + lz*cos(r)`；若逆变换误写为 `-rotY` 符号错误，斜角浮桥/木梁桥会直接挡住玩家。
- **正确逆变换**：
  ```js
  const c = Math.cos(b.rotY), s = Math.sin(b.rotY);
  const lx = dx * c - dz * s;
  const lz = dx * s + dz * c;
  ```
- **同一高度函数**：3D 弧形桥面网格生成与角色行走 `groundYAt(x, z)` 必须共用同一 `evalBridgeDeckY(spec, lx)`，确保零浮空、零穿模。

### 铁律 4 · 真正双击即开的零依赖单文件打包
- 浏览器双击 `file://` 打开普通 ES Module 会触发 CORS 拦截。
- 使用 [bundle_single_html.py](../scripts/bundle_single_html.py) 将全部 JS 模块编码为 `data:text/javascript;base64,...` 写入 `<script type="importmap">`，将 `assets/` 下所有图片转为 Base64 Data URI 内联替换，并自动检测 `剩余相对路径引用 == 0`，实现双击即玩、无需任何本地服务。
