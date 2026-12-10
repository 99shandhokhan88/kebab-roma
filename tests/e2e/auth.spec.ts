import { expect, test } from "@playwright/test";

/**
 * Login con magic link contro Supabase locale: l'email arriva in Mailpit (http://127.0.0.1:54324).
 * Richiede `npx supabase start`.
 */
const MAILPIT = "http://127.0.0.1:54324";

type MailpitSearch = { messages: { ID: string }[] };
type MailpitMessage = { Text: string; HTML: string };

async function waitForMagicLink(email: string): Promise<string> {
  for (let i = 0; i < 30; i++) {
    const res = await fetch(`${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:"${email}"`)}`);
    const search = (await res.json()) as MailpitSearch;
    const id = search.messages[0]?.ID;
    if (id) {
      const msg = (await (await fetch(`${MAILPIT}/api/v1/message/${id}`)).json()) as MailpitMessage;
      const match = /https?:\/\/[^\s"'<>]+\/auth\/v1\/verify[^\s"'<>]+/.exec(msg.Text || msg.HTML);
      if (match) return match[0].replaceAll("&amp;", "&");
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`nessuna email per ${email}`);
}

test("magic link: login, profilo creato in automatico, logout", async ({ page }, testInfo) => {
  const email = `e2e-${testInfo.project.name}-${Date.now()}@spiedo.test`;

  await page.goto("/account");
  await expect(page).toHaveURL(/\/auth\/login\?next=(%2F|\/)account/);

  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Mandami il link" }).click();
  await expect(page.getByRole("status")).toContainText(email);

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
