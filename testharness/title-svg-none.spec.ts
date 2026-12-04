import { test, expect, Page } from "@playwright/test";

// Document title handling: a non-SVG <title> updates the title, an SVG <title>
// (a drawing's accessible name) is never used, a <head><title> is captured
// before the head is dropped, and hx-swap="none" never touches the title.

async function gotoReady(page: Page): Promise<void> {
  await page.goto("/");
  await expect(page.locator("body")).toHaveAttribute("data-wasm-ready", "1", {
    timeout: 15_000,
  });
}

test.describe("document title", () => {
  test("a normal title response updates the document title", async ({ page }) => {
    await gotoReady(page);
    await page.getByTestId("title-normal-btn").click();
    await expect(page.getByTestId("title-out")).toContainText("title-normal-ok");
    await expect.poll(() => page.title()).toBe("Normal Title");
  });

  test("a head title is captured before the head is stripped", async ({
    page,
  }) => {
    await gotoReady(page);
    await page.getByTestId("title-head-btn").click();
    await expect(page.getByTestId("title-out")).toContainText("title-head-ok");
    await expect.poll(() => page.title()).toBe("Head Title");
  });

  test("an SVG title does not become the document title", async ({ page }) => {
    await gotoReady(page);
    const before = await page.title();
    await page.getByTestId("title-svg-btn").click();
    await expect(page.getByTestId("title-out")).toContainText("title-svg-ok");
    expect(await page.title()).toBe(before);
  });

  test("hx-swap=none never changes the title", async ({ page }) => {
    await gotoReady(page);
    const before = await page.title();
    await page.getByTestId("title-none-btn").click();
    await page.waitForTimeout(400);
    expect(await page.title()).toBe(before);
    await expect(page.getByTestId("title-out")).toHaveText("title out original");
  });
});
