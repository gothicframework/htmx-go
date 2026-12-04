import { test, expect, Page } from "@playwright/test";

// Pending delay/throttle state is per trigger specification, and a new trigger
// only replaces pending work from specifications that share the same hx-trigger
// value. The throttle window also keeps the latest event and delivers it when
// the window closes rather than dropping it.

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

test.describe("pending trigger state", () => {
  test("a sibling trigger cancels a pending delay", async ({ page }) => {
    await gotoReady(page);
    const input = page.getByTestId("delay-cancel");
    await page.request.get("/trigger-reset?id=delay-cancel");
    const before = await count(page, "delay-cancel-out");
    await input.focus();
    // Queue the delayed keyup request, then fire the click spec before the
    // 400 ms delay elapses. The click replaces the pending delay: one request.
    await input.press("x");
    await input.click();
    await expect
      .poll(() => count(page, "delay-cancel-out"))
      .toBe(before + 1);
    await page.waitForTimeout(700);
    expect(await count(page, "delay-cancel-out")).toBe(before + 1);
  });

  test("throttle delivers the latest event when the window closes", async ({
    page,
  }) => {
    await gotoReady(page);
    const btn = page.getByTestId("throttle-queue");
    await page.request.get("/trigger-reset?id=throttle-queue");
    const before = await count(page, "throttle-queue-out");
    await btn.click();
    await btn.click();
    await btn.click();
    // Leading request lands immediately, the trailing one after the 300 ms window.
    await expect
      .poll(() => count(page, "throttle-queue-out"))
      .toBe(before + 2);
    await page.waitForTimeout(500);
    expect(await count(page, "throttle-queue-out")).toBe(before + 2);
  });

  test("a filter runs against the real event without breaking default handling", async ({
    page,
  }) => {
    await gotoReady(page);
    await page.evaluate(() => {
      const btn = document.createElement("button");
      btn.id = "ctrl-filter-btn";
      btn.setAttribute("hx-get", "/trigger-count?id=ctrl-filter");
      btn.setAttribute("hx-trigger", "click[ctrlKey]");
      btn.setAttribute("hx-target", "#delay-cancel-out");
      btn.setAttribute("hx-swap", "innerHTML");
      btn.textContent = "ctrl filter";
      document.body.appendChild(btn);
      (window as any).htmx.process(btn);
    });
    const out = page.getByTestId("delay-cancel-out");
    // Plain click: the filter is false, so no request and no change.
    await page.locator("#ctrl-filter-btn").click();
    await page.waitForTimeout(300);
    await expect(out).toHaveText("delay-cancel original");
    // Ctrl-click passes the filter.
    await page.locator("#ctrl-filter-btn").click({ modifiers: ["Control"] });
    await expect(out).toContainText("count-");
  });
});
