import { NPM_PACKAGE_DIRECTORIES } from "#/utils/npm-packages.ts";
import { readRepositoryJson } from "#/utils/repository-files.ts";
import assert from "node:assert/strict";
import { join } from "node:path";
import { describe, it } from "node:test";
import { z } from "zod";

const packageSchema = z.object({
  private: z.literal(true),
  name: z.string().min(1),
  version: z.string().min(1),
  author: z.string().min(1),
  license: z.string().min(1),
});

describe("metadata", () => {
  for (const packageDirectory of NPM_PACKAGE_DIRECTORIES) {
    const packageFile = join(packageDirectory, "package.json");

    it(`${packageFile} is private and has all required properties set`, () => {
      assert.ok(readRepositoryJson(packageFile, packageSchema));
    });
  }
});
