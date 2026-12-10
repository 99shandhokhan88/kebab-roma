import Link from "next/link";
import { BadgeCheck } from "lucide-react";
import { OpenStatus } from "@/components/place/OpenStatus";
import { ScoreBadge } from "@/components/place/ScoreBadge";
import { copy } from "@/lib/copy";
import { formatPrice } from "@/lib/format";
import type { OpenState } from "@/lib/opening-hours";
import type { PlaceSummary } from "@/lib/ranking";
import type { RankingKey } from "@/lib/scoring";
import { cn } from "@/lib/utils";

type Props = {
  place: PlaceSummary;
  rank?: number;
  scoreKey?: RankingKey;
  openState: OpenState;
  lateNight: boolean;
};

/** Riga della classifica. Il #1 ha il bordo oro con un leggero bagliore (SPEC §11). */
export function PlaceCard({ place, rank, scoreKey = "score", openState, lateNight }: Props) {
  const isFirst = rank === 1 && place.is_ranked;
  const score = place.is_ranked ? place[scoreKey] : null;
  return (
    <Link
      href={`/kebabbari/${place.slug}`}
      data-testid="place-card"
      data-place-id={place.id}
      className={cn(
        "group flex items-center gap-3 rounded-xl border bg-card p-3 transition-colors hover:bg-surface-2 sm:gap-4 sm:p-4",
        isFirst && "border-gold/70 shadow-[0_0_24px_-8px] shadow-gold/50",
      )}
    >
      {rank !== undefined ? (
        <span
          className={cn(
            "w-7 shrink-0 text-center font-display text-sm font-bold tabular text-muted-foreground",
            isFirst && "text-gold",
          )}
        >
          {copy.place.rank(rank)}
        </span>
      ) : null}
      <ScoreBadge score={score} />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <p className="truncate font-display text-base font-semibold">{place.name}</p>
        <p className="truncate text-xs text-muted-foreground">
          {place.neighborhood}
          {place.avg_price !== null ? ` · ${copy.place.avgPrice(formatPrice(place.avg_price))}` : null}
        </p>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
          <OpenStatus state={openState} lateNight={lateNight} />
          <span>{copy.place.reviews(place.review_count)}</span>
          {place.verified_count > 0 ? (
            <span className="inline-flex items-center gap-1 text-gold">
              <BadgeCheck aria-hidden className="size-3.5" />
              {copy.place.verified(place.verified_count)}
            </span>
          ) : null}
        </div>
      </div>
    </Link>
  );
}
