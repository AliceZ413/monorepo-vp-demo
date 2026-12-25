# @repo/env

Shared Node environment loader for this monorepo.

Development reads `.env` from the current directory or its parents. Production skips `.env` files and uses variables already present in the process, such as those injected by PM2.

## Development

```bash
vp test
```
