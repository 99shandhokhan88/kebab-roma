import { describe, expect, it } from "vitest";
import {
  C,
  compareRanking,
  globalMeans,
  overallOf,
  placeScores,
  reviewWeight,
  romeDate,
  timeDecay,
  trustLevel,
  trustMultiplier,
  trustPoints,
  type ScoringReview,
  type TrustProfile,
} from "@/lib/scoring";

const NOW = new Date("2026-12-10T12:00:00Z");
const OLD_ACCOUNT = "2025-01-01T00:00:00Z";

function profile(p: Partial<TrustProfile> = {}): TrustProfile {
  return {
    is_inspector: false,
    trust_points: 0,
    created_at: OLD_ACCOUNT,
    review_count: 0,
    verified_review_count: 0,
    upvotes_received: 0,
    downvotes_received: 0,
    ...p,
  };
}

const NOVICE = profile({ trust_points: 5, review_count: 1 });
const TASTER = profile({ trust_points: 20, review_count: 1, verified_review_count: 1 });
const INSPECTOR = profile({ is_inspector: true });

function review(rating: number, author: TrustProfile, opts: Partial<ScoringReview> = {}): ScoringReview {
  return {
    rating_meat: rating,
    rating_bread: rating,
    rating_sauce: rating,
    rating_value: rating,
    overall: rating,
    verified: false,
    visited_on: "2026-12-09",
    trust: trustMultiplier(author, NOW),
    ...opts,
  };
}

/** Medie globali fisse a 6.8 per tutti i criteri, come negli esempi della SPEC §5. */
const M = { overall: 6.8, meat: 6.8, bread: 6.8, sauce: 6.8, value: 6.8 };

describe("livello di fiducia (SPEC §4)", () => {
  it("account con meno di 7 giorni = Novizio anche con tanti punti", () => {
    const fresh = profile({ trust_points: 500, verified_review_count: 5, created_at: "2026-12-05T00:00:00Z" });
    expect(trustLevel(fresh, NOW)).toBe("novice");
    expect(trustMultiplier(fresh, NOW)).toBe(0.7);
  });

  it("≥ 15 punti ma nessuna verificata resta Novizio", () => {
    expect(trustLevel(profile({ trust_points: 60, review_count: 12 }), NOW)).toBe("novice");
  });

  it("Assaggiatore con ≥ 15 punti e una verificata", () => {
    expect(trustLevel(TASTER, NOW)).toBe("taster");
    expect(trustMultiplier(TASTER, NOW)).toBe(1);
  });

  it("Sommelier richiede anche ≥ 20 voti ricevuti con ≥ 70% utili", () => {
    const base = { trust_points: 120, review_count: 12, verified_review_count: 3 };
    expect(trustLevel(profile({ ...base, upvotes_received: 1 }), NOW)).toBe("taster");
    expect(trustLevel(profile({ ...base, upvotes_received: 14, downvotes_received: 6 }), NOW)).toBe("sommelier");
    expect(trustLevel(profile({ ...base, upvotes_received: 13, downvotes_received: 7 }), NOW)).toBe("taster");
  });

  it("punti negativi → moltiplicatore 0.5; l'Ispettore vince su tutto", () => {
    expect(trustMultiplier(profile({ trust_points: -10 }), NOW)).toBe(0.5);
    expect(trustLevel(profile({ trust_points: -10 }), NOW)).toBe("novice");
    expect(trustMultiplier(profile({ is_inspector: true, trust_points: -50 }), NOW)).toBe(1.4);
    expect(trustLevel(INSPECTOR, NOW)).toBe("inspector");
  });
});

describe("punti fiducia (SPEC §4)", () => {
  it("+5 recensione, +15 verificata, voti netti limitati a 0..10, penalità permanenti", () => {
    const pts = trustPoints(
      [
        { is_hidden: false, verification: "approved", upvotes: 30, downvotes: 2 }, // 5 + 15 + 10
        { is_hidden: false, verification: "none", upvotes: 1, downvotes: 6 }, // 5 + 0
        { is_hidden: true, verification: "approved", upvotes: 50, downvotes: 0 }, // nascosta: 0
      ],
      { rejected_verifications: 1, hidden_reviews: 1 }, // −10 −30
    );
    expect(pts).toBe(30 + 5 - 40);
  });
});

describe("decadimento nel tempo", () => {
  it("una visita di un anno fa conta metà, di due anni circa un quarto", () => {
    expect(timeDecay("2025-12-10", NOW)).toBeCloseTo(0.5, 2);
    expect(timeDecay("2024-12-10", NOW)).toBeCloseTo(0.25, 2);
    expect(timeDecay("2026-12-10", NOW)).toBe(1);
  });

  it("usa la data di Roma, non UTC", () => {
    // 23:30 UTC del 10 dicembre = 00:30 dell'11 a Roma
    expect(romeDate(new Date("2026-12-10T23:30:00Z"))).toBe("2026-12-11");
    expect(romeDate(new Date("2026-07-10T22:30:00Z"))).toBe("2026-07-11"); // ora legale
  });
});

