// Runs the Go backend (:8080) and the Vite dev server (:8081) together (Ctrl+C stops both).
import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const shell = process.platform === "win32";
const backEnv = { ...process.env, PORT: process.env.BACKEND_PORT || "8080" };
const procs = [
  spawn("go", ["run", "."], { cwd: path.join(root, "..", "back"), stdio: "inherit", shell, env: backEnv }),
  spawn("npx", ["vite"], { cwd: root, stdio: "inherit", shell }),
];
const stop = () => procs.forEach((p) => p.kill());
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
procs.forEach((p) => p.on("exit", (code) => { stop(); process.exitCode = code ?? 0; }));
