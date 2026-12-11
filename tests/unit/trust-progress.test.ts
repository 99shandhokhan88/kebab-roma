import { describe, expect, it } from "vitest";
import type { TrustProfile } from "@/lib/scoring";
import { levelProgress } from "@/lib/trust-progress";

const now = new Date("2026-12-11T12:00:00Z");
const daysAgo = (d: number) => new Date(now.getTime() - d * 86_400_000).toISOString();

const base: TrustProfile = {
  is_inspector: false,
  trust_points: 0,
  created_at: daysAgo(2),
  review_count: 0,
  verified_review_count: 0,
  upvotes_received: 0,
  downvotes_received: 0,
};

describe("levelProgress", () => {
  it("account nuovo: mancano punti, una verificata e i giorni di anzianità", () => {
    const p = levelProgress(base, now);
    expect(p).toMatchObject({ level: "novice", next: "taster" });
    expect(p.missing).toEqual([
      { kind: "points", have: 0, need: 15 },
      { kind: "verified", have: 0, need: 1 },
      { kind: "age", daysLeft: 5 },
    ]);
  });

  it("≥ 15 punti e vecchio ma senza verificate: manca solo la verifica", () => {
    const p = levelProgress({ ...base, created_at: daysAgo(30), trust_points: 20, review_count: 4 }, now);
    expect(p.missing).toEqual([{ kind: "verified", have: 0, need: 1 }]);
  });

  it("punti negativi: resta Novizio e servono 15 punti", () => {
    const p = levelProgress({ ...base, created_at: daysAgo(30), trust_points: -10 }, now);
    expect(p.level).toBe("novice");
    expect(p.missing[0]).toEqual({ kind: "points", have: -10, need: 15 });
  });

  it("Assaggiatore → Sommelier: elenca tutte le soglie mancanti, rapporto compreso", () => {
    const p = levelProgress(
      {
        ...base,
        created_at: daysAgo(60),
        trust_points: 40,
        review_count: 6,
        verified_review_count: 1,
        upvotes_received: 10,
        downvotes_received: 6,
      },
      now,
    );
    expect(p).toMatchObject({ level: "taster", next: "sommelier" });
    expect(p.missing.map((r) => r.kind)).toEqual(["points", "reviews", "verified", "votes", "ratio"]);
    expect(p.missing.at(-1)).toEqual({ kind: "ratio", havePct: 62, needPct: 70 });
  });

  it("Sommelier e Ispettore non hanno un livello successivo da guadagnare", () => {
    const sommelier = {
      ...base,
      created_at: daysAgo(400),
      trust_points: 120,
      review_count: 12,
      verified_review_count: 4,
      upvotes_received: 30,
      downvotes_received: 5,
    };
    expect(levelProgress(sommelier, now)).toEqual({ level: "sommelier", next: null, missing: [] });
    expect(levelProgress({ ...base, is_inspector: true }, now)).toEqual({ level: "inspector", next: null, missing: [] });
  });
});
