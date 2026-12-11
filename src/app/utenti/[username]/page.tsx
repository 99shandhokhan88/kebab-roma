import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { EmptyState } from "@/components/common/EmptyState";
import { ScoreBadge } from "@/components/place/ScoreBadge";
import { TrustBadge } from "@/components/review/TrustBadge";
import { VerifiedBadge } from "@/components/review/VerifiedBadge";
import { Skeleton } from "@/components/ui/skeleton";
import { copy } from "@/lib/copy";
import { formatCalendarDate } from "@/lib/format";
import { getPublicProfile } from "@/lib/reviews";

export async function generateMetadata({ params }: PageProps<"/utenti/[username]">): Promise<Metadata> {
  const { username } = await params;
  return { title: copy.profile.metaTitle(decodeURIComponent(username)), robots: { index: false } };
}

const monthYear = new Intl.DateTimeFormat("it-IT", { month: "long", year: "numeric", timeZone: "Europe/Rome" });

async function ProfileContent({ params }: PageProps<"/utenti/[username]">) {
  const { username } = await params;
  const profile = await getPublicProfile(decodeURIComponent(username));
  if (!profile) notFound();

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-2">
        <h1 className="text-2xl" data-testid="profile-username">
          {profile.username}
        </h1>
        <div className="flex flex-wrap items-center gap-2">
          <TrustBadge level={profile.level} />
        </div>
        <p className="text-sm text-muted-foreground">
          {copy.profile.reviews(profile.review_count)} · {copy.profile.verified(profile.verified_review_count)} ·{" "}
          {copy.profile.memberSince(monthYear.format(new Date(profile.created_at)))}
        </p>
      </header>

      <section className="flex flex-col gap-3">
        <h2 className="text-xl">{copy.profile.latest}</h2>
        {profile.latest.length === 0 ? (
          <EmptyState title={copy.profile.empty} />
        ) : (
          <ul className="flex flex-col gap-3">
            {profile.latest.map((r) => (
              <li key={r.id} className="flex flex-col gap-2 rounded-xl border bg-card p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 flex-col gap-1">
                    {r.place ? (
                      <Link href={`/kebabbari/${r.place.slug}`} className="truncate font-medium hover:underline">
                        {copy.profile.at(r.place.name)}
                      </Link>
                    ) : null}
                    <p className="text-xs text-muted-foreground">
                      {copy.reviewList.visited(formatCalendarDate(r.visited_on))}
                    </p>
                    {r.verified ? <VerifiedBadge /> : null}
                  </div>
                  <ScoreBadge score={r.overall} size="sm" />
                </div>
                <p className="line-clamp-4 text-sm leading-relaxed whitespace-pre-line">{r.body}</p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

export default function ProfilePage(props: PageProps<"/utenti/[username]">) {
  return (
    <div className="mx-auto max-w-2xl">
      <Suspense fallback={<Skeleton className="h-64 w-full rounded-xl" />}>
        <ProfileContent {...props} />
      </Suspense>
    </div>
  );
}
