# 烬夜地牢 V2.4 · 技术架构

## 模块分层

| 模块 | 职责 | 浏览器依赖 |
|---|---|---|
| `src/data/balance.json` | 数据驱动配置表（`version: 6`）：22 位随等级动态成长职业、16 武器+16 超武、4 组二阶合成、23 被动（含灰烬魔盒/双环共鸣/双圣徽共鸣）、18 PowerUp、5 张差异化几何版图地图（含石柱障碍、固定被动与守卫棺材）、38 怪物（含元素弱点/抗性）、20 命名精英、8 圣物装备、22 奥术、20 成就与 10 勋章。 | 无 |
| `src/data/index.ts` | 强类型索引（`W`/`U`/`P`/`F`）、FNV-1a 哈希与 Mulberry32 PRNG、VS 官方公式 PowerUp 交易与退款、余烬金蛋（`buyEgg`/`eggBonus`，支持 `eggsOff` 一键停用）、全图鉴收集度 `getCollectionProgress`、图鉴封印 `toggleSeal`（`MAX_SEALS = 5`）、Save v6 校验与 v4/v5/`pixelBest` 自动迁移。 | 仅 `localStorage`（带降级） |
| `src/game.ts` | 纯逻辑 `Run` 单局引擎：60 Hz 步进、手操朝向（`facingAngle`/`facingLeft`）、三段阶梯升级经验曲线、递增刷怪曲线 `getSpawnSpec(t)` + 兽潮横掠/铁壁合围阵型事件、五图差异化几何边界与石柱滑移碰撞、空间哈希网格、17 维属性 `getStats()`、武器实时伤害/DPS/占比统计 `getWeaponReport()`、单级升级差异预览 `describeUpgrade()`、双环【时空裂隙】与双圣徽【猩红圣幕】终局共鸣、33:00 无尽终局【烬夜死神】、宝箱进化/合成/赠礼、灰烬飞升、守卫棺材、可破坏烛台与 >400 猩红巨晶合并。 | **无**（可在 Node 直接回归） |
| `src/art.ts` | Canvas 2D 16-bit 像素渲染器：71 套八方向战斗精灵、怪物受击高光闪白剪影（`tone=4`）、硬件加速扇形刀光路径、五图几何边界/战术石柱/地貌贴花与环境粒子、玩家武器特效透明度与飘字模式过滤（保留敌弹 100% 清晰度）、脚下金色方向指向标、VS 双排 6×2 武器/被动 HUD 与受伤暗角。 | Canvas 2D |
| `src/main.ts` | 键鼠与手机单手触屏虚拟摇杆、Web Audio 5 地图 16-bit 哥特芯片配乐音序器（含 Boss 变奏）与分武器音效、1/3/5 连爆秘宝宝箱逐件翻牌演出、维基风大厅/职业/地图/18 项商店+金蛋注入/收集度+封印图鉴/设置/带被动反向进化提示的升级面板/实时 DPS 榜暂停面板（含五图几何 SVG 银河小地图）及 60 Hz 固定步长主循环。 | DOM / Web Audio |
| `src/assets/*.png` | 立绘、技能、道具、地图及 `src/sprites` 中的战斗图集由 Vite 或 `scripts/build-offline.mjs` 静态打包。 | 静态资源 |
| `scripts/build-offline.mjs` | 内存级无损 `Z_RLE`/Level-9 PNG 重压 + 立绘 WebP 压缩（不改动磁盘原精灵文件），将游戏与图鉴分别内联至单文件 `dist/Cinderfall.html` 与 `dist/Artbook.html`。 | Node 构建脚本 |

图集索引与生成规则见 [资源文档](../ASSET-REFERENCE.md)。构建时还会运行 scripts/artbook.mjs，将角色与动画图集内联到独立的 dist/Artbook.html。

## 逻辑时钟、空间查询与状态机

- **固定步长循环**：主循环以 `1/60s` 消费累积时间，单帧最大钳制 `100 ms`，页面失焦自动暂停。开启「加速」难度时推进倍率 `×1.2`。
- **空间哈希网格**：单元格边长 `3` 单位，每帧在怪物移动后重建索引，供近战扇形/圆形命中、投射物碰撞、光环与怪物防重叠推挤局部查询。
- **状态机流转**：
  - `play` → `upgrade`（升级三选一 / 重随 / 跳过 / 放逐 / 随机突破）→ `play`
  - `play` → `chest`（秘宝宝箱：优先二阶合成 Union → 超武进化 → 已有升级 → 金币袋）→ `play`
  - `play` → `arcana`（5:00 / 10:00 奥术守卫宝箱选奥术，支持重随）→ `play`
  - `play` → `gear`（4 件圣物装备满槽替换）→ `play`
  - `play` → `conquered`（生存 30:00，15:00 首领单独发奖）→ `play`（继续无尽）或 `evacuated`
  - `play` → 暂停面板（实时 17 维属性表）→ `play` 或 `evacuated`
  - `play` → `lost`（阵亡结算）

## 存档与兼容策略

- 存档键为 `localStorage.pixelSave`（`version: 6`），同时回写 `localStorage.pixelBest` 保持历史最佳分数兼容。
- `readSave()` 自动识别并无损升级 `version: 5` 存档、`cinderfall_save_v4` 及早期 `pixelBest`；遇到损坏 JSON 时先备份至 `pixelSave.backup.<timestamp>` 再安全降级。
- 结算通过 `Run.settled` 幂等锁防止重复入账。

## 八方向取帧

scripts/draw-cast.mjs 离线投影关节、装备与衣料，输出索引色 PNG。运行时只使用 Canvas 2D。src/sprites/names.json 规定角色顺序。index.json 的第二级下标为方向乘每方向帧数再加动作帧号。由东顺时针至东北编号 0–7，每格保存源矩形与脚底偏移。每个方向的职业帧数为 34，敌人为 16。paintActor 直接从原图集采样，染色时缓存最多 768 个原尺寸裁片。移动沿实际位移取向，主角出手后锁定释放方向，怪物在冲刺时沿冲刺向量取向。

## 武器、离线加载与高分屏

- [武器库](ARSENAL.md) 由 arsenal.json 与 armIndex 提供。开局生成 availableArms，raise 将首次获得的条目加入 activeArms。useArm 按 armReady 分别调度。存档新增 sidearm、bestLevel 和光源、鸡腿、净化圣物、时滞之钟计数。旧档缺失值按空选择或零初始化，失效或未解锁的副武器会被清除。
- readyAssets 检查加载事件和图片自然宽高，兼容缓存中已完成加载的图集。避免单靠 decode 判断大图加载失败。离线启动异常时先重新构建，核对浏览器控制台里的素材编号。
- render 保持逻辑视野不变，根据窗口尺寸和设备像素比设置画布，最多 8,294,400 像素，单边不超过 8,192。直接绘制时对齐物理像素并关闭平滑。五种地形分别缓存 1,152 × 1,152 纹理，按 384 × 384 逻辑尺寸铺设。
