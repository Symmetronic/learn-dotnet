import { findNpmVulnerabilities } from "#/scripts/audit/npm-vulnerabilities.ts";
import { findNuGetVulnerabilities } from "#/scripts/audit/nuget-vulnerabilities.ts";
import { REPOSITORY_DIRECTORY } from "#/scripts/utils/repository-directory.ts";
import { parseArgs } from "node:util";

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { "list-only": { type: "boolean", default: false } },
});

const [repositoryDirectory = REPOSITORY_DIRECTORY] = positionals;

const vulnerabilities = new Set([
  ...findNpmVulnerabilities(repositoryDirectory),
  ...findNuGetVulnerabilities(repositoryDirectory),
]);

for (const vulnerability of [...vulnerabilities].sort()) {
  process.stdout.write(`${vulnerability}\n`);
}

if (!values["list-only"]) {
  process.stderr.write(
    `${String(vulnerabilities.size)} known vulnerabilities found.\n`,
  );
  process.exitCode = vulnerabilities.size === 0 ? 0 : 1;
}