describe("punteggio bayesiano (SPEC §5)", () => {
  it("formula dell'overall: carne 35%, pane 20%, salse 25%, prezzo 20%", () => {
    expect(overallOf({ rating_meat: 10, rating_bread: 5, rating_sauce: 8, rating_value: 6 })).toBe(7.7);
  });

  it("un locale con una sola recensione da 10 non finisce in cima (esempi SPEC)", () => {
    expect(placeScores([review(10, NOVICE)], M, NOW).score).toBeCloseTo(7.28, 2);
    expect(placeScores([review(10, NOVICE, { verified: true })], M, NOW).score).toBeCloseTo(7.77, 2);
    expect(placeScores([review(10, INSPECTOR, { verified: true })], M, NOW).score).toBeCloseTo(8.29, 2);
    const single = placeScores([review(10, NOVICE)], M, NOW);
    expect(single.is_ranked).toBe(false);
    expect(single.score!).toBeLessThan(10);
  });

  it("una recensione verificata pesa quanto 2.5 recensioni normali", () => {
    const verified = reviewWeight({ verified: true, trust: 1, visited_on: "2026-12-10" }, NOW);
    const normal = reviewWeight({ verified: false, trust: 1, visited_on: "2026-12-10" }, NOW);
    expect(verified / normal).toBe(2.5);

    // 1 verificata da 9 contro 3 normali da 9: le tre normali pesano un po' di più (3 > 2.5)
    const oneVerified = placeScores([review(9, TASTER, { verified: true })], M, NOW).score!;
    const threeNormal = placeScores([review(9, TASTER), review(9, TASTER), review(9, TASTER)], M, NOW).score!;
    expect(threeNormal).toBeGreaterThan(oneVerified);
    // ma una verificata batte due normali
    const twoNormal = placeScores([review(9, TASTER), review(9, TASTER)], M, NOW).score!;
    expect(oneVerified).toBeGreaterThan(twoNormal);
  });

  it("una recensione di due anni fa sposta il punteggio molto meno di una recente", () => {
    const recent = placeScores([review(10, TASTER, { visited_on: "2026-12-01" })], M, NOW).score!;
    const old = placeScores([review(10, TASTER, { visited_on: "2024-12-01" })], M, NOW).score!;
    expect(recent - M.overall).toBeGreaterThan(3 * (old - M.overall));
  });

  it("la recensione di un Ispettore conta il doppio di quella di un Novizio", () => {
    expect(reviewWeight({ verified: false, trust: trustMultiplier(INSPECTOR, NOW), visited_on: "2026-12-10" }, NOW)).toBe(
      2 * reviewWeight({ verified: false, trust: trustMultiplier(NOVICE, NOW), visited_on: "2026-12-10" }, NOW),
    );
    const byNovice = placeScores([review(10, NOVICE)], M, NOW).score!;
    const byInspector = placeScores([review(10, INSPECTOR)], M, NOW).score!;
    expect(byInspector).toBeGreaterThan(byNovice);
  });

  it("i sotto-criteri usano la propria media globale", () => {
    const means = { overall: 7, meat: 9, bread: 5, sauce: 7, value: 7 };
    const s = placeScores([], means, NOW);
    expect(s.score).toBeNull();
    const one = placeScores(
      [{ ...review(7, TASTER), rating_meat: 9, rating_bread: 5 }],
      means,
      NOW,
    );
    expect(one.score_meat).toBeCloseTo(9, 5);
    expect(one.score_bread).toBeCloseTo(5, 5);
  });

  it("entra in classifica con ≥ 3 recensioni", () => {
    const three = placeScores([review(8, TASTER), review(8, TASTER), review(8, TASTER)], M, NOW);
    expect(three.is_ranked).toBe(true);
    expect(three.review_count).toBe(3);
  });

  it("C vale 4", () => {
    expect(C).toBe(4);
  });
});

describe("medie globali e ordinamento", () => {
  it("media non pesata delle recensioni visibili", () => {
    const m = globalMeans([
      { overall: 6, rating_meat: 6, rating_bread: 6, rating_sauce: 6, rating_value: 6 },
      { overall: 8, rating_meat: 10, rating_bread: 6, rating_sauce: 8, rating_value: 8 },
    ]);
    expect(m).toEqual({ overall: 7, meat: 8, bread: 6, sauce: 7, value: 7 });
  });

  it("ordina per score, poi verificate, poi numero di recensioni; 'In prova' in fondo", () => {
    const places = [
      { id: "a", score: 8, verified_count: 1, review_count: 10, is_ranked: true },
      { id: "b", score: 8, verified_count: 3, review_count: 4, is_ranked: true },
      { id: "c", score: 9.5, verified_count: 0, review_count: 1, is_ranked: false },
      { id: "d", score: 8, verified_count: 3, review_count: 9, is_ranked: true },
      { id: "e", score: 8.5, verified_count: 0, review_count: 3, is_ranked: true },
    ];
    expect([...places].sort(compareRanking("score")).map((p) => p.id)).toEqual(["e", "d", "b", "a", "c"]);
  });
});
