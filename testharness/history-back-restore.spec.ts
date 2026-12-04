import { test, expect, Page } from "@playwright/test";

// Back navigation restores the previous page from the history cache: the first
// htmx swap stamps the current entry, and the cached body (title/content/scroll)
// is reinstated without a server round-trip.

async function gotoReady(page: Page): Promise<void> {
  await page.goto("/");
  await expect(page.locator("body")).toHaveAttribute("data-wasm-ready", "1", {
    timeout: 15_000,
  });
}

test.describe("history back restore", () => {
  test("back restores the initial page from the cache", async ({ page }) => {
    await gotoReady(page);
    const restores: string[] = [];
    page.on("request", (r) => {
      if (r.headers()["hx-history-restore-request"]) restores.push(r.url());
    });
    await page.getByTestId("push-link").click();
    await expect(page.getByTestId("push-out")).toContainText("fragment-ok");
    await expect.poll(() => page.evaluate(() => location.pathname)).toBe(
      "/fragment",
    );
    await page.goBack();
    await expect.poll(() => page.evaluate(() => location.pathname)).toBe("/");
    // The initial body comes back, including the value the swap replaced.
    await expect(page.getByTestId("push-out")).toHaveText("push original");
    expect(restores).toEqual([]);
  });
});
