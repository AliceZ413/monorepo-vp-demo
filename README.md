# small-fantasy

基于 Vite+ 的 monorepo，包含 Hono API（`apps/api`）、Vue 3 前端（`apps/web`）、Drizzle MySQL 包（`packages/db`）和共享环境变量包（`packages/env`）。

## Vite+/vp 教程

Vite+ 将 Vite、Rolldown、Vitest、tsdown、Oxlint、Oxfmt 和任务运行器整合在一起，统一通过 `vp` 命令使用。本项目要求 Node.js `>=22.18.0`，开发时使用 pnpm 管理依赖，node.js和pnpm都可以交由`vp`来管理。

### 安装全局 vp

macOS / Linux：

```bash
curl -fsSL https://vite.plus | bash
```

Windows PowerShell：

```powershell
irm https://vite.plus/ps1 | iex
```

安装完成后打开一个新的终端，检查安装是否成功：

```bash
vp --version
vp help
```

全局 `vp` 是独立的命令行工具，可以管理 Node.js 和包管理器，也可以在不同项目之间使用。

### 安装项目局部 vp

进入项目根目录，安装项目依赖：

```bash
vp install
```

这会根据 `pnpm-lock.yaml` 安装所有依赖，包括项目局部的 `vite-plus`。局部命令位于 `node_modules/.bin/vp`，整个 workspace 共用根目录安装的这一份。

如果只想使用项目局部的 `vp`，可以先自行安装 Node.js 和 pnpm，然后运行：

```bash
pnpm install
pnpm exec vp check
```

也可以直接调用局部命令：

```bash
./node_modules/.bin/vp check
```

