import { expect, test } from "@playwright/test";
/** Activity (cacheComponents) nasconde e rimostra la pagina: la mappa Leaflet deve ricrearsi senza errori. */
test("la mappa della scheda sopravvive a indietro/avanti", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  await page.goto("/kebabbari/spiedo-d-oro");
  await expect(page.locator(".leaflet-tile-pane")).toHaveCount(1);
  await page.getByRole("banner").getByRole("link", { name: "Home" }).click();
  await expect(page).toHaveURL(/\/$/);
  await page.goBack();
  await expect(page).toHaveURL(/spiedo-d-oro/);
  await page.waitForTimeout(1500);
  await page.goForward();
  await page.waitForTimeout(500);
  await page.goBack();
  await page.waitForTimeout(1500);
  await expect(page.locator("main .leaflet-container:visible")).toHaveCount(1);
  expect(errors.filter((e) => /appendChild|leaflet/i.test(e))).toEqual([]);
});
