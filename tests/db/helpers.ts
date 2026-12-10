import { randomUUID } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";

/**
 * Helper per i test di integrazione. La service_role serve SOLO a creare/cancellare utenti e dati di
 * contorno (CLAUDE.md); ogni verifica di permessi usa la sessione dell'utente di test o anon.
 */
export type Db = SupabaseClient<Database>;

const url = () => process.env.NEXT_PUBLIC_SUPABASE_URL!;
const anonKey = () => process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!;
const noSession = { auth: { persistSession: false, autoRefreshToken: false } } as const;

export const runId = randomUUID().slice(0, 8);

export function serviceClient(): Db {
  return createClient<Database>(url(), process.env.SUPABASE_SERVICE_ROLE_KEY!, noSession);
}

export function anonClient(): Db {
  return createClient<Database>(url(), anonKey(), noSession);
}

export type TestUser = { id: string; email: string; client: Db };

export async function createTestUser(label: string): Promise<TestUser> {
  const service = serviceClient();
  const email = `${label}-${runId}@rls.test`;
  const password = `pw-${randomUUID()}`;
  const { data, error } = await service.auth.admin.createUser({ email, password, email_confirm: true });
  if (error || !data.user) throw error ?? new Error("createUser fallita");

  const client = anonClient();
  const { error: signInError } = await client.auth.signInWithPassword({ email, password });
  if (signInError) throw signInError;
  return { id: data.user.id, email, client };
}

export async function deleteTestUsers(users: TestUser[]): Promise<void> {
  const service = serviceClient();
  for (const u of users) await service.auth.admin.deleteUser(u.id);
}

export async function makeAdmin(userId: string): Promise<void> {
  const { error } = await serviceClient().from("profiles").update({ role: "admin" }).eq("id", userId);
  if (error) throw error;
}

/** Profili più vecchi di 7 giorni: escono dal livello "Novizio" per età. */
export async function ageProfile(userId: string, days = 30): Promise<void> {
  const createdAt = new Date(Date.now() - days * 86_400_000).toISOString();
  const { error } = await serviceClient().from("profiles").update({ created_at: createdAt }).eq("id", userId);
  if (error) throw error;
}

let placeCounter = 0;

export async function createPlace(
  status: Database["public"]["Enums"]["place_status"] = "published",
): Promise<string> {
  placeCounter += 1;
  const { data, error } = await serviceClient()
    .from("places")
    .insert({
      name: `Test Kebab ${runId} ${placeCounter}`,
      address: "Via di Prova 1",
      neighborhood: "Altro",
      lat: 41.9 + placeCounter * 0.001,
      lng: 12.5,
      status,
      slug: `test-${runId}-${placeCounter}`,
    })
    .select("id")
    .single();
  if (error || !data) throw error ?? new Error("insert place fallita");
  return data.id;
}

export async function deletePlaces(ids: string[]): Promise<void> {
  if (ids.length) await serviceClient().from("places").delete().in("id", ids);
}

export function reviewInput(placeId: string, userId: string, rating = 7) {
  return {
    place_id: placeId,
    user_id: userId,
    rating_meat: rating,
    rating_bread: rating,
    rating_sauce: rating,
    rating_value: rating,
    body: "Recensione di prova abbastanza lunga da superare i trenta caratteri.",
    format: "piadina" as const,
    visited_on: new Date(Date.now() - 86_400_000).toISOString().slice(0, 10),
  };
}

export async function getProfile(userId: string) {
  const { data, error } = await serviceClient().from("profiles").select("*").eq("id", userId).single();
  if (error || !data) throw error ?? new Error("profilo non trovato");
  return data;
}

export async function getReview(reviewId: string) {
  const { data, error } = await serviceClient().from("reviews").select("*").eq("id", reviewId).single();
  if (error || !data) throw error ?? new Error("recensione non trovata");
  return data;
}
