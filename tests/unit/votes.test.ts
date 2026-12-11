import { describe, expect, it } from "vitest";
import { dbErrorKey } from "@/lib/db-errors";
import { applyVote, voteOperation } from "@/lib/votes";

describe("voteOperation", () => {
  it("primo voto = insert, stesso voto = delete (toggle), voto opposto = update", () => {
    expect(voteOperation(0, 1)).toBe("insert");
    expect(voteOperation(0, -1)).toBe("insert");
    expect(voteOperation(1, 1)).toBe("delete");
    expect(voteOperation(-1, -1)).toBe("delete");
    expect(voteOperation(1, -1)).toBe("update");
    expect(voteOperation(-1, 1)).toBe("update");
  });
});

describe("applyVote (stato ottimistico)", () => {
  it("aggiunge, sposta e toglie il voto mantenendo i contatori coerenti", () => {
    let s = { up: 3, down: 1, mine: 0 as const } as Parameters<typeof applyVote>[0];
    s = applyVote(s, 1);
    expect(s).toEqual({ up: 4, down: 1, mine: 1 });
    s = applyVote(s, -1);
    expect(s).toEqual({ up: 3, down: 2, mine: -1 });
    s = applyVote(s, -1);
    expect(s).toEqual({ up: 3, down: 1, mine: 0 });
  });

  it("non scende mai sotto zero", () => {
    expect(applyVote({ up: 0, down: 0, mine: 1 }, 1)).toEqual({ up: 0, down: 0, mine: 0 });
  });
});

describe("dbErrorKey", () => {
  it("riconosce le eccezioni dei trigger dal nome", () => {
    expect(dbErrorKey({ code: "P0001", message: "daily_review_limit" })).toBe("dailyReviewLimit");
    expect(dbErrorKey({ code: "P0001", message: "daily_vote_limit" })).toBe("dailyVoteLimit");
    expect(dbErrorKey({ code: "P0001", message: "daily_report_limit" })).toBe("dailyReportLimit");
    expect(dbErrorKey({ code: "P0001", message: "own_review_vote" })).toBe("ownReviewVote");
    expect(dbErrorKey({ code: "P0001", message: "invalid_ingredient" })).toBe("invalidIngredient");
  });

  it("mappa i codici Postgres più comuni", () => {
    expect(dbErrorKey({ code: "23505", message: "duplicate key" })).toBe("duplicate");
    expect(dbErrorKey({ code: "42501", message: "new row violates row-level security policy" })).toBe("forbidden");
    expect(dbErrorKey({ code: "23514", message: "check constraint" })).toBe("invalid");
    expect(dbErrorKey({ code: "XX000", message: "boh" })).toBe("generic");
    expect(dbErrorKey(null)).toBe("generic");
  });
});
