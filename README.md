# 烬夜地牢 · 无尽远征（CinderfallPixel V2.7）

[五图玩法、刷新上限与模式](docs/STAGES.md) · [地图试览](screenshots/maps.png)

选择地图后，在出征设置里可以查看该图的挑战解锁状态。首领仍在 15:00 出现。

## 职业武器特效

打开 [离线图鉴](dist/Artbook.html)，选择职业、攻击及方向。第 1–3 帧为准备，第 4 帧为出手，第 5–8 帧为跟随和收招。[22 职业预览](screenshots/weapon-fx.png) 每行展示三种朝向下的关键帧。图鉴只演示手部动作和职业特效，范围、弹道与命中反馈在实战查看。

运行 npm run assets:weapons 重建，或运行 node scripts/weapon-fx.mjs D:/project/pixelfx 指定工具目录。脚本从 draw-cast.mjs 获取双手投影，调用 PixelFX 的 Painter、composite 和 encodePNG，按职业 ID 生成 src/assets/weapon-fx.png 与 src/data/weapon-fx.json。图集采用 5×5 分区，每区 8 列攻击帧、8 行方向，从东顺时针至东北，单格 80×80，以脚底 (40,58) 对齐。修改动作后需同步重建角色和特效，再运行 npm run build。游戏无需访问工具目录。

手部特效与角色共用方向和帧号。近战扇面使用出手事件的原点、半角和攻击距离，敌人半径与贴身容错仍参与命中判定。光环读取实际半径，环绕武器只在结算时标记取样位置。远程发射与碰撞分开，轨迹跟随弹体。全境之王使用王冠星芒，弹道和范围按随机起手武器计算。武器进化或合成后仍保留职业动作。

重剑与血刃沿出手方向横斩，保留原扇形判定。[向左](screenshots/scene3.png) · [向右](screenshots/scene4.png)

## V2.6 攻击平衡

主武器攻速可在暂停面板查看。原冷却被动改为疾攻，沿用存档 ID。详见 [数值表与验证方法](docs/ATTACK.md) 和 [开局重剑命中样张](screenshots/scene3.png)。

## V2.5 刃影

竖屏战斗使用至少 426 个逻辑像素宽、横屏至少 478 个逻辑像素高。竖屏每世界单位的投影放大 16%，角色缩放系数为 0.35，横屏为 0.41。地图碰撞、命中半径和敌人出生距离保持原配置。参考 screenshots/before0.png、scene0.png 和 scene1.png。运行 node scripts/scene.mjs 重现固定场景。

src/data/motion.json 按职业顺序定义重心、旋身、前跨、蓄力和出手曲线。前摇不超过冷却的 36%，出手及收招不超过 57%。图鉴以约三分之一速度展示基础攻击节奏。高攻速与低帧率下可能跳过中间帧。动作随职业外形，随机武器与合成效果仍按实际武器结算。

22 组透明特效（每组 8 帧，每帧 96 × 96）保存于 src/assets/contact.png。重建时运行 node scripts/impact-atlas.mjs D:/project/pixelfx，常规构建无需安装 PixelFX。打开 [战斗特效图鉴](dist/Artbook.html) 并选择「战斗特效」逐帧查看。特效来自 PixelFX，许可和作者信息见 docs/PIXELFX-LICENSE 与 docs/PIXELFX-NOTICE.md，分发时保留。角色精灵运行 node scripts/draw-cast.mjs 重建。

