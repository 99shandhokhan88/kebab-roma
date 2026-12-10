import { Moon } from "lucide-react";
import { copy } from "@/lib/copy";
import type { OpenState } from "@/lib/opening-hours";
import { cn } from "@/lib/utils";

type Props = {
  state: OpenState;
  lateNight?: boolean;
  next?: { open: boolean; at: string } | null;
  className?: string;
};

/** Aperto (menta) / chiuso (rosso) / orari sconosciuti, più il bollino "Notturno". */
export function OpenStatus({ state, lateNight, next, className }: Props) {
  return (
    <span className={cn("inline-flex flex-wrap items-center gap-x-2 gap-y-1 text-xs", className)}>
      {state === "open" ? (
        <span className="font-medium text-mint">
          {copy.place.open}
          {next ? <span className="font-normal text-muted-foreground"> · {copy.place.closesAt(next.at)}</span> : null}
        </span>
      ) : state === "closed" ? (
        <span className="font-medium text-danger">
          {copy.place.closedNow}
          {next ? <span className="font-normal text-muted-foreground"> · {copy.place.opensAt(next.at)}</span> : null}
        </span>
      ) : (
        <span className="text-muted-foreground">{copy.place.hoursUnknown}</span>
      )}
      {lateNight ? (
        <span className="inline-flex items-center gap-1 text-muted-foreground">
          <Moon aria-hidden className="size-3" />
          {copy.place.lateNight}
        </span>
      ) : null}
    </span>
  );
}
