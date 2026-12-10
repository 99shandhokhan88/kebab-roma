import { describe, expect, it } from "vitest";
import { formatScore, scoreBand } from "@/lib/score-band";

describe("scoreBand (SPEC §5)", () => {
  it.each([
    [10, "gold"],
    [8.5, "gold"],
    [8.49, "hot"],
    [7, "hot"],
    [6.99, "cream"],
    [5.5, "cream"],
    [5.49, "low"],
    [0, "low"],
  ] as const)("%s → %s", (score, band) => {
    expect(scoreBand(score)).toBe(band);
  });

  it("null (meno di 3 recensioni) → In prova", () => {
    expect(scoreBand(null)).toBe("trial");
  });
});

describe("formatScore", () => {
  it("usa la virgola decimale e una cifra", () => {
    expect(formatScore(8.45)).toBe("8,5");
    expect(formatScore(7)).toBe("7,0");
  });
});
