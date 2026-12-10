import { BadgeCheck } from "lucide-react";
import { copy } from "@/lib/copy";
import { cn } from "@/lib/utils";

/** Recensione verificata con lo scontrino: unico uso "di sistema" dell'oro (SPEC §11). */
export function VerifiedBadge({ className }: { className?: string }) {
  return (
    <span
      title={copy.reviewList.verifiedLong}
      className={cn(
        "inline-flex items-center gap-1 rounded-full border border-gold/60 px-2 py-0.5 text-xs font-medium text-gold",
        className,
      )}
    >
      <BadgeCheck aria-hidden className="size-3.5" />
      {copy.reviewList.verified}
    </span>
  );
}
