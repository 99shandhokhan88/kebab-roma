import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import type { PlaceSummary } from "@/lib/ranking";
import { trustLevel, type TrustLevel } from "@/lib/scoring";
import { createPublicClient } from "@/lib/supabase/public";
import type { Database } from "@/types/database";

/**
 * Letture pubbliche in cache (uguali per tutti). Tag:
 * - "places": elenco e schede; da invalidare quando cambiano recensioni/locali (fase 3–4)
 * - "reviewers": Top Recensori
 */

const PLACE_COLUMNS =
  "id, slug, name, address, neighborhood, lat, lng, opening_hours, status, score, score_meat, score_bread, score_sauce, score_value, review_count, verified_count, is_ranked, avg_price";

type PlaceRow = Pick<
  Database["public"]["Tables"]["places"]["Row"],
  | "id"
  | "slug"
  | "name"
  | "address"
  | "neighborhood"
  | "lat"
  | "lng"
  | "opening_hours"
  | "status"
  | "score"
  | "score_meat"
  | "score_bread"
  | "score_sauce"
  | "score_value"
  | "review_count"
  | "verified_count"
  | "is_ranked"
  | "avg_price"
>;

const num = (v: number | string | null) => (v === null ? null : Number(v));

function toSummary(p: PlaceRow, formats: PlaceSummary["formats"]): PlaceSummary {
  return {
    ...p,
    score: num(p.score),
    score_meat: num(p.score_meat),
    score_bread: num(p.score_bread),
    score_sauce: num(p.score_sauce),
    score_value: num(p.score_value),
    avg_price: num(p.avg_price),
    is_ranked: p.is_ranked ?? false,
    formats,
  };
}

/** Tutti i locali pubblicati (classifica, mappa, home). */
export async function getPublishedPlaces(): Promise<PlaceSummary[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag("places");

  const supabase = createPublicClient();
  const [places, stats] = await Promise.all([
    supabase.from("places").select(PLACE_COLUMNS).eq("status", "published"),
    supabase.from("place_review_stats").select("place_id, formats"),
  ]);
  if (places.error) throw places.error;
  if (stats.error) throw stats.error;

  const formatsById = new Map(stats.data.map((s) => [s.place_id, s.formats ?? []]));
  return places.data.map((p) => toSummary(p, formatsById.get(p.id) ?? []));
}

export type PlaceDetail = PlaceSummary & {
  phone: string | null;
  stats: {
    portion_small: number;
    portion_right: number;
    portion_big: number;
    meat_answers: number;
    meat_fresh_pct: number | null;
  } | null;
  topIngredients: { slug: string; name: string; emoji: string | null; pct: number }[];
};

export async function getPlaceBySlug(slug: string): Promise<PlaceDetail | null> {
  "use cache";
  cacheLife("minutes");
  cacheTag("places", `place:${slug}`);

  const supabase = createPublicClient();
  const { data: place, error } = await supabase
    .from("places")
    .select(`${PLACE_COLUMNS}, phone`)
    .eq("slug", slug)
    .in("status", ["published", "closed"])
    .maybeSingle();
  if (error) throw error;
  if (!place) return null;

  const [stats, ingredients] = await Promise.all([
    supabase.from("place_review_stats").select("*").eq("place_id", place.id).maybeSingle(),
    supabase.rpc("place_top_ingredients", { p_place: place.id, p_limit: 8 }),
  ]);
  if (stats.error) throw stats.error;
  if (ingredients.error) throw ingredients.error;

  const s = stats.data;
  return {
    ...toSummary(place, s?.formats ?? []),
    phone: place.phone,
    stats: s
      ? {
          portion_small: s.portion_small ?? 0,
          portion_right: s.portion_right ?? 0,
          portion_big: s.portion_big ?? 0,
          meat_answers: s.meat_answers ?? 0,
          meat_fresh_pct: s.meat_fresh_pct,
        }
      : null,
    topIngredients: ingredients.data.map((i) => ({
      slug: i.slug,
      name: i.name,
      emoji: i.emoji,
      pct: Number(i.pct),
    })),
  };
}

export type ReviewSort = "utili" | "controverse" | "recenti" | "verificate";

export type PublicReview = {
  id: string;
  rating_meat: number;
  rating_bread: number;
  rating_sauce: number;
  rating_value: number;
  overall: number;
  body: string;
  format: Database["public"]["Enums"]["kebab_format"];
  price_paid: number | null;
  portion: Database["public"]["Enums"]["portion_size"] | null;
  meat_cut_fresh: boolean | null;
  visited_on: string;
  verified: boolean;
  upvotes: number;
  downvotes: number;
  wilson_score: number;
  controversy: number;
  created_at: string;
  updated_at: string;
  author_id: string;
  author: { username: string; level: TrustLevel } | null;
};

/** Recensioni visibili di un locale, con il livello dell'autore (calcolato al momento della cache). */
export async function getPlaceReviews(placeId: string): Promise<PublicReview[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag("places", `reviews:${placeId}`);

  const supabase = createPublicClient();
  const { data, error } = await supabase
    .from("reviews")
    .select(
      "id, user_id, rating_meat, rating_bread, rating_sauce, rating_value, overall, body, format, price_paid, portion, meat_cut_fresh, visited_on, verification, upvotes, downvotes, wilson_score, controversy, created_at, updated_at, author:profiles!reviews_user_id_fkey(username, is_inspector, trust_points, created_at, review_count, verified_review_count, upvotes_received, downvotes_received)",
    )
    .eq("place_id", placeId)
    .limit(500);
  if (error) throw error;

  const now = new Date();
  return data.map(({ author, verification, user_id, ...r }) => ({
    ...r,
    author_id: user_id,
    overall: Number(r.overall),
    price_paid: num(r.price_paid),
    wilson_score: r.wilson_score ?? 0,
    controversy: r.controversy ?? 0,
    verified: verification === "approved",
    author: author ? { username: author.username, level: trustLevel(author, now) } : null,
  }));
}

export function sortReviews(reviews: PublicReview[], sort: ReviewSort): PublicReview[] {
  const byDate = (a: PublicReview, b: PublicReview) => b.visited_on.localeCompare(a.visited_on);
  switch (sort) {
    case "recenti":
      return [...reviews].sort(byDate);
    case "verificate":
      return reviews.filter((r) => r.verified).sort(byDate);
    case "controverse":
      return [...reviews].sort((a, b) => b.controversy - a.controversy || byDate(a, b));
    default:
      return [...reviews].sort((a, b) => b.wilson_score - a.wilson_score || byDate(a, b));
  }
}

export type TopReviewer = {
  username: string;
  level: TrustLevel;
  trust_points: number;
  review_count: number;
  verified_review_count: number;
  helpful_pct: number | null;
};

export async function getTopReviewers(limit = 50): Promise<TopReviewer[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag("reviewers");

  const supabase = createPublicClient();
  const { data, error } = await supabase
    .from("top_reviewers")
    .select("username, level, trust_points, review_count, verified_review_count, helpful_pct")
    .order("trust_points", { ascending: false })
    .order("verified_review_count", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return data.map((r) => ({
    username: r.username ?? "",
    level: r.level ?? "novice",
    trust_points: r.trust_points ?? 0,
    review_count: r.review_count ?? 0,
    verified_review_count: r.verified_review_count ?? 0,
    helpful_pct: num(r.helpful_pct),
  }));
}
