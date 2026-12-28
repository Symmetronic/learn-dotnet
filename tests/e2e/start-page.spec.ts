import { expect, test } from "@playwright/test";

const SERVICE_UNAVAILABLE = 503;

const BAD_GATEWAY = 502;

test("start page shows the name of the application", async ({ page }) => {
  await page.goto("/");

  await expect(page).toHaveTitle("Pantry App");
  await expect(
    page.getByRole("heading", { name: "Pantry App", level: 1 }),
  ).toBeVisible();
});

test("start page shows that the system is healthy, without browser errors", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") {
      errors.push(message.text());
    }
  });

  await page.goto("/");

  await expect(page.getByRole("status")).toHaveText("System status: healthy");
  expect(errors).toEqual([]);
});

test("start page shows that the system is unhealthy when the database is unreachable", async ({
  page,
}) => {
  await page.route("/api/health", (route) =>
    route.fulfill({
      status: SERVICE_UNAVAILABLE,
      json: { status: "unhealthy" },
    }),
  );

  await page.goto("/");

  await expect(page.getByRole("status")).toHaveText("System status: unhealthy");
});

test("start page shows that the backend is unreachable", async ({ page }) => {
  await page.route("/api/health", (route) =>
    route.fulfill({ status: BAD_GATEWAY }),
  );

  await page.goto("/");

  await expect(page.getByRole("status")).toHaveText(
    "System status: unreachable",
  );
});
