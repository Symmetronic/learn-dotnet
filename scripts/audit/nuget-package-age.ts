import {
  findLockedPackages,
  packageKey,
} from "#/scripts/audit/nuget-packages.ts";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";

const REGISTRATIONS_URL =
  "https://api.nuget.org/v3/registration5-gz-semver2" as const;

const EXCEPTIONS_FILE = "backend/package-age-exceptions.json";

const MINIMUM_AGE_IN_DAYS = 7;

const MILLISECONDS_PER_DAY = 86_400_000;

const exceptions = z.array(
  z.strictObject({ package: z.string(), version: z.string() }),
);

const registration = z.object({ catalogEntry: z.url() });

const catalogEntry = z.object({ created: z.coerce.date() });

function readJson(file: string): unknown {
  return JSON.parse(readFileSync(file, "utf8"));
}

async function fetchJson(url: string): Promise<unknown> {
  const response = await fetch(url);

  if (!response.ok) {
    throw new Error(`${url} answered with status ${String(response.status)}.`);
  }

  return response.json();
}

async function fetchCreationDate(key: string): Promise<Date> {
  const leaf = registration.parse(
    await fetchJson(`${REGISTRATIONS_URL}/${key}.json`),
  );

  return catalogEntry.parse(await fetchJson(leaf.catalogEntry)).created;
}

export async function findPackagesBelowMinimumAge(
  repositoryDirectory: string,
): Promise<readonly string[]> {
  const exemptPackages = new Set(
    exceptions
      .parse(readJson(join(repositoryDirectory, EXCEPTIONS_FILE)))
      .map((exception) =>
        packageKey({ name: exception.package, version: exception.version }),
      ),
  );
  const newestAllowedDate = new Date(
    Date.now() - MINIMUM_AGE_IN_DAYS * MILLISECONDS_PER_DAY,
  );
  const packages = await Promise.all(
    findLockedPackages(repositoryDirectory)
      .filter((key) => !exemptPackages.has(key))
      .map(async (key) => ({ key, created: await fetchCreationDate(key) })),
  );

  return packages
    .filter(({ created }) => created > newestAllowedDate)
    .map(
      ({ key, created }) =>
        `${key} was published less than ${String(MINIMUM_AGE_IN_DAYS)} days ago (${created.toISOString()}).`,
    );
}
