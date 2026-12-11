import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { trustLevel, type TrustLevel, type TrustProfile } from "@/lib/scoring";
import { createPublicClient } from "@/lib/supabase/public";
import { createClient } from "@/lib/supabase/server";
import type { MyVote } from "@/lib/votes";
import type { Database } from "@/types/database";

type Enums = Database["public"]["Enums"];

export type Ingredient = {
  id: number;
  slug: string;
  name: string;
  emoji: string | null;
  category: Exclude<Enums["ingredient_category"], "base">;
};

/** Ingredienti attivi selezionabili nel form (la categoria "base" si ricava dal formato). */
export async function getSelectableIngredients(): Promise<Ingredient[]> {
  "use cache";
  cacheLife("hours");
  cacheTag("ingredients");

  const { data, error } = await createPublicClient()
    .from("ingredients")
    .select("id, slug, name, emoji, category")
    .eq("is_active", true)
    .neq("category", "base")
    .order("slug");
  if (error) throw error;
  return data as Ingredient[];
}

export type MyReview = {
  id: string;
  rating_meat: number;
  rating_bread: number;
  rating_sauce: number;
  rating_value: number;
  body: string;
  format: Enums["kebab_format"];
  price_paid: number | null;
  portion: Enums["portion_size"] | null;
  meat_cut_fresh: boolean | null;
  visited_on: string;
  verification: Enums["verification_status"];
  ingredients: number[];
};

/** La recensione dell'utente loggato per un locale (con la sua sessione: niente cache). */
export async function getMyReview(placeId: string, userId: string): Promise<MyReview | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("reviews")
    .select(
      "id, rating_meat, rating_bread, rating_sauce, rating_value, body, format, price_paid, portion, meat_cut_fresh, visited_on, verification, review_ingredients(ingredient_id)",
    )
    .eq("place_id", placeId)
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const { review_ingredients, ...r } = data;
  return {
    ...r,
    price_paid: r.price_paid === null ? null : Number(r.price_paid),
    ingredients: review_ingredients.map((i) => i.ingredient_id),
  };
}

/** Voti dati dall'utente loggato alle recensioni indicate. */
export async function getMyVotes(reviewIds: string[], userId: string): Promise<Map<string, MyVote>> {
  const votes = new Map<string, MyVote>();
  if (reviewIds.length === 0) return votes;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("review_votes")
    .select("review_id, value")
    .eq("user_id", userId)
    .in("review_id", reviewIds);
  if (error) throw error;
  for (const v of data) votes.set(v.review_id, v.value === 1 ? 1 : -1);
  return votes;
}

export type OwnReviewSummary = {
  id: string;
  overall: number;
  visited_on: string;
  verification: Enums["verification_status"];
  is_hidden: boolean;
  upvotes: number;
  downvotes: number;
  place: { slug: string; name: string } | null;
};

/** Tutte le recensioni dell'utente loggato, anche quelle nascoste (le vede solo lui). */
export async function getMyReviews(userId: string): Promise<OwnReviewSummary[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("reviews")
    .select("id, overall, visited_on, verification, is_hidden, upvotes, downvotes, place:places(slug, name)")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data.map((r) => ({ ...r, overall: Number(r.overall) }));
}

export type PublicProfile = {
  username: string;
  level: TrustLevel;
  created_at: string;
  review_count: number;
  verified_review_count: number;
  latest: {
    id: string;
    overall: number;
    body: string;
    visited_on: string;
    verified: boolean;
    place: { slug: string; name: string } | null;
  }[];
};

/** Profilo pubblico minimo (SPEC §7): livello, numero recensioni, ultime recensioni visibili. */
export async function getPublicProfile(username: string): Promise<PublicProfile | null> {
  "use cache";
  cacheLife("minutes");
  cacheTag("reviewers", `user:${username}`);

  const supabase = createPublicClient();
  const { data: p, error } = await supabase
    .from("profiles")
    .select(
      "id, username, is_inspector, trust_points, created_at, review_count, verified_review_count, upvotes_received, downvotes_received",
    )
    .eq("username", username)
    .maybeSingle();
  if (error) throw error;
  if (!p) return null;

  const { data: reviews, error: rError } = await supabase
    .from("reviews")
    .select("id, overall, body, visited_on, verification, place:places(slug, name)")
    .eq("user_id", p.id)
    .order("created_at", { ascending: false })
    .limit(10);
  if (rError) throw rError;

  const profile: TrustProfile = p;
  return {
    username: p.username,
    level: trustLevel(profile, new Date()),
    created_at: p.created_at,
    review_count: p.review_count,
    verified_review_count: p.verified_review_count,
    latest: reviews.map(({ verification, ...r }) => ({
      ...r,
      overall: Number(r.overall),
      verified: verification === "approved",
    })),
  };
}
