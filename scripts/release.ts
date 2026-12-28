import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  cpSync,
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  readlinkSync,
  realpathSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { basename, delimiter, dirname, isAbsolute, relative, resolve, sep } from "node:path";
import { parseArgs } from "node:util";

type JsonValue = string | number | boolean | null | Array<JsonValue> | JsonObject;
type JsonObject = { [key: string]: JsonValue };

type Pm2Config = {
  name: string;
  type: "node" | "static";
  script: string;
  requiredEnv: Array<string>;
  env: Record<string, string | number>;
  port: number;
  spa: boolean;
};

type CopyEntry = { from: string; to: string };

type ReleaseConfig = {
  type: "node" | "static";
  dist: string;
  requiredEnv: Array<string>;
  copy: Array<CopyEntry>;
  pm2: Pm2Config | false;
};

type Project = {
  name: string;
  id: string;
  dir: string;
  relativeDir: string;
  version: string;
  scripts: Record<string, string>;
  dependencies: Record<string, string>;
  optionalDependencies: Record<string, string>;
  devDependencies: Record<string, string>;
  release: ReleaseConfig | undefined;
};

type AppState = {
  fingerprint: string;
  pm2: Pm2Config | false;
};

type ReleaseState = Record<string, AppState>;

const rootDir = realpathSync(resolve(import.meta.dirname, ".."));
const releaseDir = resolve(rootDir, "release");
const vp = resolve(rootDir, "node_modules/.bin/vp");
const stateFile = resolve(releaseDir, ".release-state.json");

function isObject(value: unknown): value is JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function object(value: unknown, label: string): JsonObject {
  if (!isObject(value)) {
    throw new Error(`${label} must be an object`);
  }
  return value;
}

function isJson(value: unknown): value is JsonValue {
  if (
    value === null ||
    typeof value === "string" ||
    typeof value === "number" ||
    typeof value === "boolean"
  ) {
    return true;
  }
  if (Array.isArray(value)) {
    return value.every(isJson);
  }
  return typeof value === "object" && Object.values(value).every(isJson);
}

function readJson(path: string): JsonValue {
  const value: unknown = JSON.parse(readFileSync(path, "utf8"));
  if (!isJson(value)) {
    throw new Error(`invalid JSON in ${path}`);
  }
  return value;
}

function string(value: unknown, label: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`${label} must be a non-empty string`);
  }
  return value;
}

function stringRecord(value: unknown, label: string): Record<string, string> {
  if (value === undefined) {
    return {};
  }
  const result: Record<string, string> = {};
  for (const [key, item] of Object.entries(object(value, label))) {
    if (typeof item !== "string") {
      throw new Error(`${label}.${key} must be a string`);
    }
    result[key] = item;
  }
  return result;
}

function stringArray(value: unknown, label: string): Array<string> {
  if (value === undefined) {
    return [];
  }
  if (!Array.isArray(value)) {
    throw new Error(`${label} must be an array of strings`);
  }
  return value.map((item: unknown) => string(item, label));
}

function inside(base: string, path: string, label: string): string {
  const target = resolve(base, path);
  const rel = relative(base, target);
  if (!rel || rel === ".." || rel.startsWith(`..${sep}`) || isAbsolute(rel)) {
    throw new Error(`${label} must be inside ${base}: ${path}`);
  }
  return target;
}

function posix(path: string): string {
  return path.split(sep).join("/");
}

function writeJson(path: string, value: unknown): void {
  writeFileSync(path, `${JSON.stringify(value, null, 2)}\n`);
}

function capture(command: string, args: Array<string>): string {
  return execFileSync(command, args, {
    cwd: rootDir,
    encoding: "utf8",
    maxBuffer: 50 * 1024 * 1024,
  });
}

function readPm2(
  value: unknown,
  id: string,
  type: "node" | "static",
  label: string,
): Pm2Config | false {
  if (value === false) {
    return false;
  }
  const config = value === undefined ? {} : object(value, label);
  const env: Record<string, string | number> = {};
  if (config.env !== undefined) {
    for (const [key, item] of Object.entries(object(config.env, `${label}.env`))) {
      if (typeof item !== "string" && typeof item !== "number") {
        throw new Error(`${label}.env.${key} must be a string or number`);
      }
      env[key] = item;
    }
  }
  const port = config.port ?? 4173;
  if (typeof port !== "number" || !Number.isInteger(port) || port < 1 || port > 65_535) {
    throw new Error(`${label}.port must be a valid port number`);
  }
  if (config.spa !== undefined && typeof config.spa !== "boolean") {
    throw new Error(`${label}.spa must be a boolean`);
  }
  return {
    name: config.name === undefined ? `${id}` : string(config.name, `${label}.name`),
    type,
    script: config.script === undefined ? "index.mjs" : string(config.script, `${label}.script`),
    requiredEnv: stringArray(config.requiredEnv, `${label}.requiredEnv`),
    env,
    port,
    spa: config.spa !== false,
  };
}

