import type { NextConfig } from "next";
const config: NextConfig = {
  transpilePackages: ["@craft/contracts", "@craft/config"],
  poweredByHeader: false,
};
export default config;
