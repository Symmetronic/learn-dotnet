import { createFixtureProject } from "#/utils/fixture-project.ts";
import { lintFixture } from "#/utils/lint-fixture.ts";
import { NPM_PACKAGE_DIRECTORIES } from "#/utils/npm-packages.ts";
import assert from "node:assert/strict";
import { basename, join } from "node:path";
import { describe, it } from "node:test";

interface Violation {
  readonly description: string;
  readonly rule: string;
  readonly source: string;
}

const IMPORTS_BETWEEN_LAYERS = [
  { from: "app/imports.ts", to: "features/orders", isAllowed: true },
  { from: "app/imports.ts", to: "components", isAllowed: true },
  { from: "features/orders/imports.ts", to: "components", isAllowed: true },
  { from: "features/orders/own.ts", to: "features/orders", isAllowed: true },
  { from: "components/imports.ts", to: "hooks", isAllowed: true },
  { from: "features/orders/other.ts", to: "features/users", isAllowed: false },
  { from: "features/users/imports.ts", to: "app", isAllowed: false },
  { from: "components/feature.ts", to: "features/users", isAllowed: false },
  { from: "hooks/imports.ts", to: "app", isAllowed: false },
  { from: "utils/deep/imports.ts", to: "features/orders", isAllowed: false },
] as const;

const LAYERS = [
  "app",
  "components",
  "features/orders",
  "features/users",
  "hooks",
] as const;

const FILES_OUTSIDE_THE_STRUCTURE = [
  "src/value.ts",
  "src/helpers/value.ts",
  "src/features/value.ts",
] as const;

const FRONTEND_VIOLATIONS: readonly Violation[] = [
  {
    description: "comments",
    rule: "code-over-comments/no-comments",
    source: `/** The value. */
      export const value = 1;`,
  },
  {
    description: "debug output",
    rule: "no-console",
    source: `console.log("debug output");`,
  },
  {
    description: "inline comments that disable rules",
    rule: "no-console",
    source: `// eslint-disable-next-line no-console
      console.log("debug output");`,
  },
  {
    description: "relative imports",
    rule: "no-restricted-imports",
    source: `export { value } from "./value.ts";`,
  },
  {
    description: "imports from another package",
    rule: "no-restricted-imports",
    source: `export { value } from "#/../tests/value.ts";`,
  },
  {
    description: "type assertions",
    rule: "@typescript-eslint/consistent-type-assertions",
    source: `export const text = String(1) as "1";`,
  },
  {
    description: "the any type",
    rule: "@typescript-eslint/no-explicit-any",
    source: `export function describe(input: any): string { return String(input); }`,
  },
  {
    description: "floating promises",
    rule: "@typescript-eslint/no-floating-promises",
    source: `Promise.reject(new Error("unhandled"));`,
  },
  {
    description: "magic numbers",
    rule: "@typescript-eslint/no-magic-numbers",
    source: `export function toCents(euros: number): number { return euros * 100; }`,
  },
  {
    description: "loose equality",
    rule: "eqeqeq",
    source: `export function isEmpty(text: string): boolean { return text == ""; }`,
  },
  {
    description: "enum members without a value",
    rule: "no-restricted-syntax",
    source: `export enum Direction { Up, Down }`,
  },
  {
    description: "enum members with a numeric value",
    rule: "no-restricted-syntax",
    source: `export enum Level { Low = 1 }`,
  },
  {
    description: "comments that disable the type checker",
    rule: "@typescript-eslint/ban-ts-comment",
    source: `// @ts-expect-error
      export const count: number = "1";`,
  },
  {
    description: "deeply nested code",
    rule: "max-depth",
    source: `export function run(on: boolean): void {
        if (on) { if (on) { if (on) { if (on) { run(on); } } } }
      }`,
  },
  {
    description: "nested ternaries",
    rule: "no-nested-ternary",
    source: `export function sign(value: number): number { return value > 0 ? 1 : value < 0 ? -1 : 0; }`,
  },
  {
    description: "conditional React hooks",
    rule: "react-hooks/rules-of-hooks",
    source: `import { useState } from "react";
      export function useValue(on: boolean): number {
        if (on) { const [value] = useState(0); return value; }
        return 0;
      }`,
  },
  {
    description: "missing dependencies of React hooks",
    rule: "react-hooks/exhaustive-deps",
    source: `import { useEffect } from "react";
      export function useTitle(title: string): void {
        useEffect(() => { document.title = title; }, []);
      }`,
  },
  {
    description: "list items without a key",
    rule: "@eslint-react/no-missing-key",
    source: `import type { ReactElement } from "react";
      export function List({ items }: { readonly items: readonly string[] }): ReactElement {
        return <ul>{items.map((item) => <li>{item}</li>)}</ul>;
      }`,
  },
  {
    description: "images without alternative text",
    rule: "jsx-a11y-x/alt-text",
    source: `import type { ReactElement } from "react";
      export function Logo(): ReactElement { return <img src="/logo.svg" />; }`,
  },
  {
    description: "query functions that use values missing in the query key",
    rule: "@tanstack/query/exhaustive-deps",
    source: `import { useQuery } from "@tanstack/react-query";
      export function useItem(id: string): unknown {
        return useQuery({ queryKey: ["item"], queryFn: () => fetch(id) }).data;
      }`,
  },
];

