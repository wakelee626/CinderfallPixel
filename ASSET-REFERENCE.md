> V2.7 的地图尺寸、攻势、地表和重玩规则见[五图远征](docs/STAGES.md)。[地表试览](screenshots/maps.png)由游戏渲染器生成。

# ASSET-REFERENCE.md — Vampire Survivors wiki 美术素材参照

## 本次更新的素材

- 22 名职业与 49 种敌人共有 12,256 个动作裁片。职业增加披风织边、彩色胸针与肩甲铆钉，移动时绘制足迹和微粒。使用 `node scripts/draw-cast.mjs` 重建后同步更新武器特效。
- `frost.png` 的 36 帧含凝结 8 帧、维持 12 帧、解冻 4 帧、碎裂 12 帧。短冻结会压缩过渡，刷新持续时间时保留冰壳。此图集直接随仓库提供。
- [武器图集](src/assets/arsenal.png) 包含 190 个独立图标。生成方式见[武器库](docs/ARSENAL.md)。黑色剪影由界面滤镜处理，原图保留彩色。
- [五图近景](screenshots/maps-hd.png) 展示草叶、矿晶、林地植被、熔岩裂纹与冰雪细节。程序生成的细节与地形碰撞分离。

## 职业武器特效

运行 `node scripts/build-elements.mjs D:/project/pixelfx` 可重新生成火球、冰枪、冰火融合弹和灼烧图集 `src/assets/elements.png`。每行 16 帧，单格 64×32。

打开 [离线图鉴](dist/Artbook.html)，选择职业、攻击及方向。每个方向都有 16 帧行走、16 帧攻击和 2 帧待机。攻击第 1–6 帧为准备，第 7 帧为出手，第 8–16 帧为跟随和收招。游戏按实际攻速选帧，图鉴可逐帧检查。[22 职业预览](screenshots/weapon-fx.png) 每行展示三种朝向下的关键帧。图鉴只演示手部动作和职业特效，范围、弹道与命中反馈在实战查看。

运行 npm run assets:weapons 重建，或运行 node scripts/weapon-fx.mjs D:/project/pixelfx 指定工具目录。脚本从 draw-cast.mjs 获取双手投影，调用 PixelFX 的 Painter、composite 和 encodePNG，按职业 ID 生成 src/assets/weapon-fx.png 与 src/data/weapon-fx.json。图集采用 5×5 分区，每区 16 列攻击帧、8 行方向，从东顺时针至东北，单格 80×80，以脚底 (40,58) 对齐。修改动作后需同步重建角色和特效，再运行 npm run build。游戏无需访问工具目录。

手部特效与角色共用方向和帧号。近战扇面使用出手事件的原点、半角和攻击距离，敌人半径与贴身容错仍参与命中判定。光环读取实际半径，环绕武器只在结算时标记取样位置。远程发射与碰撞分开，轨迹跟随弹体。全境之王使用王冠星芒，弹道和范围按随机起手武器计算。武器进化或合成后仍保留职业动作。

## V2.6 PixelFX 更新

脚本通过 PixelFX 的 fxlib 和 composite 生成无演员的透明帧，使用固定种子 972，光照强度 0.38。落雷按落点取帧，其他效果按有效透明度区间抽取。导出时检查每行 8 帧均非空且互不重复。

- 0–9 为原有命中和施法图层。
- 10–15 为剑锋、落雷、霜冻新星、荆棘、治疗和摄魂。
- 16–21 为冰刺、焰柱、施法阵、根须、雷弧和格挡。
- 运行 node scripts/scene.mjs 生成 [固定场景示例](screenshots/scene5.png)。这是同场展示用的渲染测试。真实战斗仍由技能和命中事件触发。

## V2.5 刃影

竖屏战斗使用至少 426 个逻辑像素宽、横屏至少 478 个逻辑像素高。竖屏每世界单位的投影放大 16%，角色缩放系数为 0.35，横屏为 0.41。地图碰撞、命中半径和敌人出生距离保持原配置。参考 screenshots/before0.png、scene0.png 和 scene1.png。运行 node scripts/scene.mjs 重现固定场景。

src/data/motion.json 按职业顺序定义重心、旋身、前跨、蓄力和出手曲线。前摇不超过冷却的 36%，出手及收招不超过 57%。图鉴以约三分之一速度展示基础攻击节奏。高攻速与低帧率下可能跳过中间帧。动作随职业外形，随机武器与合成效果仍按实际武器结算。

