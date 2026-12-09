import { z } from "zod";
export const runtimeModeSchema = z.enum(["fixture", "connected"]);
export const processRoleSchema = z.enum(["web", "worker", "delivery-worker"]);
export type RuntimeMode = z.infer<typeof runtimeModeSchema>;
export type ProcessRole = z.infer<typeof processRoleSchema>;
export const outputContract = Object.freeze({
  width: 1080,
  height: 1920,
  fps: 30,
  minDurationSeconds: 60,
  maxDurationSeconds: 90,
});
export type RuntimeHealth = {
  service: ProcessRole;
  mode: RuntimeMode;
  status: "alive" | "not_ready";
  readyForJobs: false;
};
