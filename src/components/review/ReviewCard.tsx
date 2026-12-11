import Link from "next/link";
import { ScoreBadge } from "@/components/place/ScoreBadge";
import { ReportButton } from "@/components/review/ReportButton";
import { TrustBadge } from "@/components/review/TrustBadge";
import { VerifiedBadge } from "@/components/review/VerifiedBadge";
import { VoteButtons } from "@/components/review/VoteButtons";
import { copy } from "@/lib/copy";
import { formatCalendarDate, formatPrice } from "@/lib/format";
import type { PublicReview } from "@/lib/places";
import { cn } from "@/lib/utils";
import type { MyVote } from "@/lib/votes";

export type ReviewViewer = {
  signedIn: boolean;
  isOwn: boolean;
  myVote: MyVote;
  /** link di login che riporta alla scheda */
  loginHref: string;
  editHref: string;
};

export function ReviewCard({ review, viewer }: { review: PublicReview; viewer: ReviewViewer }) {
  const ratings = [
    { label: copy.place.criteria.meat, v: review.rating_meat },
    { label: copy.place.criteria.bread, v: review.rating_bread },
    { label: copy.place.criteria.sauce, v: review.rating_sauce },
    { label: copy.place.criteria.value, v: review.rating_value },
  ];
  const edited = review.updated_at.slice(0, 16) !== review.created_at.slice(0, 16);
  return (
    <article
      data-testid="review-card"
      data-own={viewer.isOwn || undefined}
      className={cn(
        "flex flex-col gap-3 rounded-xl border bg-card p-4",
        review.verified && "border-gold/40",
        viewer.isOwn && "ring-1 ring-primary/40",
      )}
    >
      <header className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          {viewer.isOwn ? <p className="text-xs font-medium text-primary">{copy.reviewList.yours}</p> : null}
          {review.author ? (
            <Link
              href={`/utenti/${review.author.username}`}
              className="truncate font-medium underline-offset-4 hover:underline"
              aria-label={copy.reviewList.authorProfile(review.author.username)}
            >
              {review.author.username}
            </Link>
          ) : (
            <p className="truncate font-medium">{copy.reviewList.deletedUser}</p>
          )}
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

      <p className="text-xs text-muted-foreground">
        {copy.reviewList.visited(formatCalendarDate(review.visited_on))} · {copy.ranking.formats[review.format]}
        {review.price_paid !== null ? ` · ${copy.reviewList.paid(formatPrice(review.price_paid))}` : null}
        {edited ? ` · ${copy.reviewList.edited}` : null}
      </p>

      <footer className="-mx-2 -mb-2 flex flex-wrap items-center justify-between gap-1">
        <div className="flex items-center">
          {viewer.isOwn ? (
            <Link
              href={viewer.editHref}
              className="inline-flex min-h-11 items-center rounded-full px-3 text-xs font-medium text-primary hover:bg-surface-2"
            >
              {copy.reviewList.edit}
            </Link>
          ) : (
            <ReportButton target="review" id={review.id} signedIn={viewer.signedIn} loginHref={viewer.loginHref} />
          )}
        </div>
        <VoteButtons
          reviewId={review.id}
          initial={{ up: review.upvotes, down: review.downvotes, mine: viewer.myVote }}
          mode={viewer.isOwn ? "own" : viewer.signedIn ? "active" : "anon"}
          loginHref={viewer.loginHref}
        />
      </footer>
    </article>
  );
}
