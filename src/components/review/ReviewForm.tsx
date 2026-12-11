"use client";

import Link from "next/link";
import { useActionState, useId, useState, useSyncExternalStore, useTransition } from "react";
import { saveReview, type ReviewFormState } from "@/actions/reviews";
import { ScoreBadge } from "@/components/place/ScoreBadge";
import { Button } from "@/components/ui/button";
import { copy } from "@/lib/copy";
import { overallOf } from "@/lib/scoring";
import { cn } from "@/lib/utils";
import { BODY_MAX, BODY_MIN, KEBAB_FORMATS, PORTIONS, type ReviewField } from "@/lib/validation/review";

type Ingredient = { id: number; name: string; emoji: string | null; category: "carne" | "verdura" | "salsa" | "extra" };

export type ReviewFormValues = {
  rating_meat: number;
  rating_bread: number;
  rating_sauce: number;
  rating_value: number;
  body: string;
  format: string;
  price_paid: string;
  portion: string;
  meat_cut_fresh: "" | "si" | "no";
  visited_on: string;
  ingredients: number[];
};

type Props = {
  placeSlug: string;
  ingredients: Ingredient[];
  initial: ReviewFormValues;
  isEdit: boolean;
  /** recensione verificata o in verifica: cambiare i voti la fa tornare non verificata */
  verificationAtRisk: boolean;
  today: string;
};

const RATINGS = ["rating_meat", "rating_bread", "rating_sauce", "rating_value"] as const;
const CATEGORIES = ["carne", "verdura", "salsa", "extra"] as const;
const initialState: ReviewFormState = { status: "idle" };
const noopSubscribe = () => () => {};

const inputClass =
  "min-h-11 rounded-xl border bg-surface-2 px-4 text-base outline-none focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-danger";

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} className="text-sm text-danger">
      {message}
    </p>
  );
}

/** Chip a scelta singola (radio) — formato, porzione, carne tagliata al momento. */
function ChoiceGroup({
  name,
  legend,
  options,
  value,
  onChange,
  error,
  hint,
}: {
  name: string;
  legend: string;
  options: { value: string; label: string }[];
  value: string;
  onChange: (v: string) => void;
  error?: string;
  hint?: string;
}) {
  const errorId = useId();
  return (
    <fieldset className="flex flex-col gap-2" aria-describedby={error ? errorId : undefined}>
      <legend className="mb-2 text-sm font-medium">
        {legend}
        {hint ? <span className="font-normal text-muted-foreground"> · {hint}</span> : null}
      </legend>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => (
          <label
            key={o.value}
            className={cn(
              "inline-flex min-h-11 cursor-pointer items-center rounded-full border px-4 text-sm font-medium",
              "has-focus-visible:ring-3 has-focus-visible:ring-ring/50",
              value === o.value ? "border-primary bg-primary text-primary-foreground" : "bg-surface-2",
            )}
          >
            <input
              type="radio"
              name={name}
              value={o.value}
              checked={value === o.value}
              onChange={() => onChange(o.value)}
              className="sr-only"
            />
            {o.label}
          </label>
        ))}
      </div>
      <FieldError id={errorId} message={error} />
    </fieldset>
  );
}

