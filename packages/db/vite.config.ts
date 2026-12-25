import { defineConfig } from "vite-plus";

export default defineConfig({
  pack: {
    entry: ["src/index.ts"],
    dts: {
      generator: "tsrs",
    },
    exports: false,
    deps: {
      alwaysBundle: [/^drizzle-orm(\/|$)/, /^mysql2(\/|$)/],
      onlyBundle: false,
    },
  },
  test: {
    environment: "node",
  },
});
