import { test, expect, Page } from "@playwright/test";

// hx-swap scroll/show targets: window and document normalize to the document's
// scrolling element, and a selector resolves relative to the swap target.

async function gotoReady(page: Page): Promise<void> {
  await page.goto("/");
  await expect(page.locator("body")).toHaveAttribute("data-wasm-ready", "1", {
    timeout: 15_000,
  });
}

test.describe("scroll targets", () => {
  test("scroll:window:bottom scrolls the document", async ({ page }) => {
    await gotoReady(page);
    await page.getByTestId("scroll-window-btn").click();
    await expect(page.getByTestId("scroll-window-out")).toContainText(
      "tall-ok",
    );
    await expect
      .poll(() => page.evaluate(() => window.scrollY), { timeout: 3_000 })
      .toBeGreaterThan(0);
  });

  test("scroll:next resolves relative to the target", async ({ page }) => {
    await gotoReady(page);
    await page.getByTestId("scroll-host-btn").click();
    await expect(page.getByTestId("scroll-host-out")).toContainText("tall-ok");
    await expect
      .poll(
        () =>
          page.evaluate(
            () =>
              (document.querySelector('[data-testid="scroll-next"]') as HTMLElement)
                .scrollTop,
          ),
        { timeout: 3_000 },
      )
      .toBeGreaterThan(0);
  });
});
