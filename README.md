# 企鹅小屋 · pet-web

在浏览器里领养一只企鹅，照料它的生活，体验学习、工作、旅行和小游戏。项目使用 Vue 3、TypeScript 和 Vite。单机进度存放在当前浏览器的本地存储里，无需登录、Java 服务或数据库。

这是独立维护的非官方项目，与腾讯和原游戏运营方没有隶属或合作关系。公开代码不提供原游戏的素材和台词。

## 快速开始

建议使用 Node.js 22.12 或更高的 22.x 版本以及 npm。在项目根目录执行以下命令。Windows PowerShell 可将 `npm` 换成 `npm.cmd`。

```sh
npm ci
npm run dev:standard
```

在浏览器中打开终端打印的地址。换浏览器、用户配置、域名或端口都会切换存档空间。清除站点数据会删除本机进度。

## 标准版

公开版提供照料、商店、档案、看病、学校与升学考试、工作、旅行、任务、签到、邮箱、池塘、农场、密室及 17 个小游戏。标准版使用独立的题库、物品名称、交互用语及旅行卡片。领养后直接进入小屋。

| 命令 | 用途 |
|---|---|
| `npm run dev:standard` | 固定以标准版启动，即使本机有其他素材 |
| `npm run test:classic` | 逐文件运行规则与内容检查 |
| `npm run verify:standard` | 类型检查、单元测试、标准构建及资源隔离检查 |
| `npm run build` | 生成标准网页到 `dist/` |
| `npm run preview -- --host 127.0.0.1 --port 4174 --strictPort` | 在独立地址预览标准网页 |

入口在 `src/main.ts` 与 `src/ClassicCareApp.vue`。养成规则保存在 `src/classic-*.ts`，题库和旅行配置在 `src/data/`，测试在 `scripts/`。旧原型的 `src/assets/` 保留在本机，不参与当前入口的构建。

## 贡献与公开发行

首次克隆后运行 `git config core.hooksPath .githooks`。在 Windows 上初始化新仓库时，首次暂存后执行 `git update-index --chmod=+x .githooks/pre-commit`，确保在其他系统上也能调用钩子。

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
