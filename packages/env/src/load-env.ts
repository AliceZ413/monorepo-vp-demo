import { existsSync } from "node:fs";
import { resolve } from "node:path";

export function loadEnv(): void {
  if (process.env.NODE_ENV === "production") {
    return;
  }

  for (const candidate of [".env", "../.env", "../../.env"]) {
    const path = resolve(process.cwd(), candidate);
    if (existsSync(path)) {
      process.loadEnvFile(path);
      return;
    }
  }
}
