import "server-only";
import { io } from "next/cache";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/types/database";

export type Profile = Database["public"]["Tables"]["profiles"]["Row"];
export type TrustLevel = Database["public"]["Enums"]["trust_level"];

export type CurrentUser = {
  id: string;
  profile: Profile;
  level: TrustLevel;
  isAdmin: boolean;
};

/**
 * Utente della richiesta corrente, verificato lato server (JWT controllato da getClaims).
 * Il ruolo arriva dal database, mai dal client. Memorizzato per richiesta con React.cache.
 */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  // Il client Supabase e getClaims leggono l'ora (scadenza del JWT): devono girare sempre a richiesta,
  // mai nello shell prerenderizzato (Cache Components / Partial Prefetching).
  await io();
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  const userId = data?.claims.sub;
  if (error || !userId) return null;

  const { data: profile } = await supabase.from("profiles").select("*").eq("id", userId).single();
  if (!profile) return null;

  const { data: level } = await supabase.rpc("trust_level_of", { p_user: userId });

  return {
    id: userId,
    profile,
    level: level ?? "novice",
    isAdmin: profile.role === "admin",
  };
});
