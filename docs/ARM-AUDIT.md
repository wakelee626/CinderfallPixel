# 图鉴武器逐件实测

本轮 190 件共 570 组，10 个选择器重复验证打开与领取。182 件至少一档的观测值变化。176 件的间隔、73 件的弹体数、30 件的首发穿透数和 23 件的区域或随从数有变化，分类有重叠。固定阵列无法覆盖贴边水雷，单元测试另验证边缘命中与中央目标未受伤。

仍需区分的规则包括本作任务保护、专属池可临时试用未解锁成员、特殊宝箱来源、使魔复归和闪悟时序的本作适配，以及毒伤复用灼烧。翡翠迁跃依需求始终不掉经验，公开资料描述为概率保留经验。

运行 `node scripts/audit-arms.mjs` 重建此表。每次只释放一件图鉴武器，固定种子，24 个高血量静止目标分布在三圈。观察 120 个 60 Hz 模拟步，开始移动，0.4 秒后停下。最后一档在满级基础上增加数量、范围、持续、速度与幸运。选择器以测试存档打开列表并领取末项。

数字依次是释放瞬间的弹体数 / 区域及随从数 / 两秒内本武器调用命中的次数 / 下次尝试间隔（秒）。修正前一列取自本次修改前的一级实测。零命中可能来自方向、延迟、功能型效果或目标分布。计数不等同于伤害、独立目标数或原版实机测量。

复核项列出配置中有记录的属性，部分招式仍有单独的换算或覆盖规则。外部资料用于核对可见数值、等级节点或机制说明，部分页面仅能取得搜索摘要。剩余差异列含尚未核实的细节。所有条目沿用本作战场、伤害系统与资源，未进行原版客户端逐帧比对。

