import { test, expect, Page } from "@playwright/test";

// `every <interval> [condition]` must honour the filter. The condition is
// evaluated with the poll event, whose detail carries the polling element.

async function gotoReady(page: Page): Promise<void> {
  await page.goto("/");
  await expect(page.locator("body")).toHaveAttribute("data-wasm-ready", "1", {
    timeout: 15_000,
  });
}

test.describe("every filter", () => {
  test("the filter gates polling per element", async ({ page }) => {
    await gotoReady(page);
    const trueElt = page.getByTestId("every-filter-true");
    const falseElt = page.getByTestId("every-filter-false");
    await expect(trueElt).toContainText("count-", { timeout: 3_000 });
    // The false filter never lets a request through.
    await page.waitForTimeout(700);
    await expect(falseElt).toHaveText("every-false original");
    // Stop both polls so the rest of the suite is not kept busy.
    await page.evaluate(() => {
      document.querySelector('[data-testid="every-filter-true"]')?.remove();
      document.querySelector('[data-testid="every-filter-false"]')?.remove();
    });
  });
});