export function ReviewForm({ placeSlug, ingredients, initial, isEdit, verificationAtRisk, today }: Props) {
  const [state, formAction, pending] = useActionState(saveReview, initialState);
  const [, startTransition] = useTransition();
  const [v, setV] = useState(initial);
  // Prima dell'idratazione i campi non sono ancora collegati allo stato: niente invio.
  const hydrated = useSyncExternalStore(noopSubscribe, () => true, () => false);
  const ids = { price: useId(), visited: useId(), body: useId(), bodyHelp: useId(), priceErr: useId(), visitedErr: useId(), bodyErr: useId() };
  const errors: Partial<Record<ReviewField, string>> = state.status === "error" ? state.fieldErrors : {};
  const set = <K extends keyof ReviewFormValues>(k: K, value: ReviewFormValues[K]) => setV((p) => ({ ...p, [k]: value }));

  const bodyLength = v.body.trim().length;
  const ratingsChanged = RATINGS.some((k) => v[k] !== initial[k]);
  const toggleIngredient = (id: number) =>
    set("ingredients", v.ingredients.includes(id) ? v.ingredients.filter((i) => i !== id) : [...v.ingredients, id]);

  return (
    <form
      // onSubmit invece di action={…}: con action React 19 svuota il form dopo l'invio e, con campi
      // controllati, dopo un errore di validazione il DOM non mostrerebbe più i valori inseriti.
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        startTransition(() => formAction(data));
      }}
      className="flex flex-col gap-8"
      noValidate
      data-testid="review-form"
      data-hydrated={hydrated || undefined}
    >
      <input type="hidden" name="place" value={placeSlug} />

      {state.status === "error" ? (
        <p role="alert" className="rounded-xl border border-danger/40 bg-surface p-3 text-sm text-danger">
          {state.message}
        </p>
      ) : null}

      <section className="flex flex-col gap-4 rounded-xl border bg-card p-4">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-lg">{copy.reviewForm.ratingsTitle}</h2>
            <p className="text-sm text-muted-foreground">{copy.reviewForm.ratingsHint}</p>
          </div>
          <div className="flex flex-col items-center gap-1 text-xs text-muted-foreground">
            <ScoreBadge score={overallOf(v)} />
            <span aria-hidden>{copy.reviewForm.overallPreview}</span>
          </div>
        </div>
        {RATINGS.map((k) => (
          <div key={k} className="flex flex-col gap-1">
            <div className="flex items-baseline justify-between">
              <label htmlFor={`r-${k}`} className="text-sm font-medium">
                {copy.reviewForm.criteria[k]}
              </label>
              <output htmlFor={`r-${k}`} className="font-display text-xl font-bold tabular">
                {v[k]}
              </output>
            </div>
            <input
              id={`r-${k}`}
              type="range"
              name={k}
              min={1}
              max={10}
              step={1}
              value={v[k]}
              onChange={(e) => set(k, Number(e.target.value))}
              aria-invalid={errors[k] ? true : undefined}
              className="h-11 w-full cursor-pointer accent-primary"
            />
            <FieldError id={`r-${k}-err`} message={errors[k]} />
          </div>
        ))}
        {isEdit && verificationAtRisk && ratingsChanged ? (
          <p role="status" className="text-sm text-gold">
            {copy.reviewForm.ratingsResetWarning}
          </p>
        ) : null}
      </section>

      <ChoiceGroup
        name="format"
        legend={copy.reviewForm.formatLabel}
        options={KEBAB_FORMATS.map((f) => ({ value: f, label: copy.ranking.formats[f] }))}
        value={v.format}
        onChange={(x) => set("format", x)}
        error={errors.format}
      />

      <fieldset className="flex flex-col gap-4">
        <legend className="mb-2 text-sm font-medium">
          {copy.reviewForm.ingredientsLabel}
          <span className="font-normal text-muted-foreground"> · {copy.reviewForm.ingredientsHint}</span>
        </legend>
        {CATEGORIES.map((cat) => {
          const items = ingredients.filter((i) => i.category === cat);
          if (items.length === 0) return null;
          return (
            <div key={cat} className="flex flex-col gap-2">
              <p className="text-xs text-muted-foreground">{copy.reviewForm.categories[cat]}</p>
              <div className="flex flex-wrap gap-2">
                {items.map((i) => {
                  const checked = v.ingredients.includes(i.id);
                  return (
                    <label
                      key={i.id}
                      className={cn(
                        "inline-flex min-h-11 cursor-pointer items-center gap-1 rounded-full border px-4 text-sm",
                        "has-focus-visible:ring-3 has-focus-visible:ring-ring/50",
                        checked ? "border-primary bg-primary/15 text-foreground" : "bg-surface-2",
                      )}
                    >
                      <input
                        type="checkbox"
                        name="ingredients"
                        value={i.id}
                        checked={checked}
                        onChange={() => toggleIngredient(i.id)}
                        className="sr-only"
                      />
                      {i.emoji ? <span aria-hidden>{i.emoji}</span> : null}
                      {i.name}
                    </label>
                  );
                })}
              </div>
            </div>
          );
        })}
        <FieldError id="ingredients-err" message={errors.ingredients} />
      </fieldset>

      <div className="grid gap-6 sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          <label htmlFor={ids.price} className="text-sm font-medium">
            {copy.reviewForm.priceLabel}
            <span className="font-normal text-muted-foreground"> · {copy.reviewForm.optional}</span>
          </label>
          <input
            id={ids.price}
            name="price_paid"
            inputMode="decimal"
            autoComplete="off"
            placeholder={copy.reviewForm.pricePlaceholder}
            value={v.price_paid}
            onChange={(e) => set("price_paid", e.target.value)}
            aria-invalid={errors.price_paid ? true : undefined}
            aria-describedby={errors.price_paid ? ids.priceErr : undefined}
            className={inputClass}
          />
          <FieldError id={ids.priceErr} message={errors.price_paid} />
        </div>
        <div className="flex flex-col gap-2">
          <label htmlFor={ids.visited} className="text-sm font-medium">
            {copy.reviewForm.visitedLabel}
          </label>
          <input
            id={ids.visited}
            type="date"
            name="visited_on"
            required
            min="2000-01-01"
            max={today}
            value={v.visited_on}
            onChange={(e) => set("visited_on", e.target.value)}
            aria-invalid={errors.visited_on ? true : undefined}
            aria-describedby={errors.visited_on ? ids.visitedErr : undefined}
            className={inputClass}
          />
          <FieldError id={ids.visitedErr} message={errors.visited_on} />
        </div>
      </div>

      <ChoiceGroup
        name="portion"
        legend={copy.reviewForm.portionLabel}
        hint={copy.reviewForm.optional}
        options={[
          ...PORTIONS.map((p) => ({ value: p, label: copy.place.portions[p] })),
          { value: "", label: copy.reviewForm.portionNone },
        ]}
        value={v.portion}
        onChange={(x) => set("portion", x)}
        error={errors.portion}
      />

      <ChoiceGroup
        name="meat_cut_fresh"
        legend={copy.reviewForm.meatLabel}
        hint={copy.reviewForm.optional}
        options={[
          { value: "si", label: copy.reviewForm.yes },
          { value: "no", label: copy.reviewForm.no },
          { value: "", label: copy.reviewForm.dontKnow },
        ]}
        value={v.meat_cut_fresh}
        onChange={(x) => set("meat_cut_fresh", x as ReviewFormValues["meat_cut_fresh"])}
        error={errors.meat_cut_fresh}
      />

      <div className="flex flex-col gap-2">
        <label htmlFor={ids.body} className="text-sm font-medium">
          {copy.reviewForm.bodyLabel}
        </label>
        <textarea
          id={ids.body}
          name="body"
          required
          rows={6}
          maxLength={BODY_MAX}
          placeholder={copy.reviewForm.bodyPlaceholder}
          value={v.body}
          onChange={(e) => set("body", e.target.value)}
          aria-invalid={errors.body ? true : undefined}
          aria-describedby={`${ids.bodyHelp}${errors.body ? ` ${ids.bodyErr}` : ""}`}
          className="rounded-xl border bg-surface-2 p-4 text-base outline-none focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-danger"
        />
        <p id={ids.bodyHelp} className="flex justify-between text-xs text-muted-foreground tabular" aria-live="polite">
          <span>{bodyLength < BODY_MIN ? copy.reviewForm.bodyTooShort(BODY_MIN - bodyLength) : null}</span>
          <span>{copy.reviewForm.bodyCount(v.body.length, BODY_MAX)}</span>
        </p>
        <FieldError id={ids.bodyErr} message={errors.body} />
      </div>

      <div className="flex justify-end">
        <div className="flex gap-2">
          <Button asChild variant="ghost" className="min-h-11">
            <Link href={`/kebabbari/${placeSlug}`}>{copy.reviewForm.cancel}</Link>
          </Button>
          <Button type="submit" disabled={pending || !hydrated} className="min-h-11 px-5 text-base">
            {pending ? copy.reviewForm.saving : isEdit ? copy.reviewForm.submitEdit : copy.reviewForm.submitNew}
          </Button>
        </div>
      </div>
    </form>
  );
}
