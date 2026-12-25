import { defineConfig } from "vite-plus";

export default defineConfig({
  pack: {
    entry: ["src/index.ts"],
    dts: {
      generator: "tsrs",
    },
    exports: false,
  },
  test: {
    environment: "node",
  },
});
