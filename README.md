# small-fantasy

Vite+ monorepo with a Hono API, a Vue 3 web app, and a Drizzle MySQL package.

## Setup

1. Install dependencies:

```bash
vp install
```

2. Create a local MySQL database named `small_fantasy`, then copy the example env file and fill in your local MySQL password:

```bash
cp .env.example .env
```

3. Apply migrations:

```bash
vp run db:migrate
```

## Development

- Check everything is ready:

```bash
vp run ready
```

- Run the tests:

```bash
vp run -r test
```

- Build the monorepo:

```bash
vp run -r build
```

- Run the API and web dev servers:

```bash
vp run dev
```

The web app is served at `http://127.0.0.1:5173` and proxies `/api` and `/health` to the API on port `3000`.

## Release to a server without Git or pnpm

Build all applications on your development machine:

```bash
vp run release -- --api-base-url https://api.example.com
```

The release tool discovers workspace applications automatically and writes each one to `release/<app>/`. Workspace packages are bundled into the applications that use them. Each Node application gets its own `package.json` containing the external dependencies to install with npm.

Build selected applications or only applications that changed:

```bash
vp run release -- --target api
vp run release -- --target web --api-base-url https://api.example.com
vp run release -- --target api,web --api-base-url https://api.example.com

# Compare with the previous local build of each application
vp run release -- --changed --api-base-url https://api.example.com

# Compare with a Git commit or tag, such as the last deployed version
vp run release -- --since <git-ref> --api-base-url https://api.example.com
```

Changing a shared package also selects the applications that depend on it. `--changed` tracks local builds; it does not record what has been uploaded to the server. Use `--since <last-deployed-ref>` when the comparison should be based on a deployment. Only the selected application directories are replaced, and existing artifacts remain unchanged if a build fails.

### Add an application

Create an application under `apps/`, run `vp install`, and optionally add a `release` configuration to its `package.json`:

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

- `type` is `node` or `static`.
- `dist` is the build output directory, relative to the application. The default is `dist`.
- `requiredEnv` lists build-time environment variables. Pass them with `--env NAME=value` or set them in the shell.
- `copy` maps additional files or directories to destinations in the application's release directory. Source paths are relative to the application. See `apps/api/package.json` for the migration files.
- `pm2` configures the generated PM2 process. Values in `pm2.env` are defaults that server environment variables can override. Set `pm2` to `false` to omit the process.
- The tool runs the application's `release` script if present, otherwise its `build` script.
- Applications without a `release` configuration are included automatically. An application with `index.html` is treated as static; other applications are treated as Node applications.
- Set `"release": false` to exclude an application. A package under `packages/` is released independently only when it declares a `release` configuration.

For Node applications, bundle workspace packages and leave external packages out of the bundle, as configured in `apps/api/vite.config.ts`.

### Upload and start

Upload the full directory for the initial release:

```bash
rsync -avz --delete --exclude='node_modules/' release/ user@your-server:/opt/small-fantasy/
```

If the server still has the previous release layout, remove its old root-level `migrate.mjs`, `drizzle/`, `package.json`, `package-lock.json`, and `node_modules/` after switching to the new layout.

On the server, export the production variables, install dependencies, run migrations, and start PM2:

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

### Update a single application

Upload a static application:

```bash
rsync -avz release/web/ user@your-server:/opt/small-fantasy/web/
```

Previous hashed assets remain available for pages that are already open.

Upload a Node application:

```bash
rsync -avz --delete --exclude='node_modules/' release/api/ user@your-server:/opt/small-fantasy/api/
```

On the server, run `npm install --prefix api --omit=dev` if dependencies changed and `node api/migrate.mjs` if there are new migrations. Then restart the application:

```bash
pm2 restart small-fantasy-api
```

If you add an application or change its PM2 settings, also upload `release/ecosystem.config.cjs`, then apply the change:

```bash
pm2 startOrRestart ecosystem.config.cjs --only small-fantasy-api --update-env
```

The server only needs Node.js, npm, PM2, and MySQL. Development reads the local `.env` file; production uses the variables injected by PM2.
