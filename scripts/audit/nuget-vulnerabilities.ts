import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { z } from "zod";

const LIST_VULNERABLE_PACKAGES = [
  "package",
  "list",
  "--vulnerable",
  "--include-transitive",
  "--format",
  "json",
] as const;

const vulnerablePackages = z
  .array(
    z.object({
      id: z.string(),
      vulnerabilities: z.array(z.object({ advisoryurl: z.url() })).min(1),
    }),
  )
  .default([]);

const packageReport = z.object({
  version: z.literal(1),
  problems: z.undefined().optional(),
  sources: z.array(z.url()).min(1),
  projects: z
    .array(
      z.object({
        path: z.string(),
        frameworks: z
          .array(
            z.object({
              topLevelPackages: vulnerablePackages,
              transitivePackages: vulnerablePackages,
            }),
          )
          .default([]),
      }),
    )
    .min(1),
});

export function findNuGetVulnerabilities(
  repositoryDirectory: string,
): readonly string[] {
  const { status, stdout, stderr } = spawnSync(
    "dotnet",
    LIST_VULNERABLE_PACKAGES,
    { cwd: join(repositoryDirectory, "backend"), encoding: "utf8" },
  );

  if (status !== 0) {
    throw new Error(`dotnet package list failed: ${stdout}${stderr}`);
  }

  return packageReport
    .parse(JSON.parse(stdout))
    .projects.flatMap(({ frameworks }) => frameworks)
    .flatMap(({ topLevelPackages, transitivePackages }) => [
      ...topLevelPackages,
      ...transitivePackages,
    ])
    .flatMap(({ id, vulnerabilities }) =>
      vulnerabilities.map(({ advisoryurl }) => `nuget: ${id} ${advisoryurl}`),
    );
}
