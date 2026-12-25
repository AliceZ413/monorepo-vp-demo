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

Build the release on your machine. `VITE_API_BASE_URL` must be the API URL that browsers can reach:

```bash
vp run release -- --api-base-url https://api.example.com
```

This creates `release/` with a standalone API bundle, the web static files, a Node migration runner, SQL files, and PM2 config.

Upload that directory:

```bash
rsync -avz --delete release/ user@your-server:/opt/small-fantasy/
```

On the server, export the production variables, then start migrate and PM2. PM2 injects those values into the API process:

```bash
cd /opt/small-fantasy
export NODE_ENV=production
export DATABASE_URL='mysql://USER:PASSWORD@127.0.0.1:3306/small_fantasy'
export CORS_ORIGINS='https://web.example.com'
export PORT=3000
node migrate.mjs
pm2 start ecosystem.config.cjs
pm2 save
```

The server only needs Node.js, PM2, and MySQL. Development reads the local `.env` file; production uses the variables injected by PM2.
