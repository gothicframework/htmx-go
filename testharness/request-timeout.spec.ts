import { test, expect, Page } from "@playwright/test";

// Request timeout:
//   - config.defaultTimeout is 60000 ms, the upstream default;
//   - hx-request can override it per element, as a number of milliseconds or an
//     interval string;
//   - the native XHR timeout fires htmx:error with a timeout marker and no swap;
//   - cancellation paths (hx-sync, teardown) stay non-erroring, covered by
//     sync-replace-race.spec.ts.

async function gotoReady(page: Page): Promise<void> {
  await page.goto("/");
  await expect(page.locator("body")).toHaveAttribute("data-wasm-ready", "1", {
    timeout: 15_000,
  });
}

// Records the native timeout every XHR is sent with, keyed by URL.
async function recordXHRTimeouts(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const w = window as any;
    w.__xhrTimeouts = [];
    const open = XMLHttpRequest.prototype.open;
    XMLHttpRequest.prototype.open = function (
      method: string,
      url: string | URL,
    ) {
      (this as any).__xhrURL = String(url);
      return open.apply(this, arguments as any);
    };
    const send = XMLHttpRequest.prototype.send;
    XMLHttpRequest.prototype.send = function (...args: any[]) {
      w.__xhrTimeouts.push({ url: (this as any).__xhrURL, timeout: this.timeout });
      return send.apply(this, args as any);
    };
  });
}

function recorded(page: Page, urlPart: string, timeout: number) {
  return page.evaluate(
    ([part, ms]) =>
      (window as any).__xhrTimeouts.some(
        (t: any) => t.url.includes(part) && t.timeout === ms,
      ),
    [urlPart, timeout] as const,
  );
}

test.describe("request timeout", () => {
  test("defaultTimeout is 60000 and is applied to a request", async ({
    page,
  }) => {
    await recordXHRTimeouts(page);
    await gotoReady(page);
    expect(
      await page.evaluate(() => (window as any).htmx.config.defaultTimeout),
    ).toBe(60000);
    await page.getByTestId("timeout-default-btn").click();
    await expect(page.getByTestId("timeout-default-out")).toContainText("count-");
    await expect
      .poll(() => recorded(page, "id=timeout-default", 60000))
      .toBe(true);
  });

  test("a short hx-request override aborts with htmx:error", async ({
    page,
  }) => {
    await recordXHRTimeouts(page);
    await gotoReady(page);
    const pageErrors: string[] = [];
    const consoleErrors: string[] = [];
    page.on("pageerror", (e) => pageErrors.push(String(e)));
    page.on("console", (m) => {
      if (m.type() === "error") consoleErrors.push(m.text());
    });
    await page.evaluate(() => {
      const w = window as any;
      w.__timeoutErrors = [];
      w.__finallyCount = 0;
      document.addEventListener("htmx:error", (e) => {
        const d = (e as CustomEvent).detail || {};
        w.__timeoutErrors.push({ error: d.error, timeout: d.timeout });
      });
      document.addEventListener("htmx:finally:request", () => w.__finallyCount++);
    });
    await page.getByTestId("timeout-short-btn").click();
    await expect
      .poll(() => page.evaluate(() => (window as any).__timeoutErrors.length))
      .toBeGreaterThan(0);
    const details = await page.evaluate(() => (window as any).__timeoutErrors);
    const timedOut = details.find((d: any) => d.timeout === true);
    expect(timedOut).toBeTruthy();
    expect(String(timedOut.error)).toContain("timed out");
    // The native XHR carried the override in milliseconds.
    await expect.poll(() => recorded(page, "/slow?ms=800", 120)).toBe(true);
    // The request settled through its finally path and never swapped.
    await expect
      .poll(() => page.evaluate(() => (window as any).__finallyCount))
      .toBeGreaterThanOrEqual(1);
    await page.waitForTimeout(400);
    await expect(page.getByTestId("timeout-short-out")).toHaveText(
      "timeout short original",
    );
    expect(pageErrors).toEqual([]);
    const unexpected = consoleErrors.filter(
      (e) => !/timed out|htmx:error/.test(e),
    );
    expect(unexpected).toEqual([]);
  });
});
