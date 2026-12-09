import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
export default defineConfig([
  ...nextVitals,
  ...nextTs,
  { settings: { next: { rootDir: "apps/web/" } } },
  {
    files: ["apps/web/src/**/*.tsx"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: [
                "@craft/config*",
                "@craft/persistence*",
                "@craft/providers*",
              ],
              message:
                "Keep server configuration and adapters out of UI components.",
            },
          ],
        },
      ],
    },
  },
  globalIgnores(["**/.next/**", "**/next-env.d.ts", "**/node_modules/**"]),
]);