|序号|武器|本作规则|复核项|修正前一级|一级|满级|满级加成|剩余差异或待核项目|依据|
|---:|---|---|---|---|---|---|---|---|---|
| 1 | 长鞭 | 先向面朝侧横扫，二级起追加反向鞭击 | 冷却、数量、范围、数量加成、忽略持续、忽略弹速 | 0/0/5/1.2 | 0/0/5/1.35 | 0/0/12/1.35 | 0/0/26/1.35 | 鞭梢高度和相邻鞭击时间 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/whip) |
| 2 | 魔杖 | 追击最近敌人 | 冷却、数量、穿透、数量加成、忽略持续 | 1/0/1/1.55 | 1/0/1/1.2 | 4/0/8/1 | 6/0/12/1 | 连发弹共用首个目标 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/magic-wand) |
| 3 | 飞刀 | 朝移动朝向快速投刀 | 冷却、数量、穿透、数量加成、忽略持续 | 1/0/1/0.578 | 1/0/1/1 | 6/0/18/1 | 8/0/24/1 | 投刀散布角度 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/knife) |
| 4 | 战斧 | 上抛巨斧，范围加倍成长 | 冷却、数量、穿透、数量加成、忽略持续 | 1/0/5/2.25 | 1/0/3/4 | 3/0/14/4 | 5/0/27/4 | 抛物线重力和碰墙 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/axe) |
| 5 | 十字架 | 锁定最近目标，沿原轨迹折返穿过身后 | 冷却、数量、范围、速度、数量加成、忽略持续 | 1/0/6/2.9 | 1/0/9/2 | 3/0/27/2 | 5/0/45/2 | 折返点以飞行时间决定 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/cross) |
| 6 | 王之圣典 | 经书环绕护身 | 冷却、数量、范围、速度、持续、数量加成 | 0/3/0/2.9 | 0/1/11/3 | 0/4/76/3 | 0/6/150/3 | 旋转半径与重复命中间隔 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/king-bible) |
| 7 | 火焰杖 | 重火球随机锁敌 | 冷却、速度、数量加成、忽略持续 | 1/0/1/2.7 | 3/0/3/3 | 3/0/3/3 | 5/0/5/3 | 火球扇形角度 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/fire-wand) |
| 8 | 大蒜 | 周身灼伤，削弱击退与冰冻抗性 | 冷却、范围、忽略持续、忽略弹速 | 0/0/8/2.9 | 0/0/8/1.3 | 0/0/24/1 | 0/0/24/1 | 抗性削弱的叠加和持续 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/garlic) |
| 9 | 圣水 | 随机落下持续伤害圣水 | 冷却、数量、范围、持续、数量加成、忽略弹速 | 0/1/6/2.7 | 0/1/12/4.5 | 0/4/186/4.5 | 0/6/438/4.5 | 落点分布和瓶体下落动画 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/santa-water) |
| 10 | 符文追踪器 | 穿透敌群，在视野边缘反射 | 冷却、数量、速度、持续、数量加成 | 1/0/4/2.25 | 1/0/5/3 | 3/0/13/3 | 5/0/32/3 | 反射速度和命中间隔 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/runetracer) |
| 11 | 闪电戒指 | 随机雷击多个敌人 | 冷却、数量、范围、数量加成、忽略持续、忽略弹速 | 0/0/3/2.75 | 0/0/2/4.5 | 0/0/25/4.5 | 0/0/58/4.5 | 雷区半径与边缘选敌 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/lightning-ring) |
| 12 | 五芒星 | 抹除视野内杂兵，等级和幸运提高保留掉落的概率 | 冷却 | 0/0/0/2.9 | 0/0/0/90 | 0/0/0/60 | 0/0/0/60 | 首领与任务物品保护沿用本作 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/pentagram) |
| 13 | 白鸽 | 顺时针环形轰炸 | 冷却、数量、范围、数量加成 | 0/0/4/1.55 | 0/0/4/1 | 0/0/65/0.5 | 0/0/120/0.5 | 轰炸区角速度和波次 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/peachone) |
| 14 | 乌翼 | 逆时针环形轰炸 | 冷却、数量、范围、数量加成 | 0/0/4/1.55 | 0/0/4/1 | 0/0/65/0.5 | 0/0/120/0.5 | 反向轰炸间隔与落点 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/ebony-wings) |
| 15 | 红鸾手枪 | 四角连射 | 冷却、数量、穿透、速度、数量加成、忽略持续 | 4/0/4/1.05 | 4/0/4/1.4 | 12/0/36/1.4 | 20/0/60/1.4 | 四向连射的弹速 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/phiera-der-tuphello) |
| 16 | 蓝雀手枪 | 十字连射 | 冷却、数量、穿透、速度、数量加成、忽略持续 | 4/0/4/1.05 | 4/0/4/1.4 | 12/0/36/1.4 | 20/0/60/1.4 | 与红枪的相位及攻击同步 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/eight-the-sparrow) |
| 17 | 猫群 | 猫群游走、争斗或误伤，吃鸡腿强化本局猫群 | 冷却、数量、速度、持续、数量加成 | 0/2/8/1.55 | 0/1/8/5 | 0/3/12/5 | 0/5/123/5 | 争斗与误伤概率、游走速度 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/gatti-amari) |
| 18 | 法力之歌 | 纵向贯穿战场 | 冷却、范围、持续、忽略弹速 | 0/0/10/2.9 | 0/0/10/2 | 0/0/16/2 | 0/0/18/2 | 光柱高度、脉冲节拍 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/song-of-mana) |
| 19 | 暗影齿轮 | 移动布阵，停步射出钻头 | 冷却、数量、持续 | 0/1/1/2.25 | 0/1/17/6 | 0/2/14/6 | 0/2/18/6 | 钻头布置密度和释放速度 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/shadow-pinion) |
| 20 | 时钟柳叶针 | 十二向顺时针扫射，冻结沿线目标 | 冷却、持续、忽略弹速 | 0/0/0/2.1 | 0/0/0/2 | 0/0/0/1 | 0/0/0/1 | 冻结抗性和射线宽度 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/clock-lancet) |
| 21 | 月桂 | 受击消耗护盾，四级与七级各增加一层容量 | 冷却 | 0/0/0/12 | 0/0/0/10 | 0/0/0/8 | 0/0/0/8 | 充能与受击无敌的精确帧 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/laurel) |
| 22 | 神圣之风 | 连续移动蓄力，暴击强化 | 冷却、数量、范围、数量加成 | 0/0/5/1.2 | 0/0/20/2 | 0/0/42/2 | 0/0/72/2 | 移动蓄力的上限与衰减 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/vento-sacro) |
| 23 | 骨头 | 骨片弹射 | 冷却、数量、范围、速度、持续、数量加成 | 1/0/4/1.55 | 1/0/4/3 | 3/0/15/3 | 5/0/25/3 | 骨片弹跳次数和滞留 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/bone) |
| 24 | 樱桃炸弹 | 弹跳樱桃，概率爆裂 | 冷却、数量、范围、速度、数量加成 | 1/0/8/2.7 | 1/0/8/3 | 2/0/16/3 | 4/0/33/3 | 爆炸概率和伤害半径 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/cherry-bomb) |
| 25 | 矿车 | 横向冲撞，数量增加反弹次数 | 冷却、范围、速度、忽略持续 | 1/0/4/1.55 | 2/0/7/5.5 | 2/0/8/5.5 | 2/0/12/5.5 | 轨道高度和来回次数 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/carrello) |
| 26 | 星尘花 | 移动加速抛射，满级击杀有机会掉落血石 | 冷却、数量、速度、持续、忽略弹速 | 2/0/6/5.5 | 1/0/3/3.3 | 2/0/6/3.3 | 2/0/6/3.3 | 花瓣落点与移速换算 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/celestial-dusting) |
| 27 | 家具风暴 | 从上方落下弹跳杂物 | 冷却、数量、速度、持续、数量加成 | 3/0/3/1.55 | 3/0/3/4.5 | 7/0/22/4.5 | 9/0/32/4.5 | 家具种类、落点分布 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/la-robba) |
| 28 | 盛典 | 烟火轰炸，偶尔生成光源 | 冷却、数量、范围、数量加成、忽略弹速 | 0/0/5/2.25 | 0/0/1/3 | 0/0/19/2 | 0/0/47/2 | 最终烟火与光源上限 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/greatest-jubilee) |
| 29 | 手镯 | 随机目标三连射 | 冷却、数量、穿透、范围、数量加成 | 3/0/3/2.9 | 3/0/3/1.4 | 4/0/12/1.4 | 6/0/16/1.4 | 弹群散布和进化 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/bracelet) |
| 30 | 糖果盒 | 自选已解锁基础武器 | 机制复核 | 候选 180 | 候选 180 | 候选 180 | 候选 180 | 主武器和图鉴部分重合 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/candybox) |
| 31 | 胜利之剑 | 最近目标连斩，受伤反击 | 冷却、数量、范围、数量加成、忽略持续、忽略弹速 | 0/0/3/1.2 | 0/0/2/1.85 | 0/0/5/1.1 | 0/0/7/1.1 | 连击节奏、反击倍率 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/victory-sword) |
| 32 | 失语之焰 | 向前喷吐烈焰 | 冷却、范围、速度 | 0/0/3/2.7 | 0/0/3/4 | 0/0/9/2.5 | 0/0/9/2.5 | 火焰锥角与燃烧跳数 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/flames-of-misspell) |
| 33 | 蝠翼反击 | 蝙蝠突袭，受伤概率反击 | 冷却、数量、穿透、速度、数量加成、忽略持续 | 0/3/0/1.55 | 10/0/20/8 | 15/0/70/7 | 17/0/90/7 | 反击概率及蝙蝠路径 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/pako-battiliar) |
| 34 | 弹药箱 | 索敌前方，无目标时蓄弹 | 冷却、数量、穿透、范围、数量加成、忽略持续 | 1/0/1/12 | 3/0/3/2 | 8/0/20/2 | 10/0/28/2 | 蓄弹上限与释放间距 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/ammo-appalate) |
| 35 | 榴石 | 齐射反弹炮弹 | 数量加成 | 4/0/20/2.25 | 4/0/20/2.25 | 4/0/20/1.48 | 6/0/29/1.48 | 钢球重力与碰撞 | [资料](https://runandretry.com/vampire-survivors/weapons/garneton/) |
| 36 | 幽冥雷霆 | 暴击留下伤害区，复活增强连暴 | 冷却、数量、范围、数量加成 | 1/0/64/2.75 | 1/0/121/4 | 6/0/126/3.8 | 8/0/113/3.8 | 暴击区间隔和复活倍率 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/unearthly-bolt) |
| 37 | 玻璃舞枪 | 移动、时停与冻结目标增伤 | 冷却、数量、范围、数量加成、忽略持续、忽略弹速 | 0/0/3/1.55 | 0/0/3/1.4 | 0/0/30/1.4 | 0/0/42/1.4 | 时停对枪击的增幅 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/glass-fandango) |
| 38 | 海味拼盘 | 金枪鱼满级开宝箱进化，六次后可选增殖奇迹 | 机制复核 | 候选 6 | 候选 1 | 候选 1 | 候选 1 | 可由图鉴单独携带，特殊箱来源按本作地图适配 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/penshin-fatcha) |
| 39 | 急速金枪鱼 | 逐级加速的鱼雷 | 冷却、数量、速度、数量加成 | 1/0/1/2.25 | 1/0/2/1.2 | 2/0/4/1.2 | 4/0/8/1.2 | 弹速曲线和变形节点 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/tonno-subito) |
| 40 | 风暴金枪鱼 | 延长存续的旋鱼 | 冷却、速度、持续、数量加成 | 1/0/1/2.25 | 1/0/3/4 | 1/0/7/4 | 3/0/16/4 | 持续和回旋形态 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/tonnado) |
| 41 | 淡水金枪鱼 | 随等级加快投掷 | 冷却、持续、数量加成 | 1/0/1/1.8 | 1/0/2/4 | 1/0/2/3.2 | 3/0/5/3.2 | 冷却曲线和波形 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/tonn-omoto) |
| 42 | 天界金枪鱼 | 随等级增加鱼群 | 冷却、数量、范围、数量加成 | 1/0/1/2.25 | 2/0/4/4 | 6/0/12/4 | 8/0/16/4 | 鱼群弹道和编队 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/tonn-oddeeo) |
| 43 | 巨型金枪鱼 | 巨鱼逐级变大，数量加快命中 | 冷却、范围、持续 | 0/1/21/2.25 | 0/1/56/4 | 0/1/77/4 | 0/1/252/4 | 巨大判定框和攻击频率 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/tonne) |
| 44 | 极品金枪鱼 | 随等级提高威力 | 冷却、速度、数量加成 | 1/0/1/2.25 | 2/0/8/4 | 2/0/8/3.8 | 4/0/18/3.8 | 威力成长和终阶效果 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/unsurpassed) |
| 45 | 圣光标枪 | 持续加成长矛数量，强化暴击 | 冷却、数量、范围、忽略弹速 | 4/0/12/1.55 | 3/0/7/6.5 | 5/0/15/5 | 5/0/15/5 | 持续换算与落矛位置 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/santa-javelin) |
| 46 | 大地凝视 | 凝视概率缴械 | 冷却、数量、范围、持续、数量加成、忽略弹速 | 1/0/1/1.55 | 1/0/1/2 | 3/0/3/2 | 5/0/5/2 | 缴械只处理接触攻击 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/gaze-of-gaea) |
| 47 | 魔法石 | 按等级造成固定伤害 | 冷却、数量、范围、速度、数量加成、忽略持续 | 1/0/1/1.55 | 1/0/1/3.5 | 3/0/3/3.1 | 5/0/5/3.1 | 固定伤害的等级换算 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/magi-stone) |
| 48 | 重锤 | 幸运连发，击退并提高暴击 | 数量加成 | 1/0/3/1.2 | 1/0/3/1.2 | 1/0/3/0.79 | 3/0/9/0.79 | 击退未模拟敌人相互碰撞 | [资料](https://runandretry.com/vampire-survivors/weapons/mart-hello/) |
| 49 | 卷轴 | 强项决定毒弹威力、弹速或持续 | 数量加成 | 1/0/1/1.55 | 1/0/1/1.55 | 1/0/1/1.02 | 3/0/3/1.02 | 持续毒伤仍借用本作灼烧 | [资料](https://runandretry.com/vampire-survivors/weapons/vergamena/) |
| 50 | 相位光束 | 数量强化细束光线 | 冷却、数量、范围、忽略持续、忽略弹速 | 0/11/25/1.05 | 0/11/45/5 | 0/11/45/5 | 0/11/45/5 | 光束密度及叠伤上限 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/phas3r) |
| 51 | 混沌符文 | 弹速与持续增加符文爆点 | 冷却、数量、穿透 | 0/0/5/2.25 | 0/0/5/3 | 0/0/8/3 | 0/0/15/3 | 判定点数量与随机布局 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/chaos-rune) |
| 52 | 神授之器 | 自选额外被动 | 机制复核 | 候选 10 | 候选 10 | 候选 10 | 候选 10 | 可选被动使用本作解锁池 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/arma-dio) |
| 53 | 银风 | 风刃环绕，击败概率掉血石 | 冷却、数量、速度、持续、数量加成 | 0/2/0/2.25 | 0/2/22/3 | 0/8/80/3 | 0/10/158/3 | 血石概率与风刃轨迹 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/silver-wind) |
| 54 | 四季 | 四方爆破，数量与持续增伤 | 冷却、范围、忽略弹速 | 0/0/4/10 | 0/0/4/4 | 0/0/84/4 | 0/0/96/4 | 四季爆破顺序 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/four-seasons) |
| 55 | 召唤黑夜 | 头顶展开暗夜区域 | 冷却、数量、持续、数量加成、忽略弹速 | 0/3/24/2.9 | 0/1/24/3 | 0/4/84/3 | 0/6/144/3 | 上方区域形状 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/summon-night) |
| 56 | 幻影长袍 | 定身幻影冻结，概率爆炸 | 冷却、持续、忽略弹速 | 0/1/48/12 | 0/1/48/3 | 0/1/48/3 | 0/1/48/3 | 残影爆炸概率 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/mirage-robe) |
| 57 | 夜之剑 | 受伤反击，贪婪增伤并概率吸血 | 冷却、数量、范围、数量加成、忽略持续、忽略弹速 | 0/0/3/1.2 | 0/0/6/2.2 | 0/0/30/2.2 | 0/0/63/2.2 | 吸血和反击倍率 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/night-sword) |
| 58 | 蓝色泡泡 | 缓慢漂浮的滞留泡沫 | 冷却、数量、范围、数量加成 | 3/0/7/2.25 | 4/0/12/2.6 | 8/0/20/2 | 10/0/30/2 | 泡沫漂移及减速 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/mille-bolle-blu) |
| 59 | 百八念珠 | 八珠环绕，诅咒与幸运差值增伤 | 冷却、忽略持续、忽略弹速 | 0/8/24/2.9 | 0/8/48/8 | 0/8/48/7.7 | 0/8/56/7.7 | 珠子半径及幸运差值 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/108-bocce) |
| 60 | 月之力 | 月光区域内提升威力 | 冷却、持续 | 0/1/48/2.9 | 0/1/48/5 | 0/1/48/4 | 0/1/48/4 | 增幅与站位判定 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/lunarmight) |
| 61 | 月之眼 | 月光区域偶尔跟随角色 | 冷却、持续、数量加成 | 0/2/36/1.55 | 0/8/288/1 | 0/8/288/1 | 0/10/456/1 | 跟随概率和移动速度 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/lunarsight) |
| 62 | 月之牙 | 弯月概率减速 | 冷却、持续、数量加成 | 2/0/2/2.9 | 1/0/1/5 | 1/0/1/5 | 3/0/3/5 | 减速概率和持续 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/lunarbight) |
| 63 | 猩红之针 | 飞针钉住最近敌人 | 冷却、数量、范围、持续、数量加成 | 3/0/3/1.55 | 1/0/1/2 | 5/0/5/1.5 | 7/0/7/1.5 | 定身复用冻结 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/scarlet-needle) |
| 64 | 灰烬之盾 | 贝刃暴击强化 | 冷却、数量、速度、数量加成 | 2/0/2/12 | 1/0/1/2.25 | 3/0/3/2 | 5/0/5/2 | 暴击率与弹道 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/ashella) |
| 65 | 焚灭 | 抹除前方杂兵 | 冷却、范围 | 0/0/0/2.7 | 0/0/0/8 | 0/0/0/6 | 0/0/0/6 | 前方抹除保留关键敌人 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/incineration) |
| 66 | 虚空尖啸 | 强力震退，受伤时反击 | 冷却、数量、范围 | 0/0/8/2.25 | 0/0/8/7.5 | 0/0/48/6.5 | 0/0/72/6.5 | 尖啸反击范围与推力 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/screams-from-the-void) |
| 67 | 漆黑天幕 | 随机抹除并概率留下裂隙 | 冷却、数量、范围、持续、数量加成 | 0/1/0/2.9 | 0/1/12/6 | 0/3/24/6 | 0/4/36/6 | 裂隙生成概率 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/blacken-firmament) |
| 68 | 百八祷言 | 十六珠环绕，诅咒与幸运差值增伤 | 冷却、范围、持续 | 0/16/40/2.9 | 0/16/96/8 | 0/16/168/8 | 0/16/296/8 | 十六珠的旋转节奏 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/108-responsive-prayers) |
| 69 | 火雨 | 轰击最远目标，威力额外增伤 | 冷却、数量、数量加成 | 0/0/1/2.7 | 0/0/2/4 | 0/0/7/4 | 0/0/9/4 | 最远敌人限本作范围 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/firefall) |
| 70 | 炽焰弹 | 扩张火焰，范围增伤 | 冷却、范围、速度、持续 | 0/1/24/2.7 | 0/1/40/6 | 0/1/40/5 | 0/1/48/5 | 火域扩张速度 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/fireball) |
| 71 | 火墙 | 向前铺设火墙，数量延长火墙 | 冷却、数量 | 0/5/20/2.7 | 0/5/50/6 | 0/13/65/6 | 0/17/84/6 | 火墙宽度和持续叠伤 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/firewall) |
| 72 | 苦痛降临 | 数量增伤，转向和暴击追加斩击 | 冷却 | 0/0/3/2.9 | 0/0/3/8 | 0/0/3/6 | 0/0/6/6 | 诅咒代价与变向阈值 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/descent-into-misery) |
| 73 | 咒弦 | 电弦连击附近敌人，弹速增伤 | 冷却、数量、数量加成、忽略持续 | 0/0/3/2.25 | 0/0/1/0.9 | 0/0/6/0.9 | 0/0/8/0.9 | 近敌连锁顺序 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/spellstring) |
| 74 | 咒流 | 扩张法阵，范围增伤 | 冷却、范围、速度、持续 | 0/1/24/2.25 | 0/1/40/1.8 | 0/1/64/1.8 | 0/1/64/1.8 | 扩张区判定间隔 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/spellstream) |
| 75 | 咒击 | 锁定最近目标，威力额外增伤 | 冷却、数量加成、忽略持续 | 0/0/1/1.55 | 0/0/1/3.6 | 0/0/1/2.7 | 0/0/3/2.7 | 近敌打击特效 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/spellstrike) |
| 76 | 裂地巨剑 | 近身剑阵，受击反击 | 冷却、数量、范围、数量加成、忽略持续、忽略弹速 | 0/0/8/1.2 | 0/0/8/2.7 | 0/0/32/2.7 | 0/0/64/2.7 | 反击范围和伤害倍率 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/eskizzibur) |
| 77 | 闪光箭 | 暴击穿云箭，数量转化为伤害 | 冷却、穿透、范围、速度、忽略持续 | 1/0/3/1.05 | 1/0/3/4 | 1/0/3/2 | 1/0/3/2 | 数量转威力系数 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/flash-arrow) |
| 78 | 棱彩飞弹 | 奥术决定环爆附加效果 | 冷却、数量、范围、速度、数量加成、忽略持续 | 0/0/5/2.7 | 0/0/2/2 | 0/0/39/1.5 | 0/0/77/1.5 | 三种奥术的附加效果 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/prismatic-missile) |
| 79 | 暗影仆从 | 暗影随从概率减速 | 冷却、数量、范围、数量加成 | 0/1/0/12 | 0/1/11/2 | 0/3/56/2 | 0/5/129/2 | 随从减速概率 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/shadow-servant) |
| 80 | 派对礼炮 | 彩带多向反弹 | 冷却、速度、持续、数量加成 | 5/0/15/1.55 | 7/0/21/3 | 7/0/21/3 | 9/0/27/3 | 彩带弹跳轨迹 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/party-popper) |
| 81 | 警报 | 推开并伤害周围敌人 | 冷却、忽略持续 | 0/0/8/2.9 | 0/0/8/2.2 | 0/0/8/1.6 | 0/0/16/1.6 | 推离方向和距离 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/report) |
| 82 | 幸运抽奖 | 幸运越低挥击越多 | 冷却、数量、范围、速度、忽略持续 | 0/0/20/2.75 | 0/0/20/6 | 0/0/42/6 | 0/0/64/6 | 低幸运转攻击次数 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/lucky-swipe) |
| 83 | 生命体征扫描 | 按额外数量和自然恢复回复生命 | 冷却、数量、忽略持续、忽略弹速 | 0/0/0/10 | 0/0/0/30 | 0/0/0/15 | 0/0/0/15 | 单人模式无队友治疗 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/lifesign-scan) |
| 84 | 发泄一下 | 数量增加处决次数 | 冷却、数量、范围、数量加成、忽略弹速 | 0/0/0/2.7 | 0/0/0/5 | 0/0/0/4 | 0/0/0/4 | 处决对关键敌人转伤害 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/just-vent) |
| 85 | 清除杂物 | 跟随角色的区域持续发射弹丸 | 冷却、数量、穿透、速度、持续 | 0/1/54/2.25 | 0/2/84/8 | 0/12/672/8 | 0/12/864/8 | 区域发射节拍 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/clear-debris) |
| 86 | 伶牙俐齿 | 正面刺击，恢复增伤 | 冷却、数量、范围、数量加成、忽略持续 | 0/0/3/1.2 | 0/0/3/2 | 0/0/24/2 | 0/0/54/2 | 恢复转伤害倍率 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/sharp-tongue) |
| 87 | 科学真棒 | 踩中矿石引起连环爆炸 | 冷却、数量、范围、忽略弹速 | 0/1/0/2.7 | 0/1/0/12 | 0/8/52/12 | 0/8/87/12 | 触发距离与爆破分布 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/science-rocks) |
| 88 | 帽子 | 随机弹速、反弹次数与伤害 | 冷却、数量、范围、速度、持续、数量加成 | 3/0/14/2.25 | 3/0/14/2 | 6/0/30/2 | 8/0/41/2 | 随机属性组合 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/hats) |
| 89 | 长枪 | 朝前连续扫射 | 冷却、穿透、数量加成、忽略持续 | 4/0/4/0.578 | 1/0/1/0.2 | 1/0/2/0.1 | 3/0/6/0.1 | 连射间距和后坐力 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/long-gun) |
| 90 | 短枪 | 水平短程衰减连射 | 冷却、数量、穿透、数量加成、忽略持续 | 4/0/4/1.05 | 3/0/3/2 | 7/0/21/2 | 9/0/27/2 | 伤害衰减曲线 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/short-gun) |
| 91 | 散弹枪 | 正面宽幅散射 | 冷却、数量、速度、数量加成、忽略持续 | 7/0/7/1.85 | 3/0/3/1.9 | 11/0/11/1.3 | 13/0/13/1.3 | 扇面覆盖角 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/spread-shot) |
| 92 | CU-激光 | 前方贯穿激光 | 冷却、数量、速度、持续、数量加成 | 1/0/3/1.55 | 1/0/3/3.6 | 3/0/7/3.6 | 5/0/13/3.6 | 激光持续与命中频率 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/c-u-laser) |
| 93 | 火器 | 向最近敌人发射旋转弹 | 冷却、数量、速度、数量加成 | 3/0/3/1.55 | 4/0/4/1.2 | 6/0/6/1.2 | 8/0/8/1.2 | 旋转半径和目标重选 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/firearm) |
| 94 | 音速绽放 | 向前发射逐渐变大的声波 | 冷却、数量、穿透、范围、持续、数量加成 | 1/0/3/1.85 | 1/0/1/3 | 3/0/9/2 | 5/0/13/2 | 成长判定框曲线 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/sonic-bloom) |
| 95 | 返校小姐 | 追踪并爆炸 | 冷却、数量、穿透、数量加成、忽略持续 | 1/0/8/2.7 | 3/0/24/2 | 5/0/40/1.8 | 7/0/56/1.8 | 追击转弯速度 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/homing-miss) |
| 96 | 潜水员水雷 | 贴着战场边缘移动的爆雷 | 冷却、数量、范围、速度、持续 | 1/0/0/2.7 | 1/0/0/3 | 4/0/0/2 | 4/0/0/2 | 沿视野边界近似墙面 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/diver-mines) |
| 97 | 刀刃弩 | 追踪并在命中点旋转切割 | 冷却、数量、速度、持续、数量加成 | 1/0/16/1.55 | 1/0/26/3.2 | 3/0/78/3 | 5/0/130/3 | 驻留锯片的重复伤害 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/blade-crossbow) |
| 98 | 棱镜少女 | 棱镜光束概率冻结 | 冷却、数量、范围、速度、数量加成 | 2/0/6/2.1 | 1/0/3/3 | 2/0/6/2 | 4/0/12/2 | 冻结概率 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/prism-lass) |
| 99 | 金属爪 | 失血时加快爪击 | 冷却、数量、范围、数量加成、忽略持续、忽略弹速 | 0/0/3/1.082 | 0/0/3/2.705 | 0/0/45/1.803 | 0/0/63/1.803 | 缺血攻速曲线 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/metal-claw) |
| 100 | 炼金鞭 | 每次击败首领永久强化本局鞭击 | 冷却、数量、范围、数量加成、忽略持续、忽略弹速 | 0/0/5/1.2 | 0/0/5/1.5 | 0/0/12/1.5 | 0/0/32/1.5 | 首领计数范围 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/alchemy-whip) |
| 101 | 风鞭 | 成长增幅强化风鞭 | 冷却、数量、范围、数量加成 | 0/0/5/1.2 | 0/0/5/1.55 | 0/0/12/1.35 | 0/0/32/1.35 | 成长换算 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/wind-whip) |
| 102 | 白金鞭 | 每三次挥击追加四向弹 | 冷却、数量、穿透、范围、速度、数量加成 | 0/0/5/1.2 | 0/0/5/3 | 0/0/24/2 | 0/0/36/2 | 第三击弹道数量 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/platinum-whip) |
| 103 | 龙水鞭 | 每七次挥击追加蛇形龙弹 | 冷却、数量、范围、持续、数量加成 | 0/0/5/1.2 | 0/0/5/1.5 | 0/0/12/1.5 | 0/0/32/1.5 | 第七击龙形飞行轨迹 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/dragon-water-whip) |
| 104 | 音速鞭 | 诅咒提高处决概率 | 冷却、数量、范围、数量加成 | 0/0/4/1.2 | 0/0/4/4 | 0/0/15/4 | 0/0/35/4 | 诅咒和处决率 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/sonic-whip) |
| 105 | 漆黑鞭 | 锁敌鞭击留下直线伤害区 | 冷却、数量、范围 | 0/8/26/1.2 | 0/8/61/2.5 | 0/8/106/1.5 | 0/8/145/1.5 | 线状鞭痕判定 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/jet-black-whip) |
| 106 | 圣灰鞭 | 锁敌鞭击引发连环爆炸 | 冷却、数量、数量加成、忽略持续 | 0/0/11/1.2 | 0/0/9/2.5 | 0/0/18/2.5 | 0/0/43/2.5 | 连爆中心和半径 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/vibhuti-whip) |
| 107 | 虚空鞭 | 锁敌鞭击留下垂直伤害区，生命上限增伤 | 冷却、数量、范围、忽略持续、忽略弹速 | 0/8/16/1.2 | 0/8/56/2.5 | 0/8/116/1.5 | 0/8/166/1.5 | 垂直伤害区长度 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/vanitas-whip) |
| 108 | 手里剑 | 朝前投掷手里剑 | 冷却、数量、穿透、数量加成 | 3/0/6/2.25 | 1/0/2/1.2 | 6/0/16/1.2 | 8/0/20/1.2 | 飞镖散角与穿透 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/shuriken) |
| 109 | 弯刀 | 随机锁敌旋转飞刀 | 冷却、数量、穿透、持续、数量加成 | 1/0/2/1.05 | 1/0/1/2.5 | 3/0/6/2.5 | 5/0/15/2.5 | 刀刃旋转和飞行曲率 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/curved-knife) |
| 110 | 标枪 | 固定向右贯穿 | 冷却、数量、穿透、数量加成 | 1/0/3/1.55 | 1/0/2/1.5 | 4/0/12/1.5 | 6/0/14/1.5 | 固定方向的坐标基准 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/javelin) |
| 111 | 铁饼 | 防御飞盘拦截弹丸 | 冷却、数量、范围、数量加成 | 0/1/0/2.25 | 0/1/11/4 | 0/3/52/3.4 | 0/5/117/3.4 | 拦截弹体的范围 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/discus) |
| 112 | 铁球 | 护甲强化铁球 | 冷却、范围、数量加成 | 1/0/1/1.55 | 1/0/1/4 | 1/0/2/3.4 | 3/0/10/3.4 | 铁球惯性 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/iron-ball) |
| 113 | 银色左轮 | 重型左轮六连射 | 冷却 | 6/0/6/1.05 | 6/0/6/4 | 6/0/6/3 | 6/0/6/3 | 六发射击间距 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/silver-revolver) |
| 114 | 手榴弹 | 投掷爆炸手雷 | 冷却、数量、范围、数量加成 | 1/0/8/2.7 | 1/0/8/3.3 | 3/0/24/2.3 | 5/0/40/2.3 | 引信及抛掷距离 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/hand-grenade) |
| 115 | 酒杯 | 随机投掷爆裂酒杯 | 冷却、数量、范围、速度、数量加成 | 1/0/8/10 | 1/0/8/3 | 4/0/20/3 | 6/0/48/3 | 酒杯破裂半径 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/wine-glass) |
| 116 | 怒火 | 持续灼烧，消散时爆炸 | 冷却、数量、范围、持续、数量加成 | 0/1/48/2.7 | 0/3/108/7 | 0/6/456/6 | 0/8/864/6 | 持续火域结束爆炸 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/raging-fire) |
| 117 | 冰牙 | 直线生成寒冰区域 | 冷却、数量、范围、持续 | 0/11/30/2.1 | 0/11/65/7 | 0/11/70/6 | 0/11/108/6 | 冰区排列与冻结时长 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/ice-fang) |
| 118 | 烈风 | 向后发射风弹 | 冷却、数量、范围、速度、数量加成 | 4/0/4/2.25 | 1/0/1/7 | 4/0/4/7 | 6/0/6/7 | 背射扇角 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/gale-force) |
| 119 | 落石 | 从固定位置发射岩石 | 冷却、数量、范围、持续 | 3/0/3/2.25 | 1/0/1/10 | 4/0/4/9 | 4/0/4/9 | 定点位置选择 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/rock-riot) |
| 120 | 雷光 | 固定方位落雷 | 冷却、数量、范围、持续、数量加成 | 0/0/4/2.75 | 0/0/3/8 | 0/0/14/6.5 | 0/0/55/6.5 | 定点落雷顺序 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/fulgur) |
| 121 | 魔泡 | 缓慢漂移的气泡 | 冷却、数量、范围、速度、持续、数量加成 | 0/3/38/2.25 | 0/1/35/7 | 0/4/100/6 | 0/6/252/6 | 气泡漂移速度 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/keremet-bubbles) |
| 122 | 妖咒 | 移动诅咒区，诅咒增伤 | 冷却、数量、范围、速度、持续、数量加成 | 0/1/25/1.55 | 0/3/67/10 | 0/6/166/8.5 | 0/8/320/8.5 | 诅咒区路径 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/hex) |
| 123 | 治愈 | 圣光阵伤敌并治疗 | 冷却、范围、持续 | 0/1/48/10 | 0/1/0/7 | 0/1/0/6 | 0/1/0/6 | 治疗频率和上限 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/refectio) |
| 124 | 钉头锤 | 数量增加重锤打击次数 | 冷却、范围、持续 | 0/0/3/1.2 | 0/0/3/3.5 | 0/0/6/3.5 | 0/0/18/3.5 | 多段攻击间距 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/mace) |
| 125 | 星链锤 | 滞留链球，恢复增伤 | 冷却、数量、范围、速度、持续、数量加成 | 2/0/6/1.55 | 1/0/1/4 | 3/0/3/3 | 5/0/5/3 | 滞留弹碰撞半径 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/star-flail) |
| 126 | 月影长枪 | 横向转身时追加回旋斩 | 冷却、数量、范围、数量加成 | 0/0/3/1.55 | 0/0/3/3 | 0/0/18/2.5 | 0/0/45/2.5 | 转身攻击判定 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/alucard-spear) |
| 127 | 三叉戟 | 三叉戟在固定位置刺击 | 冷却、数量、范围 | 0/0/5/1.55 | 0/0/5/2 | 0/0/11/1.6 | 0/0/20/1.6 | 三叉布局 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/trident) |
| 128 | 铁盾 | 受伤反击滞留弹 | 冷却、数量、范围、速度、持续、数量加成 | 3/0/7/12 | 1/0/3/7 | 4/0/12/7 | 6/0/16/7 | 受伤反击弹数 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/iron-shield) |
| 129 | 守护圆盾 | 防御随从，过量治疗追加攻击 | 机制复核 | 0/2/12/12 | 0/2/34/12 | 0/2/34/7.87 | 0/2/42/7.87 | 过量治疗触发上限 | [资料](https://runandretry.com/vampire-survivors/weapons/guardian-s-targe/) |
| 130 | 魔剑提尔锋 | 回旋魔剑，强化暴击 | 冷却、数量、范围、速度、数量加成 | 1/0/6/1.2 | 1/0/6/4 | 5/0/30/3 | 7/0/38/3 | 回旋与暴击规则 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/tyrfing) |
| 131 | 仿制之剑 | 锁定最近目标斩击 | 冷却、数量、数量加成 | 0/0/1/1.2 | 0/0/1/2 | 0/0/4/2 | 0/0/6/2 | 偶发失手未核实 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/alucart-sworb) |
| 132 | 穿刺剑 | 近刺，弹速增伤 | 冷却、数量、范围、数量加成 | 0/0/3/1.2 | 0/0/18/2.2 | 0/0/24/2 | 0/0/60/2 | 刺击速度换算 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/confodere) |
| 133 | 魔法球 | 双弹反射，数量延长持续 | 冷却、范围、速度、持续 | 2/0/12/1.55 | 2/0/12/5 | 2/0/12/5 | 2/0/12/5 | 数量延时系数 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/globus) |
| 134 | 光学射击 | 双发贯穿光弹 | 冷却、范围、速度、忽略持续 | 2/0/6/1.55 | 2/0/6/4 | 2/0/6/4 | 2/0/8/4 | 双发间距 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/optical-shot) |
| 135 | 右卫刃 | 召唤前方火焰犬首 | 冷却、数量、范围、忽略持续、忽略弹速 | 0/1/10/1.2 | 0/1/24/3 | 0/3/144/3 | 0/3/144/3 | 火犬首攻击方向 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/dextro-custos) |
| 136 | 左卫刃 | 召唤前方冰霜犬首 | 冷却、数量、范围、忽略持续、忽略弹速 | 0/1/10/1.2 | 0/1/24/3 | 0/3/144/3 | 0/3/144/3 | 冰犬首冰冻窗口 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/sinestro-custos) |
| 137 | 中卫刃 | 复仇犬首，受伤强化护甲、恢复和冷却 | 冷却、范围、忽略弹速 | 0/1/15/1.2 | 0/1/25/1.3 | 0/1/45/1 | 0/1/54/1 | 受伤增益叠加 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/centralis-custos) |
| 138 | 支配之怒 | 贯穿血矛，消耗生命 | 冷却、数量、速度、数量加成 | 1/0/3/2.7 | 1/0/3/6 | 3/0/7/5 | 5/0/13/5 | 穿透和扣血代价 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/dominus-anger) |
| 139 | 支配之恨 | 上空落下血雨，消耗生命 | 冷却、数量、穿透、范围、速度、数量加成 | 5/0/5/1.55 | 2/0/6/6 | 4/0/18/5 | 6/0/27/5 | 血雨分布与扣血 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/dominus-hatred) |
| 140 | 支配之痛 | 每级提升威力、弹速、持续和范围，持续消耗生命 | 冷却 | 0/0/0/10 | 0/0/0/1 | 0/0/0/1 | 0/0/0/1 | 属性增幅和生命保底 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/dominus-agony) |
| 141 | 音速冲刺 | 每级加快移动，范围与速度增伤 | 冷却、持续 | 0/0/8/1.2 | 0/0/8/10 | 0/0/8/8 | 0/0/16/8 | 冲刺伤害与移速换算 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/sonic-dash) |
| 142 | 光明 | 顺旋光弹 | 冷却、数量、范围、速度、持续、数量加成 | 3/0/7/2.25 | 1/0/3/6 | 2/0/6/6 | 4/0/12/6 | 光弹旋转轨道 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/luminatio) |
| 143 | 暗影 | 逆旋暗弹 | 冷却、数量、范围、速度、持续、数量加成 | 3/0/7/2.9 | 1/0/3/6 | 2/0/6/6 | 4/0/12/6 | 暗弹旋转轨道 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/umbra) |
| 144 | 晨星 | 自选魔法鞭 | 机制复核 | 候选 8 | 候选 8 | 候选 8 | 候选 8 | 候选按本地归属表 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/morning-star) |
| 145 | 纹章 | 自选猎魔工具 | 机制复核 | 候选 20 | 候选 20 | 候选 20 | 候选 20 | 猎魔工具的解锁限制 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/coat-of-arms) |
| 146 | 秘法典籍 | 自选法术 | 机制复核 | 候选 10 | 候选 10 | 候选 10 | 候选 10 | 法术池的解锁限制 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/belnades-spellbook) |
| 147 | 幽魂剑 | 自选魔法武器 | 机制复核 | 候选 14 | 候选 14 | 候选 14 | 候选 14 | 魔法武器的解锁限制 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/spectral-sword) |
| 148 | 黑檀对话录 | 自选歧义之力 | 机制复核 | 候选 16 | 候选 16 | 候选 16 | 候选 16 | 歧义力量的解锁限制 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/ebony-diabologue) |
| 149 | 疾风剑 | 移动加快剑击 | 冷却、数量、范围、数量加成 | 0/0/3/0.66 | 0/0/3/0.77 | 0/0/30/0.77 | 0/0/42/0.77 | 移动攻速阈值 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/valmanway) |
| 150 | 冰烙剑 | 滞留冰刃概率冰冻 | 冷却、数量、穿透、范围、速度、持续、数量加成 | 2/0/6/2.1 | 1/0/2/3 | 4/0/12/3 | 6/0/18/3 | 滞留冰刃的冻结概率 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/icebrand) |
| 151 | 哥特之箭 | 暴击后追加满额箭雨 | 冷却、数量、速度、数量加成、忽略持续 | 3/0/11/1.05 | 1/0/9/5 | 7/0/15/5 | 9/0/17/5 | 暴击追加弹量和内置冷却 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/arrow-of-goth) |
| 152 | 灵气爆发 | 左右同时爆破 | 冷却、数量、范围、数量加成、忽略持续、忽略弹速 | 0/0/2/2.25 | 0/0/2/5 | 0/0/29/4.2 | 0/0/63/4.2 | 侧向爆点距离 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/aura-blast) |
| 153 | 帝王拳套 | 近身连拳 | 冷却、数量、范围 | 0/0/15/1.2 | 0/0/15/2 | 0/0/24/1.5 | 0/0/48/1.5 | 连拳帧间隔 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/kaiser-knuckle) |
| 154 | 袖珍刀 | 短程小刀 | 冷却、数量、穿透、数量加成 | 1/0/1/1.05 | 1/0/1/1.4 | 4/0/6/1 | 6/0/14/1 | 小刀消失距离 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/pocket-knife) |
| 155 | 锻神像 | 移动留下火焰 | 冷却、范围、持续、忽略弹速 | 0/1/0/1.55 | 0/1/48/10 | 0/1/48/8 | 0/1/48/8 | 移动留痕密度 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/svarog-statue) |
| 156 | 巨魔炸弹 | 落地爆炸，无反弹 | 冷却、数量加成 | 1/0/7/2.7 | 1/0/7/120 | 1/0/7/60 | 3/0/24/60 | 无弹跳炸弹的落点 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/troll-bomb) |
| 157 | 暴雨 | 弹速与持续增强浪潮 | 冷却、速度、持续 | 0/0/8/2.75 | 0/0/8/10 | 0/0/8/10 | 0/0/16/10 | 浪潮形状与传播速度 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/hydro-storm) |
| 158 | 大十字 | 十字圣光 | 冷却、数量 | 0/0/20/2.9 | 0/0/20/36 | 0/0/20/18 | 0/0/24/18 | 十字光柱和复活联动 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/grand-cross) |
| 159 | 召唤幽灵 | 追魂灵弹 | 冷却、穿透、数量加成 | 1/0/1/12 | 1/0/1/1.2 | 1/0/1/1 | 3/0/3/1 | 灵弹寻路 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/summon-spirit) |
| 160 | 噬魂 | 全屏吸魂，击杀转化血石的概率随等级提升 | 冷却 | 0/0/24/1.55 | 0/0/24/120 | 0/0/24/60 | 0/0/24/60 | 血石转化概率 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/soul-steal) |
| 161 | 暗黑裂隙 | 纵向持续裂隙 | 冷却、数量、范围 | 0/23/60/1.55 | 0/23/130/3 | 0/23/200/2 | 0/23/288/2 | 竖向裂隙判定 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/dark-rift) |
| 162 | 剑之兄弟 | 短暂无敌并释放剑波 | 冷却、忽略持续、忽略弹速 | 0/0/8/1.2 | 0/0/8/20 | 0/0/8/14 | 0/0/16/14 | 无敌持续及剑波速度 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/sword-brothers) |
| 163 | 幽灵旋风 | 召唤精灵，偶尔收集魂晶 | 冷却、数量、速度、持续、数量加成 | 0/3/0/2.25 | 0/1/11/8 | 0/3/32/8 | 0/5/79/8 | 拾取范围和概率 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/summon-spirit-tornado) |
| 164 | 蛙鸣 | 跳蛙落地伤敌 | 冷却、数量、数量加成 | 0/3/1/1.55 | 0/1/7/8 | 0/5/34/7 | 0/7/71/7 | 跳跃落点和间隔 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/anura) |
| 165 | 内齿轮 | 齿轮联动，数量与时停拾取增伤 | 冷却、范围、速度 | 0/0/4/2.25 | 0/0/4/10 | 0/0/6/8.5 | 0/0/11/8.5 | 齿轮相位和联动节奏 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/endo-gears) |
| 166 | 摆锤 | 摆锤联动，数量与时停拾取增伤 | 冷却、范围、速度 | 0/0/3/1.55 | 0/0/3/10 | 0/0/6/8.5 | 0/0/12/8.5 | 钟摆幅度与联动节奏 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/peri-pendulum) |
| 167 | 升降机 | 升降联动，数量与时停拾取增伤 | 冷却、速度 | 0/0/5/1.55 | 0/0/5/10 | 0/0/5/10 | 0/0/6/10 | 升降速度与联动节奏 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/myo-lift) |
| 168 | 机关头骨 | 机首联动，数量与时停拾取增伤 | 冷却、速度、持续 | 0/0/5/1.55 | 0/0/5/10 | 0/0/5/8.5 | 0/0/6/8.5 | 机首方向和联动节奏 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/epi-head) |
| 169 | 使魔熔炉 | 选择一名随行使魔，每20级追加攻击，最多三次 | 机制复核 | 1/0/1/1.2 | 候选 10 | 候选 10 | 候选 10 | 接触伤害、复归时间与独立施法间隔按本作适配 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/familiar-forge) |
| 170 | 花剑 | 弹速增伤，闪悟晶刻 | 冷却、数量、数量加成、忽略持续 | 0/0/3/1.2 | 0/0/6/2.35 | 0/0/9/1.35 | 0/0/30/1.35 | 晶刻四段刺击的间距 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/fleuret) |
| 171 | 城镇之剑 | 向前斩击，闪悟燕返 | 冷却、数量、范围、数量加成、忽略持续、忽略弹速 | 0/0/3/1.2 | 0/0/6/3 | 0/0/24/3 | 0/0/36/3 | 燕返回斩延迟 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/town-sword) |
| 172 | 水花双刃 | 持续增伤，闪悟双旋 | 冷却、范围、持续 | 0/0/8/1.05 | 0/0/8/4 | 0/0/16/3 | 0/0/24/3 | 双旋轨道 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/splashers) |
| 173 | 波焰剑 | 向上抛旋剑，闪悟猛牛 | 冷却、数量、范围、数量加成、忽略持续、忽略弹速 | 3/0/6/1.2 | 1/0/2/4 | 2/0/5/4 | 4/0/13/4 | 猛牛三段震击 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/flamberge) |
| 174 | 拳击 | 侧向出拳，闪悟罗刹 | 冷却、数量、范围、数量加成 | 2/0/2/1.2 | 1/0/1/4 | 3/0/3/3.2 | 5/0/5/3.2 | 罗刹出拳间隔 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/punch) |
| 175 | 踢击 | 满血增伤，闪悟雷踢 | 冷却、数量、范围、数量加成、忽略持续、忽略弹速 | 0/0/3/1.2 | 0/0/3/2.5 | 0/0/18/2 | 0/0/30/2 | 雷踢落雷数量 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/kick) |
| 176 | 军刀机枪 | 向前扫射，闪悟冲击波 | 冷却、数量、持续、数量加成 | 5/0/5/1.05 | 1/0/1/4 | 3/0/3/4 | 5/0/5/4 | 冲击波扩散半径 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/saber-machine-gun) |
| 177 | 超级飞弹 | 爆裂弹，闪悟弹道齐射 | 冷却、穿透、速度、数量加成 | 2/0/16/2.7 | 1/0/8/3.25 | 1/0/7/3 | 3/0/27/3 | 齐射追踪和发射间隔 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/super-missile) |
| 178 | 鹰枪 | 近敌连射，闪悟鹰火 | 冷却、数量、范围、数量加成、忽略持续 | 4/0/4/1.05 | 1/0/1/4 | 8/0/8/3.25 | 10/0/10/3.25 | 鹰火目标上限 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/eagle-gun) |
| 179 | 廓尔喀刀 | 分身袭击近敌，闪悟月落 | 冷却、数量、范围、持续、数量加成 | 0/0/3/1.05 | 0/0/1/4 | 0/0/3/3.5 | 0/0/5/3.5 | 月落延迟 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/khukuri) |
| 180 | 双龙 | 水平双击，闪悟掘墓 | 冷却、数量、范围、数量加成、忽略持续、忽略弹速 | 0/0/10/2.25 | 0/0/5/4 | 0/0/15/3 | 0/0/30/3 | 掘墓左右爆发间隔 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/twin-dragon) |
| 181 | 阔斧 | 贯穿战斧，闪悟狱火 | 冷却、数量、持续、数量加成、忽略弹速 | 1/0/3/1.55 | 1/0/3/2.3 | 4/0/12/1.9 | 6/0/16/1.9 | 狱火环形分布 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/bullova) |
| 182 | 血色星芒 | 近敌连击，闪悟血怒使范围与伤害翻倍 | 冷却、数量、数量加成、忽略持续、忽略弹速 | 0/0/3/2.25 | 0/0/2/4 | 0/0/6/3 | 0/0/24/3 | 血怒触发概率 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/sanguine-star) |
| 183 | 长柄刃 | 向前突刺，闪悟神枪 | 冷却、数量、速度、数量加成、忽略持续 | 0/0/6/1.55 | 0/0/6/2.8 | 0/0/18/2.8 | 0/0/30/2.8 | 神枪贯穿和角度 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/glaive) |
| 184 | 灵环 | 范围、弹速、持续或成长达155%时追加对应招式 | 冷却、数量、持续 | 0/0/1/2.9 | 0/0/1/4 | 0/0/4/4 | 0/0/8/4 | 阈值对应招式为本作映射 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/spirit-rings) |
| 185 | 翡翠迁跃 | 随机放逐普通敌人，不掉经验 | 冷却、数量、范围、速度、持续 | 0/0/0/2.9 | 0/0/0/3 | 0/0/0/3 | 0/0/0/3 | 放逐的经验规则按用户要求 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/emerald-rapture) |
| 186 | 直觉 | 自选翡翠立景武器 | 机制复核 | 候选 16 | 候选 16 | 候选 16 | 候选 16 | 候选按本地翡翠武器归属 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/intuition) |
| 187 | 炼狱火场 | 前方火域，击杀强化 | 冷却、范围、持续 | 0/1/12/2.7 | 0/1/24/4 | 0/1/36/4 | 0/1/54/4 | 击杀强化曲线 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/infernolatro) |
| 188 | 香蕉飞镖 | 弧形香蕉，六分之一概率暴击爆炸 | 冷却、数量、速度、数量加成 | 3/0/3/1.55 | 2/0/2/1.2 | 5/0/5/1 | 7/0/10/1 | 香蕉弯曲程度 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/gros-michel) |
| 189 | 斐波那契气泡 | 螺旋喷射，偶尔触发其他武器 | 冷却、数量、范围、数量加成 | 6/0/6/2.25 | 1/0/1/3.6 | 3/0/3/3 | 5/0/5/3 | 联动概率与可触发池 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/fibonacci-spritz) |
| 190 | 星轨增幅器 | 行星环绕，本局金币增伤 | 数量、范围、速度、数量加成 | 0/4/8/2.9 | 0/1/10/2.9 | 0/9/51/1.81 | 0/11/72/1.81 | 金币换算和行星公转 | [资料](https://justgameguides.com/game/vampire-survivors/weapons/celestial-booster) |
