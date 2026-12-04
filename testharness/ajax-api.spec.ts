import { test, expect, Page } from "@playwright/test";

// htmx.ajax resolves an explicit target after building the request context and
// rejects with a typed Error when it (or an explicit source selector) cannot be
// resolved. No request goes out for either failure.
//
// htmx.trigger honours detail.cancelled: the event is not dispatched and the
// call reports false.

async function gotoReady(page: Page): Promise<void> {
  await page.goto("/");
  await expect(page.locator("body")).toHaveAttribute("data-wasm-ready", "1", {
    timeout: 15_000,
  });
}

test.describe("htmx.ajax API", () => {
  test("an explicit target that cannot be resolved rejects", async ({ page }) => {
    await gotoReady(page);
    const message = await page.evaluate(async () => {
      try {
        await (window as any).htmx.ajax("GET", "/fragment", {
          target: "#definitely-missing",
        });
        return "resolved";
      } catch (e: any) {
        return e?.message;
      }
    });
    expect(message).toBe("Target not found");
  });

  test("the string target shorthand rejects the same way", async ({ page }) => {
    await gotoReady(page);
    const message = await page.evaluate(async () => {
      try {
        await (window as any).htmx.ajax("GET", "/fragment", "#definitely-missing");
        return "resolved";
      } catch (e: any) {
        return e?.message;
      }
    });
    expect(message).toBe("Target not found");
  });

  test("an explicit source selector that cannot be resolved rejects", async ({
    page,
  }) => {
    await gotoReady(page);
    const message = await page.evaluate(async () => {
      try {
        await (window as any).htmx.ajax("GET", "/fragment", {
          source: "#definitely-missing-source",
          target: "#ajax-api-out",
        });
        return "resolved";
      } catch (e: any) {
        return e?.message;
      }
    });
    expect(message).toBe("Source not found");
  });

  test("a valid ajax call resolves and swaps", async ({ page }) => {
    await gotoReady(page);
    const result = await page.evaluate(async () => {
      await (window as any).htmx.ajax("GET", "/fragment", {
        target: "#ajax-api-out",
      });
      return "resolved";
    });
    expect(result).toBe("resolved");
    await expect(page.getByTestId("ajax-api-out")).toContainText("fragment-ok");
  });
});

test.describe("htmx.trigger cancelled detail", () => {
  test("a cancelled detail suppresses the dispatch", async ({ page }) => {
    await gotoReady(page);
    const result = await page.evaluate(() => {
      const w = window as any;
      let fired = 0;
      document.addEventListener("gothic:cancel-probe", () => fired++);
      const cancelled = w.htmx.trigger(document.body, "gothic:cancel-probe", {
        cancelled: true,
      });
      const normal = w.htmx.trigger(document.body, "gothic:cancel-probe");
      return { fired, cancelled, normal };
    });
    expect(result.cancelled).toBe(false);
    expect(result.normal).toBe(true);
    expect(result.fired).toBe(1);
  });
});
