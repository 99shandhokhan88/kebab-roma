/**
 * Errori del database → chiave del messaggio in copy.errors.
 * I trigger sollevano eccezioni con un nome riconoscibile nel messaggio (es. "daily_review_limit").
 */
export type DbErrorKey =
  | "dailyReviewLimit"
  | "dailyVoteLimit"
  | "dailyReportLimit"
  | "ownReviewVote"
  | "hiddenReviewVote"
  | "invalidIngredient"
  | "duplicate"
  | "forbidden"
  | "invalid"
  | "generic";

const NAMED: [string, DbErrorKey][] = [
  ["daily_review_limit", "dailyReviewLimit"],
  ["daily_vote_limit", "dailyVoteLimit"],
  ["daily_report_limit", "dailyReportLimit"],
  ["own_review_vote", "ownReviewVote"],
  ["hidden_review_vote", "hiddenReviewVote"],
  ["invalid_ingredient", "invalidIngredient"],
];

export function dbErrorKey(error: { code?: string; message?: string } | null | undefined): DbErrorKey {
  if (!error) return "generic";
  const message = error.message ?? "";
  for (const [name, key] of NAMED) if (message.includes(name)) return key;
  switch (error.code) {
    case "23505":
      return "duplicate";
    case "42501":
      return "forbidden";
    case "23514":
    case "22023":
    case "22P02":
      return "invalid";
    default:
      return "generic";
  }
}
