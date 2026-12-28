import { spawnSync } from "node:child_process";
import { relative } from "node:path";

interface Formatter {
  readonly command: string;
  readonly args: readonly string[];
  readonly directory: string;
  readonly formats: (file: string) => boolean;
}

const CSHARPIER_FILE =
  /^backend\/.*\.(?:config|cs|csproj|props|slnx|targets)$/u;

const FORMATTERS: readonly Formatter[] = [
  {
    command: "npx",
    args: ["--no", "--", "prettier", "--write", "--ignore-unknown"],
    directory: ".",
    formats: () => true,
  },
  {
    command: "dotnet",
    args: ["csharpier", "format"],
    directory: "backend",
    formats: (file) => CSHARPIER_FILE.test(file),
  },
];

function run(command: string, args: readonly string[], cwd = "."): string {
  const { status, stdout, stderr, error } = spawnSync(command, args, {
    cwd,
    encoding: "utf8",
  });

  if (status !== 0) {
    throw new Error(
      `${command} failed: ${stdout}${stderr}${error?.message ?? ""}`,
    );
  }

  return stdout;
}

function listFiles(...diffArgs: readonly string[]): readonly string[] {
  return run("git", ["diff", "--name-only", "-z", ...diffArgs])
    .split("\0")
    .filter((file) => file !== "");
}

function format(files: readonly string[]): void {
  for (const { command, args, directory, formats } of FORMATTERS) {
    const matchingFiles = files
      .filter(formats)
      .map((file) => `./${relative(directory, file)}`);

    if (matchingFiles.length > 0) {
      run(command, [...args, ...matchingFiles], directory);
    }
  }
}

const stagedFiles = listFiles("--cached", "--diff-filter=ACMR");
const filesWithUnstagedChanges = new Set(listFiles());
const partlyStagedFiles = stagedFiles.filter((file) =>
  filesWithUnstagedChanges.has(file),
);

if (partlyStagedFiles.length > 0) {
  throw new Error(
    `Stage all changes of these files or stash the rest, because formatting would mix them: ${partlyStagedFiles.join(", ")}`,
  );
}

if (stagedFiles.length > 0) {
  format(stagedFiles);
  run("git", ["add", "--", ...stagedFiles]);

  if (listFiles("--cached").length === 0) {
    throw new Error("Nothing is left to commit after formatting.");
  }
}
