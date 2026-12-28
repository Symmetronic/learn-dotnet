import { REPOSITORY_DIRECTORY } from "#/utils/repository-directory.ts";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { z } from "zod";

export function readRepositoryFile(file: string): string {
  return readFileSync(join(REPOSITORY_DIRECTORY, file), "utf8");
}

export function readRepositoryJson<Schema extends z.ZodType>(
  file: string,
  schema: Schema,
): z.output<Schema> {
  return schema.parse(JSON.parse(readRepositoryFile(file)));
}

export function listRepositoryFiles(...patterns: string[]): readonly string[] {
  const { status, stdout, stderr } = spawnSync(
    "git",
    [
      "ls-files",
      "--cached",
      "--others",
      "--exclude-standard",
      "--deduplicate",
      "--",
      ...patterns.map((pattern) => `:(glob)${pattern}`),
    ],
    { cwd: REPOSITORY_DIRECTORY, encoding: "utf8" },
  );

  if (status !== 0) {
    throw new Error(`git ls-files failed: ${stderr}`);
  }

  return stdout.split("\n").filter((file) => file !== "");
}
