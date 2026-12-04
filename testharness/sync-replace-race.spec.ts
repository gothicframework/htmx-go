import { test, expect, Page } from "@playwright/test";

// hx-sync=replace: the replacing request owns the element. The aborted request
// must not free the slot, start queued work, or swap a stale response over the
// newer one. A pure abort is cancellation, so it emits no htmx:error.
//
// queue all: requests run strictly one at a time; the server reports the
// maximum concurrent request it saw for the key.

async function gotoReady(page: Page): Promise<void> {
  await page.goto("/");
  await expect(page.locator("body")).toHaveAttribute("data-wasm-ready", "1", {
    timeout: 15_000,
  });
}

test.describe("hx-sync", () => {
  test("replace: the newer response wins and the aborted one stays silent", async ({
    page,
  }) => {
    await gotoReady(page);
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    await page.evaluate(() => {
      (window as any).__htmxErrors = 0;
      document.addEventListener("htmx:error", () => (window as any).__htmxErrors++);
    });
    const out = page.getByTestId("sync-out");
    await page.getByTestId("sync-slow").click();
    await page.waitForTimeout(60);
    await page.getByTestId("sync-fast").click();
    await expect(out).toContainText("race-fast", { timeout: 3_000 });
    // Wait past the slow response's own deadline: it must never overwrite fast.
    await page.waitForTimeout(700);
    await expect(out).toHaveText("race-fast");
    expect(await page.evaluate(() => (window as any).__htmxErrors)).toBe(0);
    expect(errors).toEqual([]);
  });

  test("queue all runs three clicks serially", async ({ page }) => {
    await gotoReady(page);
    // A fresh key keeps the server-side counter and concurrency high-water mark
    // isolated from other runs.
    await page.evaluate(() => {
      const key = "q" + Date.now().toString(36);
      const btn = document.createElement("button");
      btn.id = "queue-btn-dynamic";
      btn.setAttribute("hx-get", "/seq?key=" + key);
      btn.setAttribute("hx-sync", "#queue-scope:queue all");
      btn.setAttribute("hx-target", "#queue-out");
      btn.setAttribute("hx-swap", "innerHTML");
      btn.textContent = "queue all x3";
      document.body.appendChild(btn);
      (window as any).htmx.process(btn);
    });
    const btn = page.locator("#queue-btn-dynamic");
    const out = page.getByTestId("queue-out");
    await btn.click();
    await btn.click();
    await btn.click();
    await expect(out).toContainText("count=3", { timeout: 6_000 });
    await expect(out).toContainText("max=1");
  });

  test("a teardown abort is not reported as htmx:error", async ({ page }) => {
    await gotoReady(page);
    await page.evaluate(() => {
      (window as any).__htmxErrors = 0;
      document.addEventListener("htmx:error", () => (window as any).__htmxErrors++);
      const host = document.createElement("div");
      host.id = "teardown-host";
      host.innerHTML =
        '<button id="teardown-slow" hx-get="/slow?ms=2000" hx-target="#teardown-sink" hx-swap="innerHTML">slow</button>' +
        '<div id="teardown-sink">sink</div>';
      document.body.appendChild(host);
      (window as any).htmx.process(host);
    });
    await page.click("#teardown-slow");
    // Let the request reach the wire before the teardown removes its issuer.
    await page.waitForTimeout(150);
    // Replacing the host's contents tears the issuing button down mid-flight.
    await page.evaluate(() => {
      (window as any).htmx.ajax("GET", "/fragment", {
        target: "#teardown-host",
        swap: "innerHTML",
      });
    });
    await expect(page.locator("#teardown-slow")).toHaveCount(0);
    await page.waitForTimeout(600);
    expect(await page.evaluate(() => (window as any).__htmxErrors)).toBe(0);
  });
});
