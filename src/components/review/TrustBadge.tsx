import type { TrustLevel } from "@/lib/auth";
import { copy } from "@/lib/copy";
import { cn } from "@/lib/utils";

const levelClasses: Record<TrustLevel, string> = {
  novice: "border-border text-muted-foreground",
  taster: "border-mint/50 text-mint",
  sommelier: "border-primary/60 text-primary",
  inspector: "border-gold/70 text-gold",
};

/** Livello di fiducia dell'utente (SPEC §4, §11). L'oro è riservato all'Ispettore. */
export function TrustBadge({ level, className }: { level: TrustLevel; className?: string }) {
  return (
    <span
      data-level={level}
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium",
        levelClasses[level],
        className,
      )}
    >
      {copy.trust[level]}
    </span>
  );
}