function readReleaseConfig(
  manifest: JsonObject,
  id: string,
  dir: string,
  relativeDir: string,
  scripts: Record<string, string>,
): ReleaseConfig | undefined {
  const value = manifest.release;
  if (value === false) {
    return undefined;
  }
  if (value === undefined) {
    if (!relativeDir.startsWith("apps/") || (!scripts.build && !scripts.release)) {
      return undefined;
    }
  }

  const label = `${relativeDir}/package.json release`;
  const config = value === undefined ? {} : object(value, label);
  const inferred = existsSync(resolve(dir, "index.html")) ? "static" : "node";
  const type = config.type ?? inferred;
  if (type !== "node" && type !== "static") {
    throw new Error(`${label}.type must be node or static`);
  }

  const copies: Array<CopyEntry> = [];
  if (config.copy !== undefined) {
    for (const [from, to] of Object.entries(stringRecord(config.copy, `${label}.copy`))) {
      copies.push({ from, to });
    }
  }

  return {
    type,
    dist: config.dist === undefined ? "dist" : string(config.dist, `${label}.dist`),
    requiredEnv: stringArray(config.requiredEnv, `${label}.requiredEnv`),
    copy: copies,
    pm2: readPm2(config.pm2, id, type, `${label}.pm2`),
  };
}

function discoverProjects(): Map<string, Project> {
  const listed = capture(vp, ["pm", "list", "-r", "--only-projects", "--json"]);
  const raw: unknown = JSON.parse(listed);
  if (!Array.isArray(raw)) {
    throw new Error("Invalid workspace project list");
  }

  const projects = new Map<string, Project>();
  for (const item of raw) {
    const entry = object(item, "workspace project");
    const dir = realpathSync(string(entry.path, "workspace project path"));
    if (dir === rootDir) {
      continue;
    }
    const manifest = object(readJson(resolve(dir, "package.json")), `${dir}/package.json`);
    const name = string(manifest.name, `${dir}/package.json name`);
    const id = basename(dir);
    const relativeDir = posix(relative(rootDir, dir));
    const scripts = stringRecord(manifest.scripts, `${name}.scripts`);
    projects.set(name, {
      name,
      id,
      dir,
      relativeDir,
      version: typeof manifest.version === "string" ? manifest.version : "0.0.0",
      scripts,
      dependencies: stringRecord(manifest.dependencies, `${name}.dependencies`),
      optionalDependencies: stringRecord(
        manifest.optionalDependencies,
        `${name}.optionalDependencies`,
      ),
      devDependencies: stringRecord(manifest.devDependencies, `${name}.devDependencies`),
      release: readReleaseConfig(manifest, id, dir, relativeDir, scripts),
    });
  }
  return projects;
}

const projects = discoverProjects();
const projectsByDir = new Map(
  [...projects.values()].map((project) => [project.dir, project] as const),
);

function findInstalled(fromDir: string, name: string): string | undefined {
  let dir = fromDir;
  while (true) {
    const candidate = resolve(dir, "node_modules", name);
    if (existsSync(resolve(candidate, "package.json"))) {
      return realpathSync(candidate);
    }
    const parent = dirname(dir);
    if (parent === dir) {
      return undefined;
    }
    dir = parent;
  }
}

function workspaceDependency(project: Project, name: string, spec: string): Project | undefined {
  const installed = findInstalled(project.dir, name);
  if (installed) {
    const found = projectsByDir.get(installed);
    if (found) {
      return found;
    }
  }
  if (spec.startsWith("workspace:")) {
    const target = spec.slice("workspace:".length);
    const direct = projects.get(name);
    if (direct) {
      return direct;
    }
    for (const candidate of projects.values()) {
      if (target === candidate.name || target.startsWith(`${candidate.name}@`)) {
        return candidate;
      }
    }
    throw new Error(`${project.name}: workspace dependency ${name} was not found`);
  }
  return undefined;
}

