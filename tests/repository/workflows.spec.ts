import {
  listRepositoryFiles,
  readRepositoryFile,
} from "#/utils/repository-files.ts";
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { parse } from "yaml";
import { z } from "zod";

const REQUIRED_STATUS_CHECKS = ["continuous-integration", "production"];

const WORKFLOWS_THAT_MAY_WRITE = [
  ".github/workflows/dependabot-auto-merge.yml",
];

const workflowSchema = z.object({
  permissions: z.record(z.string(), z.string()),
  jobs: z.record(
    z.string(),
    z.object({
      permissions: z.undefined().optional(),
      steps: z.array(
        z.object({
          uses: z.string().optional(),
          with: z.record(z.string(), z.unknown()).optional(),
        }),
      ),
    }),
  ),
});

const workflows = listRepositoryFiles(
  ".github/workflows/*.yml",
  ".github/workflows/*.yaml",
).map((file) => ({
  file,
  ...workflowSchema.parse(parse(readRepositoryFile(file))),
}));

describe("GitHub workflows", () => {
  it("have a read-only token, except for merging Dependabot updates", () => {
    const writingWorkflows = workflows.filter(({ permissions }) =>
      Object.values(permissions).some((access) => access !== "read"),
    );

    assert.deepEqual(
      writingWorkflows.map(({ file }) => file),
      WORKFLOWS_THAT_MAY_WRITE,
    );
  });

  it("do not persist credentials, so that no executed code can use the token", () => {
    const checkouts = workflows
      .flatMap(({ jobs }) => Object.values(jobs))
      .flatMap(({ steps }) => steps)
      .filter(({ uses }) => uses?.startsWith("actions/checkout@"));

    assert.notEqual(checkouts.length, 0);
    for (const checkout of checkouts) {
      assert.equal(checkout.with?.["persist-credentials"], false);
    }
  });

  it("contain the jobs that the ruleset requires as status checks", () => {
    const jobs = new Set(workflows.flatMap(({ jobs }) => Object.keys(jobs)));

    assert.ok(new Set(REQUIRED_STATUS_CHECKS).isSubsetOf(jobs));
  });
});
