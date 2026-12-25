import { spawnSync } from "node:child_process";
import { cpSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const rootDir = resolve(import.meta.dirname, "..");
const releaseDir = resolve(rootDir, "release");

function run(command: string, args: Array<string>, env: typeof process.env = process.env): void {
  const result = spawnSync(command, args, {
    cwd: rootDir,
    env,
    stdio: "inherit",
  });

  if (result.status !== 0) {
    throw new Error(`${command} ${args.join(" ")} failed`);
  }
}

function readApiBaseUrl(argv: Array<string>): string | undefined {
  const flagIndex = argv.indexOf("--api-base-url");
  if (flagIndex >= 0) {
    return argv[flagIndex + 1];
  }

  const inlineFlag = argv.find((argument) => argument.startsWith("--api-base-url="));
  if (inlineFlag) {
    return inlineFlag.slice("--api-base-url=".length);
  }

  return process.env.VITE_API_BASE_URL;
}

const apiBaseUrl = readApiBaseUrl(process.argv.slice(2));
if (!apiBaseUrl) {
  throw new Error("pass --api-base-url or set VITE_API_BASE_URL to create a release");
}

const releaseEnv = {
  ...process.env,
  VITE_API_BASE_URL: apiBaseUrl,
};

run("./node_modules/.bin/vp", ["-C", "packages/db", "pack"], releaseEnv);
run("./node_modules/.bin/vp", ["-C", "apps/api", "pack"], releaseEnv);
run("./node_modules/.bin/vp", ["-C", "apps/web", "build"], releaseEnv);

rmSync(releaseDir, { recursive: true, force: true });
mkdirSync(resolve(releaseDir, "api"), { recursive: true });

const migrateOutDir = resolve(releaseDir, ".migrate-pack");
run(
  "./node_modules/.bin/vp",
  ["-C", "apps/api", "pack", "src/migrate.ts", "--out-dir", migrateOutDir, "--format", "esm"],
  releaseEnv,
);
cpSync(resolve(migrateOutDir, "migrate.mjs"), resolve(releaseDir, "migrate.mjs"));
rmSync(migrateOutDir, { recursive: true, force: true });

cpSync(resolve(rootDir, "apps/api/dist/index.mjs"), resolve(releaseDir, "api/index.mjs"));
cpSync(resolve(rootDir, "apps/web/dist"), resolve(releaseDir, "web"), { recursive: true });
cpSync(resolve(rootDir, "packages/db/drizzle"), resolve(releaseDir, "drizzle"), {
  recursive: true,
});
cpSync(
  resolve(rootDir, "ecosystem.config.example.cjs"),
  resolve(releaseDir, "ecosystem.config.cjs"),
);

writeFileSync(
  resolve(releaseDir, "README.md"),
  `# small-fantasy release

Export the production variables, then run:

\`\`\`bash
export NODE_ENV=production
export DATABASE_URL='mysql://USER:PASSWORD@127.0.0.1:3306/small_fantasy'
export CORS_ORIGINS='https://web.example.com'
export PORT=3000
node migrate.mjs
pm2 start ecosystem.config.cjs
\`\`\`
`,
);

process.stdout.write(`release ready: ${releaseDir}\n`);
