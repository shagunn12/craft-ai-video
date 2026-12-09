import "server-only";
import { readConfig, requireScaffoldMode } from "@craft/config";
export function getServerConfig() {
  const config = readConfig(process.env, "web");
  requireScaffoldMode(config);
  return config;
}
