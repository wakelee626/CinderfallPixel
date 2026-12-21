# 烬夜地牢 V1.0 重构规则与平衡裁定

1. **定向攻击与取消自动转向**：
   - `Run.facingAngle` 与 `Run.facingLeft` 仅由玩家移动输入更新（死区 `0.08` / `0.05`）。
   - 定向武器（`sword`、`hammer`、`bloodBlade`、`dagger`、`bow`、`spear`、`fireball`、`frostStaff`、`axe`、`unionForge`、`unionEquinox`）严格沿 `facingAngle` 周期释放，绝不因怪物位置自动转向或翻转角色朝向；脚下渲染金色方向指向标。
   - 范围光环、环绕与落雷类武器（`aura`、`thornRing`、`martyrHeart`、`unionCrown`、`scythe`、`goldTome`、`unionSamsara`、`bolt`、`curseBrand`）以自身/附近随机目标生效，同样不改变角色朝向。

2. **递增刷怪曲线 (`getSpawnSpec(t)`)**：
   - 开局仅在外环刷新 16–18 只初始怪物（取消原版荒原 0 秒 345 蝙蝠堆叠）。
   - 刷新间隔随时间单调缩短（`1.28s → 0.46s → 0.22s`），单波数量单调递增（`2 → 6 → 10`），同屏上限单调递增（`28 → 213 → map.entityCap - 10`），同时受诅咒倍率调节。

3. **Vampire Survivors 本体系统对齐（`ENRICHMENT.md`）**：
   - **17 维属性 / 18 项被动**：拆分弹速（`haste`）与移速（`swift`），新增 `bulwark`（护甲减伤）、`growth`（经验）、`greed`（金币）、`curse`（诅咒）、`revival`（复活）；暂停界面展示实时 16/17 维面板。
   - **宝箱进化与二阶合成（Union）**：基础武器 Lv.8 + 持有对应被动（Lv.1+）+ 开启秘宝宝箱 → 进化超武并立即重置冷却；4 组对应超武（灭世熔炉、极昼黄昏、圣荆棘冠、轮回）在宝箱内合并为 1 槽并释放 1 个武器槽。
   - **22 张灰烬奥术**：开局可选 1 张已解锁奥术，5:00 与 10:00 刷出奥术守卫掉落奥术宝箱，每局最多持有 3 张并支持重随。
   - **元素克制**：武器与敌人标注 `fire / ice / holy / dark / phys` 弱点（×1.35，青白数字提示）与抗性（×0.8）。
   - **元进度与存档**：存档升级至 `version: 6`，完整兼容并自动迁移 `cinderfall_save_v4`、`pixelSave (v5)` 与 `pixelBest`；商店 8 项 PowerUp 采用递进涨价并支持一键全额退款重配。

4. **美术素材与 HUD**：
   - 集成自绘暗黑哥特技能图标集（`src/skill-icons.png`）、掉落物与宝箱贴图（`src/items.png`、`src/chest.png`）与新怪物图集（`src/enemies-extra.png`：精英烬炎处刑骑士 + 幽冥怨灵）；荒原蝙蝠改用 `enemies.png` 真实像素精灵。
   - 局内左上角采用 VS 双排 6×2 武器/被动槽位栏（超武金框、二阶合槽赤金框）+ 奥术罗马数字徽章。
