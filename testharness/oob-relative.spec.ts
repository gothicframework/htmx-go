import { test, expect, Page } from "@playwright/test";

// hx-swap-oob accepts "swapStyle:selector", and the selector may be relative to
// the requesting element (next, previous, closest, find). A selector containing
// whitespace is part of the selector, not a spec modifier.

async function gotoReady(page: Page): Promise<void> {
  await page.goto("/");
  await expect(page.locator("body")).toHaveAttribute("data-wasm-ready", "1", {
    timeout: 15_000,
  });
}

test.describe("hx-swap-oob relative targets", () => {
  test("the selector resolves from the requesting element", async ({ page }) => {
    await gotoReady(page);
    await page.getByTestId("oob-relative-btn").click();
    await expect(page.getByTestId("oob-relative-main-payload")).toContainText(
      "oob-rel-main-ok",
    );
    // The OOB element's innerHTML replaces the source's next .oob-sibling.
    const sibling = page.getByTestId("oob-sibling");
    await expect(sibling).toContainText("oob-rel-ok");
    await expect(sibling).not.toContainText("oob-sibling original");
  });
});
