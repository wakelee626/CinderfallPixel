# AGENTS.md — AI 模型与开发者协作指南

本文件面向所有接入本仓库的 AI 编程代理（Codex、Claude、Gemini、Antigravity 等）与人类贡献者，说明如何依据 [ENRICHMENT.md](ENRICHMENT.md) 持续演进《烬夜地牢 · Cinderfall》而**不破坏既有玩法、存档兼容与离线构建**。

---

## 1. 必读文档顺序

开工前按顺序阅读以下 4 份文档，即可掌握完整上下文：

1. **[ENRICHMENT.md](ENRICHMENT.md)**：全量策划基线（对标 Vampire Survivors 本体维基的 17 维属性、16 武器+16 超武/4 合成/Gift/Morph、23 被动、18 PowerUp、22 职业、22 奥术、5 地图与守卫棺材、黄印遗物、可破坏光源、图鉴封印与 16-bit 像素资产清单）。
2. **[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)**：代码分层、状态机、空间网格、渲染缓存、存档迁移与单文件离线打包机制。
3. **[docs/DESIGN.md](docs/DESIGN.md)**：不可违背的核心战斗规则与平衡裁定。
4. **[src/data/balance.json](src/data/balance.json)**：数据驱动核心配置表（所有数值与内容扩展优先走配置表）。

---

## 2. 目录与模块职责地图

```text
CinderfallPixel/
├── AGENTS.md                 # 本文件：AI 协作规范与改动手册
├── ENRICHMENT.md             # 策划总纲与维基对标全量数据规格书
├── README.md                 # 项目总览与命令手册
├── index.html                # 页面骨架 + 暗黑哥特响应式样式
├── package.json              # 标准化开发、构建与测试脚本
├── docs/
│   ├── ARCHITECTURE.md       # V1.0 技术架构说明
│   ├── DESIGN.md             # 战斗规则与数值平衡裁定
│   └── VALIDATION.md         # 实机与自动化验收记录
├── scripts/
│   ├── build-offline.mjs         # 将 src/main.ts 与 src/assets/*.png 打包为单文件 dist/Cinderfall.html
│   ├── generate-pixel-assets.mjs # 16-bit 哥特像素资产工厂（生成 6 张高对比像素图集）
│   ├── test-unit.mjs             # 单元测试（npm test）
│   ├── bench.mjs                 # 60 Hz 定向手操模拟器
│   ├── test-field.mjs            # 15 分钟完整征服平衡回归（npm run test:field）
│   ├── test-browser.mjs          # Playwright 多端（桌面/手机/冰原）Chrome 验收（输出到 screenshots/）
│   ├── test-actions.mjs          # 固定种子定向战斗帧截图（输出到 screenshots/）
│   ├── perf.mjs                  # 渲染与模拟帧率基准
│   └── matrix.mjs                # 多职业×多地图加速矩阵筛查
└── src/
    ├── data/
    │   ├── balance.json          # 数据表（22职业/16武器/4合成/23被动/18 PowerUp/5地图含棺材/22奥术等）
    │   └── index.ts              # 强类型索引、FNV-1a/Mulberry32、PowerUp 交易退款、Seal 封印、Save v6 迁移
    ├── assets/                   # 10 张 100% 原创 16-bit 像素 PNG 图集（构建时自动内联为 dataurl）
    │   ├── portraits.png         # 大厅像素化角色立绘（22 职业实时染色）
    │   ├── heroes.png            # 角色 8 帧动作表（22 职业实时染色）
    │   ├── enemies.png           # 基础/魔蝠/重甲/6 色首领精灵表
    │   ├── enemies-extra.png     # 精英烬炎骑士 + 幽冥怨灵透明精灵表
    │   ├── weapons-icons.png     # 8×6 像素图标集（16 武器 + 16 超武 + 4 合成 + 12 功能）
    │   ├── passives-icons.png    # 6×4 像素图标集（23 被动 + 重随骰子）
    │   ├── monsters-pixel.png    # 12 家族 × 2 帧生物怪物像素精灵表
    │   ├── items-pixel.png       # 8×2 全 16 种掉落物像素图集
    │   ├── world-pixel.png       # 4×2 烛台光源/遗物碑/棺材/石座/主视觉宝箱
    │   └── tiles-pixel.png       # 5 张生物群系无缝像素地砖
    ├── game.ts               # 纯逻辑无 DOM 战斗引擎（Run 类，可直接在 Node 跑回归）
    ├── art.ts                # Canvas 2D 像素渲染、角色染色、方向指向标与 VS 双排 HUD
    ├── main.ts               # 输入、Web Audio、维基风 UI 弹窗与帧循环
    └── images.d.ts           # *.png TypeScript 模块声明
```