参照 [Vampire Survivors Wiki](https://vampire.survivors.wiki/) 本体系统架构与 [ENRICHMENT.md](ENRICHMENT.md) 策划规格全面升级的 16-bit 暗黑哥特像素肉鸽生存游戏。支持 Vite 本地开发与单文件完全离线 HTML 打包（内置无损图集重压与立绘 WebP 优化）。

## 八方夜行

[八方向示例](screenshots/directions.png) · [职业与立绘](screenshots/vigil.png) · [首领及精英](screenshots/tyrants.png) · [普通敌人](screenshots/creatures.png)

双击 [独立美术图鉴](dist/Artbook.html) 查看所有职业、首领和技能。图鉴可切换八方向并逐帧播放，无需解锁角色。游戏与图鉴可单独离线运行，同目录放置可从图鉴进入游戏。资源清单见 [美术文档](ASSET-REFERENCE.md)。

## 黄印守望

双击 [离线版](dist/Cinderfall.html)。在出征设置打开逆转可直接体验四件黄印遗物与守望者。暂停可查当前进化配方。满配后可选择连续随机突破，暂停可关闭。新版规则与来源见 [策划复盘](ENRICHMENT.md)，运行 `node scripts/review.mjs` 可在浏览器回归后复查动作帧和截图。

## 核心特色

- **定向手操战斗（无自动转向）**：WASD / 方向键 / 触屏虚拟摇杆控制移动与朝向，脚下金色方向标实时指示攻击方位；近战、弹道与炽炎辣椒火焰喷射严格沿当前朝向攻击，绝不自动锁敌转向。
- **递增刷怪曲线、标志性阵型波次与五图差异化地貌**：轻压力开局（16–18 只外围初生怪），随时间平滑提升刷怪频率与上限，并穿插**兽潮横掠（Swarm Sweep）**与**铁壁合围（Encircling Ring）**事件波；5 张地图分别拥有**无边荒原 / 横向深渊矿道 / 八角墓园 / 纵向熔岩长桥 / 寒霜椭圆盆地**几何边界与**战术哥特石柱障碍**、专属**固定地面被动**、**守卫棺材解锁角色**、**黄印隐藏终局遗物（双环共鸣【时空裂隙】+ 双圣徽共鸣【猩红圣幕】对抗 18:00 烬夜死神）**、**可破坏哥特烛台光源**与 **>400 经验宝石自动合并猩红巨晶**。
- **当前内容规模**：22 位拥有**随等级动态成长被动**的职业（含「全境之王」）、16 把基础武器（附火/冰/圣/暗/物理元素克制与单级精准升级增量预览）、16 组宝箱超武进化、4 组二阶合成（Union）、5 连奇迹宝箱赠礼（Gift）、灰烬飞升变身（Morph）、**23 项被动**、22 张灰烬奥术、**18 项 PowerUp**（含退款）、**终局余烬金蛋（Golden Eggs，支持一键开关）**、**全图鉴收集度追踪**与 **图鉴封印（Seal，上限 5）**。
- **多巴胺视听演出与战斗美术**：1/3/5 连爆秘宝宝箱逐件翻牌与升调琶音庆典、5 地图差异化 **16-bit 暗黑哥特程序化芯片配乐（含 Boss 变奏）**、分武器打击音效、怪物受击高光闪白剪影、硬件加速扇形刀光，以及 22 套独立职业动作、34 套首领和精英动作、9 组弹道、96 枚图标与 22 张独立立绘。
- **维基风格界面与高阶模式**：双排 6×2 武器/被动实图 HUD、升级三选一（含**被动反向进化提示** + **重随 / 跳过 / 放逐**）、**结算与暂停实时武器伤害 / DPS 占比榜**、**特效透明度与飘字模式快捷开关**、**超武突破上限（Limit Break）**、**镜像逆转（Inverse）**、17 维暂停属性面板 + **适配五图版图的暂停银河小地图**。

## 快速开始

需要 Node.js 20+。

```powershell
npm ci
npm run dev            # 启动 Vite 开发服务器
npm run build          # 类型检查 + 构建站点包 + 生成单文件离线包 dist/Cinderfall.html
npm run assets:pixel   # 重新生成战斗和辅助图集，保留两张立绘原稿
```

构建完成后，直接双击 `dist/Cinderfall.html` 即可在任意现代浏览器中完全离线游玩。

## 测试与验收命令

```powershell
npm test               # 单元测试（数据规模、定向无自动转向、递增刷怪、16超武、4合成、奥术、存档迁移、重放）
npm run test:field     # 60 Hz 完整 15 分钟定向手操征服平衡回归
npm run test:art       # 构建后验证图集、实战取帧与图鉴
npm run test:browser   # Playwright Chrome 多端（1024×640 桌面 / 390×844 手机 / 1280×800 冰原）截图验收
npm run test:actions   # 固定种子定向战斗帧截图
node scripts/smoke.mjs # 22 职业 × 5 地图逆转开局检查
node scripts/review.mjs # 复核差异帧和十屏截图
npm run test:perf      # 初始 760 个敌人的渲染与脚本耗时压测
```

> 浏览器测试需要本机已安装 Chrome，截图自动输出到 `screenshots/`（已在 `.gitignore` 忽略）。

## 项目结构与文档导航

- **[AGENTS.md](AGENTS.md)**：AI 模型与开发者协作指南（推荐其他模型接手项目时首选阅读）
- **[ENRICHMENT.md](ENRICHMENT.md)**：对标 Vampire Survivors Wiki 的全量策划案、数据表与原创美术资产规格
- **[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)**：代码分层、状态机、空间网格与存档架构
- **[docs/DESIGN.md](docs/DESIGN.md)**：战斗规则、定向手操与数值平衡裁定
- **[docs/VALIDATION.md](docs/VALIDATION.md)**：V2.3 自动化回归与浏览器截图验收记录
- **[src/data/balance.json](src/data/balance.json)**：全量数据驱动配置表
- **[src/assets/](src/assets/)**：原创像素精灵图集、技能图标集与掉落物贴图
