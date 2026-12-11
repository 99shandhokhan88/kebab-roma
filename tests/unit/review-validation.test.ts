import { describe, expect, it } from "vitest";
import { reportSchema, reviewFormToObject, reviewSchema, voteSchema } from "@/lib/validation/review";

// 11 dicembre 2026, 00:30 a Roma = 10 dicembre 23:30 UTC
const now = new Date("2026-12-10T23:30:00Z");
const schema = reviewSchema(now);

const valid = {
  place: "spiedo-d-oro",
  rating_meat: "8",
  rating_bread: "7",
  rating_sauce: "9",
  rating_value: "6",
  body: "Carne tagliata al momento, piadina calda, salsa yogurt fatta in casa.",
  format: "piadina",
  price_paid: "6,50",
  portion: "giusto",
  meat_cut_fresh: "si",
  visited_on: "2026-12-11",
  ingredients: ["3", "7", "7"],
};

function form(values: Record<string, string | string[]>): FormData {
  const fd = new FormData();
  for (const [k, v] of Object.entries(values)) {
    for (const item of Array.isArray(v) ? v : [v]) fd.append(k, item);
  }
  return fd;
}

describe("reviewSchema", () => {
  it("accetta una recensione completa e normalizza i campi", () => {
    const r = schema.parse(reviewFormToObject(form(valid)));
    expect(r).toMatchObject({
      rating_meat: 8,
      price_paid: 6.5,
      portion: "giusto",
      meat_cut_fresh: true,
      visited_on: "2026-12-11",
      ingredients: [3, 7],
    });
  });

  it("i campi facoltativi vuoti diventano undefined", () => {
    const r = schema.parse(
      reviewFormToObject(form({ ...valid, price_paid: "", portion: "", meat_cut_fresh: "", ingredients: [] })),
    );
    expect(r.price_paid).toBeUndefined();
    expect(r.portion).toBeUndefined();
    expect(r.meat_cut_fresh).toBeUndefined();
    expect(r.ingredients).toEqual([]);
  });

  it("'no' sulla carne tagliata al momento è false, non undefined", () => {
    expect(schema.parse({ ...valid, meat_cut_fresh: "no" }).meat_cut_fresh).toBe(false);
  });

  it("la data di oggi a Roma è valida anche se in UTC è ancora ieri; domani no", () => {
    expect(schema.safeParse({ ...valid, visited_on: "2026-12-11" }).success).toBe(true);
    const future = schema.safeParse({ ...valid, visited_on: "2026-12-12" });
    expect(future.success).toBe(false);
    expect(future.error?.issues[0]?.path).toEqual(["visited_on"]);
  });

  it.each([
    ["testo troppo corto", { body: "buono 10/10" }, "body"],
    ["testo di soli spazi", { body: " ".repeat(40) }, "body"],
    ["voto 0", { rating_meat: "0" }, "rating_meat"],
    ["voto 11", { rating_sauce: "11" }, "rating_sauce"],
    ["voto decimale", { rating_value: "7.5" }, "rating_value"],
    ["formato sconosciuto", { format: "kebab-pizza" }, "format"],
    ["prezzo troppo alto", { price_paid: "120" }, "price_paid"],
    ["prezzo non numerico", { price_paid: "tanto" }, "price_paid"],
    ["porzione sconosciuta", { portion: "enorme" }, "portion"],
    ["data malformata", { visited_on: "11/12/2026" }, "visited_on"],
    ["data troppo vecchia", { visited_on: "1999-12-31" }, "visited_on"],
  ])("rifiuta: %s", (_label, patch, field) => {
    const result = schema.safeParse({ ...valid, ...patch });
    expect(result.success).toBe(false);
    expect(result.error?.issues.map((i) => i.path[0])).toContain(field);
  });

  it("rifiuta troppi ingredienti", () => {
    const many = Array.from({ length: 21 }, (_, i) => String(i + 1));
    expect(schema.safeParse({ ...valid, ingredients: many }).success).toBe(false);
  });
});

describe("voteSchema", () => {
  const id = "6f1c1b6e-8d0a-4c5e-9a57-0d5f8f3f2a11";
  it("accetta solo +1 e −1 su un uuid", () => {
    expect(voteSchema.safeParse({ reviewId: id, value: 1 }).success).toBe(true);
    expect(voteSchema.safeParse({ reviewId: id, value: -1 }).success).toBe(true);
    expect(voteSchema.safeParse({ reviewId: id, value: 2 }).success).toBe(false);
    expect(voteSchema.safeParse({ reviewId: id, value: 0 }).success).toBe(false);
    expect(voteSchema.safeParse({ reviewId: "abc", value: 1 }).success).toBe(false);
  });
});

describe("reportSchema", () => {
  const id = "6f1c1b6e-8d0a-4c5e-9a57-0d5f8f3f2a11";
  it("motivo tra 5 e 500 caratteri, bersaglio recensione o locale", () => {
    expect(reportSchema.safeParse({ target: "review", id, reason: "Insulti al titolare" }).success).toBe(true);
    expect(reportSchema.safeParse({ target: "place", id, reason: "Chiuso" }).success).toBe(true);
    expect(reportSchema.safeParse({ target: "review", id, reason: "  no " }).success).toBe(false);
    expect(reportSchema.safeParse({ target: "review", id, reason: "x".repeat(501) }).success).toBe(false);
    expect(reportSchema.safeParse({ target: "user", id, reason: "spam spam" }).success).toBe(false);
  });
});
