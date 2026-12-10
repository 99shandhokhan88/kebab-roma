/**
 * Trust (SPEC §4) e ranking (SPEC §5) come funzioni pure.
 * La stessa logica è nel database: supabase/migrations/*_scoring.sql (user_trust_level,
 * user_trust_multiplier, place_scoring_inputs, recompute_place_score, recompute_trust).
 * Se cambi una, cambia l'altra: tests/db/scoring-parity.test.ts verifica che coincidano.
 */

export const C = 4;
export const RANKED_MIN_REVIEWS = 3;
export const VERIFIED_BASE = 2.5;

export type TrustLevel = "novice" | "taster" | "sommelier" | "inspector";

export const TRUST_MULTIPLIER: Record<TrustLevel, number> = {
  novice: 0.7,
  taster: 1,
  sommelier: 1.2,
  inspector: 1.4,
};
export const NEGATIVE_POINTS_MULTIPLIER = 0.5;

export type TrustProfile = {
  is_inspector: boolean;
  trust_points: number;
  created_at: string;
  review_count: number;
  verified_review_count: number;
  upvotes_received: number;
  downvotes_received: number;
};

const DAY_MS = 86_400_000;

/** Ordine di valutazione della SPEC §4: vince la prima condizione che vale. */
export function trustLevel(p: TrustProfile, now: Date): TrustLevel {
  if (p.is_inspector) return "inspector";
  if (p.trust_points < 0) return "novice";
  const ageMs = now.getTime() - new Date(p.created_at).getTime();
  if (ageMs < 7 * DAY_MS || p.trust_points < 15) return "novice";
  const votes = p.upvotes_received + p.downvotes_received;
  if (
    p.trust_points >= 80 &&
    p.review_count >= 10 &&
    p.verified_review_count >= 3 &&
    votes >= 20 &&
    p.upvotes_received / votes >= 0.7
  ) {
    return "sommelier";
  }
  if (p.verified_review_count >= 1) return "taster";
  return "novice";
}

export function trustMultiplier(p: TrustProfile, now: Date): number {
  if (p.is_inspector) return TRUST_MULTIPLIER.inspector;
  if (p.trust_points < 0) return NEGATIVE_POINTS_MULTIPLIER;
  return TRUST_MULTIPLIER[trustLevel(p, now)];
}

export type TrustReview = {
  is_hidden: boolean;
  verification: "none" | "pending" | "approved" | "rejected";
  upvotes: number;
  downvotes: number;
};

/** Punti ricalcolati da zero (SPEC §4). */
export function trustPoints(
  reviews: TrustReview[],
  penalties: { rejected_verifications: number; hidden_reviews: number },
): number {
  let points = 0;
  for (const r of reviews) {
    if (r.is_hidden) continue;
    points += 5;
    if (r.verification === "approved") points += 15;
    points += Math.min(10, Math.max(0, r.upvotes - r.downvotes));
  }
  return points - 10 * penalties.rejected_verifications - 30 * penalties.hidden_reviews;
}

const romeDateFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Europe/Rome",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** Data di calendario a Roma, "YYYY-MM-DD". */
export function romeDate(now: Date): string {
  return romeDateFormat.format(now);
}

function dayNumber(isoDate: string): number {
  const [y, m, d] = isoDate.split("-").map(Number);
  return Date.UTC(y!, m! - 1, d!) / DAY_MS;
}

/** Giorni tra la visita e oggi (a Roma), minimo 0. */
export function daysSinceVisit(visitedOn: string, now: Date): number {
  return Math.max(0, dayNumber(romeDate(now)) - dayNumber(visitedOn));
}

/** tempo_i = 0.5 ^ (giorni / 365.25) */
export function timeDecay(visitedOn: string, now: Date): number {
  return Math.pow(0.5, daysSinceVisit(visitedOn, now) / 365.25);
}

/** peso_i = base_i × trust_i × tempo_i */
export function reviewWeight(r: { verified: boolean; trust: number; visited_on: string }, now: Date): number {
  return (r.verified ? VERIFIED_BASE : 1) * r.trust * timeDecay(r.visited_on, now);
}