---

## 3. 按 `ENRICHMENT.md` 扩展内容的标准改法

| 你要做的改动 | 涉及文件 | 注意事项 |
|---|---|---|
| **新增/调优武器或超武** | `src/data/balance.json` (`weapons`) → `src/game.ts` (`weapons()` / `bullets()`) → `src/art.ts`（如需新弹道/特效） | 保持定向武器沿 `this.facingAngle` 释放；进化条件走 `can()` + `openChest()`，进化后冷却归零；同步更新 `scripts/test-unit.mjs` 数量断言。 |
| **新增二阶合成（Union）** | `src/data/balance.json` (`unions`) → `src/game.ts` (`openChest()` / `weapons()`) | 合成必须合并两把超武并把两者加入 `this.merged`，释放 1 个武器槽。 |
| **新增被动 / PowerUp** | `src/data/balance.json` (`passives` / `powerups`) → `src/data/index.ts` → `src/game.ts` (`getStats()` / 对应乘区) | `Save.bought` 长度自动跟随 `POWERUP_COUNT` 并向下兼容旧存档。 |
| **新增角色 / 地图 / 奥术** | `src/data/balance.json` (`roles` / `maps` / `arcs`) → `src/game.ts` (`settle()` 解锁条件 & 效果钩子) → `src/art.ts` (`dyes` / `skins`) | 新增角色时在 `src/art.ts` `dyes` 补齐染色；新增奥术同步在 `Run.settle()` 添加解锁判断。 |
| **新增原创美术素材（Phase 4）** | `src/assets/*.png` → `src/art.ts`（`import` + 加入 `readyAssets`） | **严禁直接抓取/搬运 Vampire Survivors 维基原图**；保持暗黑哥特高对比像素风，且 `scripts/build-offline.mjs` 会自动将 PNG 内联到 `dist/Cinderfall.html`。 |
| **实现 V1.1 进阶特性** | 见 `ENRICHMENT.md` §9（地面固定被动 + 暂停小地图、>400 经验红晶合并、Limit Break、Inverse 模式） | 全部通过可切换开关或配置字段接入，保留无开关时的默认体验与种子复现性。 |

---

## 4. 不可违背的工程与玩法红线

1. **禁止恢复自动转向/自动锁敌**：`Run.facingAngle` 与 `Run.facingLeft` 只能由玩家移动输入改变；定向武器严禁瞄准最近敌人或自动翻转角色。
2. **保持递增刷怪曲线**：严禁回退为开局数百怪瞬时堆叠；`getSpawnSpec(t)` 的 `interval` 必须随时间单调递减、`batch` 和 `cap` 单调递增。
3. **保持逻辑层无 DOM 依赖**：`src/game.ts` 与 `src/data/index.ts` 不得引用 `window` / `document` / `canvas`，确保 Node 端单元测试与 60 Hz 模拟器可直接运行。
4. **保持既有 DOM ID 与存档兼容**：保留 `#start`、`#heroes`、`#maps`、`#setup`、`#shop`、`#ach`、`#book`、`#slot0..`、`#buy0..`、`#back`、`#salt`、`#d0..2`、`#arc0..`、`#pick0..2`、`#pause`、`#go`、`#exit`、`#hall`、`#stick`、`#knob`、`#status` 等关键 ID；存档变更必须保持 `readSave()` 对 v4/v5/v6 与 `pixelBest` 的无损迁移。
5. **保持单文件离线交付**：`npm run build` 必须同时通过 `tsc --noEmit`、`vite build` 与 `node scripts/build-offline.mjs`（生成可双击直接运行的 `dist/Cinderfall.html`）。

---

## 5. 修改后的标准验收流程

每次提交或交付前，按顺序执行：

```powershell
npm test               # 1. 核心数据规模、定向无自动转向、递增刷怪、进化/合成、存档与重放断言
npm run build          # 2. TypeScript 严格校验 + Vite 构建 + dist/Cinderfall.html 单文件离线包
npm run test:field     # 3. 60 Hz 15 分钟定向实战平衡回归（检验通关率与单步 P95 耗时）
npm run test:browser   # 4. 本机 Chrome 桌面/手机/商店/图鉴/暂停/冰原实机验收（截图输出至 screenshots/）
npm run test:actions   # 5. 固定种子定向战斗帧截图（截图输出至 screenshots/）
```

若修改涉及 UI 或渲染，务必实际打开查看 `screenshots/` 下全部最新截图确认无文字裁切、无 HUD 重叠、无贴图错位后再提交。
