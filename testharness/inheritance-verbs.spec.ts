import { test, expect, Page } from "@playwright/test";

// hx-action, hx-<verb>, hx-method, hx-validate and hx-trigger never inherit
// from an ancestor: a child with its own trigger but no action stays inert,
// while the ancestor's own trigger still works.

async function gotoReady(page: Page): Promise<void> {
  await page.goto("/");
  await expect(page.locator("body")).toHaveAttribute("data-wasm-ready", "1", {
    timeout: 15_000,
  });
}

test.describe("verb and trigger inheritance", () => {
  test("the child does not inherit the ancestor's action or trigger", async ({
    page,
  }) => {
    await gotoReady(page);
    let requests = 0;
    page.on("request", (r) => {
      if (r.url().includes("id=inherit-ancestor")) requests++;
    });
    // Dispatch the child's own trigger without bubbling: neither the ancestor's
    // hx-trigger nor its hx-action/hx-method may apply to the child.
    await page.evaluate(() => {
      document
        .querySelector('[data-testid="inherit-child"]')!
        .dispatchEvent(new CustomEvent("gothic:inherit-child-probe"));
    });
    await page.waitForTimeout(400);
    expect(requests).toBe(0);
    await expect(page.getByTestId("inherit-out")).toHaveText("inherit original");
  });

  test("the ancestor's own trigger and verb still run", async ({ page }) => {
    await gotoReady(page);
    await page.evaluate(() => {
      document
        .querySelector('[data-testid="inherit-ancestor"]')!
        .dispatchEvent(new CustomEvent("gothic:inherit-probe"));
    });
    await expect(page.getByTestId("inherit-out")).toContainText("count-");
  });
});
