import { Config } from "@remotion/cli/config";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

Config.setEntryPoint("./src/index.ts");

// Auto-detect a pre-installed headless Chromium (cloud / Playwright cache);
// otherwise Remotion downloads its own.
function findBrowser(): string | undefined {
  const roots = ["/opt/pw-browsers", path.join(os.homedir(), ".cache", "ms-playwright")];
  for (const root of roots) {
    try {
      for (const dir of fs.readdirSync(root)) {
        if (!dir.startsWith("chromium_headless_shell")) continue;
        const base = path.join(root, dir);
        const sub = fs.readdirSync(base).find((x) => x.startsWith("chrome-linux") || x.startsWith("chrome-linux64"));
        if (!sub) continue;
        for (const name of ["headless_shell", "chrome-headless-shell"]) {
          const candidate = path.join(base, sub, name);
          if (fs.existsSync(candidate)) return candidate;
        }
      }
    } catch {
      // ignore missing root
    }
  }
  return undefined;
}

const found = findBrowser();
if (found) Config.setBrowserExecutable(found);
Config.setVideoImageFormat("jpeg");
Config.setJpegQuality(92);