export type Ratings = {
  rating_meat: number;
  rating_bread: number;
  rating_sauce: number;
  rating_value: number;
};

/** Stessa formula della colonna generata reviews.overall (arrotondata a 2 decimali). */
export function overallOf(r: Ratings): number {
  const raw = r.rating_meat * 0.35 + r.rating_bread * 0.2 + r.rating_sauce * 0.25 + r.rating_value * 0.2;
  return Math.round(raw * 100) / 100;
}

export type Means = { overall: number; meat: number; bread: number; sauce: number; value: number };

/** m_k: media globale NON pesata di ogni criterio sulle recensioni visibili. */
export function globalMeans(reviews: (Ratings & { overall: number })[]): Means {
  const n = reviews.length || 1;
  const sum = (f: (r: Ratings & { overall: number }) => number) => reviews.reduce((s, r) => s + f(r), 0) / n;
  return {
    overall: sum((r) => r.overall),
    meat: sum((r) => r.rating_meat),
    bread: sum((r) => r.rating_bread),
    sauce: sum((r) => r.rating_sauce),
    value: sum((r) => r.rating_value),
  };
}

export type ScoringReview = Ratings & {
  overall: number;
  verified: boolean;
  visited_on: string;
  /** moltiplicatore del livello dell'autore, calcolato a `now` */
  trust: number;
};

export type PlaceScores = {
  score: number | null;
  score_meat: number | null;
  score_bread: number | null;
  score_sauce: number | null;
  score_value: number | null;
  review_count: number;
  verified_count: number;
  is_ranked: boolean;
};

/** score_k = (C·m_k + Σ peso_i·voto_k,i) / (C + Σ peso_i), sulle recensioni visibili del locale. */
export function placeScores(reviews: ScoringReview[], means: Means, now: Date): PlaceScores {
  const n = reviews.length;
  if (n === 0) {
    return {
      score: null,
      score_meat: null,
      score_bread: null,
      score_sauce: null,
      score_value: null,
      review_count: 0,
      verified_count: 0,
      is_ranked: false,
    };
  }
  let w = 0;
  const acc = { overall: 0, meat: 0, bread: 0, sauce: 0, value: 0 };
  for (const r of reviews) {
    const weight = reviewWeight(r, now);
    w += weight;
    acc.overall += weight * r.overall;
    acc.meat += weight * r.rating_meat;
    acc.bread += weight * r.rating_bread;
    acc.sauce += weight * r.rating_sauce;
    acc.value += weight * r.rating_value;
  }
  const bayes = (m: number, s: number) => (C * m + s) / (C + w);
  return {
    score: bayes(means.overall, acc.overall),
    score_meat: bayes(means.meat, acc.meat),
    score_bread: bayes(means.bread, acc.bread),
    score_sauce: bayes(means.sauce, acc.sauce),
    score_value: bayes(means.value, acc.value),
    review_count: n,
    verified_count: reviews.filter((r) => r.verified).length,
    is_ranked: n >= RANKED_MIN_REVIEWS,
  };
}

export type RankingKey = "score" | "score_meat" | "score_bread" | "score_sauce" | "score_value";

type Rankable = {
  is_ranked: boolean;
  verified_count: number;
  review_count: number;
} & Partial<Record<RankingKey, number | null>>;

/**
 * Ordine della classifica (SPEC §5): prima i locali in classifica, poi "In prova";
 * per criterio desc, a parità verified_count, poi review_count.
 */
export function compareRanking(key: RankingKey) {
  return (a: Rankable, b: Rankable): number => {
    if (a.is_ranked !== b.is_ranked) return a.is_ranked ? -1 : 1;
    const sa = a[key] ?? -1;
    const sb = b[key] ?? -1;
    if (sb !== sa) return sb - sa;
    if (b.verified_count !== a.verified_count) return b.verified_count - a.verified_count;
    return b.review_count - a.review_count;
  };
}
