import { globSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";

export interface NuGetPackage {
  readonly name: string;
  readonly version: string;
}

const lockFile = z.object({
  dependencies: z.record(
    z.string(),
    z.record(
      z.string(),
      z.discriminatedUnion("type", [
        z.object({ type: z.literal("Project") }),
        z.object({
          type: z.enum(["CentralTransitive", "Direct", "Transitive"]),
          resolved: z.string(),
        }),
      ]),
    ),
  ),
});

export function packageKey({ name, version }: NuGetPackage): string {
  return `${name}/${version}`.toLowerCase();
}

export function findLockedPackages(
  repositoryDirectory: string,
): readonly string[] {
  const files = globSync("backend/**/packages.lock.json", {
    cwd: repositoryDirectory,
  });

  if (files.length === 0) {
    throw new Error("No packages.lock.json found.");
  }

  const packages = files
    .map((file) =>
      lockFile.parse(
        JSON.parse(readFileSync(join(repositoryDirectory, file), "utf8")),
      ),
    )
    .flatMap(({ dependencies }) => Object.values(dependencies))
    .flatMap((framework) => Object.entries(framework))
    .flatMap(([name, dependency]) =>
      dependency.type === "Project"
        ? []
        : [packageKey({ name, version: dependency.resolved })],
    );

  return [...new Set(packages)];
}
