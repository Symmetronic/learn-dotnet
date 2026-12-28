import { readRepositoryJson } from "#/utils/repository-files.ts";
import { z } from "zod";

const { workspaces } = readRepositoryJson(
  "package.json",
  z.object({ workspaces: z.array(z.string()) }),
);

export const NPM_PACKAGE_DIRECTORIES: readonly string[] = [".", ...workspaces];
