import "server-only";
import type { createClient } from "@/lib/supabase/server";

type Client = Awaited<ReturnType<typeof createClient>>;

export const DAILY_LIMITS = { reviews: 5, review_votes: 100, reports: 20 } as const;

/**
 * Limiti giornalieri (SPEC §6, giorno di Roma): controllo nella Server Action per un messaggio chiaro.
 * Il vincolo vero è il trigger BEFORE INSERT nel DB.
 */
export async function reachedDailyLimit(
  supabase: Client,
  table: keyof typeof DAILY_LIMITS,
  userId: string,
): Promise<boolean> {
  const { data: dayStart, error } = await supabase.rpc("rome_day_start");
  if (error || !dayStart) return false; // decide il trigger
  const query =
    table === "reports"
      ? supabase.from("reports").select("*", { count: "exact", head: true }).eq("reporter_id", userId)
      : supabase.from(table).select("*", { count: "exact", head: true }).eq("user_id", userId);
  const { count } = await query.gte("created_at", dayStart);
  return (count ?? 0) >= DAILY_LIMITS[table];
}
