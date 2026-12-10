import { ThumbsDown, ThumbsUp } from "lucide-react";
import { ScoreBadge } from "@/components/place/ScoreBadge";
import { TrustBadge } from "@/components/review/TrustBadge";
import { VerifiedBadge } from "@/components/review/VerifiedBadge";
import { copy } from "@/lib/copy";
import { formatCalendarDate, formatPrice } from "@/lib/format";
import type { PublicReview } from "@/lib/places";
import { cn } from "@/lib/utils";

/** Recensione in sola lettura (i voti utile/non utile diventano interattivi in fase 3). */
export function ReviewCard({ review }: { review: PublicReview }) {
  const ratings = [
    { label: copy.place.criteria.meat, v: review.rating_meat },
    { label: copy.place.criteria.bread, v: review.rating_bread },
    { label: copy.place.criteria.sauce, v: review.rating_sauce },
    { label: copy.place.criteria.value, v: review.rating_value },
  ];
  return (
    <article
      data-testid="review-card"
      className={cn("flex flex-col gap-3 rounded-xl border bg-card p-4", review.verified && "border-gold/40")}
    >
      <header className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <p className="truncate font-medium">{review.author?.username ?? copy.reviewList.deletedUser}</p>
          <div className="flex flex-wrap items-center gap-1.5">
            {review.author ? <TrustBadge level={review.author.level} /> : null}
            {review.verified ? <VerifiedBadge /> : null}
          </div>
        </div>
        <ScoreBadge score={review.overall} size="sm" />
      </header>

      <p className="text-sm leading-relaxed whitespace-pre-line">{review.body}</p>

      <dl aria-label={copy.reviewList.ratingsLabel} className="flex flex-wrap gap-x-4 gap-y-1 text-xs">
        {ratings.map((r) => (
          <div key={r.label} className="flex gap-1">
            <dt className="text-muted-foreground">{r.label}</dt>
            <dd className="font-semibold tabular">{r.v}</dd>
          </div>
        ))}
      </dl>

      <footer className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <span>
          {copy.reviewList.visited(formatCalendarDate(review.visited_on))} · {copy.ranking.formats[review.format]}
          {review.price_paid !== null ? ` · ${copy.reviewList.paid(formatPrice(review.price_paid))}` : null}
        </span>
        <span aria-label={copy.reviewList.votesLabel} className="flex items-center gap-3 tabular">
          <span className="inline-flex items-center gap-1">
            <ThumbsUp aria-hidden className="size-3.5" />
            <span className="sr-only">{copy.reviewList.up(review.upvotes)}</span>
            <span aria-hidden>{review.upvotes}</span>
          </span>
          <span className="inline-flex items-center gap-1">
            <ThumbsDown aria-hidden className="size-3.5" />
            <span className="sr-only">{copy.reviewList.down(review.downvotes)}</span>
            <span aria-hidden>{review.downvotes}</span>
          </span>
        </span>
      </footer>
    </article>
  );
}
