import { expect, test } from "@playwright/test";
import { beginTest, startTrial, takeTest } from "./helpers";

test("landing states the price and renewal, and does not start the test for under-18s", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByTestId("pricing-notice")).toContainText("$3.99 today for 7 days. Then $39.99 every 4 weeks until you cancel.");
  // The fee is also mentioned right at the start question, before any effort is spent.
  await expect(page.getByText("Your score and report need a paid plan")).toBeVisible();
  await page.getByRole("button", { name: "I am under 18" }).click();
  await expect(page.getByText("KnowYourIQ is for people aged 18 or older.")).toBeVisible();
  await expect(page).toHaveURL(/\/$/);
});

test("landing samples are labelled as samples", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByLabel("Sample report")).toContainText("An example with made-up values");
  await expect(page.getByLabel("Sample certificate")).toContainText("Sample certificate");
});

test("visitor takes the test, hits the paywall with no score shown, pays, and reads the report", async ({ page }) => {
  const scoring: string[] = [];
  page.on("response", async (response) => {
    if (response.url().endsWith("/complete")) scoring.push(await response.text().catch(() => ""));
  });
  await takeTest(page);

  // Hard paywall: the result screen and the scoring response reveal nothing about the score.
  await expect(page.getByRole("heading", { name: "Your score is ready" })).toBeVisible();
  await expect(page.getByTestId("locked")).toBeVisible();
  await expect(page.getByTestId("estimate")).toHaveCount(0);
  await expect(page.getByTestId("band")).toHaveCount(0);
  await expect(page.locator("main")).not.toContainText(/\b(7\d|8\d|9\d|1[0-4]\d) to \d{2,3}\b/);
  await expect(page.locator("main")).not.toContainText(/Strongest skill|Higher than \d/);
  expect(scoring).toEqual([JSON.stringify({ completed: true })]);

  // Paywall: terms sit with the button, and the button is locked until consent is given.
  await expect(page.getByTestId("terms")).toContainText("$3.99 today for 7 days. Then $39.99 every 4 weeks until you cancel.");
  await expect(page.getByTestId("terms")).toContainText(/renews on \d{1,2} \w+ \d{4}/);
  // The trial is laid out as dates before anything is agreed: today, the reminder, the renewal.
  const timeline = page.getByTestId("timeline");
  await expect(timeline.getByRole("listitem")).toHaveCount(3);
  await expect(timeline).toContainText("Pay $3.99");
  await expect(timeline).toContainText(/day 5[\s\S]*reminder/);
  await expect(timeline).toContainText(/day 7[\s\S]*renews at \$39\.99 every 4 weeks/);
  await expect(page.getByLabel(/I agree to be charged/)).not.toBeChecked();
  await expect(page.getByRole("button", { name: "Start 7-day trial" })).toBeDisabled();

  await startTrial(page);

  const estimate = Number(await page.getByTestId("estimate").textContent());
  expect(estimate).toBeGreaterThanOrEqual(70);
  expect(estimate).toBeLessThanOrEqual(140);
  await expect(page.getByText(/Likely range \d+ to \d+/)).toBeVisible();
  await expect(page.getByTestId("profile")).not.toBeEmpty();
  await expect(page.getByTestId("plan-line")).toContainText(/Renews on .* for \$39\.99/);

  // Certificate: carries the name typed in, the same estimate, and the estimate disclaimer.
  await page.getByLabel("Name to print on your certificate").fill("Jordan Lee");
  await page.getByRole("button", { name: "Create my certificate" }).click();
  await expect(page).toHaveURL(/\/certificate\//);
  await expect(page.getByTestId("certificate-name")).toHaveText("Jordan Lee");
  await expect(page.getByTestId("certificate")).toContainText(String(estimate));
  await expect(page.getByTestId("certificate")).toContainText("An estimate from a short online test");
});

test("the report cannot be opened without paying", async ({ page }) => {
  const id = await takeTest(page, 1);
  await page.goto(`/report/${id}`);
  await expect(page).toHaveURL(new RegExp(`/result/${id}$`));
  await page.goto(`/certificate/${id}?name=Jordan`);
  await expect(page).toHaveURL(new RegExp(`/result/${id}$`));
  await expect(page.getByRole("button", { name: "Start 7-day trial" })).toBeVisible();
});

test("a refresh mid-test resumes at the same question", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "25 to 34" }).click();
  await beginTest(page);
  for (let n = 1; n <= 3; n += 1) {
    await expect(page.getByTestId("position")).toHaveText(`${n} of 25`);
    await page.getByTestId("option").first().click();
  }
  await expect(page.getByTestId("position")).toHaveText("4 of 25");
  await page.reload();
  await expect(page.getByTestId("position")).toHaveText("4 of 25");
});

test("the browser never receives answer keys", async ({ page }) => {
  const bodies: string[] = [];
  page.on("response", async (response) => {
    if (response.url().includes("/test/") || response.url().includes("/api/")) {
      bodies.push(await response.text().catch(() => ""));
    }
  });
  await page.goto("/");
  await page.getByRole("button", { name: "25 to 34" }).click();
  await beginTest(page);
  await expect(page.getByTestId("position")).toHaveText("1 of 25");
  await page.getByTestId("option").first().click();
  await expect(page.getByTestId("position")).toHaveText("2 of 25");
  expect(bodies.length).toBeGreaterThan(0);
  for (const body of bodies) expect(body).not.toMatch(/"answer"\s*:/);
});

test("an unknown test link shows a way back, not an error", async ({ page }) => {
  const response = await page.goto("/test/does-not-exist");
  expect(response?.status()).toBe(404);
  await expect(page.getByRole("link", { name: "Start the free test" })).toBeVisible();
});

test("the goal chosen before the test shapes the reassurance and the recommended course", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "18 to 24" }).click();
  await page.getByRole("radio", { name: "Get ready for AI training work" }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByTestId("reassure")).toContainText("AI training work");
  await page.getByRole("button", { name: "Start the test" }).click();
  await expect(page.getByTestId("position")).toHaveText("1 of 25");
  // Coming back later goes straight to the questions; the goal is not asked twice.
  await page.reload();
  await expect(page.getByTestId("position")).toHaveText("1 of 25");
});
