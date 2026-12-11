import type { Metadata } from "next";
import Link from "next/link";
import { io } from "next/cache";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { MapLazy } from "@/components/map/MapLazy";
import { CriteriaBars } from "@/components/place/CriteriaBars";
import { DirectionsLinks } from "@/components/place/DirectionsLinks";
import { OpenStatus } from "@/components/place/OpenStatus";
import { ScoreBadge } from "@/components/place/ScoreBadge";
import { ReportButton } from "@/components/review/ReportButton";
import { ReviewCard } from "@/components/review/ReviewCard";
import { EmptyState } from "@/components/common/EmptyState";
import { Skeleton } from "@/components/ui/skeleton";
import { getCurrentUser, type CurrentUser } from "@/lib/auth";
import { copy } from "@/lib/copy";
import { formatPrice } from "@/lib/format";
import { isLateNight, nextChange, openState, weeklySchedule } from "@/lib/opening-hours";
import { getPlaceBySlug, getPlaceReviews, sortReviews, type PlaceDetail, type ReviewSort } from "@/lib/places";
import { getMyVotes } from "@/lib/reviews";
import { cn } from "@/lib/utils";

const SORTS: ReviewSort[] = ["utili", "controverse", "recenti", "verificate"];

export async function generateMetadata({ params }: PageProps<"/kebabbari/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const place = await getPlaceBySlug(slug);
  if (!place) return { title: copy.notFound.title };
  return {
    title: place.name,
    description: `${place.name}, ${place.neighborhood}: ${copy.place.reviews(place.review_count)} su ${copy.site.name}.`,
  };
}

function Section({ title, children, className }: { title: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn("flex flex-col gap-3 rounded-xl border bg-card p-4", className)}>
      <h2 className="text-xl">{title}</h2>
      {children}
    </section>
  );
}

function Hours({ value }: { value: string | null }) {
  const week = weeklySchedule(value);
  if (!week) return <p className="text-sm text-muted-foreground">{copy.place.hoursUnknown}</p>;
  return (
    <dl className="grid grid-cols-[6rem_1fr] gap-y-1 text-sm">
      {week.map((d) => (
        <div key={d.day} className="contents">
          <dt className="text-muted-foreground">{copy.place.days[d.day]}</dt>
          <dd className="tabular">
            {d.allDay
              ? copy.place.allDay
              : d.intervals.length === 0
                ? copy.place.dayClosed
                : d.intervals.map((i) => `${i.from}–${i.to}`).join(", ")}
          </dd>
        </div>
      ))}
    </dl>
  );
}

function Details({ place }: { place: PlaceDetail }) {
  const s = place.stats;
  const portions = s
    ? [
        { label: copy.place.portions.leggerino, n: s.portion_small },
        { label: copy.place.portions.giusto, n: s.portion_right },
        { label: copy.place.portions.ti_sfama, n: s.portion_big },
      ]
    : [];
  const totalPortions = portions.reduce((a, p) => a + p.n, 0);
  return (
    <div className="flex flex-col gap-4 text-sm">
      {place.avg_price !== null ? (
        <p className="font-display text-lg font-semibold tabular">{copy.place.avgPrice(formatPrice(place.avg_price))}</p>
      ) : null}
      {totalPortions > 0 ? (
        <div className="flex flex-col gap-2">
          <p className="text-muted-foreground">{copy.place.portionTitle}</p>
          <div className="flex h-2 overflow-hidden rounded-full bg-surface-2" aria-hidden>
            {portions.map((p, i) => (
              <div
                key={p.label}
                className={cn(i === 0 ? "bg-muted-foreground" : i === 1 ? "bg-fg" : "bg-primary")}
                style={{ width: `${(p.n / totalPortions) * 100}%` }}
              />
            ))}
          </div>
          <p className="flex flex-wrap gap-x-4 text-xs text-muted-foreground tabular">
            {portions.map((p) => (
              <span key={p.label}>
                {p.label} {Math.round((p.n / totalPortions) * 100)}%
              </span>
            ))}
          </p>
        </div>
      ) : null}
      {s?.meat_fresh_pct != null ? <p>{copy.place.meatFresh(s.meat_fresh_pct)}</p> : null}
      {place.phone ? (
        <p>
          <span className="text-muted-foreground">{copy.place.phone}: </span>
          <a href={`tel:${place.phone}`} className="underline-offset-4 hover:underline">
            {place.phone}
          </a>
        </p>
      ) : null}
    </div>
  );
}

