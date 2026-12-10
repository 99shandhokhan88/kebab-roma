import type { Metadata } from "next";
import { io } from "next/cache";
import { Suspense } from "react";
import { MapLazy } from "@/components/map/MapLazy";
import { FilterBar } from "@/components/ranking/FilterBar";
import { Skeleton } from "@/components/ui/skeleton";
import { copy } from "@/lib/copy";
import { getPublishedPlaces } from "@/lib/places";
import { parseFilters, rankPlaces } from "@/lib/ranking";

export const metadata: Metadata = {
  title: copy.map.title,
  description: copy.map.metaDescription,
};

const LEGEND = [
  { band: "gold", label: copy.map.legend.gold },
  { band: "hot", label: copy.map.legend.hot },
  { band: "cream", label: copy.map.legend.cream },
  { band: "low", label: copy.map.legend.low },
  { band: "trial", label: copy.map.legend.trial },
] as const;

async function MapContent({ searchParams }: PageProps<"/mappa">) {
  const filters = parseFilters(await searchParams);
  const places = await getPublishedPlaces();
  await io();
  const { ranked, trial } = rankPlaces(places, filters, new Date());
  const mapPlaces = [...ranked, ...trial].map((p) => ({
    id: p.id,
    slug: p.slug,
    name: p.name,
    lat: p.lat,
    lng: p.lng,
    neighborhood: p.neighborhood,
    score: p.is_ranked ? p.score : null,
  }));

  return (
    <div className="flex flex-col gap-3">
      <FilterBar base="/mappa" filters={filters} compact />
      <div className="h-[calc(100dvh-14rem)] min-h-80 md:h-[calc(100dvh-11rem)]">
        <MapLazy places={mapPlaces} className="size-full" />
      </div>
      <ul aria-label={copy.map.legendLabel} className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
        {LEGEND.map((l) => (
          <li key={l.band} className="inline-flex items-center gap-1.5">
            <span aria-hidden className="sr-pin !size-3 !border-0 !shadow-none" data-band={l.band} />
            {l.label}
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function MapPage(props: PageProps<"/mappa">) {
  return (
    <div className="flex flex-col gap-3">
      <h1 className="sr-only">{copy.map.title}</h1>
      <Suspense fallback={<Skeleton className="h-[70dvh] w-full rounded-xl" />}>
        <MapContent {...props} />
      </Suspense>
    </div>
  );
}
