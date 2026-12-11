import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { signOut } from "@/actions/auth";
import Link from "next/link";
import { ScoreBadge } from "@/components/place/ScoreBadge";
import { LevelProgress } from "@/components/review/LevelProgress";
import { TrustBadge } from "@/components/review/TrustBadge";
import { VerifiedBadge } from "@/components/review/VerifiedBadge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { getCurrentUser } from "@/lib/auth";
import { copy } from "@/lib/copy";
import { formatCalendarDate } from "@/lib/format";
import { getMyReviews } from "@/lib/reviews";
import { levelProgress } from "@/lib/trust-progress";

export const metadata: Metadata = {
  title: copy.account.title,
  robots: { index: false },
};

const dateFormat = new Intl.DateTimeFormat("it-IT", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "Europe/Rome",
});

async function AccountContent() {
  const user = await getCurrentUser();
  if (!user) redirect("/auth/login?next=/account");

  const { profile } = user;
  const myReviews = await getMyReviews(user.id);
  const stats = [
    { label: copy.account.points, value: profile.trust_points },
    { label: copy.account.reviews, value: profile.review_count },
    { label: copy.account.verified, value: profile.verified_review_count },
  ];

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <p className="font-display text-2xl font-bold" data-testid="account-username">
          {profile.username}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <TrustBadge level={user.level} />
          {user.isAdmin ? (
            <span className="rounded-full border px-2.5 py-0.5 text-xs text-muted-foreground">
              {copy.account.admin}
            </span>
          ) : null}
        </div>
        <p className="text-sm text-muted-foreground">
          {copy.account.memberSince(dateFormat.format(new Date(profile.created_at)))}
        </p>
        <Link
          href={`/utenti/${profile.username}`}
          className="w-fit text-sm text-primary underline-offset-4 hover:underline"
        >
          {copy.account.publicProfile}
        </Link>
      </div>

      <dl className="grid grid-cols-3 gap-3">
        {stats.map((s) => (
          <div key={s.label} className="rounded-xl border bg-card p-3">
            <dt className="text-xs text-muted-foreground">{s.label}</dt>
            <dd className="font-display text-2xl font-bold tabular">{s.value}</dd>
          </div>
        ))}
      </dl>

      <LevelProgress progress={levelProgress(profile, new Date())} />

      <section className="flex flex-col gap-3">
        <h2 className="text-xl">{copy.account.myReviews}</h2>
        {myReviews.length === 0 ? (
          <p className="text-sm text-muted-foreground">{copy.account.noReviews}</p>
        ) : (
          <ul className="flex flex-col gap-2" data-testid="my-reviews">
            {myReviews.map((r) => (
              <li key={r.id}>
                <Link
                  href={r.place ? `/kebabbari/${r.place.slug}/recensisci` : "/account"}
                  className="flex items-center gap-3 rounded-xl border bg-card p-3 hover:bg-surface-2"
                >
                  <ScoreBadge score={r.overall} size="sm" />
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="truncate font-medium">{r.place?.name ?? "—"}</span>
                    <span className="text-xs text-muted-foreground">
                      {copy.reviewList.visited(formatCalendarDate(r.visited_on))} · {copy.account.votes(r.upvotes, r.downvotes)}
                    </span>
                    {r.is_hidden ? <span className="text-xs text-danger">{copy.account.hidden}</span> : null}
                  </span>
                  {r.verification === "approved" ? <VerifiedBadge /> : null}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <p className="text-sm text-muted-foreground">{copy.account.comingSoon}</p>

      <form action={signOut}>
        <Button type="submit" variant="secondary" className="min-h-11">
          {copy.auth.signOut}
        </Button>
      </form>
    </div>
  );
}

export default function AccountPage() {
  return (
    <div className="mx-auto flex max-w-xl flex-col gap-6">
      <h1 className="text-2xl">{copy.account.title}</h1>
      <Suspense fallback={<Skeleton className="h-64 w-full rounded-xl" />}>
        <AccountContent />
      </Suspense>
    </div>
  );
}
