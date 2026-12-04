import { test, expect, Page } from "@playwright/test";

// A boosted element routes its triggers through the normal hx-trigger parser:
// hx-trigger (and its modifiers) is honoured, and with no hx-trigger the
// defaults stay click for anchors and submit for forms.

function countBoostRequests(page: Page): { get: () => number } {
  let n = 0;
  page.on("request", (r) => {
    if (r.url().includes("/boost-target")) n++;
  });
  return { get: () => n };
}

async function gotoReady(page: Page): Promise<void> {
  await page.goto("/");
  await expect(page.locator("body")).toHaveAttribute("data-wasm-ready", "1", {
    timeout: 15_000,
  });
}

test.describe("boosted triggers", () => {
  test("hx-trigger='click once' replaces the default click listener", async ({
    page,
  }) => {
    await gotoReady(page);
    const count = countBoostRequests(page);
    const link = page.getByTestId("boost-once");
    await link.click();
    await expect(page.getByTestId("boost-out")).toContainText("boost-ok");
    await link.click({ force: true });
    await page.waitForTimeout(400);
    expect(count.get()).toBe(1);
  });

  test("hx-trigger='submit once' applies to a boosted form", async ({
    page,
  }) => {
    await gotoReady(page);
    const count = countBoostRequests(page);
    const submit = page.getByTestId("boost-submit");
    await submit.click();
    await expect(page.getByTestId("boost-out")).toContainText("boost-ok");
    await submit.click({ force: true });
    await page.waitForTimeout(400);
    expect(count.get()).toBe(1);
  });

  test("a boosted form with no hx-trigger still submits on submit", async ({
    page,
  }) => {
    await gotoReady(page);
    const count = countBoostRequests(page);
    await page.getByTestId("boost-default-submit").click();
    await expect(page.getByTestId("boost-out")).toContainText("boost-ok");
    expect(count.get()).toBe(1);
  });
});
