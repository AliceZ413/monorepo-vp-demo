// shipitfile.babel.js
import Shipit from "@alicez0413/shipit-cli";
import shipitDeploy from "@alicez0413/shipit-deploy";

// release命令输出目录，如更改了输出目录名，在此处更新
const releaseOutputDir = "release";

function shellQuote(value) {
  return `'${String(value).replaceAll("'", String.raw`'\''`)}'`;
}

async function restartPm2Apps(shipit) {
  const fnm = shipit.config?.pm2?.fnm;
  if (!fnm?.enabled) {
    throw new Error("PM2 deployment requires pm2.fnm.enabled to be true");
  }

  const pm2NodeVersion = fnm.pm2NodeVersion;
  const appNodeVersion = fnm.appNodeVersion;
  if (!pm2NodeVersion || !appNodeVersion) {
    throw new Error("pm2.fnm.pm2NodeVersion and pm2.fnm.appNodeVersion are required");
  }

  const only =
    shipit.environment === "production-api"
      ? "--only api"
      : shipit.environment === "production-web"
        ? "--only web"
        : "";
  const appNodeBinary = `fnm exec --using ${shellQuote(appNodeVersion)} node -p ${shellQuote(
    'require("node:fs").realpathSync(process.execPath)',
  )}`;
  const remoteScript = [
    'eval "$(fnm env --shell bash)"',
    `fnm use ${shellQuote(pm2NodeVersion)}`,
    `app_node_binary="$(${appNodeBinary})"`,
    'test -x "$app_node_binary"',
    `cd ${shellQuote(`${shipit.config.deployTo}/current`)}`,
    `APP_NODE_BINARY="$app_node_binary" pm2 startOrRestart ecosystem.config.cjs ${only} --update-env`,
  ].join(" && ");

  await shipit.remote(`bash -lc ${shellQuote(remoteScript)}`, {});
}

/**
 * 增加shipit release task，兼容deploy任务
 * 命令：vpx shipit [environment] release
 * @param {import('@alicez0413/shipit-cli').default} shipit
 */
function shipitRelease(shipit) {
  shipitDeploy(shipit);

  // deploy:fetch任务结束后，执行deploy:build
  shipit.blTask("deploy:build", ["deploy:fetch"], async () => {
    let cmd = "";
    switch (shipit.environment) {
      case "production-api":
        cmd = "vp run release -- --target api";
        break;
      case "production-web":
        cmd = "vp run release -- --target web";
        break;
      case "production":
        cmd = "vp run release";
        break;
      default:
        break;
    }
    if (cmd) {
      await shipit.local("vp install", {
        cwd: shipit.workspace,
      });
      await shipit.local(cmd, {
        cwd: shipit.workspace,
      });
    } else {
      shipit.log("跳过deploy:build");
    }
  });

  shipit.blTask("deploy:restart", ["deploy:publish"], async () => {
    if (!["production", "production-api", "production-web"].includes(shipit.environment)) {
      shipit.log("跳过deploy:restart");
      return;
    }

    await restartPm2Apps(shipit);
  });

  shipit.task("release", [
    "deploy:init",
    "deploy:fetch",
    "deploy:build",
    "deploy:update",
    "deploy:publish",
    "deploy:restart",
    "deploy:clean",
    "deploy:finish",
  ]);
}

/**
 * 增加shipit pm2 task
 * 命令：vpx shipit [environment] pm2
 * @param {import('@alicez0413/shipit-cli').default} shipit
 */
function shipitPm2(shipit) {
  shipit.blTask("pm2:start", async () => {
    await restartPm2Apps(shipit);
  });

  shipit.task("pm2", ["pm2:start"]);
}

export default Shipit.defineConfig((shipit) => {
  // 注册release task
  shipitRelease(shipit);
  // 注册pm2 task
  shipitPm2(shipit);

  shipit.initConfig({
    default: {
      // if no repositoryUrl: Shipit skips git fetch/checkout and uses this local workspace.
      repositoryUrl: "git@github.com:AliceZ413/monorepo-vp-demo.git",
      branch: "main",
      shallowClone: true,
      // Shipit should upload the already-built production artifacts only.
      // workspace: process.cwd(),
      // keepWorkspace: true,
      dirToCopy: releaseOutputDir,
      deployTo: "/root/deploy/small-fantasy", // /opt/small-fantasy
      keepReleases: 5,
      deploy: {
        remoteCopy: {
          copyAsDir: false,
        },
      },
      servers: {
        host: "47.245.97.103",
        port: 22,
        user: "root",
      },
      pm2: {
        fnm: {
          enabled: true,
          pm2NodeVersion: "default", // PM2 CLI/daemon 使用的 fnm 版本
          appNodeVersion: "22", // 应用进程使用的 fnm 版本
        },
      },
    },
    production: {
      // 发布api和web
      // servers: "user@your-server",
    },
    "production-api": {
      // 只发布api
      // servers: "user@your-server",
      ignores: ["web/**"],
    },
    "production-web": {
      // 只发布web
      // servers: "user@your-server",
      ignores: ["api/**"],
    },
  });
});
