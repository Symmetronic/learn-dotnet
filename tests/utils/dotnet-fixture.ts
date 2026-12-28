import { createFixtureProject } from "#/utils/fixture-project.ts";

const BACKEND_CONFIGURATION = [
  "backend/.editorconfig",
  "backend/BannedSymbols.txt",
  "backend/Directory.Build.props",
  "backend/Directory.Packages.props",
  "backend/global.json",
  "backend/nuget.config",
  "backend/tools/Analyzers",
] as const;

const DIAGNOSTIC =
  /^\s*(?<file>.+?)(?:\([\d,]+\))? ?: (?<severity>error|warning) (?<code>[A-Z]+\d+):/u;

interface BuildResult {
  readonly succeeded: boolean;
  readonly output: string;
  readonly errorsIn: (file: string) => readonly string[];
}

function createBackendFixture(
  filesToWrite: Readonly<Record<string, string>>,
): ReturnType<typeof createFixtureProject> {
  return createFixtureProject({
    filesCopiedFromRepository: BACKEND_CONFIGURATION,
    filesToWrite,
    workingDirectory: "backend",
  });
}

export function buildBackendFixture(
  project: string,
  filesToWrite: Readonly<Record<string, string>>,
): BuildResult {
  using fixture = createBackendFixture(filesToWrite);
  const { status, stdout } = fixture.run("dotnet", ["build", project]);
  const errors = stdout
    .split("\n")
    .map((line) => DIAGNOSTIC.exec(line)?.groups)
    .filter((groups) => groups?.["severity"] === "error");

  return {
    succeeded: status === 0,
    output: stdout,
    errorsIn: (file) => [
      ...new Set(
        errors
          .filter((groups) => `/${groups?.["file"] ?? ""}`.endsWith(`/${file}`))
          .map((groups) => groups?.["code"] ?? ""),
      ),
    ],
  };
}
