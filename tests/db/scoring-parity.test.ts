import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  globalMeans,
  overallOf,
  placeScores,
  trustLevel,
  trustMultiplier,
  trustPoints,
  type ScoringReview,
} from "@/lib/scoring";
import { serviceClient } from "./helpers";

/**
 * La formula in src/lib/scoring.ts e quella SQL devono dare lo stesso risultato (SPEC §5, CLAUDE.md).
 * Dati: tutto il database demo (seed + seed-bulk). Stesso p_now per TS e SQL.
 */
const service = serviceClient();
// a metà pomeriggio a Roma: lontano dalla mezzanotte, così la "data di oggi" è la stessa ovunque
const P_NOW = new Date(new Date().toISOString().slice(0, 10) + "T14:00:00Z");

type Profile = Awaited<ReturnType<typeof loadData>>["profiles"][number];

async function loadData() {
  const [profiles, reviews, places] = await Promise.all([
    service.from("profiles").select("*"),
    service.from("reviews").select("*").limit(10_000),
    service.from("places").select("id, score, score_meat, score_bread, score_sauce, score_value, review_count, verified_count, is_ranked"),
  ]);
  for (const r of [profiles, reviews, places]) if (r.error) throw r.error;
  return { profiles: profiles.data!, reviews: reviews.data!, places: places.data! };
}

let data: Awaited<ReturnType<typeof loadData>>;

beforeAll(async () => {
  const { error } = await service.rpc("recompute_all_scores", { p_now: P_NOW.toISOString() });
  if (error) throw error;
  data = await loadData();
  expect(data.reviews.length).toBeGreaterThan(100);
});

afterAll(async () => {
  // rimette i punteggi calcolati "adesso"
  await service.rpc("recompute_all_scores", {});
});

describe("parità TS ↔ SQL", () => {
  it("overall: stessa formula della colonna generata", () => {
    for (const r of data.reviews) {
      expect(overallOf(r), r.id).toBe(Number(r.overall));
    }
  });

  it("livello e moltiplicatore di ogni utente", async () => {
    const { data: inputs, error } = await service.rpc("place_scoring_inputs", { p_now: P_NOW.toISOString() });
    if (error) throw error;
    const byUser = new Map(data.profiles.map((p) => [p.id, p]));
    for (const i of inputs!) {
      const p = byUser.get(i.user_id)!;
      expect(trustMultiplier(p, P_NOW), p.username).toBe(Number(i.trust));
    }
    for (const p of data.profiles) {
      const { data: sqlLevel } = await service.rpc("trust_level_of", { p_user: p.id });
      // trust_level_of usa now(): il livello non dipende dall'ora salvo la soglia dei 7 giorni
      expect(trustLevel(p, new Date()), p.username).toBe(sqlLevel);
    }
  });

  it("punti fiducia ricalcolati da zero", () => {
    const byAuthor = Map.groupBy(data.reviews, (r) => r.user_id);
    for (const p of data.profiles) {
      const expected = trustPoints(byAuthor.get(p.id) ?? [], p);
      expect(p.trust_points, p.username).toBe(expected);
    }
  });

  it("punteggi di tutti i locali (overall e 4 sotto-criteri)", () => {
    const visible = data.reviews.filter((r) => !r.is_hidden);
    const means = globalMeans(
      visible.map((r) => ({ ...r, overall: Number(r.overall) })),
    );
    const profileById = new Map<string, Profile>(data.profiles.map((p) => [p.id, p]));
    const byPlace = Map.groupBy(visible, (r) => r.place_id);

    let compared = 0;
    for (const place of data.places) {
      const reviews: ScoringReview[] = (byPlace.get(place.id) ?? []).map((r) => ({
        ...r,
        overall: Number(r.overall),
        verified: r.verification === "approved",
        trust: trustMultiplier(profileById.get(r.user_id)!, P_NOW),
      }));
      const ts = placeScores(reviews, means, P_NOW);

      expect(place.review_count).toBe(ts.review_count);
      expect(place.verified_count).toBe(ts.verified_count);
      expect(place.is_ranked).toBe(ts.is_ranked);
      for (const key of ["score", "score_meat", "score_bread", "score_sauce", "score_value"] as const) {
        const sql = place[key] === null ? null : Number(place[key]);
        if (ts[key] === null) {
          expect(sql).toBeNull();
        } else {
          // numeric(4,2) nel DB: differenza massima di arrotondamento 0.005
          expect(Math.abs(sql! - ts[key]!), `${place.id} ${key}`).toBeLessThanOrEqual(0.005 + 1e-9);
          compared += 1;
        }
      }
    }
    expect(compared).toBeGreaterThan(100);
  });
});
