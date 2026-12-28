import { REPOSITORY_DIRECTORY } from "#/utils/repository-directory.ts";
import { spawnSync, type SpawnSyncReturns } from "node:child_process";
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { basename, delimiter, dirname, join } from "node:path";

const BUILD_OUTPUT_DIRECTORIES = new Set(["bin", "obj", "node_modules"]);

interface FixtureProjectOptions {
  readonly filesToWrite?: Readonly<Record<string, string>>;
  readonly filesCopiedFromRepository?: readonly string[];
  readonly linkNodeModules?: boolean;
  readonly workingDirectory?: string;
}

interface FixtureProject extends Disposable {
  readonly directory: string;
  readonly run: (
    command: string,
    args: readonly string[],
  ) => SpawnSyncReturns<string>;
}

export function createFixtureProject({
  filesToWrite = {},
  filesCopiedFromRepository = [],
  linkNodeModules = false,
  workingDirectory = ".",
}: FixtureProjectOptions): FixtureProject {
  const root = mkdtempSync(join(tmpdir(), "fixture-"));
  const directory = join(root, workingDirectory);

  mkdirSync(directory, { recursive: true });
  for (const file of filesCopiedFromRepository) {
    cpSync(join(REPOSITORY_DIRECTORY, file), join(root, file), {
      recursive: true,
      filter: (source) => !BUILD_OUTPUT_DIRECTORIES.has(basename(source)),
    });
  }
  if (linkNodeModules) {
    symlinkSync(
      join(REPOSITORY_DIRECTORY, "node_modules"),
      join(root, "node_modules"),
    );
  }
  for (const [file, content] of Object.entries(filesToWrite)) {
    mkdirSync(dirname(join(directory, file)), { recursive: true });
    writeFileSync(join(directory, file), content);
  }

  return {
    directory,
    run: (command, args) =>
      spawnSync(command, args, {
        cwd: directory,
        encoding: "utf8",
        env: {
          ...process.env,
          PATH: `${join(root, "node_modules", ".bin")}${delimiter}${process.env["PATH"] ?? ""}`,
        },
      }),
    [Symbol.dispose]: () => {
      rmSync(root, { recursive: true, force: true });
    },
  };
}
