# 漆上狸猫 · 马王堆 3D 纸艺微缩世界

基于 Three.js 打造的西汉长沙国马王堆 3D 手工立体纸艺微缩世界（`v1 → v61` 全流程迭代完成）。

## 在线体验
- **🐾 3D 纸艺微缩世界主页**：https://xielei0905-ctrl.github.io/mawangdui-paper-world/
- **🎨 11 块创作全流程交互作品集展板**：https://xielei0905-ctrl.github.io/mawangdui-paper-world/portfolio.html

## 🧩 复用同款 Skill（`han-paper-diorama`）
本项目已将整套方法论、哑光卡纸风格板、AI 提示词与去白边脚本、WebGL 防黑屏工程铁律及零依赖单文件打包工具整理为标准 Antigravity Skill，可用于任意博物馆、朝代或非遗主题的 3D 纸艺微缩世界创作：
- **Skill 入口文档**：[.agents/skills/han-paper-diorama/SKILL.md](./.agents/skills/han-paper-diorama/SKILL.md)
- **一键下载 Skill 压缩包**：[skills/han-paper-diorama-skill.zip](./skills/han-paper-diorama-skill.zip)（解压至 `~/.gemini/config/skills/` 或项目 `.agents/skills/` 即可启用）

## 核心特色
- **2×2 四宫格无缝沙盘**：十字大道与环路串联西北「轪侯灶房」、东北「轪侯府邸」、西南「汉府游园」、东南「湘水天门」，支持 360° 环视、点击绕障漫游与手机端虚拟摇杆。
- **严谨西汉视觉规范**：锁定 6 色哑光卡纸风格板与真实米制标尺（狸猫 0.45m、人物 1.7m、正厅 5.5m、双阙 7.0m），严守西汉史实禁区，并贯穿「真文物 / 史实推断 / 艺术演绎」三色学术标注。
- **全实绘真抠图资产**：17 种纸艺树、20 种摇曳草花、5 类纯西汉双侧面立牌汉式桥（木拱桥 / 浮桥 / 木栈桥 / 石墩石板桥 / 木梁桥）、5 组 6m 无缝地砖与四向活人 NPC。
- **互动与视听系统**：五只马王堆狸猫排队跟随、可推开朱红府门、10 件文物图鉴册与 `localStorage` 存档、4 组 3D 场景解谜、马王堆六博棋 / 投壶 / 捞瓜子游艺、昼夜四季天气与五区环境音。

## 操作说明
- `W A S D` / 方向键 / 点击地面：漫游探索
- 鼠标拖拽 / 滚轮：旋转俯仰视角与缩放
- `E` / 空格：推开府门、点亮文物、触发解谜
- `1–4`：快速传送至四境（灶房 / 家宴 / 游园 / 天门）