const VIOLATIONS_FORBIDDEN_EVERYWHERE: readonly Violation[] = [
  {
    description: "comments that disable the type checker",
    rule: "@typescript-eslint/ban-ts-comment",
    source: `// @ts-expect-error
      export const count: number = "1";`,
  },
  {
    description: "inline comments that disable rules",
    rule: "no-console",
    source: `// eslint-disable-next-line no-console
      console.log("debug output");`,
  },
  {
    description: "floating promises",
    rule: "@typescript-eslint/no-floating-promises",
    source: `Promise.reject(new Error("unhandled"));`,
  },
];

const CLEAN_SOURCE = `import { value } from "#/src/value.ts";

export const copy = value;

export enum Direction {
  Up = "up",
  Down = "down",
}
`;

const MISSING_AWAIT = `import { expect, test } from "@playwright/test";

test("page has a heading", async ({ page }) => {
  await page.goto("/");
  expect(page.getByRole("heading")).toBeVisible();
});
`;

const FRONTEND_CONFIGURATION = [
  "eslint.config.ts",
  "package.json",
  "tsconfig.app.json",
  "tsconfig.base.json",
  "tsconfig.json",
  "tsconfig.node.json",
] as const;

const ROOT_CONFIGURATION = ["eslint.config.ts", "tsconfig.json"] as const;

const TESTS_CONFIGURATION = [
  "eslint.config.ts",
  "package.json",
  "tsconfig.json",
] as const;

function violationFile(index: number): string {
  return `src/components/violation-${String(index)}.tsx`;
}

function scriptFile(index: number): string {
  return `scripts/violation-${String(index)}.ts`;
}

function layerFile(file: string, index: number): string {
  return `src/${file.replace(".ts", `-${String(index)}.ts`)}`;
}

function violationFiles(
  violations: readonly Violation[],
): Readonly<Record<string, string>> {
  return Object.fromEntries(
    violations.map(({ source }, index) => [violationFile(index), source]),
  );
}

function unusedFile(packageDirectory: string): string {
  return join(packageDirectory, "scripts/unused.ts");
}

function unusedDependency(packageDirectory: string): string {
  return `unused-in-${packageDirectory === "." ? "root" : packageDirectory}`;
}

