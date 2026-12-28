import prettierConfig from "eslint-config-prettier/flat";
import playwright from "eslint-plugin-playwright";
import { defineConfig, globalIgnores } from "eslint/config";
import { baseConfigs } from "../eslint.config.base.ts";

const PLAYWRIGHT_FILES = "e2e/**/*.ts";

export default defineConfig(
  globalIgnores(
    ["node_modules/", "playwright-report/", "test-results/"],
    "global-ignores",
  ),
  ...baseConfigs,
  {
    name: "node-test",
    rules: {
      "@typescript-eslint/no-floating-promises": [
        "error",
        {
          allowForKnownSafeCalls: [
            { from: "package", package: "node:test", name: ["describe", "it"] },
          ],
        },
      ],
    },
  },
  {
    ...playwright.configs["flat/recommended"],
    name: "playwright",
    files: [PLAYWRIGHT_FILES],
  },
  prettierConfig,
);
