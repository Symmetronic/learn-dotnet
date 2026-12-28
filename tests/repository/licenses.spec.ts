import { createFixtureProject } from "#/utils/fixture-project.ts";
import { NPM_PACKAGE_DIRECTORIES } from "#/utils/npm-packages.ts";
import { REPOSITORY_DIRECTORY } from "#/utils/repository-directory.ts";
import {
  readRepositoryFile,
  readRepositoryJson,
} from "#/utils/repository-files.ts";
import assert from "node:assert/strict";
import type { SpawnSyncReturns } from "node:child_process";
import { chmodSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import { z } from "zod";

const EXECUTABLE = 0o755;

const COPYRIGHT = /^Copyright \(c\) \d{4} (?<holder>.+)$/mu;

const AUTHOR_NAME = /^(?<name>[^<(]+?)\s*(?:[<(]|$)/u;

const NPM_DEPENDENCY = "dependency";

const NUGET_PACKAGE = "Sample";

const NUGET_VERSION = "1.2.3";

const ALLOWED_LICENSES = [
  "MIT",
  "(MIT)",
  "MIT AND ISC",
  "MIT OR GPL-3.0",
  "(GPL-3.0 AND ISC) OR MIT",
] as const;

const FORBIDDEN_LICENSES = [
  "GPL-3.0",
  "MPL-2.0",
  "MIT-Modern-Variant",
  "MIT AND GPL-3.0",
  "GPL-3.0 OR MPL-2.0",
  "MIT AND (ISC OR MIT) AND GPL-3.0",
  "MIT OR",
  "(MIT",
  "MIT ISC",
  "SEE LICENSE IN LICENSE.md",
  "",
] as const;

const ALLOWED_NUGET_LICENSE = `<license type="expression">MIT</license>`;

const PERMISSIVE_LICENSE_URL =
  "https://github.com/dotnet/standard/blob/master/LICENSE.TXT";

interface LicenseFixture {
  readonly npmDirectory?: string;
  readonly npmDependency?: string;
  readonly npmLicense?: string | undefined;
  readonly nuGetLicense?: string;
  readonly packageExceptions?: Readonly<Record<string, string>>;
}

const license = readRepositoryFile("LICENSE");

const policy = readRepositoryJson(
  "allowed-licenses.json",
  z.looseObject({ packageExceptions: z.record(z.string(), z.string()) }),
);

function checkLicenses({
  npmDirectory = "",
  npmDependency = NPM_DEPENDENCY,
  nuGetLicense = ALLOWED_NUGET_LICENSE,
  packageExceptions = policy.packageExceptions,
  ...npm
}: LicenseFixture): SpawnSyncReturns<string> {
  const npmLicense = "npmLicense" in npm ? npm.npmLicense : "MIT";
  using fixture = createFixtureProject({
    filesToWrite: {
      "allowed-licenses.json": JSON.stringify({ ...policy, packageExceptions }),
      "package-lock.json": JSON.stringify({
        packages: {
          "": { name: "fixture" },
          workspace: { version: "0.1.0" },
          "node_modules/workspace": { resolved: "workspace", link: true },
          [join(
            npmDirectory,
            "node_modules/parent/node_modules",
            npmDependency,
          )]: {
            license: npmLicense,
          },
        },
      }),
      "backend/Host/packages.lock.json": JSON.stringify({
        dependencies: {
          "net11.0": {
            [NUGET_PACKAGE]: { type: "Transitive", resolved: NUGET_VERSION },
          },
        },
      }),
      "packages/sample/1.2.3/sample.nuspec": `<package><metadata>${nuGetLicense}</metadata></package>`,
      "node_modules/.bin/dotnet": `#!/bin/sh
echo "global-packages: $(cd .. && pwd)/packages/"
`,
    },
  });

  chmodSync(join(fixture.directory, "node_modules/.bin/dotnet"), EXECUTABLE);

  return fixture.run("node", [
    join(REPOSITORY_DIRECTORY, "scripts/audit/check-licenses.ts"),
    fixture.directory,
  ]);
}

describe("licenses", () => {
  describe("project license", () => {
    for (const packageDirectory of NPM_PACKAGE_DIRECTORIES) {
      const packageFile = join(packageDirectory, "package.json");
      const packageJson = readRepositoryJson(
        packageFile,
        z.object({ author: z.string(), license: z.string() }),
      );

      it(`LICENSE matches the license in ${packageFile}`, () => {
        const [title] = license.split("\n");

        assert.equal(title, `${packageJson.license} License`);
      });

      it(`LICENSE names the author from ${packageFile} as copyright holder`, () => {
        assert.equal(
          COPYRIGHT.exec(license)?.groups?.["holder"],
          AUTHOR_NAME.exec(packageJson.author)?.groups?.["name"],
        );
      });
    }
  });

  describe("npm run license:check", () => {
    for (const license of ALLOWED_LICENSES) {
      it(`accepts npm packages licensed under "${license}"`, () => {
        const { status, stderr } = checkLicenses({ npmLicense: license });

        assert.equal(status, 0, stderr);
      });
    }

    for (const license of FORBIDDEN_LICENSES) {
      it(`rejects npm packages licensed under "${license}"`, () => {
        const { status, stderr } = checkLicenses({ npmLicense: license });

        assert.equal(status, 1);
        assert.ok(stderr.includes(`${NPM_DEPENDENCY} (${license})`), stderr);
      });
    }

    it("rejects npm packages without a license", () => {
      const { status, stderr } = checkLicenses({ npmLicense: undefined });

      assert.equal(status, 1);
      assert.match(stderr, /dependency \(UNKNOWN\)/u);
    });

    it("rejects npm packages that are installed in the directory of a workspace", () => {
      const { status, stderr } = checkLicenses({
        npmDirectory: "workspace",
        npmLicense: "GPL-3.0",
      });

      assert.equal(status, 1);
      assert.match(stderr, /dependency \(GPL-3\.0\)/u);
    });

    it("accepts a package exception only with exactly the approved license", () => {
      const exception = { npmDependency: "axe-core" };

      assert.equal(
        checkLicenses({ ...exception, npmLicense: "MPL-2.0" }).status,
        0,
      );
      assert.equal(
        checkLicenses({ ...exception, npmLicense: "GPL-3.0" }).status,
        1,
      );
    });

    it("accepts a NuGet package exception only with exactly the approved license, whatever the case of the name", () => {
      const exception = { packageExceptions: { SAMPLE: "MPL-2.0" } };
      const withLicense = (expression: string): LicenseFixture => ({
        ...exception,
        nuGetLicense: `<license type="expression">${expression}</license>`,
      });

      assert.equal(checkLicenses(withLicense("MPL-2.0")).status, 0);
      assert.equal(checkLicenses(withLicense("GPL-3.0")).status, 1);
    });

    it("accepts NuGet packages whose license URL is mapped to an allowed license", () => {
      const { status, stderr } = checkLicenses({
        nuGetLicense: `<licenseUrl>${PERMISSIVE_LICENSE_URL}</licenseUrl>`,
      });

      assert.equal(status, 0, stderr);
    });

    for (const { description, nuGetLicense } of [
      {
        description: "a copyleft license",
        nuGetLicense: `<license type="expression">GPL-3.0</license>`,
      },
      {
        description: "a license file, as commercial packages have",
        nuGetLicense: `<license type="file">LICENSE.md</license><licenseUrl>https://aka.ms/deprecateLicenseUrl</licenseUrl>`,
      },
      { description: "no license", nuGetLicense: "" },
    ]) {
      it(`rejects NuGet packages with ${description}`, () => {
        const { status, stderr } = checkLicenses({ nuGetLicense });

        assert.equal(status, 1);
        assert.match(stderr, /nuget: sample\/1\.2\.3/u);
      });
    }
  });
});
