import { REPOSITORY_DIRECTORY } from "#/utils/repository-directory.ts";
import {
  listRepositoryFiles,
  readRepositoryFile,
  readRepositoryJson,
} from "#/utils/repository-files.ts";
import { EXACT_VERSION, VERSION } from "#/utils/versions.ts";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { describe, it } from "node:test";
import { z } from "zod";

const EXACT_NUGET_VERSION = new RegExp(`^\\[${VERSION}\\]$`, "iu");

const CENTRAL_PACKAGE_VERSION =
  /<(?:GlobalPackageReference|PackageVersion)\s[^>]*?Include="(?<name>[^"]+)"[^>]*?Version="(?<version>[^"]+)"/gu;

const LOCAL_PACKAGE_VERSION =
  /<PackageReference\s[^>]*?\b(?:Version|VersionOverride)=|<(?:Version|VersionOverride)>/u;

const PACKAGE_SOURCE =
  /<add key="nuget\.org" value="https:\/\/api\.nuget\.org\/v3\/index\.json" minPublishAgeHours="(?<hours>\d+)" \/>/u;

const MINIMUM_RELEASE_AGE_IN_HOURS = 168;

describe("NuGet dependencies", () => {
  const projects = listRepositoryFiles("backend/**/*.csproj");

  it("are pinned centrally to exact versions, so that upgrades are deliberate", () => {
    const versions = listRepositoryFiles("backend/*.props").flatMap((file) => [
      ...readRepositoryFile(file).matchAll(CENTRAL_PACKAGE_VERSION),
    ]);

    assert.notEqual(versions.length, 0);
    for (const { groups } of versions) {
      assert.match(
        groups?.["version"] ?? "",
        EXACT_NUGET_VERSION,
        groups?.["name"],
      );
    }
  });

  it("have no version in project files, so that all projects use the same version", () => {
    assert.notEqual(projects.length, 0);
    for (const file of projects) {
      assert.doesNotMatch(
        readRepositoryFile(file),
        LOCAL_PACKAGE_VERSION,
        file,
      );
    }
  });

  it("are locked for every project", () => {
    assert.deepEqual(
      [...listRepositoryFiles("backend/**/packages.lock.json")].sort(),
      projects
        .map((project) => project.replace(/[^/]+$/u, "packages.lock.json"))
        .sort(),
    );
  });

  it("match their lock files", () => {
    const { status, stdout } = spawnSync(
      "dotnet",
      ["restore", "--locked-mode"],
      { cwd: join(REPOSITORY_DIRECTORY, "backend"), encoding: "utf8" },
    );

    assert.equal(status, 0, stdout);
  });

  it("come only from nuget.org and must have a minimum age", () => {
    const configuration = readRepositoryFile("backend/nuget.config");
    const hours = PACKAGE_SOURCE.exec(configuration)?.groups?.["hours"];

    assert.ok(Number(hours) >= MINIMUM_RELEASE_AGE_IN_HOURS);
    assert.equal(configuration.match(/<add /gu)?.length, 1);
    assert.match(configuration, /<minPublishAgeExceptions \/>/u);
  });

  it("include .NET tools with exact versions", () => {
    const { tools } = readRepositoryJson(
      "backend/.config/dotnet-tools.json",
      z.object({
        tools: z.record(
          z.string(),
          z.object({ version: z.string(), rollForward: z.literal(false) }),
        ),
      }),
    );

    for (const [name, { version }] of Object.entries(tools)) {
      assert.match(version, EXACT_VERSION, name);
    }
  });

  it("are built with exactly one .NET SDK version", () => {
    const { sdk } = readRepositoryJson(
      "backend/global.json",
      z.object({
        sdk: z.object({
          version: z.string().regex(EXACT_VERSION),
          rollForward: z.literal("disable"),
        }),
      }),
    );

    for (const file of [".devcontainer/Dockerfile", "backend/Dockerfile"]) {
      assert.ok(
        readRepositoryFile(file).includes(`/dotnet/sdk:${sdk.version}-`),
        `${file} must use .NET SDK ${sdk.version}`,
      );
    }
  });
});
