import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

/** Repository root, whether this file is executed from src/ via tsx or from dist/cli.js. */
export function repoRoot(): string {
  let dir = path.dirname(fileURLToPath(import.meta.url));
  for (let i = 0; i < 8; i++) {
    if (fs.existsSync(path.join(dir, "package.json")) && fs.existsSync(path.join(dir, "src", "cli.ts"))) {
      return dir;
    }
    const parent = path.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  return process.cwd();
}