function dependencyClosure(project: Project, includeDev: boolean): Array<Project> {
  const visited = new Map<string, Project>();
  function visit(current: Project): void {
    if (visited.has(current.name)) {
      return;
    }
    visited.set(current.name, current);
    const deps = {
      ...current.dependencies,
      ...current.optionalDependencies,
      ...(includeDev ? current.devDependencies : null),
    };
    for (const [name, spec] of Object.entries(deps)) {
      const dependency = workspaceDependency(current, name, spec);
      if (dependency) {
        visit(dependency);
      }
    }
  }
  visit(project);
  return [...visited.values()];
}

function productionDependencies(project: Project): Record<string, string> {
  const result = new Map<string, string>();
  for (const current of dependencyClosure(project, false)) {
    const entries = [
      ...Object.entries(current.dependencies).map(([name, spec]) => ({
        name,
        spec,
        optional: false,
      })),
      ...Object.entries(current.optionalDependencies).map(([name, spec]) => ({
        name,
        spec,
        optional: true,
      })),
    ];
    for (const { name, spec, optional } of entries) {
      if (workspaceDependency(current, name, spec)) {
        continue;
      }
      const installed = findInstalled(current.dir, name);
      if (!installed) {
        if (optional) {
          continue;
        }
        throw new Error(`${current.name}: dependency ${name} is not installed; run vp install`);
      }
      const manifest = object(readJson(resolve(installed, "package.json")), installed);
      const installedName = string(manifest.name, `${installed}/package.json name`);
      const version = string(manifest.version, `${installed}/package.json version`);
      const resolved = installedName === name ? version : `npm:${installedName}@${version}`;
      const previous = result.get(name);
      if (previous && previous !== resolved) {
        throw new Error(
          `${project.name}: version conflict for ${name}: ${previous} and ${resolved}`,
        );
      }
      result.set(name, resolved);
    }
  }
  return Object.fromEntries([...result].sort(([a], [b]) => a.localeCompare(b)));
}

const { values } = parseArgs({
  args: process.argv.slice(2).filter((arg, index, args) => !(arg === "--" && index === 0)),
  options: {
    target: { type: "string", multiple: true },
    changed: { type: "boolean", default: false },
    since: { type: "string" },
    env: { type: "string", multiple: true },
    "api-base-url": { type: "string" },
    help: { type: "boolean", short: "h", default: false },
  },
  strict: true,
});

if (values.help) {
  process.stdout.write(`Usage: vp run release -- [options]

  --target <apps>       Build selected apps, separated by commas (default: all)
  --changed             Build apps changed since their previous local release
  --since <git-ref>     Build apps changed since a Git commit or tag
  --env <NAME=value>    Set a build environment variable (repeatable)
  --api-base-url <url>  Set VITE_API_BASE_URL
`);
  process.exit(0);
}

if (values.changed && values.since !== undefined) {
  throw new Error("use either --changed or --since");
}

const releaseEnv: typeof process.env = { ...process.env };
for (const assignment of values.env ?? []) {
  const separator = assignment.indexOf("=");
  if (separator <= 0) {
    throw new Error(`--env requires NAME=value: ${assignment}`);
  }
  releaseEnv[assignment.slice(0, separator)] = assignment.slice(separator + 1);
}
if (values["api-base-url"] !== undefined) {
  releaseEnv.VITE_API_BASE_URL = string(values["api-base-url"], "--api-base-url");
}

const apps = [...projects.values()]
  .filter((project) => project.release !== undefined)
  .sort((a, b) => a.id.localeCompare(b.id));

const appIds = new Set<string>();
const pm2Names = new Set<string>();
for (const app of apps) {
  if (app.id.startsWith(".") || app.id === "node_modules" || appIds.has(app.id)) {
    throw new Error(`invalid or duplicate release directory: ${app.id}`);
  }
  appIds.add(app.id);
  const pm2 = app.release?.pm2;
  if (pm2) {
    if (pm2Names.has(pm2.name)) {
      throw new Error(`duplicate PM2 process name: ${pm2.name}`);
    }
    pm2Names.add(pm2.name);
  }
}

