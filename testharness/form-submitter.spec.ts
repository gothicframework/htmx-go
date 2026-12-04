import { test, expect, Page } from "@playwright/test";

// Form collection: a named submit button that owns the request is its own
// submitter even without a native submit event, a POST container collects its
// named descendants, and a GET container does not.

async function gotoReady(page: Page): Promise<void> {
  await page.goto("/");
  await expect(page.locator("body")).toHaveAttribute("data-wasm-ready", "1", {
    timeout: 15_000,
  });
}

test.describe("form submission values", () => {
  test("a submit button owning hx-post contributes its name/value and the form", async ({
    page,
  }) => {
    await gotoReady(page);
    await page.getByTestId("submitter-btn").click();
    const out = page.getByTestId("submitter-out");
    await expect(out).toContainText("method=POST");
    await expect(out).toContainText("param:action=save");
    await expect(out).toContainText("param:field=v");
  });

  test("a POST container collects named descendants", async ({ page }) => {
    await gotoReady(page);
    await page.getByTestId("post-container-input").click();
    const out = page.getByTestId("post-container-out");
    await expect(out).toContainText("method=POST");
    await expect(out).toContainText("param:cfield=cval");
  });

  test("a GET container sends nothing without hx-include", async ({ page }) => {
    await gotoReady(page);
    await page.getByTestId("get-container-input").click();
    const out = page.getByTestId("get-container-out");
    await expect(out).toContainText("method=GET");
    await expect(out).not.toContainText("param:gfield");
  });

  test("a standalone submit input is not its own submitter", async ({ page }) => {
    await gotoReady(page);
    await page.getByTestId("lone-submit").click();
    const out = page.getByTestId("lone-submit-out");
    await expect(out).toContainText("method=POST");
    await expect(out).not.toContainText("param:lone");
  });
});
