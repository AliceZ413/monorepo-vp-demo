function requiredEnv(name) {
  const value = process.env[name];
  if (typeof value !== "string" || value.trim() === "") {
    throw new Error(`${name} is not configured`);
  }
  return value;
}

// The release script fills in the configuration declared by each application.
const definitions = /* RELEASE_APPS */ [];

module.exports = {
  apps: definitions.map((config) => {
    const dir = `${__dirname}/${config.dir}`;
    const env = { NODE_ENV: "production" };
    for (const [name, value] of Object.entries(config.env || {})) {
      env[name] = process.env[name] || value;
    }
    for (const name of config.requiredEnv || []) {
      env[name] = requiredEnv(name);
    }

    if (config.type === "static") {
      return {
        name: config.name,
        cwd: dir,
        script: "serve",
        env: {
          ...env,
          PM2_SERVE_PATH: dir,
          PM2_SERVE_PORT: config.port || 4173,
          PM2_SERVE_SPA: String(config.spa !== false),
          PM2_SERVE_HOMEPAGE: "/index.html",
        },
      };
    }

    return {
      name: config.name,
      cwd: dir,
      script: `${dir}/${config.script || "index.mjs"}`,
      interpreter: process.env.APP_NODE_BINARY || "node",
      instances: 1,
      exec_mode: "fork",
      env,
    };
  }),
};
