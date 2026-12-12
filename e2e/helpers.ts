import { expect, type Page } from "@playwright/test";

/** Clicks through the whole test the way a person would, always picking the option at `pick`. */
export async function takeTest(page: Page, pick = 0) {
  await page.goto("/");
  await page.getByRole("button", { name: "25 to 34" }).click();
  await expect(page).toHaveURL(/\/test\//);
  await beginTest(page);

  for (let n = 1; n <= 25; n += 1) {
    await expect(page.getByTestId("position")).toHaveText(`${n} of 25`);
    // Memory questions show a set to remember for up to 20 seconds; say we are ready to move on.
    await page.locator('[data-testid="option"], [data-testid="ready"]').first().waitFor();
    if (await page.getByTestId("ready").isVisible()) await page.getByTestId("ready").click();
    await page.getByTestId("option").nth(pick).click();
    if (n % 5 === 0) {
      await expect(page.getByRole("heading", { name: /Section complete/ })).toBeVisible();
      await page.getByRole("button", { name: n === 25 ? "See my result" : "Continue" }).click();
    }
  }
  await expect(page).toHaveURL(/\/result\//);
  return page.url().split("/").pop() as string;
}

/** Answers the one question asked before the test and passes the reassurance screen. */
export async function beginTest(page: Page, goal = "Keep my mind sharp") {
  await expect(page.getByRole("button", { name: "Continue" })).toBeDisabled();
  await page.getByRole("radio", { name: goal }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "Start the test" }).click();
}

export async function startTrial(page: Page) {
  await page.getByLabel(/I agree to be charged \$39\.99/).check();
  await page.getByRole("button", { name: "Start 7-day trial" }).click();
  // A welcome screen confirms the purchase and where to cancel, then leads to the report.
  await expect(page).toHaveURL(/\/welcome\//);
  await expect(page.getByTestId("welcome-terms")).toContainText(/renews on .* for \$39\.99.*cancel in two taps/i);
  await page.getByRole("link", { name: "See my report" }).click();
  await expect(page).toHaveURL(/\/report\//);
}
