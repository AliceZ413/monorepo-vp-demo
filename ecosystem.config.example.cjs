function requiredEnv(name) {
  const value = process.env[name];
  if (typeof value !== "string" || value.trim() === "") {
    throw new Error(`${name} is not configured`);
  }
  return value;
}

module.exports = {
  apps: [
    {
      name: "small-fantasy-api",
      cwd: __dirname,
      script: "./api/index.mjs",
      interpreter: "node",
      instances: 1,
      exec_mode: "fork",
      env: {
        NODE_ENV: "production",
        PORT: process.env.PORT || "3000",
        DATABASE_URL: requiredEnv("DATABASE_URL"),
        CORS_ORIGINS: requiredEnv("CORS_ORIGINS"),
      },
    },
    {
      name: "small-fantasy-web",
      cwd: __dirname,
      script: "serve",
      env: {
        NODE_ENV: "production",
        PM2_SERVE_PATH: "./web",
        PM2_SERVE_PORT: 4173,
        PM2_SERVE_SPA: "true",
        PM2_SERVE_HOMEPAGE: "/index.html",
      },
    },
  ],
};
