import { REPOSITORY_DIRECTORY } from "#/utils/repository-directory.ts";
import {
  listRepositoryFiles,
  readRepositoryFile,
} from "#/utils/repository-files.ts";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { dirname, join } from "node:path";
import { describe, it } from "node:test";
import { z } from "zod";

const STRICT_PROPERTIES = {
  AnalysisLevel: "latest-all",
  CentralPackageTransitivePinningEnabled: "true",
  EnforceCodeStyleInBuild: "true",
  GenerateDocumentationFile: "true",
  ManagePackageVersionsCentrally: "true",
  MSBuildTreatWarningsAsErrors: "true",
  NuGetAudit: "true",
  NuGetAuditLevel: "low",
  NuGetAuditMode: "all",
  Nullable: "enable",
  RestorePackagesWithLockFile: "true",
  RunAnalyzers: "",
  RunAnalyzersDuringBuild: "",
  TreatWarningsAsErrors: "true",
  WarningLevel: "9999",
} as const;

const STRICT_COMPILER_FEATURE = "strict";

const ALLOWED_SUPPRESSED_WARNINGS = new Set(["1701", "1702", "CS1591"]);

const VULNERABILITY_WARNINGS = new Set([
  "NU1901",
  "NU1902",
  "NU1903",
  "NU1904",
]);

const ALLOWED_DISABLED_RULES = [
  "CA1508",
  "CA1707",
  "CA1812",
  "CA1815",
  "CA2007",
  "IDE0010",
  "IDE0055",
  "IDE0058",
  "IDE0072",
  "MA0004",
] as const;

const PROJECT_REFERENCE = /<ProjectReference\s[^>]*?Include="(?<path>[^"]+)"/gu;

const PACKAGE_REFERENCE = /<PackageReference\s[^>]*>/gu;

const TESTED_PROJECTS: ReadonlySet<string> = new Set([
  "backend/src/Host/Host.csproj",
  "backend/tools/Analyzers/Analyzers.csproj",
]);

const CONFIGURATION_FILES = [
  "backend/.editorconfig",
  "backend/Directory.Build.props",
  "backend/Directory.Packages.props",
] as const;

const EVALUATED_PROPERTIES = [
  ...Object.keys(STRICT_PROPERTIES),
  "Features",
  "IsAdapter",
  "IsModule",
  "NoWarn",
  "WarningsNotAsErrors",
] as const;

const evaluation = z.object({
  Properties: z.record(z.string(), z.string()),
  Items: z.object({
    InternalsVisibleTo: z.array(z.unknown()),
    NuGetAuditSuppress: z.array(z.unknown()),
  }),
});

const projects = listRepositoryFiles("backend/**/*.csproj");

const sources = listRepositoryFiles("backend/**/*.cs");

const editorConfig = readRepositoryFile("backend/.editorconfig");