本项目已经声明了 `vite-plus` 开发依赖。在其他现有项目中，可以通过 `pnpm add -D -w vite-plus` 为 workspace 根目录添加该依赖，具体配置见 [Vite+ 局部 CLI 文档](https://viteplus.dev/guide/local-cli)。

### 全局 vp 与项目局部 vp 的区别

| 对比项           | 全局 `vp`                                         | 项目局部 `vp`                                           |
| ---------------- | ------------------------------------------------- | ------------------------------------------------------- |
| 安装方式         | 使用 Vite+ 安装脚本安装到系统                     | 作为开发依赖安装到项目的 `node_modules`                 |
| 调用方式         | 在终端直接运行 `vp`                               | `./node_modules/.bin/vp` 或 `pnpm exec vp`              |
| 版本管理         | 使用 `vp upgrade` 升级                            | 版本记录在 `pnpm-workspace.yaml` 和 `pnpm-lock.yaml` 中 |
| 开发、构建和测试 | 项目已安装 `vite-plus` 时，转交给项目局部版本执行 | 使用项目锁定的工具链执行                                |
| 环境管理         | 支持 `vp env`、`vp upgrade` 等命令                | 使用当前终端中的 Node.js 和包管理器                     |
| 查看依赖         | 支持 `vp list` 和 `vp pm list`                    | 支持 `vp pm list`，不支持顶层的 `vp list`               |

日常开发建议同时安装两者：全局命令方便在终端中使用，项目局部依赖保证团队成员使用相同版本的工具链。升级全局 `vp` 不会改变项目局部的 `vite-plus` 版本。

`vp run`、`vpx` 和包管理器运行的脚本会优先使用 `node_modules/.bin` 中的局部 `vp`。因此，在终端里执行 `vp list` 可以正常返回结果，但在脚本中调用同样的命令会报错。编写项目脚本时，请使用两者都支持的 `vp pm list`：

```bash
# 全局 vp
vp list --filter api --prod

# 全局和项目局部 vp 都支持
vp pm list --filter api --prod --json
```

查看当前项目和全局环境使用的工具版本：

```bash
vp toolchain
vp toolchain --global
```

升级时，全局命令和项目依赖需要分别处理：

```bash
# 升级全局 vp
vp upgrade

# 升级项目局部的 Vite+ 工具链
vp migrate
```

### 常用命令

`vp <命令>` 执行内置命令，`vp run <名称>` 执行 `package.json` 中的脚本或 `vite.config.ts` 中的任务。例如，`vp run dev` 会同时启动本项目的 API 和前端开发服务。

| 命令                              | 说明                       |
| --------------------------------- | -------------------------- |
| `vp install`                      | 安装项目依赖               |
| `vp add --filter web <包名>`      | 给指定应用添加依赖         |
| `vp add -D --filter api <包名>`   | 给指定应用添加开发依赖     |
| `vp run dev`                      | 启动开发服务               |
| `vp run -r build`                 | 构建所有 workspace 项目    |
| `vp run api#build`                | 构建指定项目               |
| `vp -C apps/web dev`              | 在指定目录中执行命令       |
| `vp run -r test`                  | 运行所有项目的测试         |
| `vp check`                        | 检查格式、代码规范和类型   |
| `vp check --fix`                  | 检查并自动修复格式等问题   |
| `vp fmt`                          | 格式化代码                 |
| `vp lint`                         | 检查代码规范               |
| `vpx ./scripts/release.ts --help` | 直接运行 TypeScript 脚本   |
| `vp env doctor`                   | 诊断运行环境和包管理器问题 |

使用 `vp <命令> --help` 可以查看某个命令的详细用法。本地文档位于 `node_modules/vite-plus/docs`，在线文档见 [Vite+ 文档](https://viteplus.dev/guide/)。

## 项目初始化

1. 安装依赖：

```bash
vp install
```

2. 创建名为 `small_fantasy` 的本地 MySQL 数据库，然后复制环境变量示例文件，并填入本地 MySQL 密码：

```bash
cp .env.example .env
```

3. 执行数据库迁移：

```bash
vp run db:migrate
```

开发环境会读取根目录的 `.env` 文件。Node 应用通过 `@repo/env` 加载该文件，前端由 Vite 读取其中以 `VITE_` 开头的变量。

## 开发

运行完整检查，包括格式检查、代码规范检查、类型检查、测试和构建：

```bash
vp run ready
```

运行测试：

```bash
vp run -r test
```

构建整个 monorepo：

```bash
vp run -r build
```

启动 API 和前端开发服务：

```bash
vp run dev
```

前端地址为 `http://127.0.0.1:5173`，开发服务会将 `/api` 和 `/health` 代理到 `3000` 端口上的 API。

修改数据库表结构后，生成迁移文件：

```bash
vp run db:generate
```

## 发布到服务器

在开发机上构建所有应用：

```bash
vp run release -- --api-base-url https://api.example.com
```

`--api-base-url` 必须是浏览器能够访问的 API 地址，该地址会在构建时写入前端文件。

发布工具会自动发现 workspace 中的应用，并将每个应用输出到 `release/<应用名>/`。workspace 内部包会打包进使用它们的应用。每个 Node 应用都有自己的 `package.json`，其中列出需要通过 npm 安装的外部依赖。

只构建指定应用，或只构建有变化的应用：

```bash
vp run release -- --target api
vp run release -- --target web --api-base-url https://api.example.com
vp run release -- --target api,web --api-base-url https://api.example.com

# 与每个应用上一次的本地构建比较
vp run release -- --changed --api-base-url https://api.example.com

# 与指定的 Git 提交或标签比较，例如上次部署的版本
vp run release -- --since <git-ref> --api-base-url https://api.example.com
```

修改共享包时，依赖该包的应用也会被选中。`--changed` 记录的是本地构建状态，无法得知哪些内容已经上传到服务器。如果需要与已部署的版本比较，请使用 `--since <上次部署的提交或标签>`。发布工具只替换选中应用的目录；如果构建失败，会保留原有产物。

`release` 任务定义在根目录的 `vite.config.ts` 中，并关闭了缓存，确保每次执行都会检查或生成发布产物。

### 新增应用

在 `apps/` 下创建应用，运行 `vp install`，然后可以在该应用的 `package.json` 中添加 `release` 配置：

```json
{
  "name": "worker",
  "scripts": {
    "build": "vp pack"
  },
  "release": {
    "type": "node",
    "dist": "dist",
    "pm2": {
      "name": "small-fantasy-worker",
      "script": "index.mjs",
      "requiredEnv": ["DATABASE_URL"],
      "env": {
        "PORT": "3001"
      }
    }
  }
}
```

- `type`：应用类型，可选 `node` 或 `static`。
- `dist`：相对于应用目录的构建输出目录，默认为 `dist`。
- `requiredEnv`：构建时必需的环境变量列表。可以通过 `--env NAME=value` 传入，也可以在终端中设置。
- `copy`：需要额外复制的文件或目录，键是相对于应用目录的源路径，值是应用发布目录中的目标路径。迁移文件的配置可参考 `apps/api/package.json`。
- `pm2`：PM2 进程配置。`pm2.env` 中的值是默认值，服务器上的同名环境变量可以覆盖它们。设置为 `false` 时不生成 PM2 进程。
- 发布工具优先运行应用的 `release` 脚本；如果没有该脚本，则运行 `build` 脚本。
- 没有 `release` 配置的应用也会自动加入发布。包含 `index.html` 的应用会被视为静态应用，其他应用会被视为 Node 应用。
- 设置 `"release": false` 可以排除某个应用。`packages/` 下的包只有声明了 `release` 配置时才会单独发布。

Node 应用应将 workspace 内部包打进构建产物，并把外部依赖保留为运行时依赖，配置方式见 `apps/api/vite.config.ts`。

### 上传并启动

首次发布时上传整个目录：

```bash
rsync -avz --delete --exclude='node_modules/' release/ user@your-server:/opt/small-fantasy/
```

如果服务器上仍保留旧版发布目录结构，切换到新结构后，请删除旧版根目录下的 `migrate.mjs`、`drizzle/`、`package.json`、`package-lock.json` 和 `node_modules/`。

在服务器上设置生产环境变量，安装依赖，执行数据库迁移，然后启动 PM2：

```bash
cd /opt/small-fantasy
export NODE_ENV=production
export DATABASE_URL='mysql://USER:PASSWORD@127.0.0.1:3306/small_fantasy'
export CORS_ORIGINS='https://web.example.com'
export PORT=3000
npm install --prefix api --omit=dev
node api/migrate.mjs
pm2 start ecosystem.config.cjs
pm2 save
```

使用 Shipit 发布时，`vpx shipit production release` 会在切换 `current` 后通过 SSH 执行 PM2 的 `startOrRestart`。远端需要在 Bash 登录环境中配置 fnm，并将已安装 PM2 的 Node.js 版本设为 fnm 的 `default`；该 Node.js 版本需满足项目要求（>=22.18.0）。

### 更新单个应用

上传静态应用：

```bash
rsync -avz release/web/ user@your-server:/opt/small-fantasy/web/
```

保留之前带哈希值的静态资源，可以让已经打开的页面继续加载这些资源。

上传 Node 应用：

```bash
rsync -avz --delete --exclude='node_modules/' release/api/ user@your-server:/opt/small-fantasy/api/
```

在服务器上，如果依赖有变化，运行 `npm install --prefix api --omit=dev`；如果有新的数据库迁移，运行 `node api/migrate.mjs`。然后重启应用：

```bash
pm2 restart small-fantasy-api
```

如果新增了应用或修改了 PM2 配置，还需要上传 `release/ecosystem.config.cjs`，然后应用更改：

```bash
pm2 startOrRestart ecosystem.config.cjs --only small-fantasy-api --update-env
```

服务器只需要 Node.js、npm、PM2 和 MySQL。开发环境读取本地 `.env` 文件，生产环境使用 PM2 注入的环境变量。
