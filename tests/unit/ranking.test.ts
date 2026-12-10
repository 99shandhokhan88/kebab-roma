import { describe, expect, it } from "vitest";
import { filtersHref, inPriceBand, parseFilters, rankPlaces, type PlaceSummary } from "@/lib/ranking";

const NIGHT = new Date("2026-12-10T02:30:00+01:00"); // mercoledì 02:30 a Roma

function place(p: Partial<PlaceSummary> & { id: string }): PlaceSummary {
  return {
    slug: p.id,
    name: p.id,
    address: "Via",
    neighborhood: "Pigneto",
    lat: 41.9,
    lng: 12.5,
    opening_hours: "Mo-Su 11:00-23:00",
    status: "published",
    score: 7,
    score_meat: 7,
    score_bread: 7,
    score_sauce: 7,
    score_value: 7,
    review_count: 5,
    verified_count: 0,
    is_ranked: true,
    avg_price: 7,
    formats: ["piadina"],
    ...p,
  };
}

const places = [
  place({ id: "a", score: 8.5, score_meat: 6, opening_hours: "Mo-Su 11:00-03:00", avg_price: 5.5 }),
  place({ id: "b", score: 7.9, score_meat: 9.1, neighborhood: "Prati", formats: ["panino", "box"] }),
  place({ id: "c", score: 9.2, is_ranked: false, review_count: 1 }),
  place({ id: "d", score: 6, opening_hours: null, avg_price: 10 }),
  place({ id: "closed", score: 9.9, status: "closed" }),
];

describe("parseFilters", () => {
  it("valori validi", () => {
    expect(parseFilters({ tab: "carne", quartiere: "Prati", formato: "box", prezzo: "caro", aperto: "1" })).toEqual({
      tab: "carne",
      quartiere: "Prati",
      formato: "box",
      prezzo: "caro",
      aperto: true,
      notturno: false,
      vista: "lista",
    });
  });

  it("valori sconosciuti vengono ignorati", () => {
    expect(parseFilters({ tab: "<script>", quartiere: "Milano", formato: "x", prezzo: "gratis" })).toEqual({
      tab: "generale",
      quartiere: undefined,
      formato: undefined,
      prezzo: undefined,
      aperto: false,
      notturno: false,
      vista: "lista",
    });
  });
});

describe("rankPlaces", () => {
  it("classifica generale; 'In prova' separati; locali chiusi esclusi", () => {
    const r = rankPlaces(places, parseFilters({}), NIGHT);
    expect(r.ranked.map((p) => p.id)).toEqual(["a", "b", "d"]);
    expect(r.trial.map((p) => p.id)).toEqual(["c"]);
  });

  it("tab Carne ordina per score_meat", () => {
    expect(rankPlaces(places, parseFilters({ tab: "carne" }), NIGHT).ranked[0]!.id).toBe("b");
  });

  it("quartiere, formato, prezzo", () => {
    expect(rankPlaces(places, parseFilters({ quartiere: "Prati" }), NIGHT).ranked.map((p) => p.id)).toEqual(["b"]);
    expect(rankPlaces(places, parseFilters({ formato: "box" }), NIGHT).ranked.map((p) => p.id)).toEqual(["b"]);
    expect(rankPlaces(places, parseFilters({ prezzo: "economico" }), NIGHT).ranked.map((p) => p.id)).toEqual(["a"]);
    expect(rankPlaces(places, parseFilters({ prezzo: "caro" }), NIGHT).ranked.map((p) => p.id)).toEqual(["d"]);
  });

  it("aperto ora e notturno; senza orari non compare", () => {
    expect(rankPlaces(places, parseFilters({ aperto: "1" }), NIGHT).ranked.map((p) => p.id)).toEqual(["a"]);
    expect(rankPlaces(places, parseFilters({ notturno: "1" }), NIGHT).ranked.map((p) => p.id)).toEqual(["a"]);
  });
});

describe("fasce di prezzo", () => {
  it("< 6, 6–9, > 9", () => {
    expect(inPriceBand(5.99, "economico")).toBe(true);
    expect(inPriceBand(6, "medio")).toBe(true);
    expect(inPriceBand(9, "caro")).toBe(true);
    expect(inPriceBand(null, "medio")).toBe(false);
  });
});

describe("filtersHref", () => {
  it("costruisce la query string e toglie i default", () => {
    const f = parseFilters({ tab: "carne", aperto: "1" });
    expect(filtersHref("/classifica", f, { aperto: false })).toBe("/classifica?tab=carne");
    expect(filtersHref("/classifica", f, { quartiere: "Esquilino/Termini" })).toBe(
      "/classifica?tab=carne&quartiere=Esquilino%2FTermini&aperto=1",
    );
    expect(filtersHref("/classifica", parseFilters({}), {})).toBe("/classifica");
    // la vista mappa (mobile) resta quando cambi filtro
    expect(filtersHref("/classifica", parseFilters({ vista: "mappa" }), { notturno: true })).toBe(
      "/classifica?notturno=1&vista=mappa",
    );
  });
});
