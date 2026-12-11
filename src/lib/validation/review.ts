import { z } from "zod";
import { romeDate } from "@/lib/scoring";

export const KEBAB_FORMATS = ["panino", "piadina", "piatto", "box"] as const;
export const PORTIONS = ["leggerino", "giusto", "ti_sfama"] as const;
export const BODY_MIN = 30;
export const BODY_MAX = 2000;
export const MAX_INGREDIENTS = 20;

const rating = z.coerce.number().int().min(1).max(10);

/** "" o assente → undefined (campi facoltativi dei form). */
const blankToUndefined = (v: unknown) => (v === "" || v === null ? undefined : v);

const price = z.preprocess(
  (v) => (typeof v === "string" ? blankToUndefined(v.trim().replace(",", ".")) : blankToUndefined(v)),
  z.coerce
    .number()
    .min(1)
    .max(50)
    .transform((n) => Math.round(n * 100) / 100)
    .optional(),
);

/**
 * Recensione (SPEC §3, §6). `now` serve a rifiutare date di visita nel futuro (giorno di Roma).
 * Gli stessi vincoli sono nel DB: qui servono per messaggi chiari.
 */
export function reviewSchema(now: Date) {
  const today = romeDate(now);
  return z.object({
    place: z.string().trim().min(1).max(200),
    rating_meat: rating,
    rating_bread: rating,
    rating_sauce: rating,
    rating_value: rating,
    body: z.string().trim().min(BODY_MIN).max(BODY_MAX),
    format: z.enum(KEBAB_FORMATS),
    price_paid: price,
    portion: z.preprocess(blankToUndefined, z.enum(PORTIONS).optional()),
    meat_cut_fresh: z.preprocess(blankToUndefined, z.enum(["si", "no"]).optional()).transform((v) =>
      v === undefined ? undefined : v === "si",
    ),
    visited_on: z.iso
      .date()
      .refine((d) => d <= today, { message: "future" })
      .refine((d) => d >= "2000-01-01", { message: "too_old" }),
    ingredients: z
      .array(z.coerce.number().int().positive())
      .max(MAX_INGREDIENTS)
      .transform((ids) => [...new Set(ids)]),
  });
}

export type ReviewInput = z.infer<ReturnType<typeof reviewSchema>>;
export type ReviewField = keyof ReviewInput;

/** FormData → oggetto per lo schema (gli ingredienti sono checkbox ripetute). */
export function reviewFormToObject(formData: FormData): Record<string, unknown> {
  const get = (k: string) => formData.get(k) ?? undefined;
  return {
    place: get("place"),
    rating_meat: get("rating_meat"),
    rating_bread: get("rating_bread"),
    rating_sauce: get("rating_sauce"),
    rating_value: get("rating_value"),
    body: get("body"),
    format: get("format"),
    price_paid: get("price_paid"),
    portion: get("portion"),
    meat_cut_fresh: get("meat_cut_fresh"),
    visited_on: get("visited_on"),
    ingredients: formData.getAll("ingredients"),
  };
}

export const uuidSchema = z.uuid();

export const voteSchema = z.object({
  reviewId: z.uuid(),
  value: z.union([z.literal(1), z.literal(-1)]),
});

export const REPORT_REASON_MIN = 5;
export const REPORT_REASON_MAX = 500;

export const reportSchema = z.object({
  target: z.enum(["review", "place"]),
  id: z.uuid(),
  reason: z.string().trim().min(REPORT_REASON_MIN).max(REPORT_REASON_MAX),
});
