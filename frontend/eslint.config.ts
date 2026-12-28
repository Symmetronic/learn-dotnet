import eslintReact from "@eslint-react/eslint-plugin";
import tanstackQuery from "@tanstack/eslint-plugin-query";
import prettierConfig from "eslint-config-prettier/flat";
import jsxA11y from "eslint-plugin-jsx-a11y-x";
import reactHooks from "eslint-plugin-react-hooks";
import { reactRefresh } from "eslint-plugin-react-refresh";
import { defineConfig, globalIgnores } from "eslint/config";
import { globSync } from "node:fs";
import { basename } from "node:path";
import {
  baseConfigs,
  NON_STRING_ENUM_MEMBERS,
  type Config,
} from "../eslint.config.base.ts";

const SOURCE_FILES = "src/**/*.{ts,tsx}";

const SHARED_DIRECTORIES = [
  "api",
  "assets",
  "components",
  "constants",
  "hooks",
  "stores",
  "types",
  "utils",
] as const;

const FEATURE_DIRECTORIES = globSync("src/features/*", {
  cwd: import.meta.dirname,
});

const LAYERS = [
  {
    target: "./src/!(app|features)/**/*",
    from: ["./src/features", "./src/app"],
    message: "Shared code must not depend on features or the app.",
  },
  {
    target: "./src/features",
    from: "./src/app",
    message: "Features must not depend on the app.",
  },
  ...FEATURE_DIRECTORIES.map((directory) => ({
    target: `./${directory}`,
    from: "./src/features",
    except: [`./${basename(directory)}`],
    message:
      "Features must not depend on each other. Combine them in the app or move common code to a shared directory.",
  })),
];

const FILE_OUTSIDE_THE_STRUCTURE = {
  selector: "Program",
  message: `Move this file to src/app, src/features/<feature> or one of the shared directories: ${SHARED_DIRECTORIES.join(", ")}.`,
};

const structureConfigs: Config[] = [
  {
    name: "one-way-dependencies",
    files: [SOURCE_FILES],
    rules: {
      "import-x/no-restricted-paths": [
        "error",
        { basePath: import.meta.dirname, zones: LAYERS },
      ],
    },
  },
  {
    name: "directory-structure",
    files: [SOURCE_FILES],
    ignores: [
      "src/main.tsx",
      "src/app/**",
      "src/features/*/**",
      ...SHARED_DIRECTORIES.map((directory) => `src/${directory}/**`),
    ],
    rules: {
      "no-restricted-syntax": [
        "error",
        NON_STRING_ENUM_MEMBERS,
        FILE_OUTSIDE_THE_STRUCTURE,
      ],
    },
  },
];

const reactConfigs: Config[] = [
  {
    name: "react",
    files: [SOURCE_FILES],
    extends: [
      eslintReact.configs["strict-type-checked"],
      reactHooks.configs.flat["recommended-latest"],
      reactRefresh.configs.vite(),
      jsxA11y.configs.strict,
      tanstackQuery.configs["flat/recommended-strict"],
    ],
  },
];

export default defineConfig(
  globalIgnores(
    ["node_modules/", "dist/", "src/api/generated/"],
    "global-ignores",
  ),
  ...baseConfigs,
  ...reactConfigs,
  ...structureConfigs,
  prettierConfig,
);
