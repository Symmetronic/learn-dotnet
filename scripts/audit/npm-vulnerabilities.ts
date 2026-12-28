import { spawnSync } from "node:child_process";
import { z } from "zod";

const auditReport = z.object({
  vulnerabilities: z.record(
    z.string(),
    z.object({
      via: z.array(
        z.union([z.string(), z.object({ name: z.string(), url: z.url() })]),
      ),
    }),
  ),
});

export function findNpmVulnerabilities(
  repositoryDirectory: string,
): readonly string[] {
  const { stdout, stderr } = spawnSync("npm", ["audit", "--json"], {
    cwd: repositoryDirectory,
    encoding: "utf8",
  });
  const report = auditReport.safeParse(JSON.parse(stdout || "null"));

  if (!report.success) {
    throw new Error(`Unexpected npm audit output: ${stdout}${stderr}`);
  }

  return Object.values(report.data.vulnerabilities)
    .flatMap(({ via }) => via)
    .filter((advisory) => typeof advisory === "object")
    .map(({ name, url }) => `npm: ${name} ${url}`);
}
