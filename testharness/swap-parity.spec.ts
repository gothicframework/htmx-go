import { test, expect, Page } from "@playwright/test";

// Swap parity details:
//   - CSS-transition handoff copies only class/style/width/height from the
//     existing node to the incoming one (no arbitrary attribute copy), then
//     restores the incoming node's own attributes at settle;
//   - an outerHTML swap with no element content settles on the parent, so the
//     settle lifecycle still reaches a live node.

async function gotoReady(page: Page): Promise<void> {
  await page.goto("/");
  await expect(page.locator("body")).toHaveAttribute("data-wasm-ready", "1", {
    timeout: 15_000,
  });
}

test.describe("swap attribute handoff", () => {
  test("only class/style/width/height are copied before settle", async ({
    page,
  }) => {
    await gotoReady(page);
    await page.getByTestId("css-btn").click();
    const target = page.getByTestId("css-target");
    await expect(target).toHaveText("css-new");
    // During the settle window the incoming node wears the existing node's
    // presentation attributes, but an unrelated data attribute is not copied.
    const during = await target.getAttribute("class");
    expect(during).toContain("old-cls");
    expect(during).not.toContain("new-cls");
    expect(await target.getAttribute("data-old")).toBeNull();
    // Settle restores the server's own attributes.
    await expect(target).toHaveAttribute("class", "new-cls", {
      timeout: 3_000,
    });
    expect(await target.getAttribute("data-new")).toBe("yes");
  });

  test("outerHTML with text-only content settles on the parent", async ({
    page,
  }) => {
    await gotoReady(page);
    await page.evaluate(() => {
      (window as any).__parentSettled = 0;
      document
        .querySelector('[data-testid="outer-text-parent"]')!
        .addEventListener("htmx:after:settle", () => (window as any).__parentSettled++);
    });
    await page.getByTestId("outer-text-btn").click();
    const parent = page.getByTestId("outer-text-parent");
    await expect(parent).toHaveText("text-only");
    await expect
      .poll(() => page.evaluate(() => (window as any).__parentSettled))
      .toBeGreaterThanOrEqual(1);
  });
});
