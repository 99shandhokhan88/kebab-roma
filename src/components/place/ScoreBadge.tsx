import { copy } from "@/lib/copy";
import { formatScore, scoreBand, type ScoreBand } from "@/lib/score-band";
import { cn } from "@/lib/utils";

const bandClasses: Record<ScoreBand, string> = {
  gold: "bg-gold text-bg",
  hot: "bg-primary text-bg",
  cream: "bg-fg text-bg",
  low: "bg-score-low text-fg",
  trial: "border-2 border-dashed border-muted-foreground text-muted-foreground",
};

const sizeClasses = {
  sm: "size-10 text-sm",
  md: "size-14 text-xl",
  lg: "size-32 text-(length:--text-score) leading-none",
} as const;

type Props = {
  score: number | null;
  size?: keyof typeof sizeClasses;
  className?: string;
};

/** Cerchio con il punteggio, colorato per fascia (SPEC §5, §11). */
export function ScoreBadge({ score, size = "md", className }: Props) {
  const band = scoreBand(score);
  const text = score === null ? "–" : formatScore(score);
  return (
    <span
      role="img"
      aria-label={score === null ? copy.score.trial : copy.score.label(text)}
      data-band={band}
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full font-display font-bold tabular",
        bandClasses[band],
        sizeClasses[size],
        className,
      )}
    >
      {text}
    </span>
  );
}
