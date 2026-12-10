import { copy } from "@/lib/copy";
import { formatDecimal } from "@/lib/format";

type Props = {
  meat: number | null;
  bread: number | null;
  sauce: number | null;
  value: number | null;
};

/** Quattro barre orizzontali, una per criterio (SPEC §11). */
export function CriteriaBars({ meat, bread, sauce, value }: Props) {
  const rows = [
    { label: copy.place.criteria.meat, v: meat },
    { label: copy.place.criteria.bread, v: bread },
    { label: copy.place.criteria.sauce, v: sauce },
    { label: copy.place.criteria.value, v: value },
  ];
  return (
    <dl className="flex flex-col gap-3">
      {rows.map((r) => (
        <div key={r.label} className="grid grid-cols-[7.5rem_1fr_2.5rem] items-center gap-3 text-sm">
          <dt className="text-muted-foreground">{r.label}</dt>
          <dd className="h-2 overflow-hidden rounded-full bg-surface-2" aria-hidden>
            <div className="h-full rounded-full bg-primary" style={{ width: `${((r.v ?? 0) / 10) * 100}%` }} />
          </dd>
          <dd className="text-right font-display font-semibold tabular">{r.v === null ? "–" : formatDecimal(r.v)}</dd>
        </div>
      ))}
    </dl>
  );
}