function readState(): ReleaseState {
  if (!existsSync(stateFile)) {
    return {};
  }
  const raw = object(readJson(stateFile), stateFile);
  const state: ReleaseState = {};
  for (const [id, value] of Object.entries(raw)) {
    const entry = object(value, `${stateFile} ${id}`);
    const pm2 = entry.pm2;
    let parsed: Pm2Config | false = false;
    if (pm2 !== false) {
      const config = object(pm2, `${id}.pm2`);
      if (config.type !== "node" && config.type !== "static") {
        throw new Error(`invalid PM2 state for ${id}`);
      }
      parsed = readPm2(config, id, config.type, `${id}.pm2`);
    }
    state[id] = {
      fingerprint: string(entry.fingerprint, `${id}.fingerprint`),
      pm2: parsed,
    };
  }
  return state;
}

const previousState = readState();

const sharedFiles = new Set([
  "package.json",
  "pnpm-lock.yaml",
  "pnpm-workspace.yaml",
  "vite.config.ts",
  "tsconfig.json",
  "scripts/release.ts",
  "ecosystem.config.example.cjs",
]);

function listSourceFiles(): Array<string> {
  const result = spawnSync(
    "git",
    ["ls-files", "-z", "--cached", "--others", "--exclude-standard"],
    { cwd: rootDir, encoding: "utf8", maxBuffer: 50 * 1024 * 1024 },
  );
  if (result.status === 0) {
    return [...new Set(result.stdout.split("\0").filter(Boolean))].sort();
  }

  const files: Array<string> = [];
  function walk(dir: string): void {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (
        ["node_modules", ".git", "dist", ".history"].includes(entry.name) ||
        entry.name.startsWith(".release-tmp-") ||
        entry.name === ".env" ||
        (entry.name.startsWith(".env.") && entry.name !== ".env.example")
      ) {
        continue;
      }
      const path = resolve(dir, entry.name);
      if (path === releaseDir) {
        continue;
      }
      if (entry.isDirectory()) {
        walk(path);
      } else {
        files.push(posix(relative(rootDir, path)));
      }
    }
  }
  walk(rootDir);
  return files.sort();
}

const sourceFiles = listSourceFiles();
const projectDirs = [...projects.values()].sort(
  (a, b) => b.relativeDir.length - a.relativeDir.length,
);

function ownerOf(file: string): Project | undefined {
  return projectDirs.find((project) => file.startsWith(`${project.relativeDir}/`));
}

function copiedFiles(app: Project): Array<string> {
  const files: Array<string> = [];
  function walk(path: string): void {
    if (!existsSync(path)) {
      return;
    }
    const stat = lstatSync(path);
    if (stat.isDirectory()) {
      for (const entry of readdirSync(path).sort()) {
        walk(resolve(path, entry));
      }
    } else {
      files.push(posix(relative(rootDir, path)));
    }
  }
  for (const copy of app.release?.copy ?? []) {
    walk(resolve(app.dir, copy.from));
  }
  return files;
}

function fingerprint(app: Project): string {
  const closure = new Set(dependencyClosure(app, true).map((project) => project.name));
  const files = new Set(copiedFiles(app));
  for (const file of sourceFiles) {
    const owner = ownerOf(file);
    if (sharedFiles.has(file) || (owner && closure.has(owner.name))) {
      files.add(file);
    }
  }

  const hash = createHash("sha256");
  for (const file of [...files].sort()) {
    const path = resolve(rootDir, file);
    hash.update(`${file}\0`);
    if (!existsSync(path)) {
      hash.update("missing\0");
      continue;
    }
    const stat = lstatSync(path);
    if (stat.isSymbolicLink()) {
      hash.update(readlinkSync(path));
    } else if (stat.isFile()) {
      hash.update(readFileSync(path));
    }
    hash.update("\0");
  }
  for (const name of app.release?.requiredEnv ?? []) {
    hash.update(`${name}=${releaseEnv[name] ?? ""}\0`);
  }
  return hash.digest("hex");
}

function changedSince(ref: string): Set<string> {
  const commit = capture("git", [
    "rev-parse",
    "--verify",
    "--end-of-options",
    `${ref}^{commit}`,
  ]).trim();
  const changed = capture("git", ["diff", "--name-only", "-z", commit, "--"]);
  const untracked = capture("git", ["ls-files", "-z", "--others", "--exclude-standard"]);
  return new Set(`${changed}\0${untracked}`.split("\0").filter(Boolean));
}

let selected = apps;
const targets = (values.target ?? [])
  .flatMap((target) => target.split(","))
  .map((target) => target.trim());

