# 烬夜地牢 · 无尽远征（CinderfallPixel V1.0）

参照 [Vampire Survivors Wiki](https://vampire.survivors.wiki/) 本体系统架构与 [ENRICHMENT.md](ENRICHMENT.md) 策划规格全面重构的暗黑像素肉鸽生存游戏。支持 Vite 本地开发与单文件完全离线 HTML 打包。

## 核心特色

- **定向手操战斗（无自动转向）**：WASD / 方向键 / 触屏虚拟摇杆控制移动与朝向，脚下金色方向标实时指示攻击方位；近战与弹道武器严格沿当前朝向攻击，取消自动锁敌转向。
- **递增刷怪曲线**：轻压力开局（16–18 只外围初生怪），随时间平滑提升刷怪频率、单波数量与同屏上限；90 秒小首领波、5:00/10:00 奥术守卫、15:00 地图终极首领（征服后可继续无尽或安全撤离）。
- **完整 VS 本体内容矩阵**：22 位职业（含隐藏角色「全境之王」）、16 把基础武器（附带火/冰/圣/暗/物理元素克制）、16 组宝箱超武进化、4 组二阶合成（Union，合槽释放武器栏）、18 项被动（17 维属性）、22 张灰烬奥术（每局最多 3 张）、5 张主题地图与 38 种怪物。
- **维基风格界面与元进度**：双排 6×2 武器/被动实图 HUD、升级三选一 + **重随 / 跳过 / 放逐**、进化与合成可视化图鉴、16/17 维实时暂停属性面板、8 项递进定价 PowerUp 商店（支持一键全额退款重配）。

## 快速开始

需要 Node.js 20+。

```powershell
npm ci
npm run dev            # 启动 Vite 开发服务器
npm run build          # 类型检查 + 构建站点包 + 生成单文件离线包 dist/Cinderfall.html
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
