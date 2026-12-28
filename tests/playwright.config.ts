import { defineConfig } from "@playwright/test";

const externalUrl = process.env["E2E_BASE_URL"];

const isContinuousIntegration = process.env["CI"] !== undefined;

const BACKEND_URL = "http://localhost:5080";

const FRONTEND_URL = "http://localhost:5173";

const localServers = [
  {
    command: "dotnet run --project src/Host",
    cwd: "../backend",
    url: `${BACKEND_URL}/api/health`,
    reuseExistingServer: !isContinuousIntegration,
  },
  {
    command: "npm run dev",
    cwd: "../frontend",
    url: FRONTEND_URL,
    reuseExistingServer: !isContinuousIntegration,
  },
];

export default defineConfig({
  testDir: "e2e",
  forbidOnly: isContinuousIntegration,
  fullyParallel: true,
  reporter: "list",
  use: {
    baseURL: externalUrl ?? FRONTEND_URL,
    ignoreHTTPSErrors: externalUrl !== undefined,
    launchOptions: { executablePath: "/usr/bin/chromium" },
  },
  webServer: externalUrl === undefined ? localServers : [],
});