describe("linting", () => {
  describe("frontend/eslint.config.ts", () => {
    const rulesByFile = lintFixture("frontend", FRONTEND_CONFIGURATION, {
      "src/components/clean.ts": CLEAN_SOURCE,
      "src/api/generated/client.ts": "// Generated\nexport const count = 42;\n",
      ...Object.fromEntries(
        [
          ...LAYERS.map((layer) => `src/${layer}/value.ts`),
          ...FILES_OUTSIDE_THE_STRUCTURE,
        ].map((file) => [file, "export const value = 1;\n"]),
      ),
      ...Object.fromEntries(
        IMPORTS_BETWEEN_LAYERS.map(({ from, to }, index) => [
          layerFile(from, index),
          `export { value } from "#/src/${to}/value.ts";\n`,
        ]),
      ),
      ...violationFiles(FRONTEND_VIOLATIONS),
    });

    for (const [
      index,
      { from, to, isAllowed },
    ] of IMPORTS_BETWEEN_LAYERS.entries()) {
      it(`${isAllowed ? "accepts" : "rejects"} imports from ${to} in ${from}`, () => {
        assert.deepEqual(
          rulesByFile.get(layerFile(from, index)),
          isAllowed ? [] : ["import-x/no-restricted-paths"],
        );
      });
    }

    for (const file of FILES_OUTSIDE_THE_STRUCTURE) {
      it(`rejects ${file}, because it is outside the directory structure`, () => {
        assert.deepEqual(rulesByFile.get(file), ["no-restricted-syntax"]);
      });
    }

    it("accepts clean code", () => {
      assert.deepEqual(rulesByFile.get("src/components/clean.ts"), []);
    });

    it("ignores generated code", () => {
      assert.deepEqual(rulesByFile.get("src/api/generated/client.ts"), [null]);
    });

    for (const [
      index,
      { description, rule },
    ] of FRONTEND_VIOLATIONS.entries()) {
      it(`rejects ${description}`, () => {
        const rules = rulesByFile.get(violationFile(index));

        assert.ok(rules?.includes(rule), JSON.stringify(rules));
      });
    }
  });

  describe("eslint.config.ts", () => {
    const rulesByFile = lintFixture(
      ".",
      ROOT_CONFIGURATION,
      Object.fromEntries(
        VIOLATIONS_FORBIDDEN_EVERYWHERE.map(({ source }, index) => [
          scriptFile(index),
          source,
        ]),
      ),
    );

    for (const [
      index,
      { description, rule },
    ] of VIOLATIONS_FORBIDDEN_EVERYWHERE.entries()) {
      it(`rejects ${description} in scripts`, () => {
        const rules = rulesByFile.get(scriptFile(index));

        assert.ok(rules?.includes(rule), JSON.stringify(rules));
      });
    }
  });

  describe("tests/eslint.config.ts", () => {
    const rulesByFile = lintFixture("tests", TESTS_CONFIGURATION, {
      "e2e/missing-await.spec.ts": MISSING_AWAIT,
      ...violationFiles(VIOLATIONS_FORBIDDEN_EVERYWHERE),
    });

    for (const [
      index,
      { description, rule },
    ] of VIOLATIONS_FORBIDDEN_EVERYWHERE.entries()) {
      it(`rejects ${description}`, () => {
        const rules = rulesByFile.get(violationFile(index));

        assert.ok(rules?.includes(rule), JSON.stringify(rules));
      });
    }

    it("rejects Playwright assertions without await, so that tests cannot pass by accident", () => {
      const rules = rulesByFile.get("e2e/missing-await.spec.ts");

      assert.ok(
        rules?.includes("@typescript-eslint/no-floating-promises"),
        JSON.stringify(rules),
      );
    });
  });

  describe("knip.json", () => {
    using project = createFixtureProject({
      filesCopiedFromRepository: ["knip.json"],
      linkNodeModules: true,
      filesToWrite: Object.fromEntries(
        NPM_PACKAGE_DIRECTORIES.flatMap((packageDirectory) => [
          [
            join(packageDirectory, "package.json"),
            JSON.stringify({
              name: `fixture-${basename(packageDirectory)}`,
              type: "module",
              private: true,
              dependencies: { [unusedDependency(packageDirectory)]: "1.0.0" },
              ...(packageDirectory === "." && {
                workspaces: NPM_PACKAGE_DIRECTORIES.slice(1),
              }),
            }),
          ],
          [unusedFile(packageDirectory), "export const unused = 1;\n"],
        ]),
      ),
    });
    const { status, stdout } = project.run("knip", ["--no-gitignore"]);

    for (const packageDirectory of NPM_PACKAGE_DIRECTORIES) {
      it(`rejects unused files and dependencies in ${packageDirectory}`, () => {
        assert.notEqual(status, 0);
        assert.ok(stdout.includes(unusedFile(packageDirectory)), stdout);
        assert.ok(stdout.includes(unusedDependency(packageDirectory)), stdout);
      });
    }
  });
});
