import { expect, test } from "@playwright/test";
import { waitForMagicLink } from "./helpers";

/** Login con magic link contro Supabase locale (Mailpit). Richiede `npx supabase start`. */
test("magic link: login, profilo creato in automatico, logout", async ({ page }, testInfo) => {
  const email = `e2e-${testInfo.project.name}-${Date.now()}@spiedo.test`;

  await page.goto("/account");
  await expect(page).toHaveURL(/\/auth\/login\?next=(%2F|\/)account/);

  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Mandami il link" }).click();
  await expect(page.getByRole("status").filter({ hasText: email })).toBeVisible();

  await page.goto(await waitForMagicLink(email));

  // torna su /account già loggato, con profilo e username casuale
  await expect(page).toHaveURL(/\/account$/);
  await expect(page.getByTestId("account-username")).toHaveText(/^spiedo_\d{6}$/);
  await expect(page.getByText("Novizio del Cartoccio")).toBeVisible();

  await page.getByRole("button", { name: "Esci" }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("link", { name: "Accedi" })).toBeVisible();

  await page.goto("/account");
  await expect(page).toHaveURL(/\/auth\/login/);
});

test("il parametro next non permette redirect verso altri siti", async ({ page }) => {
  await page.goto("/auth/login?next=//evil.example.com");
  await expect(page.locator('input[name="next"]')).toHaveValue("/");
});