function loginHref(slug: string) {
  return `/auth/login?next=${encodeURIComponent(`/kebabbari/${slug}`)}`;
}

/** Scrivi / modifica la propria recensione (solo locali pubblicati, SPEC §3). */
function WriteReviewCta({ slug, user, hasOwn, closed }: { slug: string; user: CurrentUser | null; hasOwn: boolean; closed: boolean }) {
  if (closed) return <p className="text-sm text-muted-foreground">{copy.reviewList.closedNoReviews}</p>;
  const href = user ? `/kebabbari/${slug}/recensisci` : `/auth/login?next=${encodeURIComponent(`/kebabbari/${slug}/recensisci`)}`;
  return (
    <Link
      href={href}
      data-testid="write-review"
      className="inline-flex min-h-11 w-fit items-center rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground hover:bg-primary/85"
    >
      {!user ? copy.reviewList.signInToWrite : hasOwn ? copy.reviewList.editYours : copy.reviewList.write}
    </Link>
  );
}

async function Reviews({
  placeId,
  slug,
  sort,
  user,
  closed,
}: {
  placeId: string;
  slug: string;
  sort: ReviewSort;
  user: CurrentUser | null;
  closed: boolean;
}) {
  const all = await getPlaceReviews(placeId);
  const reviews = sortReviews(all, sort);
  const myVotes = user ? await getMyVotes(reviews.map((r) => r.id), user.id) : new Map();
  const hasOwn = user ? all.some((r) => r.author_id === user.id) : false;
  return (
    <section className="flex flex-col gap-4" id="recensioni">
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl">{copy.reviewList.title}</h2>
          <WriteReviewCta slug={slug} user={user} hasOwn={hasOwn} closed={closed} />
        </div>
        <nav aria-label={copy.reviewList.sortLabel} className="-mx-4 flex gap-2 overflow-x-auto px-4">
          {SORTS.map((s) => (
            <Link
              key={s}
              href={s === "utili" ? `/kebabbari/${slug}#recensioni` : `/kebabbari/${slug}?ordina=${s}#recensioni`}
              scroll={false}
              aria-current={s === sort ? "page" : undefined}
              className={cn(
                "inline-flex min-h-11 shrink-0 items-center rounded-full border px-4 text-sm font-medium",
                s === sort ? "border-primary bg-primary text-primary-foreground" : "bg-surface-2",
              )}
            >
              {copy.reviewList.sorts[s]}
            </Link>
          ))}
        </nav>
      </div>
      {reviews.length === 0 ? (
        <EmptyState title={sort === "verificate" ? copy.reviewList.emptyVerified : copy.reviewList.empty} />
      ) : (
        <div className="flex flex-col gap-3">
          {reviews.map((r) => (
            <ReviewCard
              key={r.id}
              review={r}
              viewer={{
                signedIn: user !== null,
                isOwn: user?.id === r.author_id,
                myVote: myVotes.get(r.id) ?? 0,
                loginHref: loginHref(slug),
                editHref: `/kebabbari/${slug}/recensisci`,
              }}
            />
          ))}
        </div>
      )}
    </section>
  );
}

