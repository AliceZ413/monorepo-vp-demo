import { defineConfig } from "vite-plus";

export default defineConfig({
  pack: {
    entry: ["src/index.ts", "src/migrate.ts"],
    dts: false,
    format: ["esm"],
    platform: "node",
    deps: {
      alwaysBundle: [/^@repo\//], // 内部包必须打入bundle
      neverBundle: true,
      onlyBundle: false,
    },
  },
  test: {
    environment: "node",
  },
});
