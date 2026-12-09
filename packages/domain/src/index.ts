import type { RuntimeMode } from "@craft/contracts";
// Domain approval/revision rules will be implemented with their contract tests.
export function generationEnabled(mode: RuntimeMode): boolean {
  return mode === "connected";
}
