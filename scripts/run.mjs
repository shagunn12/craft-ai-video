import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { config } from "dotenv";
const root = fileURLToPath(new URL("../", import.meta.url));
const [role, action] = process.argv.slice(2);
if (
  !["web", "worker", "delivery-worker"].includes(role) ||
  !["dev", "start"].includes(action)
)
  throw new Error("Usage: run.mjs <web|worker|delivery-worker> <dev|start>");
config({ path: `${root}/.env.local`, quiet: true, override: false });
const next = `${root}/node_modules/next/dist/bin/next`;
const tsx = `${root}/node_modules/tsx/dist/cli.mjs`;
const args =
  role === "web"
    ? [
        next,
        action,
        "--hostname",
        "127.0.0.1",
        "--port",
        process.env.PORT || "3000",
      ]
    : [
        tsx,
        ...(action === "dev" ? ["watch"] : []),
        `${root}/apps/${role}/src/index.ts`,
      ];
const child = spawn(process.execPath, args, {
  cwd: `${root}/apps/${role}`,
  env: process.env,
  stdio: "inherit",
});
for (const signal of ["SIGINT", "SIGTERM"])
  process.on(signal, () => child.kill(signal));
child.on("error", () => {
  console.error("Could not start process");
  process.exitCode = 1;
});
child.on("exit", (code, signal) => {
  process.exitCode =
    code ?? (signal === "SIGINT" || signal === "SIGTERM" ? 0 : 1);
});
