import { buildBackendFixture } from "#/utils/dotnet-fixture.ts";
import { createFixtureProject } from "#/utils/fixture-project.ts";
import {
  listRepositoryFiles,
  readRepositoryFile,
  readRepositoryJson,
} from "#/utils/repository-files.ts";
import assert from "node:assert/strict";
import { chmodSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import { z } from "zod";

const EXECUTABLE = 0o755;

const CHECK_SCRIPT = "scripts/check-generated-code.sh";

const OPENAPI_DESCRIPTION = "backend/openapi/openapi.json";

function checkOpenApiDescription(generatorCommand: string): number | null {
  using fixture = createFixtureProject({
    filesCopiedFromRepository: [CHECK_SCRIPT],
    filesToWrite: {
      [OPENAPI_DESCRIPTION]: "committed",
      "node_modules/.bin/npm": `#!/bin/sh\n${generatorCommand}\n`,
    },
  });

  chmodSync(join(fixture.directory, "node_modules/.bin/npm"), EXECUTABLE);

  return fixture.run("sh", [CHECK_SCRIPT]).status;
}

const SOURCE_DIRECTORY = "backend/src";

function buildHostWithResponses(
  ...responseTypes: readonly string[]
): ReturnType<typeof buildBackendFixture> {
  const files = Object.fromEntries(
    listRepositoryFiles(`${SOURCE_DIRECTORY}/**`).map((file) => [
      file.replace(/^backend\//u, ""),
      readRepositoryFile(file),
    ]),
  );
  const endpoints = responseTypes.map(
    (type, index) =>
      `app.MapGet("/api/fixture/${String(index)}", () => TypedResults.Ok(new ${type}()));\n`,
  );

  return buildBackendFixture("src/Host/Host.csproj", {
    ...files,
    "src/Host/Program.cs": (files["src/Host/Program.cs"] ?? "").replace(
      "app.MapHealth();\n",
      `app.MapHealth();\n${endpoints.join("")}`,
    ),
    "src/Host/Orders.cs":
      "namespace Host;\n\ninternal static class Orders { internal sealed record CreateResponse; }\n",
    "src/Host/Users.cs":
      "namespace Host;\n\ninternal static class Users { internal sealed record CreateResponse; }\n",
  });
}

describe("OpenAPI description", () => {
  it("may use the same type several times", () => {
    const { succeeded, output } = buildHostWithResponses(
      "Orders.CreateResponse",
      "Orders.CreateResponse",
    );

    assert.ok(succeeded, output);
  });

  it("rejects different types with the same name, so that none silently overwrites the other", () => {
    const { succeeded, output } = buildHostWithResponses(
      "Orders.CreateResponse",
      "Users.CreateResponse",
    );

    assert.ok(!succeeded);
    assert.match(output, /have the same name in the OpenAPI description/u);
  });
});

describe("generated API client", () => {
  it("is not committed, because every command that needs it generates it", () => {
    assert.deepEqual(listRepositoryFiles("frontend/src/api/generated/**"), []);
  });
});

describe("npm run generate:check", () => {
  it("passes when the committed OpenAPI description is current", () => {
    assert.equal(checkOpenApiDescription("true"), 0);
  });

  it("fails when generating changes, adds or removes a file, so that backend and frontend cannot drift apart", () => {
    for (const command of [
      `echo changed > ${OPENAPI_DESCRIPTION}`,
      `echo added > ${OPENAPI_DESCRIPTION}.new`,
      `rm ${OPENAPI_DESCRIPTION}`,
    ]) {
      assert.equal(checkOpenApiDescription(command), 1);
    }
  });

  it("is part of npm run verify", () => {
    const { scripts } = readRepositoryJson(
      "package.json",
      z.object({ scripts: z.object({ verify: z.string() }) }),
    );

    assert.match(scripts.verify, /\bgenerate:check\b/u);
  });
});
