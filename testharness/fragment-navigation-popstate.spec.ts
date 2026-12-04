import { test, expect, Page } from "@playwright/test";

// A fragment (hash-only) navigation must never trigger a history restore. The
// history state that htmx stamped on the previous entry survives the fragment
// navigation in some browsers, so the popstate handler also compares the URL
// with the path of the page currently shown.

async function gotoReady(page: Page): Promise<void> {
  await page.goto("/");
  await expect(page.locator("body")).toHaveAttribute("data-wasm-ready", "1", {
    timeout: 15_000,
  });
}

test.describe("fragment navigation", () => {
  test("a hash-only popstate does not restore history", async ({ page }) => {
    await gotoReady(page);
    const restores: string[] = [];
    page.on("request", (r) => {
      if (r.headers()["hx-history-restore-request"]) restores.push(r.url());
    });
    // Push a history entry, then move within the same page by fragment only.
    await page.getByTestId("push-link").click();
    await expect(page.getByTestId("push-out")).toContainText("fragment-ok");
    await page.getByTestId("hash-link").click();
    await expect.poll(() => page.evaluate(() => location.hash)).toBe(
      "#hash-target",
    );
    await page.waitForTimeout(700);
    // No server restore request, and the swapped content is still displayed.
    expect(restores).toEqual([]);
    await expect(page.getByTestId("push-out")).toContainText("fragment-ok");
  });
});