22 组透明特效（每组 8 帧，每帧 96 × 96）保存于 src/assets/contact.png。重建时运行 node scripts/impact-atlas.mjs D:/project/pixelfx，常规构建无需安装 PixelFX。打开 [战斗特效图鉴](dist/Artbook.html) 并选择「战斗特效」逐帧查看。特效来自 PixelFX，许可和作者信息见 docs/PIXELFX-LICENSE 与 docs/PIXELFX-NOTICE.md，分发时保留。角色精灵运行 node scripts/draw-cast.mjs 重建。

## V2.3 八方夜行

[离线图鉴](dist/Artbook.html) 展示全部职业与精英，允许切换八方向、播放、暂停、切换动作和逐帧查看。图鉴不访问玩家存档，不影响游戏解锁进度。[肖像生成记录](docs/ART-PROMPTS.md) 保留两张原始图集的完整提示词。

| 文件 | 画布与索引 | 实际用途 |
| --- | --- | --- |
| court-0.png、court-1.png | 各 4 列 3 行，按职业序号从左往右排列。第二张末两格预留 | 22 张独立肖像，选角与大厅共用。画面内收 3–4 像素避免相邻串色 |
| src/sprites/职业 ID.png | 22 × 8 × 34，共 5,984 帧 | 移动 0–15，前摇 16–21，出手 22，跟随与收招 23–31，待机 32–33 |
| src/sprites/foe-0 至 foe-48 | 49 × 8 × 16，共 6,272 帧 | 地图首领 0–4、奥术守卫 5、小首领 6–9、命名精英 10–29、处刑者及守卫 30–33、普通敌人 34–48。移动与攻击各 8 帧 |
| arms.png | 8×6，每格 64×64 | 16 武器、16 进化、4 合成、12 功能图标 |
| charms.png | 6×4，每格 64×64 | 23 被动与重随 |
| spoils.png | 8×3，每格 64×64 | 16 种拾取物和 8 件装备，后者从格 16 起按配置表顺序读取 |
| spells.png | 9 行 × 8 帧，每格 32×32 | 羽箭、强化箭与圣枪共用的箭簇、火球、飞斧、冰晶、极昼黄昏、灵魂镰刀、轮回和敌弹 |
| tiles-pixel.png、world-pixel.png | 保留原有布局 | 五张地图和场景交互物 |

职业按头饰、武器、重心、步幅和施法姿态组合，采用共用人体关节和职业专属参数。起手武器决定角色外观，升级时不更换整套身体帧。全境之王使用固定王剑形象，战斗效果仍按实际随机武器结算。每个方向单独绘制，移动决定朝向，攻击释放时锁定出手方向。精英按类型共享部分盔甲与关节结构。施法前 0.36 秒进入准备动作，施法后 0.36 秒收招。没有主动技能的近战守卫按接触距离播放挥击。普通怪物按 15 类体型分配，部分地图复用动作并染色。

### 参照范围

