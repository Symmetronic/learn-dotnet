import type { LicensePolicy } from "#/scripts/audit/license-policy.ts";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";

const LOCK_FILE = "package-lock.json";

const INSTALLATION_DIRECTORY = "node_modules/";

const lockFile = z.object({
  packages: z.record(
    z.string(),
    z.object({
      name: z.string().optional(),
      license: z.string().optional(),
      link: z.boolean().default(false),
    }),
  ),
});

function packageName(path: string): string {
  return path.slice(
    path.lastIndexOf(INSTALLATION_DIRECTORY) + INSTALLATION_DIRECTORY.length,
  );
}

export function findForbiddenNpmLicenses(
  repositoryDirectory: string,
  policy: LicensePolicy,
): readonly string[] {
  const { packages } = lockFile.parse(
    JSON.parse(readFileSync(join(repositoryDirectory, LOCK_FILE), "utf8")),
  );

  return Object.entries(packages)
    .filter(
      ([path, { link }]) => path.includes(INSTALLATION_DIRECTORY) && !link,
    )
    .map(([path, { name = packageName(path), license = "UNKNOWN" }]) => ({
      name,
      license,
    }))
    .filter(({ name, license }) => !policy.allows(name, license))
    .map(({ name, license }) => `npm: ${name} (${license})`);
}
