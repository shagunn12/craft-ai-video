import "server-only";
import { readConfig } from "@craft/config";
export function getServerConfig() {
  const config = readConfig(process.env, "web");
  return config;
}