if (targets.length > 0 && !(targets.length === 1 && targets[0] === "all")) {
  const requested = new Set<Project>();
  for (const target of targets) {
    const app = apps.find((candidate) => candidate.id === target || candidate.name === target);
    if (!app) {
      throw new Error(
        `invalid --target: ${target}; expected all or one of: ${apps.map((item) => item.id).join(", ")}`,
      );
    }
    requested.add(app);
  }
  selected = apps.filter((app) => requested.has(app));
}

const fingerprints = new Map(apps.map((app) => [app.id, fingerprint(app)] as const));

function hasPreviousRelease(app: Project): boolean {
  return previousState[app.id] !== undefined && existsSync(resolve(releaseDir, app.id));
}

if (values.changed) {
  selected = selected.filter(
    (app) =>
      !hasPreviousRelease(app) || previousState[app.id]?.fingerprint !== fingerprints.get(app.id),
  );
} else if (values.since !== undefined) {
  const changed = changedSince(values.since);
  selected = selected.filter((app) => {
    if (!hasPreviousRelease(app)) {
      return true;
    }
    const closure = new Set(dependencyClosure(app, true).map((project) => project.name));
    const copies = new Set(copiedFiles(app));
    for (const file of changed) {
      const owner = ownerOf(file);
      if (sharedFiles.has(file) || copies.has(file) || (owner && closure.has(owner.name))) {
        return true;
      }
      for (const copy of app.release?.copy ?? []) {
        const source = posix(relative(rootDir, resolve(app.dir, copy.from)));
        if (file.startsWith(`${source}/`)) {
          return true;
        }
      }
    }
    return false;
  });
}

const legacyArtifacts = [
  "migrate.mjs",
  "drizzle",
  "package.json",
  "package-lock.json",
  "node_modules",
];
const legacyRelease =
  existsSync(resolve(releaseDir, "migrate.mjs")) || existsSync(resolve(releaseDir, "package.json"));

if (legacyRelease && selected.length !== apps.length) {
  throw new Error("release/ uses the previous layout; run a full release once to migrate it");
}

if (selected.length === 0) {
  process.stdout.write("no changed apps to release\n");
  process.exit(0);
}

for (const app of selected) {
  for (const name of app.release?.requiredEnv ?? []) {
    if (!releaseEnv[name]) {
      throw new Error(
        `${app.name}: ${name} is required; set it in the environment or pass --env ${name}=<value>`,
      );
    }
  }
}

// Build workspace dependencies before the apps that use them.
const ordered: Array<Project> = [];
const ordering = new Set<string>();
function order(app: Project): void {
  if (ordering.has(app.name)) {
    return;
  }
  ordering.add(app.name);
  for (const dependency of dependencyClosure(app, true)) {
    if (dependency !== app && selected.includes(dependency)) {
      order(dependency);
    }
  }
  ordered.push(app);
}
for (const app of selected) {
  order(app);
}

function runBuild(app: Project): void {
  const script = app.scripts.release ? "release" : "build";
  if (!app.scripts[script]) {
    throw new Error(`${app.name}: define a build or release script in package.json`);
  }
  const args = ["run", "--no-cache", `${app.name}#${script}`];
  const result = spawnSync(vp, args, {
    cwd: rootDir,
    env: {
      ...releaseEnv,
      PATH: [
        resolve(app.dir, "node_modules/.bin"),
        resolve(rootDir, "node_modules/.bin"),
        releaseEnv.PATH ?? "",
      ].join(delimiter),
    },
    stdio: "inherit",
  });
  if (result.status !== 0) {
    throw new Error(`${app.name}: ${script} failed`);
  }
}

function copyArtifact(source: string, destination: string): void {
  if (!existsSync(source)) {
    throw new Error(`release artifact not found: ${source}`);
  }
  cpSync(source, destination, {
    recursive: true,
    filter: (path) => {
      const name = basename(path);
      return (
        name !== "node_modules" &&
        name !== ".env" &&
        !(name.startsWith(".env.") && name !== ".env.example")
      );
    },
  });
}

