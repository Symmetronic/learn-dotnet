import { readLicensePolicy } from "#/scripts/audit/license-policy.ts";
import { findForbiddenNpmLicenses } from "#/scripts/audit/npm-licenses.ts";
import { findForbiddenNuGetLicenses } from "#/scripts/audit/nuget-licenses.ts";
import { REPOSITORY_DIRECTORY } from "#/scripts/utils/repository-directory.ts";

const [, , repositoryDirectory = REPOSITORY_DIRECTORY] = process.argv;

const policy = readLicensePolicy(repositoryDirectory);

const forbiddenLicenses = [
  ...findForbiddenNpmLicenses(repositoryDirectory, policy),
  ...findForbiddenNuGetLicenses(repositoryDirectory, policy),
];

for (const forbiddenLicense of forbiddenLicenses) {
  process.stderr.write(
    `License not in allowed-licenses.json: ${forbiddenLicense}\n`,
  );
}

process.exitCode = forbiddenLicenses.length === 0 ? 0 : 1;
