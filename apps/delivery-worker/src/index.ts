import { startWorker } from "@craft/observability";
try {
  startWorker("delivery-worker");
} catch (error) {
  console.error(
    error instanceof Error ? error.message : "Worker startup failed",
  );
  process.exitCode = 1;
}
