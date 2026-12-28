import { createFixtureProject } from "#/utils/fixture-project.ts";
import { REPOSITORY_DIRECTORY } from "#/utils/repository-directory.ts";
import assert from "node:assert/strict";
import type { SpawnSyncReturns } from "node:child_process";
import { chmodSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";

const EXECUTABLE = 0o755;

const AGE_ABOVE_MINIMUM_IN_DAYS = 8;

const AGE_BELOW_MINIMUM_IN_DAYS = 6;

const MILLISECONDS_PER_DAY = 86_400_000;

const NPM_ADVISORY = "https://example.com/npm-advisory";

const NUGET_ADVISORY = "https://example.com/nuget-advisory";

const NPM_REPORT_WITHOUT_FINDINGS = { vulnerabilities: {} };

const NPM_REPORT_WITH_FINDING = {
  vulnerabilities: {
    vulnerable: { via: [{ name: "vulnerable", url: NPM_ADVISORY }] },
  },
};

const NUGET_REPORT_WITHOUT_FINDINGS = {
  version: 1,
  sources: ["https://api.nuget.org/v3/index.json"],
  projects: [{ path: "Host.csproj" }],
};

const NUGET_REPORT_WITH_TRANSITIVE_FINDING = {
  ...NUGET_REPORT_WITHOUT_FINDINGS,
  projects: [
    {
      path: "Host.csproj",
      frameworks: [
        {
          framework: "net11.0",
          transitivePackages: [
            {
              id: "Vulnerable",
              vulnerabilities: [
                { severity: "Low", advisoryurl: NUGET_ADVISORY },
              ],
            },
          ],
        },
      ],
    },
  ],
};

const NUGET_REPORT_WITH_PROBLEM = {
  ...NUGET_REPORT_WITHOUT_FINDINGS,
  problems: [{ level: "error", text: "No audit data" }],
};

const LOCK_FILE = {
  version: 2,
  dependencies: {
    "net11.0": { Sample: { type: "Transitive", resolved: "1.2.3" } },
  },
};

function printJson(report: unknown): string {
  return `#!/usr/bin/env node
process.stdout.write(${JSON.stringify(JSON.stringify(report))});
`;
}

function auditScript(name: string): string {
  return join(REPOSITORY_DIRECTORY, "scripts/audit", name);
}

function checkVulnerabilities(
  npmReport: unknown,
  nuGetReport: unknown,
): SpawnSyncReturns<string> {
  using fixture = createFixtureProject({
    filesToWrite: {
      "backend/placeholder": "",
      "node_modules/.bin/npm": printJson(npmReport),
      "node_modules/.bin/dotnet": printJson(nuGetReport),
    },
  });

  for (const command of ["npm", "dotnet"]) {
    chmodSync(
      join(fixture.directory, "node_modules/.bin", command),
      EXECUTABLE,
    );
  }

  return fixture.run("node", [
    auditScript("check-vulnerabilities.ts"),
    fixture.directory,
  ]);
}

function checkPackageAge(
  ageInDays: number,
  exceptions: readonly unknown[],
): SpawnSyncReturns<string> {
  const created = new Date(Date.now() - ageInDays * MILLISECONDS_PER_DAY);
  using fixture = createFixtureProject({
    filesToWrite: {
      "backend/Host/packages.lock.json": JSON.stringify(LOCK_FILE),
      "backend/package-age-exceptions.json": JSON.stringify(exceptions),
      "registry.mjs": `globalThis.fetch = async () => Response.json({
  catalogEntry: "https://example.com/catalog",
  created: ${JSON.stringify(created)},
});
`,
    },
  });

  return fixture.run("node", [
    "--import",
    join(fixture.directory, "registry.mjs"),
    auditScript("check-nuget-package-age.ts"),
    fixture.directory,
  ]);
}

describe("npm run audit:check", () => {
  it("passes without known vulnerabilities", () => {
    const { status, stderr } = checkVulnerabilities(
      NPM_REPORT_WITHOUT_FINDINGS,
      NUGET_REPORT_WITHOUT_FINDINGS,
    );

    assert.equal(status, 0, stderr);
  });

  it("fails on a vulnerable npm package", () => {
    const { status, stdout } = checkVulnerabilities(
      NPM_REPORT_WITH_FINDING,
      NUGET_REPORT_WITHOUT_FINDINGS,
    );

    assert.equal(status, 1);
    assert.ok(stdout.includes(`npm: vulnerable ${NPM_ADVISORY}`));
  });

  it("fails on a vulnerable transitive NuGet package of low severity", () => {
    const { status, stdout } = checkVulnerabilities(
      NPM_REPORT_WITHOUT_FINDINGS,
      NUGET_REPORT_WITH_TRANSITIVE_FINDING,
    );

    assert.equal(status, 1);
    assert.ok(stdout.includes(`nuget: Vulnerable ${NUGET_ADVISORY}`));
  });

  it("fails when an audit does not return a complete report, so that a missing result never passes", () => {
    for (const [npmReport, nuGetReport] of [
      [{ error: "offline" }, NUGET_REPORT_WITHOUT_FINDINGS],
      [NPM_REPORT_WITHOUT_FINDINGS, {}],
      [NPM_REPORT_WITHOUT_FINDINGS, NUGET_REPORT_WITH_PROBLEM],
    ]) {
      assert.notEqual(checkVulnerabilities(npmReport, nuGetReport).status, 0);
    }
  });
});

describe("npm run audit:age", () => {
  it("accepts NuGet packages that are at least 7 days old", () => {
    const { status, stderr } = checkPackageAge(AGE_ABOVE_MINIMUM_IN_DAYS, []);

    assert.equal(status, 0, stderr);
  });

  it("rejects younger NuGet packages, so that compromised releases have time to be discovered", () => {
    const { status, stderr } = checkPackageAge(AGE_BELOW_MINIMUM_IN_DAYS, []);

    assert.equal(status, 1);
    assert.match(stderr, /^sample\/1\.2\.3 was published/mu);
  });

  it("accepts a younger package only in exactly the version listed as exception", () => {
    const exception = { package: "Sample", version: "1.2.3" };

    assert.equal(
      checkPackageAge(AGE_BELOW_MINIMUM_IN_DAYS, [exception]).status,
      0,
    );
    assert.equal(
      checkPackageAge(AGE_BELOW_MINIMUM_IN_DAYS, [
        { ...exception, version: "1.2.4" },
      ]).status,
      1,
    );
  });
});