async function PlaceContent({ params, searchParams }: PageProps<"/kebabbari/[slug]">) {
  const { slug } = await params;
  const place = await getPlaceBySlug(slug);
  if (!place) notFound();

  const query = await searchParams;
  const sort = SORTS.find((s) => s === query.ordina) ?? "utili";

  await io(); // stato aperto/chiuso calcolato all'ora della richiesta
  const now = new Date();
  const user = await getCurrentUser();
  const state = openState(place.opening_hours, now);
  const closedForever = place.status === "closed";

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-2">
        <p className="text-sm text-muted-foreground">{place.neighborhood}</p>
        <h1 className="text-2xl md:text-4xl">{place.name}</h1>
        <p className="text-muted-foreground">{place.address}</p>
        <div className="-ml-3">
          <ReportButton target="place" id={place.id} signedIn={user !== null} loginHref={loginHref(place.slug)} />
        </div>
        {closedForever ? (
          <p className="w-fit rounded-full border border-danger/50 px-3 py-1 text-sm font-medium text-danger">
            {copy.place.permanentlyClosed}
          </p>
        ) : (
          <OpenStatus
            state={state}
            lateNight={isLateNight(place.opening_hours)}
            next={nextChange(place.opening_hours, now)}
            className="text-sm"
          />
        )}
      </header>

      <div className="grid gap-4 md:grid-cols-2">
        <section className="flex flex-col gap-5 rounded-xl border bg-card p-4" data-testid="place-score">
          <div className="flex items-center gap-4">
            <ScoreBadge score={place.is_ranked ? place.score : null} size="lg" />
            <div className="flex flex-col gap-1 text-sm">
              <p className="text-muted-foreground">{place.is_ranked ? copy.place.scoreCaption : copy.place.trialNote}</p>
              <p>{copy.place.reviews(place.review_count)}</p>
              {place.verified_count > 0 ? <p className="text-gold">{copy.place.verified(place.verified_count)}</p> : null}
            </div>
          </div>
          <div className="flex flex-col gap-2">
            <h2 className="sr-only">{copy.place.criteriaTitle}</h2>
            <CriteriaBars
              meat={place.score_meat}
              bread={place.score_bread}
              sauce={place.score_sauce}
              value={place.score_value}
            />
          </div>
        </section>

        <div className="flex flex-col gap-4">
          <Section title={copy.place.detailsTitle}>
            <Details place={place} />
          </Section>
          {place.topIngredients.length > 0 ? (
            <Section title={copy.place.ingredientsTitle}>
              <ul className="flex flex-wrap gap-2">
                {place.topIngredients.map((i) => (
                  <li key={i.slug} className="rounded-full bg-surface-2 px-3 py-1 text-sm">
                    {i.emoji ? <span aria-hidden>{i.emoji} </span> : null}
                    {i.name} <span className="text-muted-foreground tabular">{i.pct}%</span>
                  </li>
                ))}
              </ul>
            </Section>
          ) : null}
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Section title={copy.place.hoursTitle}>
          <Hours value={place.opening_hours} />
        </Section>
        <Section title={copy.place.mapTitle}>
          <div className="h-56">
            <MapLazy
              single
              className="size-full"
              places={[{ id: place.id, slug: place.slug, name: place.name, lat: place.lat, lng: place.lng, neighborhood: place.neighborhood, score: place.is_ranked ? place.score : null }]}
            />
          </div>
        </Section>
      </div>

      {/* "Portami lì" sempre visibile su mobile, sopra la barra di navigazione (SPEC §11) */}
      {closedForever ? null : (
        <div className="sticky bottom-[calc(3.75rem+env(safe-area-inset-bottom))] z-30 -mx-4 bg-background/90 px-4 py-2 backdrop-blur md:static md:mx-0 md:bg-transparent md:p-0">
          <DirectionsLinks lat={place.lat} lng={place.lng} name={place.name} />
        </div>
      )}

      <Reviews placeId={place.id} slug={place.slug} sort={sort} user={user} closed={closedForever} />
    </div>
  );
}

function PlaceSkeleton() {
  return (
    <div className="flex flex-col gap-4">
      <Skeleton className="h-6 w-32" />
      <Skeleton className="h-10 w-2/3" />
      <div className="grid gap-4 md:grid-cols-2">
        <Skeleton className="h-64 rounded-xl" />
        <Skeleton className="h-64 rounded-xl" />
      </div>
    </div>
  );
}

export default function PlacePage(props: PageProps<"/kebabbari/[slug]">) {
  return (
    <Suspense fallback={<PlaceSkeleton />}>
      <PlaceContent {...props} />
    </Suspense>
  );
}
