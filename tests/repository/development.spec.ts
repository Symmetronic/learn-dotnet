import { createFixtureProject } from "#/utils/fixture-project.ts";
import assert from "node:assert/strict";
import { chmodSync, existsSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";

const EXECUTABLE = 0o755;

const DEVELOPMENT_SCRIPT = "scripts/dev.sh";

const FAILURE = 3;

const BACKEND_THAT_FAILS_AND_FRONTEND_THAT_RUNS = `#!/usr/bin/env node
const { existsSync, writeFileSync } = require("node:fs");
if (process.argv.includes("dev:backend")) {
  setInterval(() => {
    if (existsSync("frontend-started")) {
      console.log("stopping");
      process.exit(${String(FAILURE)});
    }
  }, 10);
} else {
  process.on("SIGTERM", () => {
    console.log("shutting down");
    writeFileSync("frontend-stopped", "");
    process.exit();
  });
  setInterval(() => {}, 1000);
  writeFileSync("frontend-started", "");
}
`;

describe("npm run dev", () => {
  it("stops the frontend when the backend fails, so that no process stays behind", () => {
    using project = createFixtureProject({
      filesCopiedFromRepository: [DEVELOPMENT_SCRIPT],
      filesToWrite: {
        "node_modules/.bin/npm": BACKEND_THAT_FAILS_AND_FRONTEND_THAT_RUNS,
      },
    });
    chmodSync(join(project.directory, "node_modules/.bin/npm"), EXECUTABLE);

    const { status, stdout } = project.run("bash", [DEVELOPMENT_SCRIPT]);

    assert.equal(status, FAILURE);
    assert.match(stdout, /^\[backend\] stopping$/mu);
    assert.match(stdout, /^\[frontend\] shutting down$/mu);
    assert.ok(existsSync(join(project.directory, "frontend-stopped")));
  });
});
