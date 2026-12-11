import { trustLevel, type TrustLevel, type TrustProfile } from "@/lib/scoring";

/**
 * Cosa manca per il livello successivo (SPEC §4). Solo per mostrarlo all'utente:
 * il livello vero lo calcola il DB (trust_level_of) e trustLevel() in scoring.ts.
 */
export type Requirement =
  | { kind: "points"; have: number; need: number }
  | { kind: "age"; daysLeft: number }
  | { kind: "verified"; have: number; need: number }
  | { kind: "reviews"; have: number; need: number }
  | { kind: "votes"; have: number; need: number }
  | { kind: "ratio"; havePct: number; needPct: number };

export type LevelProgress = { level: TrustLevel; next: TrustLevel | null; missing: Requirement[] };

const DAY_MS = 86_400_000;

export function levelProgress(p: TrustProfile, now: Date): LevelProgress {
  const level = trustLevel(p, now);
  if (level === "inspector" || level === "sommelier") return { level, next: null, missing: [] };

  const missing: Requirement[] = [];
  if (level === "novice") {
    const daysLeft = Math.ceil((new Date(p.created_at).getTime() + 7 * DAY_MS - now.getTime()) / DAY_MS);
    if (p.trust_points < 15) missing.push({ kind: "points", have: p.trust_points, need: 15 });
    if (p.verified_review_count < 1) missing.push({ kind: "verified", have: p.verified_review_count, need: 1 });
    if (daysLeft > 0) missing.push({ kind: "age", daysLeft });
    return { level, next: "taster", missing };
  }

  // taster → sommelier
  const votes = p.upvotes_received + p.downvotes_received;
  if (p.trust_points < 80) missing.push({ kind: "points", have: p.trust_points, need: 80 });
  if (p.review_count < 10) missing.push({ kind: "reviews", have: p.review_count, need: 10 });
  if (p.verified_review_count < 3) missing.push({ kind: "verified", have: p.verified_review_count, need: 3 });
  if (votes < 20) missing.push({ kind: "votes", have: votes, need: 20 });
  const ratio = votes === 0 ? 0 : p.upvotes_received / votes;
  if (ratio < 0.7) missing.push({ kind: "ratio", havePct: Math.floor(ratio * 100), needPct: 70 });
  return { level, next: "sommelier", missing };
}
