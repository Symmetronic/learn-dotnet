import { readRepositoryJson } from "#/utils/repository-files.ts";
import { z } from "zod";

export const claudeSettings = readRepositoryJson(
  ".claude/settings.json",
  z.object({
    enabledMcpjsonServers: z.array(z.string()),
    env: z.record(z.string(), z.string()),
    permissions: z.object({ deny: z.array(z.string()) }),
    hooks: z.object({
      PreToolUse: z.array(
        z.object({
          matcher: z.string(),
          hooks: z.array(z.object({ command: z.string() })),
        }),
      ),
    }),
  }),
);

export const chromeDevtoolsServer = readRepositoryJson(
  ".mcp.json",
  z.object({
    mcpServers: z.object({
      "chrome-devtools": z.object({
        command: z.string(),
        args: z.array(z.string()),
      }),
    }),
  }),
).mcpServers["chrome-devtools"];
