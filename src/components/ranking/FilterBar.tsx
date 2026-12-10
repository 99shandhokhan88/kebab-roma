import Link from "next/link";
import { Moon, Clock } from "lucide-react";
import { NeighborhoodSelect } from "@/components/ranking/NeighborhoodSelect";
import { copy } from "@/lib/copy";
import { NEIGHBORHOODS } from "@/lib/neighborhoods";
import { activeFilterCount, filtersHref, PRICE_BANDS, type PriceBand, type RankingFilters } from "@/lib/ranking";
import { cn } from "@/lib/utils";

type Props = {
  base: string;
  filters: RankingFilters;
  /** su /mappa i filtri di formato e prezzo restano nascosti per non coprire la mappa */
  compact?: boolean;
};

function Chip({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      scroll={false}
      aria-pressed={active}
      className={cn(
        "inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border px-4 text-sm font-medium transition-colors",
        active ? "border-primary bg-primary text-primary-foreground" : "bg-surface-2 hover:text-foreground",
      )}
    >
      {children}
    </Link>
  );
}

/** Filtri come link: funzionano senza JavaScript e restano nell'URL (condivisibili). */
export function FilterBar({ base, filters, compact }: Props) {
  const hrefs: Record<string, string> = { "": filtersHref(base, filters, { quartiere: undefined }) };
  for (const n of NEIGHBORHOODS) hrefs[n] = filtersHref(base, filters, { quartiere: n });

  return (
    <div role="group" aria-label={copy.ranking.filtersLabel} className="flex flex-col gap-2">
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
        <Chip href={filtersHref(base, filters, { aperto: !filters.aperto })} active={filters.aperto}>
          <Clock aria-hidden className="size-4" />
          {copy.ranking.openNow}
        </Chip>
        <Chip href={filtersHref(base, filters, { notturno: !filters.notturno })} active={filters.notturno}>
          <Moon aria-hidden className="size-4" />
          {copy.ranking.lateNight}
        </Chip>
        <NeighborhoodSelect value={filters.quartiere} hrefs={hrefs} />
        {activeFilterCount(filters) > 0 ? (
          <Link
            href={filtersHref(base, filters, {
              quartiere: undefined,
              formato: undefined,
              prezzo: undefined,
              aperto: false,
              notturno: false,
            })}
            scroll={false}
            className="inline-flex min-h-11 shrink-0 items-center px-2 text-sm text-muted-foreground underline-offset-4 hover:underline"
          >
            {copy.ranking.clearFilters}
          </Link>
        ) : null}
      </div>
      {compact ? null : (
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
          {(["panino", "piadina", "piatto", "box"] as const).map((f) => (
            <Chip
              key={f}
              href={filtersHref(base, filters, { formato: filters.formato === f ? undefined : f })}
              active={filters.formato === f}
            >
              {copy.ranking.formats[f]}
            </Chip>
          ))}
          {(Object.keys(PRICE_BANDS) as PriceBand[]).map((p) => (
            <Chip
              key={p}
              href={filtersHref(base, filters, { prezzo: filters.prezzo === p ? undefined : p })}
              active={filters.prezzo === p}
            >
              {copy.ranking.prices[p]}
            </Chip>
          ))}
        </div>
      )}
    </div>
  );
}
