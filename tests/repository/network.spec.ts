import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { describe, it } from "node:test";

const CONNECTION_TIMEOUT_MS = 5_000;

const URL_OUTSIDE_ALLOWLIST = "https://example.com";

const URLS_ON_ALLOWLIST = [
  "https://registry.npmjs.org",
  "https://api.nuget.org/v3/index.json",
] as const;

async function isReachable(url: string): Promise<boolean> {
  try {
    await fetch(url, {
      method: "HEAD",
      signal: AbortSignal.timeout(CONNECTION_TIMEOUT_MS),
    });
    return true;
  } catch {
    return false;
  }
}

describe("network", () => {
  it(".devcontainer firewall blocks hosts outside the allowlist, so that agents cannot send data anywhere", async () => {
    assert.equal(await isReachable(URL_OUTSIDE_ALLOWLIST), false);
  });

  it(".devcontainer firewall lets hosts on the allowlist through, so that the toolchain keeps working", async () => {
    for (const url of URLS_ON_ALLOWLIST) {
      assert.equal(await isReachable(url), true, url);
    }
  });

  it(".devcontainer firewall pins hosts to the addresses it lets through, so that DNS changes do not block them", () => {
    const pinnedHosts = new Set(
      readFileSync("/etc/hosts", "utf8")
        .split("\n")
        .filter((line) => line.endsWith("# pinned by init-firewall.sh"))
        .map((line) => line.split(/\s+/u)[1]),
    );

    for (const url of URLS_ON_ALLOWLIST) {
      assert.ok(pinnedHosts.has(new URL(url).hostname), url);
    }
  });

  it(".devcontainer grants no general sudo, so that agents cannot disable the firewall", () => {
    assert.notEqual(spawnSync("sudo", ["--non-interactive", "true"]).status, 0);
  });

  it(".devcontainer offers no Docker socket, so that agents cannot leave the container", () => {
    assert.equal(existsSync("/var/run/docker.sock"), false);
  });
});
