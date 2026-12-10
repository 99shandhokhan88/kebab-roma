import { expect, test, type Locator } from "@playwright/test";

// Dati demo: supabase/seed.sql + seed-bulk.sql (npm run db:reset)

async function scoresOf(list: Locator): Promise<number[]> {
  const texts = await list.getByTestId("place-card").locator("[data-band]").allInnerTexts();
  return texts.map((t) => Number(t.replace(",", ".")));
}

function expectNonIncreasing(values: number[]) {
  for (let i = 1; i < values.length; i++) expect(values[i]).toBeLessThanOrEqual(values[i - 1]!);
}

test.describe("classifica", () => {
  test("ordinata per punteggio, #1 in oro, 'In prova' separati", async ({ page }) => {
    await page.goto("/classifica");
    const list = page.getByTestId("ranking-list");
    await expect(list.getByTestId("place-card").first()).toBeVisible();

    const scores = await scoresOf(list);
    expect(scores.length).toBeGreaterThan(20);
    expectNonIncreasing(scores);

    const first = list.getByTestId("place-card").first();
    await expect(first).toHaveAttribute("href", "/kebabbari/spiedo-d-oro");
    await expect(first.locator("[data-band]")).toHaveAttribute("data-band", "gold");

    const trial = page.getByTestId("trial-section");
    await expect(trial.getByRole("heading", { name: "In prova" })).toBeVisible();
    await expect(trial.locator('a[href="/kebabbari/montesacro-doner"]')).toBeVisible();
    // gli "In prova" non hanno numero
    await expect(trial.locator('[data-band="trial"]').first()).toHaveText("–");
    // locali non pubblicati: mai in classifica
    await expect(page.locator('a[href="/kebabbari/shawarma-aurora-38"]')).toHaveCount(0);
  });

  test("tab Carne riordina per il criterio", async ({ page }) => {
    await page.goto("/classifica");
    await page.getByRole("link", { name: "Carne", exact: true }).click();
    await expect(page).toHaveURL(/tab=carne/);
    await expect(page.getByRole("link", { name: "Carne", exact: true })).toHaveAttribute("aria-current", "page");
    expectNonIncreasing(await scoresOf(page.getByTestId("ranking-list")));
  });

  test("filtro Notturno restringe e si toglie", async ({ page }) => {
    await page.goto("/classifica");
    const count = page.getByTestId("results-count");
    const all = await count.innerText();

    const filters = page.getByRole("group", { name: "Filtri" });
    await filters.getByRole("link", { name: "Notturno" }).click();
    await expect(page).toHaveURL(/notturno=1/);
    await expect(filters.getByRole("link", { name: "Notturno" })).toHaveAttribute("aria-pressed", "true");
    await expect(count).not.toHaveText(all);

    await page.getByRole("link", { name: "Togli i filtri" }).first().click();
    await expect(count).toHaveText(all);
  });

  test("quartiere senza risultati mostra lo stato vuoto", async ({ page }) => {
    await page.goto("/classifica?quartiere=Garbatella&prezzo=caro&formato=box&notturno=1");
    await expect(page.getByText("Nessun kebabbaro con questi filtri")).toBeVisible();
  });

  test("Top Recensori", async ({ page }) => {
    await page.goto("/classifica");
    await page.getByRole("link", { name: "Recensori" }).click();
    await expect(page).toHaveURL(/sezione=recensori/);
    await expect(page.getByTestId("reviewers-list").getByRole("listitem").first()).toBeVisible();
  });

  test("mappa: accanto alla lista su desktop, con il pulsante su mobile", async ({ page, isMobile }) => {
    await page.goto("/classifica");
    await expect(page.getByTestId("ranking-list")).toBeVisible();
    if (isMobile) {
      await expect(page.locator(".leaflet-container")).toHaveCount(0);
      await page.getByRole("navigation", { name: "Vista" }).getByRole("link", { name: "Mappa" }).click();
      await expect(page).toHaveURL(/vista=mappa/);
      await expect(page.locator(".leaflet-container")).toBeVisible();
      await expect(page.getByTestId("ranking-list")).toBeHidden();
    } else {
      await expect(page.locator(".leaflet-container")).toBeVisible();
    }
  });
});

test.describe("mappa", () => {
  test("pin colorati, attribuzioni e card con 'Portami lì'", async ({ page }) => {
    await page.goto("/mappa");
    await expect(page.locator(".leaflet-container")).toBeVisible();
    await expect(page.locator(".leaflet-control-attribution")).toContainText("OpenStreetMap");
    await expect(page.locator(".leaflet-control-attribution")).toContainText("CARTO");

    const pin = page.locator(".sr-pin[data-band]").first();
    await expect(pin).toBeVisible();
    await pin.click();
    const directions = page.getByRole("link", { name: /Portami lì/ });
    await expect(directions).toBeVisible();
    await expect(directions).toHaveAttribute("href", /google\.com\/maps\/dir\/\?api=1&destination=41\.\d+,12\.\d+/);
    await expect(page.getByRole("link", { name: "Apri la scheda" })).toHaveAttribute("href", /^\/kebabbari\//);
  });
});

test.describe("scheda del locale", () => {
  test("punteggio, criteri, orari, recensioni", async ({ page }) => {
    await page.goto("/kebabbari/spiedo-d-oro");
    await expect(page.getByRole("heading", { level: 1, name: "Spiedo d'Oro" })).toBeVisible();
    await expect(page.getByTestId("place-score").locator('[data-band="gold"]')).toHaveText("8,6");
    await expect(page.getByTestId("place-score").getByText("Pane/Piadina")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Orari" })).toBeVisible();
    await expect(page.getByText("Lunedì")).toBeVisible();
    await expect(page.getByRole("link", { name: /Portami lì/ })).toBeVisible();
    await expect(page.getByTestId("review-card").first()).toBeVisible();
  });

  test("'Solo verificate' mostra solo recensioni verificate", async ({ page }) => {
    await page.goto("/kebabbari/spiedo-d-oro");
    await page.getByRole("link", { name: "Solo verificate" }).click();
    await expect(page).toHaveURL(/ordina=verificate/);
    const cards = page.getByTestId("review-card");
    await expect(cards.first()).toBeVisible();
    const n = await cards.count();
    expect(n).toBeGreaterThan(0);
    await expect(cards.filter({ hasText: "Verificata" })).toHaveCount(n);
  });

  test("locale inesistente o non pubblicato → pagina non trovata", async ({ page }) => {
    for (const slug of ["non-esiste", "shawarma-aurora-38", "shawarma-flaminio"]) {
      await page.goto(`/kebabbari/${slug}`);
      await expect(page.getByText("Pagina non trovata").first()).toBeVisible();
    }
  });
});

test("home: Top 10 in ordine", async ({ page }) => {
  await page.goto("/");
  const top = page.getByTestId("top-ten");
  await expect(top.getByTestId("place-card")).toHaveCount(10);
  expectNonIncreasing(await scoresOf(top));
});
