# 企鹅小屋 · pet-web

A browser-based virtual pet game built with Vue 3 and TypeScript. Raise a penguin, send it to school, explore new places and play 17 mini-games. Progress stays in your browser.

在浏览器里养一只企鹅。你可以陪它上课、参加升学考试，等它满足岗位要求后，打工赚元宝、到商城买补给。想换换节奏，就去池塘放鱼、到农场播种，或陪它玩一局「雪地接雪花」。

**单机运行** · **本地存档** · **Vue 3 + TypeScript + Vite** · [快速开始](#快速开始) · [功能清单](#功能清单) · [技术架构](#技术架构)

> **公开版说明**　标准版包含养成规则、任务和小游戏。领养后直接进入小屋，当前通过文字、状态条和操作面板反馈宠物状态。标准版未提供角色立绘和孵化动画，运行时无需另找素材包。项目独立维护，与腾讯及原游戏运营方没有隶属或合作关系。

## 快速开始

推荐使用 Node.js 22.12 或更高的 22.x 版本及 npm。标准版无需账号、Java 服务或数据库。

```sh
git clone https://github.com/chenruoyu0319/pet-web.git
cd pet-web
npm ci
npm run dev:standard
```

在浏览器中打开终端打印的地址。Windows PowerShell 用户可将 `npm` 换成 `npm.cmd`。

**第一次游玩**　选择企鹅蛋，取好昵称并领养。打开「照料」查看库存，从「去购物」进入补给商城。点击小屋左上角的昵称查看档案。想先试一局小游戏，可以从「活动 → 游戏」进入「雪地接雪花」。

**存档位置**　进度保存在当前浏览器的 `localStorage` 中。浏览器配置、协议、域名或端口不同，读取的存档也可能不同。清除站点数据会删除进度。项目没有云端存档，独立的 [pet-server](https://github.com/chenruoyu0319/pet-server) 仓库不会自动同步本地进度。

## 功能清单

| 小屋入口 | 可以做什么 |
| --- | --- |
| 档案 | 修改昵称，查看年龄、成长、能力和各科的学历 |
| 照料 | 喂食、清洁、使用玩具，生病时看诊、按处方购药和用药 |
| 补给商城 | 按类别、名称和解锁条件找商品，查看库存与效果，单件购买或合并结算购物车 |
| 养成 → 学习 | 选课、累计课时、参加升学考试。标准版有 36 套题库、360 道题，每次随机抽 3 题，全部答对后升学 |
| 养成 → 打工 | 按等级、能力和学历选择岗位，查看班次、工资和道具奖励。提前结束会放弃当班奖励 |
| 养成 → 旅游 | 出发旅行、查看到访记录和相簿、领取纪念品，完成旅行任务 |
| 活动 → 池塘、农场 | 放养鱼苗、投喂和收鱼，播种、浇水、除草、除虫和收获作物 |
| 活动 → 游戏、密室 | 体验 17 个小游戏，或在密室里躲避机关、拾取道具、闯关和兑换奖励 |
| 活动 → 社区 | 完成打工和旅行委托，交付后领取奖励。委托每天北京时间 06:00 更新 |
| 工具 | 收取邮件附件、查看任务进度、签到领奖，设置成长暂停、提醒和托管 |

<details>
<summary>查看全部 17 个小游戏</summary>

部分游戏在宠物进入幼年后解锁，具体条件见游戏大厅。

| 玩法 | 游戏 |
| --- | --- |
| 节奏与反应 | 雪地接雪花、企鹅打节拍、企鹅动作剧场、泡泡邮差、溪边跳绳、奶酪路口 |
| 移动与控制 | 庭院托球、灯塔下行、弹弹邮包、风铃栈桥、潮汐抄网、雪顶泡泡机 |
| 观察与解谜 | 回声石窟、黑板补格、码头验货、晶脉探采、折光摘星 |

</details>

## 技术架构

应用从 [main.ts](src/main.ts) 挂载 [ClassicCareApp.vue](src/ClassicCareApp.vue)。小屋组件负责协调页面、计时和存档读写，具体玩法由 TypeScript 模块实现。Vite 将标准版打包为可静态托管的网页。

| 关注点 | 设计与源码 |
| --- | --- |
| 页面与交互 | [菜单定义](src/classic-menu.ts) 组织四组入口。各功能使用独立的 Vue 组件，例如 [商城](src/ClassicShop.vue)、[学校](src/ClassicStudy.vue) 和 [游戏大厅](src/ClassicGameHall.vue) |
| 时间与成长 | [养成结算](src/classic-care.ts) 根据存档时间与当前时间计算成长、消耗和活动结果。[日期工具](src/classic-day.ts) 统一处理北京时间和每日重置边界 |
| 玩法规则 | [升学](src/classic-exam.ts)、[打工](src/classic-work.ts)、[旅行](src/classic-travel.ts) 和 [任务](src/classic-work-tasks.ts) 分别处理条件、进度和奖励，界面使用返回结果刷新状态 |
| 多标签页存档 | [小屋组件](src/ClassicCareApp.vue) 在写入前重新读取存档并校验宠物身份。在支持 Web Locks 的浏览器中串行执行存档操作，通过 `storage` 事件同步其他标签页的变化 |
| 内容与构建 | [标准版数据](src/data/) 随代码提供。[Vite 配置](vite.config.ts) 和 [内容加载器](scripts/edition-content.ts) 将个人素材与公开构建分开，[构建检查](scripts/check-classic-build.mjs) 验证输出文件 |

### 从一次升学看数据流

1. [学习页](src/ClassicStudy.vue) 根据当前科目和课时显示考试入口。
2. [考试模块](src/classic-exam.ts) 从对应题库抽题，打乱选项，记录考试所属的宠物和课程。
3. 交卷时重新核对宠物身份和课程进度。如果另一个标签页已经完成升学，旧试卷会失效。
4. 答错时返回错题，全部答对后生成新的学习进度。小屋保存结果，课程与档案读取同一份进度。

想了解规则如何验证，可以从 [学习与考试测试](scripts/classic-study.test.mjs) 开始。

## 开发与验证

在仓库根目录运行以下命令。

| 命令 | 用途 |
| --- | --- |
| `npm run dev:standard` | 始终启动标准版，即使本机存在个人素材 |
| `npm run test:classic` | 使用 Node.js 测试运行器检查玩法规则、边界条件和内容 |
| `npm run verify:standard` | 执行类型检查、测试、标准版构建及资源隔离检查 |
| `npm run build` | 生成标准版静态文件到 `dist/` |
| `npm run preview -- --host 127.0.0.1 --port 4174 --strictPort` | 在独立端口预览已构建的标准版 |

## 贡献与公开发行

参与开发时，在仓库根目录运行 `git config core.hooksPath .githooks`。在 Windows 上初始化新仓库时，首次暂存后执行 `git update-index --chmod=+x .githooks/pre-commit`，确保在其他系统上也能调用钩子。

1. 暂存改动后运行 `npm run check:public`。检查读取 Git 暂存区，拒绝凭据特征、未批准路径、二进制及未经复核的内容表。结果只列文件和行号，不打印命中内容。
2. 变更题库、文本和道具表时，先审查来源与修改差异，使用 LF 换行的 UTF-8 内容计算 SHA-256 并更新 `scripts/public-content.json` 相应项。不要用个人版文件替换标准版表格。
3. 提交后在干净的代码仓库中运行 `npm run release:public`。验证通过后生成 `../releases/public/pet-web/pet-web-public-source-<提交短号>.zip` 和校验文件。仅归档当前提交，不含历史、安装依赖或本地构建产物。命令不会上传文件。

## 本机个人构建

仅使用你有权使用的素材。个人素材包放在同级 `pet-assets/`，也可用进程环境变量 `PET_ASSET_DIR` 指定本机其他目录。它包含 `assets/`、`windows/`、`extras/`、`content/` 与独立许可说明。请将整个目录保留在仓库外。配置无效时会提示缺少的文件。

- `npm run dev` 在本机存在素材时启用个人版，无素材时使用标准版。
- `npm run build:personal` 生成 `dist-personal/`。`npm run preview:personal` 在 http://127.0.0.1:4173/ 预览。
- `npm run verify` 先完成标准版验证，在有素材时再检查个人版文件与内容。
- Windows x64 的 `npm run release:local` 只用于本机备份。个人包和 `source-local` 快照含私有内容，不得上传到公开仓库、公开附件或站点。

## 许可证

前端采用 [GPL-3.0-only](LICENSE)。查看[来源、修改与第三方组件](NOTICE.md)。许可范围不包含个人素材。
