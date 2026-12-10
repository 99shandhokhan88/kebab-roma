/**
 * Fasce di colore del punteggio (SPEC §5).
 * ≥ 8.5 oro · 7–8.49 arancio · 5.5–6.99 panna · < 5.5 grigio · null = "In prova" (< 3 recensioni).
 */
export type ScoreBand = "gold" | "hot" | "cream" | "low" | "trial";

export function scoreBand(score: number | null): ScoreBand {
  if (score === null || Number.isNaN(score)) return "trial";
  if (score >= 8.5) return "gold";
  if (score >= 7) return "hot";
  if (score >= 5.5) return "cream";
  return "low";
}

/** Punteggio con una cifra decimale, formato italiano (es. "8,4"). */
export function formatScore(score: number): string {
  return score.toLocaleString("it-IT", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}
