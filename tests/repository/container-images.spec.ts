import {
  listRepositoryFiles,
  readRepositoryFile,
} from "#/utils/repository-files.ts";
import assert from "node:assert/strict";
import { describe, it } from "node:test";

const EXTERNAL_IMAGE =
  /^(?:FROM (?:--platform=\S+ )?|\s+image: )(?<name>[^\s:]+):(?<tag>\S+)/gmu;

const EXACT_TAG = /^v?\d+\.\d+\.\d+(?:-|$)/u;

const EXACT_POSTGRES_TAG = /^\d+\.\d+(?:-|$)/u;

const images = listRepositoryFiles("**/Dockerfile", "**/compose*.yaml").flatMap(
  (file) =>
    [...readRepositoryFile(file).matchAll(EXTERNAL_IMAGE)].map(
      ({ groups }) => ({
        file,
        name: groups?.["name"] ?? "",
        tag: groups?.["tag"] ?? "",
      }),
    ),
);

describe("container images", () => {
  it("are pinned to exact versions, so that every environment is reproducible", () => {
    assert.notEqual(images.length, 0);
    for (const { file, name, tag } of images) {
      assert.match(
        tag,
        name === "postgres" ? EXACT_POSTGRES_TAG : EXACT_TAG,
        `${name} in ${file}`,
      );
    }
  });

  it("use the same version of PostgreSQL in development and production", () => {
    const postgresImages = images.filter(({ name }) => name === "postgres");

    assert.deepEqual(postgresImages.map(({ file }) => file).sort(), [
      ".devcontainer/compose.yaml",
      "compose.production.yaml",
    ]);
    assert.equal(new Set(postgresImages.map(({ tag }) => tag)).size, 1);
  });
});
