import {
  assertIsNumber,
  assertIsObject,
  assertIsString,
} from "#/utils/assert.ts";
import { createFixtureProject } from "#/utils/fixture-project.ts";
import { NPM_PACKAGE_DIRECTORIES } from "#/utils/npm-packages.ts";
import { REPOSITORY_DIRECTORY } from "#/utils/repository-directory.ts";
import {
  listRepositoryFiles,
  readRepositoryFile,
  readRepositoryJson,
} from "#/utils/repository-files.ts";
import { EXACT_VERSION, VERSION } from "#/utils/versions.ts";
import assert from "node:assert/strict";
import { spawnSync, type SpawnSyncReturns } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import { z } from "zod";

const DEPENDENCY_PROPERTIES = [
  "dependencies",
  "devDependencies",
  "optionalDependencies",
  "peerDependencies",
] as const;

const EXACT_OR_CARET_VERSION = new RegExp(`^\\^?${VERSION}$`, "iu");

const MINIMUM_RELEASE_AGE_IN_DAYS = 7;

const INSTALL_SCRIPT_MARKER = "install-script-ran";

const INSTALL_SCRIPT = `node -e "require('fs').writeFileSync(process.env.INIT_CWD + '/${INSTALL_SCRIPT_MARKER}', '')"`;

const NPM_INSTALL_ARGS = ["install", "--no-audit", "--no-fund"] as const;

const packageSchema = z.looseObject({
  devDependencies: z.record(z.string(), z.string()),
  engines: z.object({ node: z.string() }),
});

const [runtimeMajor] = process.versions.node.split(".");

function createProjectWithDependency(
  specifier: string,
  filesToWrite: Readonly<Record<string, string>> = {},
): ReturnType<typeof createFixtureProject> {
  return createFixtureProject({
    filesToWrite: {
      ".npmrc": readRepositoryFile(".npmrc"),
      "package.json": JSON.stringify({
        dependencies: { dependency: specifier },
      }),
      ...filesToWrite,
    },
  });
}

function installDependency(specifier: string): SpawnSyncReturns<string> {
  using project = createProjectWithDependency(specifier);

  return project.run("npm", NPM_INSTALL_ARGS);
}

for (const packageDirectory of NPM_PACKAGE_DIRECTORIES) {
  const packageFile = join(packageDirectory, "package.json");
  const packageJson = readRepositoryJson(packageFile, packageSchema);

  describe(`npm dependencies of ${packageFile}`, () => {
    it("are pinned to exact versions, so that upgrades are deliberate", () => {
      for (const property of DEPENDENCY_PROPERTIES) {
        const dependencies = packageJson[property] ?? {};
        assertIsObject(dependencies, `${property} must be an object`);

        for (const [name, version] of Object.entries(dependencies)) {
          assertIsString(version, `${property}.${name} must be a string`);
          assert.match(version, EXACT_VERSION, `${property}.${name}`);
        }
      }
    });

    it("have overrides with exact or caret versions, so that they act as a safety floor while the lockfile pins the resolved version", () => {
      const assertOverrides = (overrides: unknown, path: string): void => {
        assertIsObject(overrides, `${path} must be an object`);

        for (const [name, value] of Object.entries(overrides)) {
          const entryPath = `${path}.${name}`;

          if (typeof value === "object") {
            assertOverrides(value, entryPath);
            continue;
          }

          assertIsString(value, `${entryPath} must be a version string`);
          assert.match(value, EXACT_OR_CARET_VERSION, entryPath);
        }
      };

      assertOverrides(packageJson["overrides"] ?? {}, "overrides");
    });

    it("cannot come from git, because the .npmrc of the root applies", () => {
      using project = createFixtureProject({
        filesCopiedFromRepository: [
          ".npmrc",
          ...NPM_PACKAGE_DIRECTORIES.map((directory) =>
            join(directory, "package.json"),
          ),
        ],
        workingDirectory: packageDirectory,
      });

      const result = project.run("npm", [
        ...NPM_INSTALL_ARGS,
        "git+https://github.com/owner/repository.git",
      ]);

      assert.notEqual(result.status, 0);
      assert.match(result.stderr, /EALLOWGIT/u);
    });

    it("cannot be installed without NPM_REGISTRY, so that installations only work inside the Dev Container", () => {
      const result = spawnSync("npm", ["install", "--dry-run"], {
        cwd: join(REPOSITORY_DIRECTORY, packageDirectory),
        encoding: "utf8",
        env: { ...process.env, NPM_REGISTRY: "" },
      });

      assert.notEqual(result.status, 0);
    });

    it("declare the major version of the Node.js runtime as minimum engine", () => {
      const [, engineMajor] = /^>=(\d+)/u.exec(packageJson.engines.node) ?? [];

      assert.equal(engineMajor, runtimeMajor);
    });

    it("include @types/node only for the major version of the Node.js runtime, so that types only offer APIs that exist at runtime", () => {
      const typesVersion = packageJson.devDependencies["@types/node"];

      if (typesVersion !== undefined) {
        assert.equal(typesVersion.split(".")[0], runtimeMajor);
      }
    });
  });
}

describe("npm dependencies", () => {
  it("are locked in a single lock file and configured in a single .npmrc, because npm ignores those of workspaces", () => {
    assert.deepEqual(listRepositoryFiles("**/package-lock.json", "**/.npmrc"), [
      ".npmrc",
      "package-lock.json",
    ]);
  });

  it("are installed with a hardened .npmrc", () => {
    const result = spawnSync("npm", ["config", "list", "--json"], {
      cwd: REPOSITORY_DIRECTORY,
      encoding: "utf8",
    });
    const config: unknown = JSON.parse(result.stdout);
    assertIsObject(config, "npm config must be an object");

    assert.partialDeepStrictEqual(config, {
      "allow-git": "none",
      "allow-remote": "none",
      "engine-strict": true,
      "ignore-scripts": true,
      "save-exact": true,
    });

    const minReleaseAge = config["min-release-age"];
    assertIsNumber(minReleaseAge, "min-release-age must be a number");
    assert.ok(minReleaseAge >= MINIMUM_RELEASE_AGE_IN_DAYS);
  });

  it("cannot come from remote tarballs", () => {
    const result = installDependency("https://example.com/dependency.tgz");

    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /EALLOWREMOTE/u);
  });

  it("cannot run install scripts", () => {
    using project = createProjectWithDependency("file:./dependency", {
      "dependency/package.json": JSON.stringify({
        name: "dependency",
        version: "1.0.0",
        scripts: { postinstall: INSTALL_SCRIPT },
      }),
    });

    const result = project.run("npm", NPM_INSTALL_ARGS);

    assert.equal(result.status, 0, result.stderr);
    assert.ok(!existsSync(join(project.directory, INSTALL_SCRIPT_MARKER)));
  });
});