function evaluateProject(project: string): z.output<typeof evaluation> {
  const { stdout, stderr } = spawnSync(
    "dotnet",
    [
      "msbuild",
      join(REPOSITORY_DIRECTORY, project),
      `-getProperty:${EVALUATED_PROPERTIES.join(",")}`,
      "-getItem:InternalsVisibleTo,NuGetAuditSuppress",
    ],
    { cwd: join(REPOSITORY_DIRECTORY, "backend"), encoding: "utf8" },
  );

  assert.match(stdout, /^\{/u, stdout + stderr);

  return evaluation.parse(JSON.parse(stdout));
}

function findProjectReferences(project: string): readonly string[] {
  return [...readRepositoryFile(project).matchAll(PROJECT_REFERENCE)].map(
    ({ groups }) => join(dirname(project), groups?.["path"] ?? ""),
  );
}

function splitList(list: string | undefined): readonly string[] {
  return (list ?? "").split(/[;,\s]+/u).filter((entry) => entry !== "");
}

function isAdapterProject(project: string): boolean {
  return project.startsWith("backend/src/Adapters/");
}

function isMigration(file: string): boolean {
  return /\/Migrations\/[^/]+\.cs$/u.test(file);
}

describe(".NET projects", () => {
  it("are all part of App.slnx, so that every check covers them", () => {
    const solution = readRepositoryFile("backend/App.slnx");

    assert.notEqual(projects.length, 0);
    for (const project of projects) {
      const path = project.replace(/^backend\//u, "");

      assert.ok(solution.includes(`<Project Path="${path}" />`), project);
    }
  });

  for (const project of projects) {
    describe(project, () => {
      const { Properties: properties, Items: items } = evaluateProject(project);

      it("keeps all strict settings", () => {
        assert.partialDeepStrictEqual(properties, STRICT_PROPERTIES);
        assert.ok(
          splitList(properties["Features"]).includes(STRICT_COMPILER_FEATURE),
        );
      });

      it("suppresses no additional warnings", () => {
        const suppressed = new Set(splitList(properties["NoWarn"]));
        const notAsErrors = new Set(
          splitList(properties["WarningsNotAsErrors"]),
        );

        assert.deepEqual(
          [...suppressed.difference(ALLOWED_SUPPRESSED_WARNINGS)],
          [],
        );
        assert.deepEqual(
          [...notAsErrors.difference(VULNERABILITY_WARNINGS)],
          [],
        );
        assert.deepEqual(items.NuGetAuditSuppress, []);
      });

      it("does not open its internals to other projects", () => {
        assert.deepEqual(items.InternalsVisibleTo, []);
      });

      it("is checked as a module or an adapter if it is one", () => {
        const isAdapter = isAdapterProject(project);
        const isModule =
          project.startsWith("backend/src/") &&
          !project.endsWith("/Host.csproj") &&
          !isAdapter;

        assert.equal(properties["IsAdapter"], isAdapter ? "true" : "");
        assert.equal(properties["IsModule"], isModule ? "true" : "");
      });
    });
  }

  it("contain no InternalsVisibleTo attribute", () => {
    for (const file of sources) {
      assert.doesNotMatch(
        readRepositoryFile(file),
        /\bInternalsVisibleTo\b/u,
        file,
      );
    }
  });

  it("reference only projects of the backend, so that it stays independent", () => {
    for (const reference of projects.flatMap(findProjectReferences)) {
      assert.ok(projects.includes(reference), reference);
    }
  });

  it("let adapters reference only other adapters, so that adapters stay independent of modules", () => {
    const references = projects
      .filter(isAdapterProject)
      .flatMap(findProjectReferences);

    assert.deepEqual(
      references.filter((reference) => !isAdapterProject(reference)),
      [],
    );
  });

  it("let adapters hide their packages, so that only the adapter uses the library behind it", () => {
    const adapters = projects.filter(isAdapterProject);

    assert.notEqual(adapters.length, 0);
    for (const adapter of adapters) {
      for (const [reference] of readRepositoryFile(adapter).matchAll(
        PACKAGE_REFERENCE,
      )) {
        assert.match(
          reference,
          /\bPrivateAssets="[^"]*\bcompile\b/u,
          `${adapter}: ${reference}`,
        );
      }
    }
  });

  it("test the application only through its HTTP interface, so that tests do not depend on the internals of modules", () => {
    const references = projects
      .filter((project) => project.startsWith("backend/tests/"))
      .flatMap(findProjectReferences);

    assert.notEqual(references.length, 0);
    assert.deepEqual(
      references.filter((reference) => !TESTED_PROJECTS.has(reference)),
      [],
    );
  });

  it("share one configuration, so that no folder can weaken it", () => {
    assert.deepEqual(
      [
        ...listRepositoryFiles(
          "backend/**/.editorconfig",
          "backend/**/*.globalconfig",
          "backend/**/*.props",
          "backend/**/*.ruleset",
          "backend/**/*.targets",
        ),
      ].sort(),
      CONFIGURATION_FILES,
    );
  });

  it("disable only analyzer rules that were approved", () => {
    const relaxedRules = editorConfig.matchAll(
      /^dotnet_diagnostic\.(?<rule>\w+)\.severity\s*=(?!\s*error\b)/gmu,
    );

    assert.deepEqual(
      [...relaxedRules].map(({ groups }) => groups?.["rule"]).sort(),
      ALLOWED_DISABLED_RULES,
    );
    assert.doesNotMatch(
      editorConfig,
      /^dotnet_analyzer_diagnostic\..*severity\s*=(?!\s*error\b)/mu,
    );
  });

  it("exempt only migrations as generated code", () => {
    assert.deepEqual(
      [...editorConfig.matchAll(/^\[(?<glob>.+)\]\ngenerated_code/gmu)].map(
        ({ groups }) => groups?.["glob"],
      ),
      ["**/Migrations/*.cs"],
    );
    assert.equal(editorConfig.match(/generated_code/gu)?.length, 1);
  });

  it("contain no handwritten file that poses as generated code, so that every check applies", () => {
    for (const file of sources.filter((source) => !isMigration(source))) {
      assert.doesNotMatch(
        readRepositoryFile(file),
        /<auto-?generated|\bGeneratedCode\b/iu,
        file,
      );
      assert.doesNotMatch(file, /\.(?:designer|g|g\.i|generated)\.cs$/iu);
    }
  });
});
