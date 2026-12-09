import { createServer } from "node:http";
import type { ProcessRole, RuntimeHealth, RuntimeMode } from "@craft/contracts";
import { readConfig, requireScaffoldMode } from "@craft/config";
export function health(
  role: ProcessRole,
  mode: RuntimeMode,
  ready = false,
): RuntimeHealth {
  return {
    service: role,
    mode,
    status: ready ? "not_ready" : "alive",
    readyForJobs: false,
  };
}
export function startWorker(role: Exclude<ProcessRole, "web">) {
  const config = readConfig(process.env, role);
  requireScaffoldMode(config);
  const server = createServer((req, res) => {
    const ready = req.url === "/readyz";
    if (req.method !== "GET" || (!ready && req.url !== "/healthz")) {
      res.writeHead(404).end();
      return;
    }
    res.writeHead(ready ? 503 : 200, {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    });
    res.end(JSON.stringify(health(role, config.mode, ready)));
  });
  server.on("error", () => {
    console.error(
      JSON.stringify({ event: "worker_start_failed", service: role }),
    );
    process.exitCode = 1;
  });
  server.listen(config.healthPort, "127.0.0.1", () =>
    console.log(
      JSON.stringify({
        event: "worker_started",
        service: role,
        mode: config.mode,
        port: config.healthPort,
        consumesJobs: false,
      }),
    ),
  );
  const stop = () => {
    server.close(() => {
      console.log(JSON.stringify({ event: "worker_stopped", service: role }));
    });
    server.closeAllConnections();
  };
  process.once("SIGINT", stop);
  process.once("SIGTERM", stop);
  return server;
}
