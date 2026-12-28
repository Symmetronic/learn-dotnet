import prettierConfig from "eslint-config-prettier/flat";
import { defineConfig, globalIgnores } from "eslint/config";
import { baseConfigs } from "./eslint.config.base.ts";

export default defineConfig(
  globalIgnores(
    ["node_modules/", "backend/", "frontend/", "tests/"],
    "global-ignores",
  ),
  ...baseConfigs,
  prettierConfig,
);