const stagingDir = mkdtempSync(resolve(rootDir, ".release-tmp-"));
try {
  const nextState: ReleaseState = { ...previousState };

  for (const app of ordered) {
    const config = app.release;
    if (!config) {
      continue;
    }
    runBuild(app);

    const output = resolve(stagingDir, "apps", app.id);
    mkdirSync(output, { recursive: true });
    copyArtifact(inside(app.dir, config.dist, `${app.name} release.dist`), output);

    for (const copy of config.copy) {
      const source = resolve(app.dir, copy.from);
      const rel = relative(rootDir, source);
      if (rel === ".." || rel.startsWith(`..${sep}`) || isAbsolute(rel)) {
        throw new Error(`${app.name}: copy source must be inside the workspace: ${copy.from}`);
      }
      copyArtifact(source, inside(output, copy.to, `${app.name} release.copy`));
    }

    if (config.type === "node") {
      writeJson(resolve(output, "package.json"), {
        name: app.name,
        version: app.version,
        private: true,
        type: "module",
        ...(config.pm2
          ? {
              main: `./${config.pm2.script}`,
              scripts: { start: `node ${config.pm2.script}` },
            }
          : null),
        dependencies: productionDependencies(app),
      });
    }

    if (config.pm2 && config.pm2.type === "node") {
      const script = inside(output, config.pm2.script, `${app.name} release.pm2.script`);
      if (!existsSync(script)) {
        throw new Error(`${app.name}: PM2 script not found in build output: ${config.pm2.script}`);
      }
    }

    nextState[app.id] = {
      fingerprint: string(fingerprints.get(app.id), `${app.name} fingerprint`),
      pm2: config.pm2,
    };
  }

  const fullRelease = selected.length === apps.length;
  const removed: Array<string> = [];
  if (fullRelease) {
    for (const id of Object.keys(previousState)) {
      if (!appIds.has(id)) {
        removed.push(id);
        delete nextState[id];
      }
    }
  }

  const definitions: Array<Pm2Config & { dir: string }> = [];
  for (const [id, state] of Object.entries(nextState).sort(([a], [b]) => a.localeCompare(b))) {
    if (state.pm2) {
      definitions.push({ ...state.pm2, dir: id });
    }
  }

  const template = readFileSync(resolve(rootDir, "ecosystem.config.example.cjs"), "utf8");
  if (!template.includes("/* RELEASE_APPS */ []")) {
    throw new Error("ecosystem.config.example.cjs is missing the RELEASE_APPS placeholder");
  }
  const ecosystem = template.replace("/* RELEASE_APPS */ []", () =>
    JSON.stringify(definitions, null, 2),
  );

  const nodeApps = apps
    .filter((app) => app.release?.type === "node" && nextState[app.id] !== undefined)
    .map((app) => app.id);

  const installCommands = nodeApps.map((id) => `npm install --prefix ${id} --omit=dev`);
  const readme = `# project release

Export the production variables required by each app, then run:

\`\`\`bash
export NODE_ENV=production
${installCommands.join("\n")}
pm2 start ecosystem.config.cjs
\`\`\`

Run any application-specific migration commands after installing dependencies and before starting PM2.
`;

  // All builds succeeded; replace only the selected applications.
  mkdirSync(releaseDir, { recursive: true });
  const backups = resolve(stagingDir, "backup");
  mkdirSync(backups, { recursive: true });

  for (const app of ordered) {
    const destination = resolve(releaseDir, app.id);
    const output = resolve(stagingDir, "apps", app.id);
    const backup = resolve(backups, app.id);
    if (existsSync(destination)) {
      renameSync(destination, backup);
    }
    try {
      if (app.release?.type === "node" && existsSync(resolve(backup, "node_modules"))) {
        renameSync(resolve(backup, "node_modules"), resolve(output, "node_modules"));
      }
      renameSync(output, destination);
    } catch (error) {
      if (existsSync(resolve(output, "node_modules")) && existsSync(backup)) {
        renameSync(resolve(output, "node_modules"), resolve(backup, "node_modules"));
      }
      if (existsSync(backup) && !existsSync(destination)) {
        renameSync(backup, destination);
      }
      throw error;
    }
  }

  for (const id of removed) {
    rmSync(inside(releaseDir, id, "removed app"), { recursive: true, force: true });
  }
  if (legacyRelease) {
    for (const artifact of legacyArtifacts) {
      rmSync(resolve(releaseDir, artifact), { recursive: true, force: true });
    }
  }

  writeFileSync(resolve(releaseDir, "ecosystem.config.cjs"), ecosystem);
  writeFileSync(resolve(releaseDir, "README.md"), readme);
  writeJson(stateFile, nextState);
} finally {
  rmSync(stagingDir, { recursive: true, force: true });
}

process.stdout.write(
  `release ready (${selected.map((app) => app.id).join(", ")}): ${releaseDir}\n`,
);
