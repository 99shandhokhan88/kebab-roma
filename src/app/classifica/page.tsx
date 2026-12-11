import type { Metadata } from "next";
import Link from "next/link";
import { io } from "next/cache";
import { Suspense } from "react";
import { EmptyState } from "@/components/common/EmptyState";
import { ResponsiveMap } from "@/components/map/ResponsiveMap";
import type { MapPlace } from "@/components/map/types";
import { PlaceCard } from "@/components/place/PlaceCard";
import { FilterBar } from "@/components/ranking/FilterBar";
import { TrustBadge } from "@/components/review/TrustBadge";
import { Skeleton } from "@/components/ui/skeleton";
import { copy } from "@/lib/copy";
import { isLateNight, openState } from "@/lib/opening-hours";
import { getPublishedPlaces, getTopReviewers } from "@/lib/places";
import { filtersHref, parseFilters, rankPlaces, TABS, type PlaceSummary, type RankingFilters, type Tab } from "@/lib/ranking";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: copy.ranking.title,
  description: copy.ranking.metaDescription,
};

const BASE = "/classifica";

function toMapPlace(p: PlaceSummary): MapPlace {
  return { id: p.id, slug: p.slug, name: p.name, lat: p.lat, lng: p.lng, neighborhood: p.neighborhood, score: p.is_ranked ? p.score : null };
}

function SegmentLink({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      scroll={false}
      aria-current={active ? "page" : undefined}
      className={cn(
        "inline-flex min-h-11 items-center rounded-full px-4 text-sm font-medium transition-colors",
        active ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground",
      )}
    >
      {children}
    </Link>
  );
}

async function Reviewers() {
  const reviewers = await getTopReviewers();
  if (reviewers.length === 0) return <EmptyState title={copy.reviewers.empty} />;
  return (
    <section className="flex flex-col gap-4">
      <p className="text-sm text-muted-foreground">{copy.reviewers.intro}</p>
      <ol className="flex flex-col gap-2" data-testid="reviewers-list">
        {reviewers.map((r, i) => (
          <li key={r.username} className="flex items-center gap-3 rounded-xl border bg-card p-3 sm:p-4">
            <span className={cn("w-7 text-center font-display text-sm font-bold tabular text-muted-foreground", i === 0 && "text-gold")}>
              {copy.place.rank(i + 1)}
            </span>
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <div className="flex flex-wrap items-center gap-2">
                <Link href={`/utenti/${r.username}`} className="truncate font-medium underline-offset-4 hover:underline">
                  {r.username}
                </Link>
                <TrustBadge level={r.level} />
              </div>
              <p className="text-xs text-muted-foreground">
                {copy.reviewers.reviews(r.review_count)} · {copy.reviewers.verified(r.verified_review_count)}
                {r.helpful_pct !== null ? ` · ${copy.reviewers.helpful(r.helpful_pct)}` : null}
              </p>
            </div>
            <span className="font-display text-lg font-bold tabular">{copy.reviewers.points(r.trust_points)}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

async function Places({ filters }: { filters: RankingFilters }) {
  const places = await getPublishedPlaces();
  await io(); // "Aperto ora" dipende dall'ora: calcolato a ogni richiesta
  const now = new Date();
  const { ranked, trial } = rankPlaces(places, filters, now);
  const scoreKey = TABS[filters.tab];
  const mapPlaces = [...ranked, ...trial].map(toMapPlace);
  const showMap = filters.vista === "mappa";

  const card = (p: PlaceSummary, rank?: number) => (
    <li key={p.id}>
      <PlaceCard
        place={p}
        rank={rank}
        scoreKey={scoreKey}
        openState={openState(p.opening_hours, now)}
        lateNight={isLateNight(p.opening_hours)}
      />
    </li>
  );

  return (
    <div className="flex flex-col gap-4">
      <nav aria-label={copy.ranking.tabsLabel} className="-mx-4 flex gap-1 overflow-x-auto px-4">
        {(Object.keys(TABS) as Tab[]).map((t) => (
          <SegmentLink key={t} href={filtersHref(BASE, filters, { tab: t })} active={filters.tab === t}>
            {copy.ranking.tabs[t]}
          </SegmentLink>
        ))}
      </nav>

      <FilterBar base={BASE} filters={filters} />

      <div className="flex items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground" data-testid="results-count">
          {copy.ranking.results(ranked.length + trial.length)}
        </p>
        <nav aria-label={copy.ranking.viewLabel} className="flex rounded-full border p-0.5 md:hidden">
          <SegmentLink href={filtersHref(BASE, filters, { vista: "lista" })} active={!showMap}>
            {copy.ranking.viewList}
          </SegmentLink>
          <SegmentLink href={filtersHref(BASE, filters, { vista: "mappa" })} active={showMap}>
            {copy.ranking.viewMap}
          </SegmentLink>
        </nav>
      </div>

      <div className="grid gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className={cn("flex flex-col gap-8", showMap && "hidden md:flex")}>
          {ranked.length + trial.length === 0 ? (
            <EmptyState
              title={copy.ranking.emptyTitle}
              body={copy.ranking.emptyBody}
              action={
                <Link href={BASE} className="text-sm text-primary underline-offset-4 hover:underline">
                  {copy.ranking.clearFilters}
                </Link>
              }
            />
          ) : null}
          {ranked.length > 0 ? (
            <ol className="flex flex-col gap-2" data-testid="ranking-list">
              {ranked.map((p, i) => card(p, i + 1))}
            </ol>
          ) : null}
          {trial.length > 0 ? (
            <section className="flex flex-col gap-3" data-testid="trial-section">
              <div>
                <h2 className="text-xl">{copy.ranking.trialTitle}</h2>
                <p className="text-sm text-muted-foreground">{copy.ranking.trialIntro}</p>
              </div>
              <ul className="flex flex-col gap-2">{trial.map((p) => card(p))}</ul>
            </section>
          ) : null}
        </div>
        <div className={cn("md:sticky md:top-20 md:block md:h-[calc(100dvh-7rem)]", showMap ? "h-[65dvh]" : "hidden")}>
          <ResponsiveMap places={mapPlaces} mobileVisible={showMap} className="size-full" />
        </div>
      </div>
    </div>
  );
}

async function RankingContent({ searchParams }: PageProps<"/classifica">) {
  const params = await searchParams;
  const reviewers = params.sezione === "recensori";
  const filters = parseFilters(params);

  return (
    <div className="flex flex-col gap-6">
      <nav aria-label={copy.ranking.sectionsLabel} className="flex w-fit rounded-full border p-0.5">
        <SegmentLink href={BASE} active={!reviewers}>
          {copy.ranking.sections.places}
        </SegmentLink>
        <SegmentLink href={`${BASE}?sezione=recensori`} active={reviewers}>
          {copy.ranking.sections.reviewers}
        </SegmentLink>
      </nav>
      {reviewers ? <Reviewers /> : <Places filters={filters} />}
    </div>
  );
}

function RankingSkeleton() {
  return (
    <div className="flex flex-col gap-3">
      <Skeleton className="h-11 w-56 rounded-full" />
      <Skeleton className="h-11 w-full rounded-full" />
      {Array.from({ length: 6 }, (_, i) => (
        <Skeleton key={i} className="h-24 w-full rounded-xl" />
      ))}
    </div>
  );
}

export default function RankingPage(props: PageProps<"/classifica">) {
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl md:text-4xl">{copy.ranking.title}</h1>
      <Suspense fallback={<RankingSkeleton />}>
        <RankingContent {...props} />
      </Suspense>
    </div>
  );
}
