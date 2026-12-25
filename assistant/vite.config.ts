import react from "@vitejs/plugin-react";
import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { defineConfig } from "vite";

function readAppVersion(): string {
  try {
    const raw = fs.readFileSync(
      path.resolve(import.meta.dirname, "src-tauri/tauri.conf.json"),
      "utf8"
    );
    const parsed = JSON.parse(raw) as { version?: string };
    return parsed.version || "0.0.0";
  } catch {
    return "0.0.0";
  }
}

function readGitCommit(): string {
  try {
    return execSync("git rev-parse --short HEAD", {
      cwd: import.meta.dirname,
      stdio: ["ignore", "pipe", "ignore"],
    })
      .toString("utf8")
      .trim();
  } catch {
    return "dev";
  }
}

export default defineConfig({
  plugins: [react()],
  define: {
    __APP_VERSION__: JSON.stringify(readAppVersion()),
    __BUILD_COMMIT__: JSON.stringify(readGitCommit()),
  },
  clearScreen: false,
  server: {
    fs: { allow: [path.resolve(import.meta.dirname, "..")] },
    port: 5173,
    strictPort: true,
  },
  envPrefix: ["VITE_", "TAURI_"],
});
