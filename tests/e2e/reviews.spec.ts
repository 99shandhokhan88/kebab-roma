import { expect, test, type Page } from "@playwright/test";
import { signIn } from "./helpers";

/**
 * Fase 3 (SPEC §10): un utente recensisce, un altro vota, i punti dell'autore cambiano.
 * Due utenti nuovi per ogni progetto (mobile/desktop), su un locale demo.
 */
const PLACE = "/kebabbari/doner-sole-37";

async function trustPoints(page: Page): Promise<string> {
  await page.goto("/account");
  return (await page.getByText("Punti fiducia").locator("..").locator("dd").textContent())?.trim() ?? "";
}

test("recensisci, vota, segnala, modifica e cancella", async ({ page, browser }, testInfo) => {
  test.setTimeout(120_000);
  const stamp = `${testInfo.project.name}-${Date.now()}`;
  const marker = `Prova e2e ${stamp}`;

  // --- A scrive la recensione ---
  await signIn(page, `e2e-author-${stamp}@spiedo.test`, `${PLACE}/recensisci`);
  const form = page.locator('[data-testid="review-form"][data-hydrated]');
  await form.getByLabel("Carne", { exact: true }).fill("9");
  await form.getByLabel("Salse", { exact: true }).fill("8");
  await form.getByText("Piadina", { exact: true }).click();
  await form.locator("label", { hasText: /Pollo$/ }).click();
  await form.getByLabel("Racconta com'era").fill("troppo corto");
  await form.getByRole("button", { name: "Pubblica la recensione" }).click();
  await expect(page.getByRole("alert").first()).toContainText("Controlla i campi");
  // i campi restano compilati dopo l'errore
  await expect(form.getByLabel("Carne", { exact: true })).toHaveValue("9");

  await form.getByLabel("Racconta com'era").fill(`${marker}: carne tagliata al momento, piadina calda e croccante.`);
  await form.getByRole("button", { name: "Pubblica la recensione" }).click();
  await expect(page).toHaveURL(new RegExp(`${PLACE}#recensioni$`));

  const ownCard = page.getByTestId("review-card").filter({ hasText: marker });
  await expect(ownCard).toContainText("La tua recensione");
  await expect(page.getByTestId("write-review")).toHaveText("Modifica la tua recensione");
  expect(await trustPoints(page)).toBe("5");
  await expect(page.getByTestId("my-reviews")).toContainText("Döner Sole");

  // --- B vota utile e segnala ---
  const contextB = await browser.newContext(testInfo.project.use);
  const pageB = await contextB.newPage();
  await signIn(pageB, `e2e-voter-${stamp}@spiedo.test`, PLACE);
  const cardB = pageB.getByTestId("review-card").filter({ hasText: marker });
  const up = cardB.getByRole("button", { name: /^Utile/ });
  // aspetta la risposta della Server Action prima di ricaricare
  await Promise.all([pageB.waitForResponse((r) => r.request().method() === "POST"), up.click()]);
  await expect(up).toHaveAttribute("aria-pressed", "true");
  await expect(up).toHaveAccessibleName(/1 voto utile/);

  await pageB.reload();
  await expect(cardB.getByRole("button", { name: /^Utile/ })).toHaveAttribute("aria-pressed", "true");

  await cardB.getByRole("button", { name: "Segnala" }).click();
  const dialog = pageB.getByRole("dialog");
  await dialog.getByLabel("Motivo").fill("Segnalazione di prova e2e");
  await dialog.getByRole("button", { name: "Invia segnalazione" }).click();
  await expect(dialog.getByRole("status")).toHaveText("Grazie, segnalazione inviata.");

  // +1 per il voto utile netto ricevuto
  expect(await trustPoints(page)).toBe("6");

  // ripremere lo stesso voto lo toglie
  await pageB.goto(PLACE);
  const upAgain = pageB.getByTestId("review-card").filter({ hasText: marker }).getByRole("button", { name: /^Utile/ });
  await Promise.all([pageB.waitForResponse((r) => r.request().method() === "POST"), upAgain.click()]);
  await expect(upAgain).toHaveAttribute("aria-pressed", "false");
  await contextB.close();
  expect(await trustPoints(page)).toBe("5");

  // --- A modifica e poi cancella ---
  await page.goto(`${PLACE}/recensisci`);
  await expect(form.getByLabel("Carne", { exact: true })).toHaveValue("9");
  await form.getByLabel("Racconta com'era").fill(`${marker} (modificata): ancora meglio della prima volta, davvero.`);
  await page.getByRole("button", { name: "Salva le modifiche" }).click();
  await expect(page).toHaveURL(new RegExp(`${PLACE}#recensioni$`));
  await expect(page.getByTestId("review-card").filter({ hasText: `${marker} (modificata)` })).toBeVisible();

  await page.goto(`${PLACE}/recensisci`);
  await page.getByRole("button", { name: "Cancella la recensione" }).click();
  await page.getByRole("button", { name: "Sì, cancella" }).click();
  await expect(page).toHaveURL(new RegExp(`${PLACE}#recensioni$`));
  await expect(page.getByTestId("review-card").filter({ hasText: marker })).toHaveCount(0);
  await expect(page.getByTestId("write-review")).toHaveText("Scrivi una recensione");
  expect(await trustPoints(page)).toBe("0");
});

test("da anonimo i voti portano al login", async ({ page }) => {
  await page.goto(PLACE);
  await expect(page.getByTestId("write-review")).toHaveText("Accedi per recensire");
  await expect(page.getByRole("button", { name: /^Utile/ })).toHaveCount(0);
  await page.getByRole("link", { name: "Accedi per votare" }).first().click();
  await expect(page).toHaveURL(/\/auth\/login\?next=/);
});