通过 MediaWiki API 复核了 [小图标示例](https://vampire.survivors.wiki/File:Sprite-Whip.png) 的 16×16、[飞斧示例](https://vampire.survivors.wiki/File:Sprite-Axe.png) 的 128×128 和 [大型角色示例](https://vampire.survivors.wiki/File:Sprite-Mummy.png) 的 256×256。游戏按实际显示尺度独立设计画布和帧数。未导入该站贴图。

### 构建与检查

运行 `npm run assets:pixel` 重新绘制 71 张战斗图集及辅助图集，保留两张肖像原稿。随后运行 `npm run build` 生成游戏和独立图鉴。战斗精灵由 [draw-cast.mjs](scripts/draw-cast.mjs) 在构建前按关节姿态、遮挡和材质离线绘制。辅助绘制程序为 [forge.mjs](scripts/forge.mjs) 与 [generate-pixel-assets.mjs](scripts/generate-pixel-assets.mjs)。新图集取代旧图集在运行时的引用，旧文件保留在源码目录供历史版本使用。

- `node scripts/art-check.mjs` 核对选角缩略图、图集空帧、重复帧与裁切区域越界。
- `node scripts/test-cast.mjs` 记录22 个职业与 34 个特殊敌人在实战渲染器使用的方向和帧号，另设五名敌人同场的检视场景。
- `node scripts/test-artbook.mjs` 遍历离线图鉴的六类条目，验证逐帧操作与手机宽度。

以下为历史参考资料。现行图集、尺寸与显示方式以上表为准。

## V2.1 生产规格与复盘

本次通过站点 MediaWiki API 抽查文件元数据。[骷髅](https://vampire.survivors.wiki/File:Sprite-Skeleton.png) 为 28×33，[幽灵](https://vampire.survivors.wiki/File:Sprite-Ghost.png) 为 29×32，[僵尸](https://vampire.survivors.wiki/File:Sprite-Zombie.png) 为 32×33，[巨蝠](https://vampire.survivors.wiki/File:Sprite-Giant_Bat.png) 为 50×39，[大型怪物示例](https://vampire.survivors.wiki/File:Sprite-Mummy.png) 为 256×256。画布尺寸不能直接推导屏幕上的实际身高和动画帧数。下方 1889 项统计沿用旧稿，本次未重新清点全站。

### 战场美术验收

- [普通敌人动作](src/sprites/) 使用 foe-34 至 foe-48 独立图集，方向和帧位置由 index.json 指定。
- 战斗图集采用固定锚点。高频飞行类每秒推进 13 格，其余新怪推进 9 格。不同个体按出生相位错开，按地貌缓存染色。受击火花持续约 90 毫秒，冻结时偏青。首领和其他未切换的敌人仍用旧双帧图集。
- 22 职业沿用两套身体动作与立绘，战斗披风独立按八相波动，移动拉长，挥击甩尾。职业颜色与身体染色一致。当前未扩展为 22 套独立人物动作。原立绘和大型精灵继续按源图锚点取样，避免强制裁方导致武器越界。
- 五张地图的路缘和草丛纹理在首次加载时生成并缓存。装饰使用独立种子，地图渲染不消耗战斗随机数。
- 在项目目录运行 `npm run assets:pixel` 生成六张图集，再运行 `npm run build` 更新内联资源。完成浏览器和定向动作回归后，运行 `node scripts/review.mjs` 检查十二行差异帧数量并生成 [十屏预览](screenshots/review.png)。[高密度场景](screenshots/stress.png) 来自 `npm run test:perf` 的注入负载。

## 旧版调研资料

> 版本 v0.1 · 2026-12-21
> 数据来源：vampire.survivors.wiki MediaWiki API（`action=query&list=allimages&aiprefix=Sprite-&aiprop=size`）。
> 用途：作为 CinderfallPixel **原创像素美术**的规格参照（只取元数据，不搬运图片本体——VS 素材版权归 poncle）。
> 配套：`DESIGN.md`（玩法数值）、`ARCHITECTURE.md`（技术）、`ENRICHMENT.md`（系统策划）。

---

## 1. 素材清单（`Sprite-` 前缀，全量 1889 个 PNG）

| 类别 | 典型文件 | 说明 |
|---|---|---|
| 角色立绘 | `Sprite-Antonio_Belpaese.png` / `..._(Menu).png` | 选角/菜单大图 |
| 武器/被动图标 | `Sprite-Whip.png`、`Sprite-Spinach.png` | 升级 3 选 1 方图标 |
| 敌人 | `Sprite-Zombie.png`、`Sprite-Abbadon.png` | 敌人 / Boss |
| 属性图标 | `Sprite-Amount.png`、`Sprite-Might.png` | 按属性名命名 |
| 特效/动画帧 | `Sprite-Celestial_Dusting-Flower-10.png`…`-24.png` | 逐帧独立 PNG |

### 画布尺寸分布（1889 文件全量统计）

| 画布 (w×h) | 数量 | 用途推断 |
|---|---|---|
| 128×128 | 62 | 敌人、角色战斗帧 |
| 256×256 | 60 | Boss、大特效 |
| 16×16 | 58 | 投射物、掉落、小特效 |
| 32×32 | 41 | 武器/被动/属性图标 |
| 144×144 | 15 | 中尺寸图标/精灵 |
| 224×320 | 9 | 角色选角立绘 |
| 其他紧裁尺寸（31×32、52×30…） | 多 | 单个动画帧（内容紧裁） |

---

## 2. 命名规范（可直接照搬）

```
Sprite-<名称>.png            空格 → 下划线（Sprite-Antonio_Belpaese.png）
Sprite-<名称>-<NN>.png       动画帧，连续数字后缀（如 -10 … -24，单特效 15+ 帧）
Sprite-<名称>_(Menu).png     菜单/选角立绘
Sprite-<名称>_(Legacy).png   旧版（保留回退）
Sprite-<名称>_(old).png      更旧版本
Sprite-<名称>_desaturated.png 去饱和变体
Sprite-Arcana_back.png       系统卡背（Arcana 前缀特例）
```

**惯例**：每个动画帧是**独立文件**（内容紧裁，不等宽），不是整张图集；版本回退用 `_(Legacy)`/`_(old)` 后缀保留，不删旧文件。

---

## 3. 风格特点

1. **像素风**，尺寸分层清晰：小图标 16/32px → 战斗精灵 32–128px → Boss/特效 256px → 立绘 224×320。
2. **小战斗精灵 + 大菜单立绘分离**：局内角色 ~48px 高，选角立绘独立放大，两套素材互不干扰。
3. **哥特暗色调**（灰/暗红/暗紫）+ 高对比描边，与 Cinderfall「灰烬/暮色」基调同源。
4. **逐帧独立 PNG**，便于局部更新与按需加载；图集只在需要时由构建工具合成。

---

## 4. 早期优化建议（历史基线）

现状（`ARCHITECTURE.md` + `src/*.png`）：`portraits.png`(3.27MB)、`heroes.png`(1.92MB)、`enemies.png`(2.12MB)、`stone.png`(3.27MB)，均为大图集。

| 项 | 现状 | VS 做法 | 优化建议 |
|---|---|---|---|
| 存储 | 4 张大图集 2–3MB | 逐帧独立小 PNG（16/32px，单张几 KB） | 拆独立帧，总包体可降一个数量级，`offline.mjs` 内联更快 |
| 命名 | `heroes.png`/`enemies.png` 无约定 | `Sprite-<Name>_<variant>.png` | 采用 `Sprite-<Name>-<NN>.png` 帧序号 + `_(Menu)` 立绘约定 |
| 帧数 | 英雄 4 跑 + 4 站/攻 | 特效 15+ 帧 | 关键武器/角色动作提到 6–8 帧 |
| 立绘尺寸 | 168×224 | 224×320（或 195×282 非等比） | 立绘升 224×320，战斗精灵保持 ~48px |
| 图标层 | 无独立图标 | 武器/被动/属性各 32×32 | 给 10 武器 + 16 被动各出 32×32 图标，升级 3 选 1 复用 |
| 色板 | 五组八阶 | 哥特暗色 + 高对比描边 | 保持五组八阶，另给「火/冰/圣/暗」四属性各加专用色板（配属性克制） |

---

## 5. 深挖结果（全量 1889 文件实测）

### 5.1 武器图标分两档

| 档位 | 尺寸 | 武器 |
|---|---|---|
| 简单投射物 | **16×16** | Whip / Magic Wand / Cross / King Bible / Garlic / Runetracer / Lightning Ring / Pentagram / Laurel，及多数进化形态 |
| 复杂特效 | **128×128** | Knife / Axe / Fire Wand / Santa Water / Gatti Amari / Song of Mana / Shadow Pinion / Clock Lancet / Bracelet，及 La Borra / Thunder Loop / Valkyrie Turner 等 |

> 规律：**简单循环投射物用 16×16，特效复杂用 128×128**。给 Cinderfall 的启示：武器/被动图标不必统一大图，简单武器可用 16×16 小图标省包体。

### 5.2 角色精灵：画布统一 144×144

- 本体角色**战斗精灵画布统一 144×144**（Pugnala 152×152 例外，她是特殊角色）。
- 立绘非等比：Antonio 321×189、Imelda 212×200（各角色不同）。
- 启示：战斗精灵用**固定正方形画布 + 居中锚点**，立绘单独按内容比例裁。

### 5.3 敌人尺寸分三档

| 档位 | 尺寸 | 例子 |
|---|---|---|
| 小怪 | 24–34px 紧裁 | Zombie 32×33、Skeleton 28×33、Ghost 29×32、Werewolf 32×34、Medusa Head 24×22 |
| 中型 | ~50px | Giant Bat 50×39 |
| Boss/大型 | 256×256 | Mummy 256×256、Death 208×196 |

> 启示：敌人**紧裁到内容**（非统一正方形），Boss 单独 256×256 画布。

### 5.4 动画帧数

| 类型 | 帧数 | 例子 |
|---|---|---|
| 敌人典型 | 3–8 帧 | Skeleton 5 帧、Merman 9 帧、Stage Killer 15 帧 |
| 特效上限 | 高达 **89 帧** | Celestial Dusting Flower（每帧 24–32px 紧裁） |
| 图标动画 | 8 帧 | SkillIcon-Times（24×24） |

> 启示：敌人 3–8 帧够用，特效可大胆上到几十帧；本作当前职业移动已采用 16 帧。

### 5.5 变体后缀统计

- `_(Menu)` 立绘：仅 **3 个**（多数角色立绘即主文件，不额外分 `_Menu`）。
- `_(Legacy)`/`_(old)`：23 个（保留回退）。
- `_desaturated`：1 个。

## 6. 初版候选方案（现行标准见文件开头）

1. **图标两档**：简单武器/被动用 16×16，复杂特效用 128×128，不再统一大图。
2. **战斗精灵固定正方形画布**（144×144 居中锚点），立绘按内容比例另裁。
3. **敌人紧裁**到内容（24–34px），Boss 单独 256×256。
4. **帧数**：敌人 5–8 帧、角色动作 6–8 帧、特效按需几十帧。
5. **命名**：`Sprite-<Name>[-<NN>][_(variant)].png`，版本回退用 `_(Legacy)`。
