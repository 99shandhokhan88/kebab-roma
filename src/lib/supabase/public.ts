import "server-only";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { getPublicEnv } from "@/lib/env";
import type { Database } from "@/types/database";

/**
 * Client senza sessione (ruolo anon) per i dati pubblici dentro funzioni "use cache":
 * non legge cookie, quindi il risultato è uguale per tutti e si può mettere in cache. Valgono le RLS di anon.
 */
export function createPublicClient() {
  const env = getPublicEnv();
  return createSupabaseClient<Database>(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
