import type { LicensePolicy } from "#/scripts/audit/license-policy.ts";
import { findLockedPackages } from "#/scripts/audit/nuget-packages.ts";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const LOCATE_PACKAGES = [
  "nuget",
  "locals",
  "global-packages",
  "--list",
  "--force-english-output",
] as const;

const PACKAGES_DIRECTORY = /^global-packages: (?<directory>.+)$/mu;

const LICENSE_EXPRESSION =
  /<license\s+type="expression"[^>]*>(?<expression>[^<]+)<\/license>/u;

const LICENSE_URL = /<licenseUrl>(?<url>[^<]+)<\/licenseUrl>/u;

function locatePackages(repositoryDirectory: string): string {
  const { stdout, stderr } = spawnSync("dotnet", LOCATE_PACKAGES, {
    cwd: join(repositoryDirectory, "backend"),
    encoding: "utf8",
  });
  const directory = PACKAGES_DIRECTORY.exec(stdout)?.groups?.["directory"];

  if (directory === undefined) {
    throw new Error(`NuGet packages not found: ${stdout}${stderr}`);
  }

  return directory.trim();
}

function readLicense(
  packagesDirectory: string,
  name: string,
  key: string,
  policy: LicensePolicy,
): string {
  const specification = readFileSync(
    join(packagesDirectory, key, `${name}.nuspec`),
    "utf8",
  );
  const expression =
    LICENSE_EXPRESSION.exec(specification)?.groups?.["expression"];
  const url = LICENSE_URL.exec(specification)?.groups?.["url"];

  return (
    expression?.trim() ??
    (url === undefined ? "UNKNOWN" : (policy.licenseForUrl(url) ?? url))
  );
}

export function findForbiddenNuGetLicenses(
  repositoryDirectory: string,
  policy: LicensePolicy,
): readonly string[] {
  const packagesDirectory = locatePackages(repositoryDirectory);

  return findLockedPackages(repositoryDirectory)
    .map((key) => {
      const [name = key] = key.split("/");

      return {
        key,
        name,
        license: readLicense(packagesDirectory, name, key, policy),
      };
    })
    .filter(({ name, license }) => !policy.allows(name, license))
    .map(({ key, license }) => `nuget: ${key} (${license})`);
}
