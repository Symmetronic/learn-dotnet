import {
  chromeDevtoolsServer,
  claudeSettings,
} from "#/utils/claude-settings.ts";
import {
  readRepositoryFile,
  readRepositoryJson,
} from "#/utils/repository-files.ts";
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { z } from "zod";

const { env } = claudeSettings;

describe("telemetry", () => {
  it(".claude/settings.json disables telemetry and error reporting, so that no usage data leaves the Dev Container", () => {
    assert.partialDeepStrictEqual(env, {
      DISABLE_ERROR_REPORTING: "1",
      DISABLE_TELEMETRY: "1",
    });
  });

  it(".devcontainer sets DO_NOT_TRACK, so that tools honoring the convention send no telemetry", () => {
    assert.equal(process.env["DO_NOT_TRACK"], "1");
  });

  it(".devcontainer and backend/Dockerfile disable .NET CLI telemetry, so that no usage data is sent to Microsoft", () => {
    assert.equal(process.env["DOTNET_CLI_TELEMETRY_OPTOUT"], "1");
    assert.match(
      readRepositoryFile("backend/Dockerfile"),
      /^ENV DOTNET_CLI_TELEMETRY_OPTOUT="1"$/mu,
    );
  });

  it(".mcp.json disables chrome-devtools usage statistics, so that no usage data is sent to Google", () => {
    assert.ok(chromeDevtoolsServer.args.includes("--no-usage-statistics"));
  });

  it(".mcp.json disables chrome-devtools CrUX lookups, so that no visited URLs are sent to Google", () => {
    assert.ok(chromeDevtoolsServer.args.includes("--no-performance-crux"));
  });

  it(".devcontainer/devcontainer.json disables VS Code telemetry", () => {
    const { customizations } = readRepositoryJson(
      ".devcontainer/devcontainer.json",
      z.object({
        customizations: z.object({
          vscode: z.object({ settings: z.record(z.string(), z.unknown()) }),
        }),
      }),
    );

    assert.equal(
      customizations.vscode.settings["telemetry.telemetryLevel"],
      "off",
    );
  });
});
