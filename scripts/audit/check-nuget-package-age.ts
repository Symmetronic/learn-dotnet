import { findPackagesBelowMinimumAge } from "#/scripts/audit/nuget-package-age.ts";
import { REPOSITORY_DIRECTORY } from "#/scripts/utils/repository-directory.ts";

const [, , repositoryDirectory = REPOSITORY_DIRECTORY] = process.argv;

const youngPackages = await findPackagesBelowMinimumAge(repositoryDirectory);

for (const youngPackage of youngPackages) {
  process.stderr.write(`${youngPackage}\n`);
}

process.exitCode = youngPackages.length === 0 ? 0 : 1;
