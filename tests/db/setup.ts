import { existsSync } from "node:fs";

// Le chiavi locali stanno in .env.local (output di `npx supabase status`).
if (existsSync(".env.local")) process.loadEnvFile(".env.local");

for (const key of [
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
  "SUPABASE_SERVICE_ROLE_KEY",
]) {
  if (!process.env[key]) {
    throw new Error(`${key} mancante: avvia Supabase (npx supabase start) e riempi .env.local`);
  }
}
