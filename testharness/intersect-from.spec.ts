import { test, expect, Page } from "@playwright/test";

// `intersect from:<selector>` observes the resolved source element(s), not the
// requesting element, and the intersecting source fires the trigger. The
// trigger here sits at the top of the page; the observed source is below the
// fold, so a request before scrolling would prove the wrong element was
// observed.

async function gotoReady(page: Page): Promise<void> {
  await page.goto("/");
  await expect(page.locator("body")).toHaveAttribute("data-wasm-ready", "1", {
    timeout: 15_000,
  });
}

test.describe("intersect from", () => {
  test("the source, not the requesting element, is observed", async ({
    page,
  }) => {
    await gotoReady(page);
    const out = page.getByTestId("intersect-from-out");
    // The trigger is in the viewport from the start; the source is not.
    await page.waitForTimeout(500);
    await expect(out).toHaveText("intersect-from original");
    await page.getByTestId("intersect-source").scrollIntoViewIfNeeded();
    await expect(out).toContainText("count-");
  });
});
