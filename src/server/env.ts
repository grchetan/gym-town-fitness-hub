import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

let loaded = false;

export function ensureEnvLoaded(): void {
  if (loaded) return;
  loaded = true;

  const envFile = join(process.cwd(), ".env");
  if (!existsSync(envFile)) return;

  try {
    const lines = readFileSync(envFile, "utf8").split(/\r?\n/);
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const eq = trimmed.indexOf("=");
      if (eq <= 0) continue;
      const key = trimmed.slice(0, eq).trim();
      let val = trimmed.slice(eq + 1).trim();
      if (
        (val.startsWith('"') && val.endsWith('"')) ||
        (val.startsWith("'") && val.endsWith("'"))
      ) {
        val = val.slice(1, -1);
      }
      if (!(key in process.env) || !process.env[key]) {
        process.env[key] = val;
      }
    }
  } catch {
    // Ignore read errors on restricted filesystems
  }
}

ensureEnvLoaded();
