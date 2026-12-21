# 烬夜地牢 · 无尽远征（CinderfallPixel V2.0）

参照 [Vampire Survivors Wiki](https://vampire.survivors.wiki/) 本体系统架构与 [ENRICHMENT.md](ENRICHMENT.md) 策划规格全面重构的 16-bit 暗黑哥特像素肉鸽生存游戏。支持 Vite 本地开发与单文件完全离线 HTML 打包。

## 核心特色

- **定向手操战斗（无自动转向）**：WASD / 方向键 / 触屏虚拟摇杆控制移动与朝向，脚下金色方向标实时指示攻击方位；近战、弹道与炽炎辣椒火焰喷射严格沿当前朝向攻击，绝不自动锁敌转向。
- **递增刷怪曲线与丰富地图事件**：轻压力开局（16–18 只外围初生怪），随时间平滑提升刷怪频率与上限；含 5 张地图专属**固定地面被动**、**守卫棺材解锁角色**、**黄印隐藏终局遗物（双环+双圣徽）**、**可破坏哥特烛台光源**（掉小幸运草/炽炎辣椒/点金指环）与 **>400 经验宝石自动合并猩红巨晶**。
- **完整 VS 本体内容矩阵**：22 位职业（含「全境之王」）、16 把基础武器（附火/冰/圣/暗/物理元素克制）、16 组宝箱超武进化、4 组二阶合成（Union）、5 连奇迹宝箱赠礼（Gift，突破 6 武器槽）、灰烬飞升变身（Morph）、**23 项被动**（含灰烬魔盒/双环/双圣徽）、22 张灰烬奥术、**18 项官方公式 PowerUp**（含退款）与 **图鉴封印（Seal，上限 5）**。
- **100% 统一 16-bit 哥特像素美术**：通过 `scripts/generate-pixel-assets.mjs` 与像素调色板量化重构全部 10 张原创图集——16 武器 / 16 超武 / 4 合成 / 23 被动 / 16 掉落物 / 12 家族生物怪物（含冰原/熔火/深渊染色）/ 世界道具 / 5 生物群系地砖全部独立高清像素化。
- **维基风格界面与高阶模式**：双排 6×2 武器/被动实图 HUD、升级三选一 + **重随 / 跳过 / 放逐**、**超武突破上限（Limit Break）**、**镜像逆转（Inverse）**、可视化进化/合成/封印图鉴、17 维暂停属性面板 + **暂停银河小地图（Milky Way Map）**。

## 快速开始

需要 Node.js 20+。

```powershell
npm ci
npm run dev            # 启动 Vite 开发服务器
npm run build          # 类型检查 + 构建站点包 + 生成单文件离线包 dist/Cinderfall.html
npm run assets:pixel   # 重新生成 6 张 16-bit 像素图集（武器/被动/怪物/掉落物/世界道具/地砖）
```

构建完成后，直接双击 `dist/Cinderfall.html` 即可在任意现代浏览器中完全离线游玩。

## 测试与验收命令

```powershell
npm test               # 单元测试（数据规模、定向无自动转向、递增刷怪、16超武、4合成、奥术、存档迁移、重放）
npm run test:field     # 60 Hz 完整 15 分钟定向手操征服平衡回归
npm run test:browser   # Playwright Chrome 多端（1024×640 桌面 / 390×844 手机 / 1280×800 冰原）截图验收
npm run test:actions   # 固定种子定向战斗帧截图
npm run test:perf      # 760 敌同屏渲染与脚本耗时压测
```

> 浏览器测试需要本机已安装 Chrome，截图自动输出到 `screenshots/`（已在 `.gitignore` 忽略）。

## 项目结构与文档导航

- **[AGENTS.md](AGENTS.md)**：AI 模型与开发者协作指南（推荐其他模型接手项目时首选阅读）
- **[ENRICHMENT.md](ENRICHMENT.md)**：对标 Vampire Survivors Wiki 的全量策划案、数据表与原创美术资产规格
- **[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)**：代码分层、状态机、空间网格与存档架构
- **[docs/DESIGN.md](docs/DESIGN.md)**：战斗规则、定向手操与数值平衡裁定
- **[docs/VALIDATION.md](docs/VALIDATION.md)**：V1.0 自动化回归与实机截图验收记录
- **[src/data/balance.json](src/data/balance.json)**：全量数据驱动配置表
- **[src/assets/](src/assets/)**：原创像素精灵图集、技能图标集与掉落物贴图
