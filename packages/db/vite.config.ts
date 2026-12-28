import { defineConfig } from "vite-plus";

export default defineConfig({
  pack: {
    entry: ["src/index.ts"],
    dts: {
      generator: "tsrs",
    },
    exports: false,
    deps: {
      alwaysBundle: [/^@repo\//],
      neverBundle: true,
      onlyBundle: false,
    },
  },
  test: {
    environment: "node",
  },
});
