import { z } from "zod";
import { runtimeModeSchema, type ProcessRole } from "@craft/contracts";
const port = z.coerce.number().int().min(1024).max(65535);
const schema = z.object({
  CRAFT_MODE: runtimeModeSchema.default("fixture"),
  WORKER_HEALTH_PORT: port.default(4101),
  DELIVERY_HEALTH_PORT: port.default(4102),
});
const required: Record<ProcessRole, string[]> = {
  web: [
    "MONGODB_URI",
    "MONGODB_DATABASE",
    "BETTER_AUTH_SECRET",
    "BETTER_AUTH_URL",
  ],
  worker: [
    "MONGODB_URI",
    "MONGODB_DATABASE",
    "GEMINI_API_KEY",
    "GEMINI_MODEL",
    "ELEVENLABS_API_KEY",
    "ELEVENLABS_MODEL",
    "ELEVENLABS_MALE_VOICE_ID",
    "ELEVENLABS_FEMALE_VOICE_ID",
    "R2_ENDPOINT",
    "R2_BUCKET",
    "R2_ACCESS_KEY_ID",
    "R2_SECRET_ACCESS_KEY",
  ],
  "delivery-worker": [
    "MONGODB_URI",
    "MONGODB_DATABASE",
    "R2_ENDPOINT",
    "R2_BUCKET",
    "R2_ACCESS_KEY_ID",
    "R2_SECRET_ACCESS_KEY",
    "META_APP_ID",
    "META_APP_SECRET",
    "TOKEN_ENCRYPTION_KEY",
  ],
};
export function readConfig(env: NodeJS.ProcessEnv, role: ProcessRole) {
  const parsed = schema.safeParse(env);
  if (!parsed.success)
    throw new Error(
      `Invalid environment settings: ${parsed.error.issues.map((issue) => issue.path.join(".")).join(", ")}`,
    );
  if (env.NODE_ENV === "production" && !env.CRAFT_MODE)
    throw new Error("CRAFT_MODE must be explicit in production");
  if (parsed.data.CRAFT_MODE === "connected") {
    const missing = required[role].filter((key) => !env[key]?.trim());
    if (missing.length)
      throw new Error(
        `Missing ${role} environment settings: ${missing.join(", ")}`,
      );
  }
  // Return nonsecret runtime configuration only. Adapters will read credentials server-side.
  return {
    mode: parsed.data.CRAFT_MODE,
    healthPort:
      role === "delivery-worker"
        ? parsed.data.DELIVERY_HEALTH_PORT
        : parsed.data.WORKER_HEALTH_PORT,
  };
}
export function requireScaffoldMode(config: ReturnType<typeof readConfig>) {
  if (config.mode !== "fixture")
    throw new Error(
      "Connected adapters are not implemented in this scaffold; use CRAFT_MODE=fixture",
    );
}
