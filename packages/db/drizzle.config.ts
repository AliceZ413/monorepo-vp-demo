import { loadEnv } from "@repo/env";
import { defineConfig } from "drizzle-kit";

import { getDatabaseUrl } from "./src/env.ts";

loadEnv();

export default defineConfig({
  dialect: "mysql",
  schema: "./src/schema.ts",
  out: "./drizzle",
  dbCredentials: {
    url: getDatabaseUrl(),
  },
});
