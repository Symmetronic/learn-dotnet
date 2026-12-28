import { createFixtureProject } from "#/utils/fixture-project.ts";
import { REPOSITORY_DIRECTORY } from "#/utils/repository-directory.ts";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";

interface UnformattedFile {
  readonly description: string;
  readonly file: string;
  readonly unformatted: string;
  readonly formatted: string;
}

const LONG_LINE_LENGTH = 101;

const LONG_TEXT = "x".repeat(LONG_LINE_LENGTH);

const UNSORTED_IMPORTS = `import { b } from "./b.ts";
import { a } from "./a.ts";
export const pair = {a,b}
`;

const SORTED_IMPORTS = `import { a } from "./a.ts";
import { b } from "./b.ts";
export const pair = { a, b };
`;

const UNFORMATTED_FILES: readonly UnformattedFile[] = [
  {
    description: "shared files",
    file: "fixture.json",
    unformatted: `{"value":1}`,
    formatted: `{ "value": 1 }\n`,
  },
  {
    description: "C# files",
    file: "backend/src/Fixture.cs",
    unformatted: "class Fixture{int value;}",
    formatted: "class Fixture\n{\n    int value;\n}\n",
  },
  {
    description: "frontend files and organizes their imports",
    file: "frontend/src/fixture.ts",
    unformatted: UNSORTED_IMPORTS,
    formatted: SORTED_IMPORTS,
  },
  {
    description: "scripts and organizes their imports",
    file: "scripts/fixture.ts",
    unformatted: UNSORTED_IMPORTS,
    formatted: SORTED_IMPORTS,
  },
  {
    description: "test files and organizes their imports",
    file: "tests/fixture.ts",
    unformatted: UNSORTED_IMPORTS,
    formatted: SORTED_IMPORTS,
  },
];

function runCommitMessageHook(message: string): number | null {
  using project = createFixtureProject({
    filesToWrite: { COMMIT_EDITMSG: message },
  });

  return spawnSync(
    "git",
    [
      "hook",
      "run",
      "commit-msg",
      "--",
      join(project.directory, "COMMIT_EDITMSG"),
    ],
    { cwd: REPOSITORY_DIRECTORY, encoding: "utf8" },
  ).status;
}

function createRepositoryWithFormatting(
  filesToWrite: Readonly<Record<string, string>>,
): ReturnType<typeof createFixtureProject> {
  const project = createFixtureProject({
    filesCopiedFromRepository: [
      ".githooks",
      ".prettierignore",
      "package.json",
      "prettier.config.ts",
      "backend/.config",
      "backend/.editorconfig",
      "backend/global.json",
      "backend/nuget.config",
      "frontend/package.json",
      "frontend/prettier.config.ts",
      "frontend/src/index.css",
      "scripts/git-hooks",
      "tests/package.json",
    ],
    linkNodeModules: true,
    filesToWrite,
  });
  project.run("git", ["init", "--quiet"]);
  project.run("git", ["config", "core.hooksPath", ".githooks"]);
  project.run("git", ["add", ...Object.keys(filesToWrite)]);

  return project;
}

const ACCEPTED_MESSAGES = [
  "feat: Add login",
  "feat(api)!: Add login",
  "fix: `npm run dev` stops both processes",
  "docs: 2 new sections",
  `feat: Add login\n\nBody\n\nSee https://example.com/${LONG_TEXT}`,
  `feat: Add login\n\nCo-Authored-By: ${LONG_TEXT} <author@example.com>`,
  `feat: Add login\n\nBody\n# ${LONG_TEXT}`,
  `feat: Add login\n\n# ------------------------ >8 ------------------------\n${LONG_TEXT}`,
  "Merge branch 'main' into feature",
  'Revert "feat: Add login"',
  "fixup! feat: Add login",
] as const;

const REJECTED_MESSAGES = [
  { description: "without a type", message: "Add login" },
  { description: "with an unknown type", message: "feature: Add login" },
  { description: "with a capitalized type", message: "Feat: Add login" },
  { description: "without a summary", message: "feat: " },
  { description: "without a capitalized summary", message: "feat: add login" },
  { description: "with a period after the summary", message: "feat: Add x." },
  { description: "with a long first line", message: `feat: A${LONG_TEXT}` },
  {
    description: "without an empty line after the first line",
    message: "feat: Add login\nBody",
  },
  {
    description: "with a long line in the body",
    message: `feat: Add login\n\n${LONG_TEXT}`,
  },
  { description: "without any text", message: "# Comment" },
] as const;

describe("commits", () => {
  for (const message of ACCEPTED_MESSAGES) {
    it(`commit-msg hook accepts ${JSON.stringify(message)}`, () => {
      assert.equal(runCommitMessageHook(message), 0);
    });
  }

  for (const { description, message } of REJECTED_MESSAGES) {
    it(`commit-msg hook rejects messages ${description}`, () => {
      assert.equal(runCommitMessageHook(message), 1);
    });
  }

  it("npm run prepare activates the hooks", () => {
    using project = createFixtureProject({
      filesCopiedFromRepository: ["package.json"],
    });
    project.run("git", ["init", "--quiet"]);
    project.run("npm", ["run", "prepare"]);

    assert.equal(
      project.run("git", ["config", "core.hooksPath"]).stdout.trim(),
      ".githooks",
    );
  });

  describe("pre-commit hook", () => {
    using project = createRepositoryWithFormatting(
      Object.fromEntries(
        UNFORMATTED_FILES.map(({ file, unformatted }) => [file, unformatted]),
      ),
    );
    const { status, stderr } = project.run("git", [
      "hook",
      "run",
      "pre-commit",
    ]);
    const stagedFiles = new Map(
      UNFORMATTED_FILES.map(({ file }) => [
        file,
        project.run("git", ["show", `:${file}`]).stdout,
      ]),
    );

    for (const { description, file, formatted } of UNFORMATTED_FILES) {
      it(`formats staged ${description}`, () => {
        assert.equal(status, 0, stderr);
        assert.equal(stagedFiles.get(file), formatted);
      });
    }

    it("rejects partly staged files, so that unstaged changes are neither committed nor lost", () => {
      using repository = createRepositoryWithFormatting({
        "fixture.json": `{"value":1}`,
      });
      const file = join(repository.directory, "fixture.json");
      writeFileSync(file, `{"value":2}`);

      const result = repository.run("git", ["hook", "run", "pre-commit"]);

      assert.notEqual(result.status, 0);
      assert.match(result.stderr, /Stage all changes .*fixture\.json/u);
      assert.equal(readFileSync(file, "utf8"), `{"value":2}`);
    });

    it("rejects files that cannot be formatted", () => {
      using repository = createRepositoryWithFormatting({
        "fixture.json": `{"value":`,
      });

      assert.notEqual(
        repository.run("git", ["hook", "run", "pre-commit"]).status,
        0,
      );
    });
  });
});
