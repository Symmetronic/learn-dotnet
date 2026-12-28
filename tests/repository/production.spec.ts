import { REPOSITORY_DIRECTORY } from "#/utils/repository-directory.ts";
import {
  listRepositoryFiles,
  readRepositoryFile,
} from "#/utils/repository-files.ts";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { describe, it } from "node:test";
import { parse } from "yaml";
import { z } from "zod";

const REQUIRED_PASSWORD_VARIABLE = /\$\{POSTGRES_PASSWORD:\?[^}]+\}/u;

const service = z.object({
  cap_drop: z.array(z.string()).default([]),
  environment: z.record(z.string(), z.string()).default({}),
  healthcheck: z.object({ test: z.array(z.string()) }).optional(),
  ports: z.array(z.string()).default([]),
  read_only: z.boolean().default(false),
  security_opt: z.array(z.string()).default([]),
  volumes: z.array(z.string()).default([]),
});

const { services, networks, volumes } = z
  .object({
    services: z.object({
      backend: service,
      frontend: service,
      postgres: service,
    }),
    networks: z.object({
      database: z.object({ internal: z.literal(true) }),
    }),
    volumes: z.record(z.string(), z.null()),
  })
  .parse(parse(readRepositoryFile("compose.production.yaml")));

describe("production environment", () => {
  it("publishes ports of the frontend only, so that backend and database stay unreachable from outside", () => {
    assert.notDeepEqual(services.frontend.ports, []);
    assert.deepEqual(services.backend.ports, []);
    assert.deepEqual(services.postgres.ports, []);
    assert.ok(networks.database.internal);
  });

  it("keeps certificates, encryption keys and data in volumes, so that they survive updates", () => {
    const persistentMounts = [
      ...services.frontend.volumes,
      ...services.backend.volumes,
      ...services.postgres.volumes,
    ];

    assert.deepEqual(persistentMounts.sort(), [
      "caddy-data:/data",
      "data-protection-keys:/home/app/.aspnet/DataProtection-Keys",
      "postgres-data:/var/lib/postgresql",
    ]);
    assert.deepEqual(Object.keys(volumes).sort(), [
      "caddy-data",
      "data-protection-keys",
      "postgres-data",
    ]);
  });

  it("runs frontend and backend without write access or capabilities they do not need", () => {
    for (const { cap_drop, read_only, security_opt } of [
      services.frontend,
      services.backend,
    ]) {
      assert.ok(read_only);
      assert.deepEqual(cap_drop, ["ALL"]);
      assert.deepEqual(security_opt, ["no-new-privileges:true"]);
    }
  });

  it("checks health over IPv4, because localhost may resolve to an IPv6 address without listener", () => {
    for (const { healthcheck } of [services.frontend, services.postgres]) {
      const command = healthcheck?.test.join(" ") ?? "";

      assert.match(command, /127\.0\.0\.1/u);
      assert.doesNotMatch(command, /localhost/u);
    }
  });

  it("does not start without a database password, so that no default password is ever used", () => {
    assert.match(
      services.postgres.environment["POSTGRES_PASSWORD"] ?? "",
      REQUIRED_PASSWORD_VARIABLE,
    );
    assert.match(
      services.backend.environment["ConnectionStrings__Database"] ?? "",
      REQUIRED_PASSWORD_VARIABLE,
    );
  });

  it("commits only an example environment file, and that one contains no password", () => {
    const { status } = spawnSync("git", ["check-ignore", "--quiet", ".env"], {
      cwd: REPOSITORY_DIRECTORY,
    });

    assert.equal(status, 0);
    assert.deepEqual(listRepositoryFiles("**/.env", "**/.env.*"), [
      ".env.example",
    ]);
    assert.match(readRepositoryFile(".env.example"), /^POSTGRES_PASSWORD=$/mu);
  });
});
