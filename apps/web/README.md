# web

Vue 3 frontend for small-fantasy.

## Development

```bash
vp run web#dev
```

The dev server proxies `/api` and `/health` to `http://127.0.0.1:3000`.

## Production

Set `VITE_API_BASE_URL` to the API origin, then build. PM2 serves `dist` on port `4173`.
