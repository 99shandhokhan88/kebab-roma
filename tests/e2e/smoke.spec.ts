import { expect, test } from "@playwright/test";

test("la home mostra layout, palette e attribuzioni", async ({ page }) => {
  await page.goto("/");

  await expect(page).toHaveTitle(/Spiedo Romano/);
  await expect(page.locator("html")).toHaveAttribute("lang", "it");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

  // sfondo della SPEC (#0F0E0D)
  const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  expect(bg).toBe("rgb(15, 14, 13)");

  await expect(page.getByText("© OpenStreetMap contributors")).toBeVisible();
  await expect(page.getByText("© CARTO")).toBeVisible();
});

test("navigazione: in basso su mobile, nell'header su desktop", async ({ page, isMobile }) => {
  await page.goto("/");
  const bottomNav = page.getByTestId("bottom-nav");
  const desktopNav = page.getByTestId("desktop-nav");

  if (isMobile) {
    await expect(bottomNav).toBeVisible();
    await expect(desktopNav).toBeHidden();
    // target touch ≥ 44px (SPEC §11)
    const box = await bottomNav.getByRole("link").first().boundingBox();
    expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
  } else {
    await expect(bottomNav).toBeHidden();
    await expect(desktopNav).toBeVisible();
  }
});

test("i titoli usano Space Grotesk e il testo Inter", async ({ page }) => {
  await page.goto("/");
  const h1Font = await page
    .getByRole("heading", { level: 1 })
    .evaluate((el) => getComputedStyle(el).fontFamily);
  const bodyFont = await page.evaluate(() => getComputedStyle(document.body).fontFamily);
  expect(h1Font).toMatch(/Space Grotesk/i);
  expect(bodyFont).toMatch(/Inter/i);
});
