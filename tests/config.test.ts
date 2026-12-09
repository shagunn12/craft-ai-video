import test from "node:test";
import assert from "node:assert/strict";
import { readConfig, requireScaffoldMode } from "@craft/config";
import { outputContract } from "@craft/contracts";
import { generationEnabled } from "@craft/domain";
import { videoDesign } from "@craft/video";
import type { FrameInterval } from "@craft/timeline";
import type { DatabaseConnection } from "@craft/persistence";
import type { SpeechProvider } from "@craft/providers";

test("fixture boot requires no secrets and returns no secret fields", () => {
  const config = readConfig({ ELEVENLABS_API_KEY: "private-value" }, "worker");
  assert.deepEqual(config, { mode: "fixture", healthPort: 4101 });
  assert.equal(generationEnabled(config.mode), false);
  assert.doesNotThrow(() => requireScaffoldMode(config));
});
test("invalid modes/ports and implicit production mode fail without leaking values", () => {
  for (const env of [
    { CRAFT_MODE: "private-value" },
    { WORKER_HEALTH_PORT: "secret" },
    { WORKER_HEALTH_PORT: "70000" },
    { NODE_ENV: "production" },
  ]) {
    assert.throws(
      () => readConfig(env, "web"),
      (error) =>
        error instanceof Error &&
        !error.message.includes("private-value") &&
        !error.message.includes("secret"),
    );
  }
});
test("connected configuration fails closed and validates role-specific requirements", () => {
  assert.throws(
    () => readConfig({ CRAFT_MODE: "connected" }, "worker"),
    /GEMINI_API_KEY/,
  );
  assert.throws(
    () => readConfig({ CRAFT_MODE: "connected" }, "delivery-worker"),
    /META_APP_SECRET/,
  );
  assert.throws(
    () => requireScaffoldMode({ mode: "connected", healthPort: 4101 }),
    /not implemented/,
  );
});
test("workspace boundaries resolve without live adapters", () => {
  const interval: FrameInterval = { startFrame: 0, endFrame: 30 };
  const ports: [DatabaseConnection | null, SpeechProvider | null] = [
    null,
    null,
  ];
  assert.equal(interval.endFrame, outputContract.fps);
  assert.equal(ports.length, 2);
  assert.ok(videoDesign.background);
});
