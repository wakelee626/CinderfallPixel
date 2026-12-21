# 烬夜地牢 V2.0 · 技术架构

## 模块分层

| 模块 | 职责 | 浏览器依赖 |
|---|---|---|
| `src/data/balance.json` | 数据驱动配置表（`version: 6`）：22 职业、16 武器+16 超武、4 组二阶合成、23 被动（含灰烬魔盒/双环/双圣徽）、18 PowerUp、5 地图（含固定被动与守卫棺材）、38 怪物（含元素弱点/抗性）、20 命名精英、8 圣物装备、22 奥术、20 成就。 | 无 |
| `src/data/index.ts` | 强类型索引（`W`/`U`/`P`/`F`）、FNV-1a 哈希与 Mulberry32 PRNG、VS 官方公式 PowerUp 交易与退款、图鉴封印 `toggleSeal`（`MAX_SEALS = 5`）、Save v6 校验与 v4/v5/`pixelBest` 自动迁移。 | 仅 `localStorage`（带降级） |
| `src/game.ts` | 纯逻辑 `Run` 单局引擎：60 Hz 步进、手操朝向（`facingAngle`/`facingLeft`）、递增刷怪曲线 `getSpawnSpec(t)`、空间哈希网格、17 维属性 `getStats()`、宝箱进化/二阶合成/5 连赠礼 Gift、灰烬飞升 Morph、守卫棺材、黄印遗物、可破坏烛台光源（小幸运草/炽炎辣椒喷火/点金指环）、>400 猩红巨晶合并、超武突破与镜像逆转。 | **无**（可在 Node 直接回归） |
| `src/art.ts` | Canvas 2D 16-bit 像素渲染器：10 张图集异步解码、22 职业与 6 色首领染色、冰原/熔火/深渊怪物像素染色、无缝生物群系地砖、脚下金色方向指向标、VS 双排 6×2 武器/被动 HUD、伤害数字与受伤暗角。 | Canvas 2D |
| `src/main.ts` | 键鼠与触屏虚拟摇杆、Web Audio 合成音效、维基风大厅/职业/地图/18 项商店/封印图鉴/设置/升级/宝箱/奥术/17 维暂停面板（含 SVG 银河小地图）及 60 Hz 固定步长主循环。 | DOM / Web Audio |
| `src/assets/*.png` | 10 张 100% 原创暗黑哥特 16-bit 像素 PNG 图集（含 `scripts/generate-pixel-assets.mjs` 离线生成 6 张新图集），由 Vite 或 `scripts/build-offline.mjs` 静态打包。 | 静态资源 |
| `scripts/build-offline.mjs` | 使用 esbuild 将 `src/main.ts` 及全部 10 张 PNG（`loader: { ".png": "dataurl" }`）内联写入单文件 `dist/Cinderfall.html`。 | Node 构建脚本 |

## 逻辑时钟、空间查询与状态机

- **固定步长循环**：主循环以 `1/60s` 消费累积时间，单帧最大钳制 `100 ms`，页面失焦自动暂停。开启「加速」难度时推进倍率 `×1.2`。
- **空间哈希网格**：单元格边长 `3` 单位，每帧在怪物移动后重建索引，供近战扇形/圆形命中、投射物碰撞、光环与怪物防重叠推挤局部查询。
- **状态机流转**：
  - `play` → `upgrade`（升级三选一 / 重随 / 跳过 / 放逐）→ `play`
  - `play` → `chest`（秘宝宝箱：优先二阶合成 Union → 超武进化 → 已有升级 → 金币袋）→ `play`
  - `play` → `arcana`（5:00 / 10:00 奥术守卫宝箱选奥术，支持重随）→ `play`
  - `play` → `gear`（4 件圣物装备满槽替换）→ `play`
  - `play` → `conquered`（击败 15:00 地图首领）→ `play`（继续无尽）或 `evacuated`
  - `play` → 暂停面板（实时 17 维属性表）→ `play` 或 `evacuated`
  - `play` → `lost`（阵亡结算）

## 存档与兼容策略

- 存档键为 `localStorage.pixelSave`（`version: 6`），同时回写 `localStorage.pixelBest` 保持历史最佳分数兼容。
- `readSave()` 自动识别并无损升级 `version: 5` 存档、`cinderfall_save_v4` 及早期 `pixelBest`；遇到损坏 JSON 时先备份至 `pixelSave.backup.<timestamp>` 再安全降级。
- 结算通过 `Run.settled` 幂等锁防止重复入账。
