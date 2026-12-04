import { test, expect, Page } from "@playwright/test";

// `changed` state is shared per element and keyed by the event target, so two
// inputs (or two specs on one element) never consume each other's last value.
// Checkboxes and radios are exempt: their value does not change, their checked
// state does.
//
// The fixture counters live in the harness server and survive page reloads, so
// assertions compare counter values instead of absolute numbers.

async function gotoReady(page: Page): Promise<void> {
  await page.goto("/");
  await expect(page.locator("body")).toHaveAttribute("data-wasm-ready", "1", {
    timeout: 15_000,
  });
}

async function count(page: Page, testid: string): Promise<number> {
  const text = (await page.getByTestId(testid).textContent()) || "";
  const m = text.match(/count-(\d+)/);
  return m ? Number(m[1]) : 0;
}

test.describe("changed gating", () => {
  test("each input keeps its own last value", async ({ page }) => {
    await gotoReady(page);
    const a = page.getByTestId("changed-a");
    const b = page.getByTestId("changed-b");
    await page.request.get("/trigger-reset?id=changed-a");
    await page.request.get("/trigger-reset?id=changed-b");
    const aBefore = await count(page, "changed-a-out");
    const bBefore = await count(page, "changed-b-out");
    await a.focus();
    await a.press("x");
    await expect.poll(() => count(page, "changed-a-out")).toBe(aBefore + 1);
    await b.focus();
    await b.press("x");
    await expect.poll(() => count(page, "changed-b-out")).toBe(bBefore + 1);
  });

  test("an unchanged value does not fire", async ({ page }) => {
    await gotoReady(page);
    const a = page.getByTestId("changed-a");
    await page.request.get("/trigger-reset?id=changed-a");
    await a.focus();
    await a.press("x");
    await expect.poll(() => count(page, "changed-a-out")).toBeGreaterThan(0);
    const afterFirst = await count(page, "changed-a-out");
    await a.press("ArrowLeft");
    await page.waitForTimeout(300);
    expect(await count(page, "changed-a-out")).toBe(afterFirst);
  });

  test("two changed specs on one element share the last value", async ({
    page,
  }) => {
    await gotoReady(page);
    const input = page.getByTestId("changed-multi");
    await page.request.get("/trigger-reset?id=changed-multi");
    await input.focus();
    await input.press("x");
    await expect.poll(() => count(page, "changed-multi-out")).toBeGreaterThan(0);
    const afterFirst = await count(page, "changed-multi-out");
    // Both specs wake after the same delay; the first records the value and the
    // second sees it unchanged, so exactly one request is issued.
    await page.waitForTimeout(400);
    expect(await count(page, "changed-multi-out")).toBe(afterFirst);
  });

  test("checkbox changes always pass", async ({ page }) => {
    await gotoReady(page);
    const box = page.getByTestId("changed-check");
    await page.request.get("/trigger-reset?id=changed-check");
    const before = await count(page, "changed-check-out");
    await box.click();
    await expect.poll(() => count(page, "changed-check-out")).toBe(before + 1);
    await box.click();
    await expect.poll(() => count(page, "changed-check-out")).toBe(before + 2);
  });
});
