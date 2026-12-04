import { test, expect, Page } from "@playwright/test";

// A response whose target was removed while the request was in flight must be
// dropped: no swap into a detached node, no side effects after it, and the
// request still settles through its finally path.

async function gotoReady(page: Page): Promise<void> {
  await page.goto("/");
  await expect(page.locator("body")).toHaveAttribute("data-wasm-ready", "1", {
    timeout: 15_000,
  });
}

test.describe("target disconnected before the response", () => {
  test("the response is dropped and the page stays healthy", async ({
    page,
  }) => {
    await gotoReady(page);
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    await page.evaluate(() => {
      (window as any).__removedFinally = 0;
      document.addEventListener("htmx:finally:request", (evt: any) => {
        if (evt.detail?.elt?.dataset?.testid === "target-removed-btn") {
          (window as any).__removedFinally++;
        }
      });
    });
    await page.getByTestId("target-removed-btn").click();
    // Detach the target while /slow?ms=400 is still in flight.
    await page.evaluate(() => {
      const target = document.querySelector('[data-testid="target-removed"]') as HTMLElement;
      (window as any).__removedTarget = target;
      target.remove();
    });
    await page.waitForTimeout(900);
    expect(
      await page.evaluate(() => (window as any).__removedTarget.textContent),
    ).toContain("removable");
    // The request still settles through its finally path.
    expect(await page.evaluate(() => (window as any).__removedFinally)).toBeGreaterThanOrEqual(1);
    expect(errors).toEqual([]);
  });
});
