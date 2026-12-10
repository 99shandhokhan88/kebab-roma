import { z } from "zod";
import { NEIGHBORHOODS } from "@/lib/neighborhoods";
import { isLateNight, isOpenNow } from "@/lib/opening-hours";
import { compareRanking, type RankingKey } from "@/lib/scoring";
import type { Database } from "@/types/database";

export type KebabFormat = Database["public"]["Enums"]["kebab_format"];

/** Locale come serve a classifica, mappa e card (dati pubblici). */
export type PlaceSummary = {
  id: string;
  slug: string;
  name: string;
  address: string;
  neighborhood: string;
  lat: number;
  lng: number;
  opening_hours: string | null;
  status: Database["public"]["Enums"]["place_status"];
  score: number | null;
  score_meat: number | null;
  score_bread: number | null;
  score_sauce: number | null;
  score_value: number | null;
  review_count: number;
  verified_count: number;
  is_ranked: boolean;
  avg_price: number | null;
  formats: KebabFormat[];
};

export const TABS = {
  generale: "score",
  carne: "score_meat",
  pane: "score_bread",
  salse: "score_sauce",
  prezzo: "score_value",
} as const satisfies Record<string, RankingKey>;
export type Tab = keyof typeof TABS;

export const PRICE_BANDS = {
  economico: { max: 6 },
  medio: { min: 6, max: 9 },
  caro: { min: 9 },
} as const;
export type PriceBand = keyof typeof PRICE_BANDS;

const FORMATS = ["panino", "piadina", "piatto", "box"] as const;

const flag = z
  .string()
  .optional()
  .transform((v) => v === "1");

/** Filtri dalla query string. Valori sconosciuti → ignorati (mai errore). */
export const filtersSchema = z.object({
  tab: z.enum(Object.keys(TABS) as [Tab, ...Tab[]]).catch("generale"),
  quartiere: z.enum(NEIGHBORHOODS).optional().catch(undefined),
  formato: z.enum(FORMATS).optional().catch(undefined),
  prezzo: z.enum(Object.keys(PRICE_BANDS) as [PriceBand, ...PriceBand[]]).optional().catch(undefined),
  aperto: flag.catch(false),
  notturno: flag.catch(false),
  /** solo mobile: lista o mappa */
  vista: z.enum(["lista", "mappa"]).catch("lista"),
});

export type RankingFilters = z.infer<typeof filtersSchema>;

function first(v: string | string[] | undefined): string | undefined {
  return Array.isArray(v) ? v[0] : v;
}

export function parseFilters(params: Record<string, string | string[] | undefined>): RankingFilters {
  return filtersSchema.parse({
    tab: first(params.tab),
    quartiere: first(params.quartiere),
    formato: first(params.formato),
    prezzo: first(params.prezzo),
    aperto: first(params.aperto),
    notturno: first(params.notturno),
    vista: first(params.vista),
  });
}

export function inPriceBand(price: number | null, band: PriceBand): boolean {
  if (price === null) return false;
  const b: { min?: number; max?: number } = PRICE_BANDS[band];
  return (b.min === undefined || price >= b.min) && (b.max === undefined || price < b.max);
}

/** Applica i filtri e ordina: prima la classifica, poi "In prova" (SPEC §5, §7). */
export function rankPlaces(places: PlaceSummary[], f: RankingFilters, now: Date) {
  const filtered = places.filter(
    (p) =>
      p.status === "published" &&
      (!f.quartiere || p.neighborhood === f.quartiere) &&
      (!f.formato || p.formats.includes(f.formato)) &&
      (!f.prezzo || inPriceBand(p.avg_price, f.prezzo)) &&
      (!f.aperto || isOpenNow(p.opening_hours, now)) &&
      (!f.notturno || isLateNight(p.opening_hours)),
  );
  const sorted = filtered.sort(compareRanking(TABS[f.tab]));
  return {
    ranked: sorted.filter((p) => p.is_ranked),
    trial: sorted.filter((p) => !p.is_ranked),
  };
}

/** Query string con alcuni filtri cambiati (undefined/false = tolto). */
export function filtersHref(
  base: string,
  current: RankingFilters,
  patch: Partial<RankingFilters>,
): string {
  const next = { ...current, ...patch };
  const qs = new URLSearchParams();
  if (next.tab !== "generale") qs.set("tab", next.tab);
  if (next.quartiere) qs.set("quartiere", next.quartiere);
  if (next.formato) qs.set("formato", next.formato);
  if (next.prezzo) qs.set("prezzo", next.prezzo);
  if (next.aperto) qs.set("aperto", "1");
  if (next.notturno) qs.set("notturno", "1");
  if (next.vista === "mappa") qs.set("vista", "mappa");
  const s = qs.toString();
  return s ? `${base}?${s}` : base;
}

export function activeFilterCount(f: RankingFilters): number {
  return [f.quartiere, f.formato, f.prezzo, f.aperto || undefined, f.notturno || undefined].filter(Boolean).length;
}
