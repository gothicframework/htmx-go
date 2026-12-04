import { test, expect, Page } from "@playwright/test";

// htmx 4 hx-partial contract:
//   - <hx-partial hx-target/hx-swap> swaps its own content into its own target,
//     independently of the main response target;
//   - a response made only of partials never wipes the main target (4.0.1 fix);
//   - ignoreTitle on a partial suppresses the response title for the whole
//     response, and a normal response still applies its title;
//   - ordinary swaps and OOB swaps keep working in the same pipeline.

async function gotoReady(page: Page): Promise<void> {
  await page.goto("/");
  await expect(page.locator("body")).toHaveAttribute("data-wasm-ready", "1", {
    timeout: 15_000,
  });
}

test.describe("hx-partial", () => {
  test("main content plus two partials with distinct targets", async ({
    page,
  }) => {
    await gotoReady(page);
    await page.getByTestId("partial-mixed-btn").click();
    await expect(page.getByTestId("partial-main-target")).toHaveText("main-ok");
    await expect(page.getByTestId("partial-a")).toHaveText("a-ok");
    // The second partial resolves its target from its own id (#partial-b) and
    // appends to the existing content.
    await expect(page.getByTestId("partial-b")).toContainText("b-original");
    await expect(page.getByTestId("partial-b")).toContainText("b-ok");
    // The partial templates are consumed by the swap.
    expect(
      await page.evaluate(() => document.querySelectorAll("template[hx]").length),
    ).toBe(0);
  });

  test("a partial-only response leaves the main target untouched", async ({
    page,
  }) => {
    await gotoReady(page);
    await page.getByTestId("partial-only-btn").click();
    await expect(page.getByTestId("partial-only-a")).toContainText("only-a-ok");
    await expect(page.getByTestId("partial-main-target")).toHaveText(
      "partial main original",
    );
  });

  test("an OOB-only response leaves the main target untouched", async ({
    page,
  }) => {
    await gotoReady(page);
    await page.getByTestId("oob-only-btn").click();
    await expect(page.getByTestId("oob-only-target")).toContainText(
      "oob-only-ok",
    );
    await expect(page.getByTestId("partial-main-target")).toHaveText(
      "partial main original",
    );
  });

  test("ignoreTitle on a partial suppresses the response title", async ({
    page,
  }) => {
    await gotoReady(page);
    const titleBefore = await page.title();
    await page.getByTestId("partial-title-btn").click();
    await expect(page.getByTestId("partial-title-main")).toHaveText(
      "title-main-ok",
    );
    await expect(page.getByTestId("partial-title-a")).toContainText(
      "title-a-ok",
    );
    expect(await page.title()).toBe(titleBefore);
  });

  test("a response title without ignoreTitle still applies", async ({
    page,
  }) => {
    await gotoReady(page);
    await page.getByTestId("partial-title-control-btn").click();
    await expect(page.getByTestId("partial-title-control-main")).toHaveText(
      "title-control-ok",
    );
    await expect.poll(() => page.title()).toBe("Partial Title Control");
  });

  test("ordinary swaps and OOB swaps share the same pipeline", async ({
    page,
  }) => {
    await gotoReady(page);
    await page.getByTestId("get-basic").click();
    await expect(page.getByTestId("get-out")).toContainText("fragment-ok");
    await page.getByTestId("oob-trigger").click();
    await expect(page.getByTestId("oob-primary")).toContainText("primary-ok");
    await expect(page.getByTestId("oob-target")).toHaveText("oob-swapped");
  });
});
