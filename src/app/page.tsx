import Link from "next/link";
import { io } from "next/cache";
import { Suspense } from "react";
import { Clock, Moon } from "lucide-react";
import { PlaceCard } from "@/components/place/PlaceCard";
import { Skeleton } from "@/components/ui/skeleton";
import { copy } from "@/lib/copy";
import { isLateNight, openState } from "@/lib/opening-hours";
import { getPublishedPlaces } from "@/lib/places";
import { parseFilters, rankPlaces } from "@/lib/ranking";

async function TopTen() {
  const places = await getPublishedPlaces();
  await io();
  const now = new Date();
  const top = rankPlaces(places, parseFilters({}), now).ranked.slice(0, 10);
  return (
    <ol className="flex flex-col gap-2" data-testid="top-ten">
      {top.map((p, i) => (
        <li key={p.id}>
          <PlaceCard place={p} rank={i + 1} openState={openState(p.opening_hours, now)} lateNight={isLateNight(p.opening_hours)} />
        </li>
      ))}
    </ol>
  );
}

const quickLink =
  "inline-flex min-h-11 items-center gap-1.5 rounded-full border bg-surface-2 px-4 text-sm font-medium hover:text-foreground";

export default function HomePage() {
  return (
    <div className="flex flex-col gap-10">
      <section className="flex max-w-2xl flex-col gap-4">
        <h1 className="text-2xl md:text-4xl">{copy.home.title}</h1>
        <p className="text-base text-muted-foreground">{copy.home.intro}</p>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="sr-only">{copy.homeTop.quick}</h2>
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4">
          <Link href="/classifica?notturno=1" className={quickLink}>
            <Moon aria-hidden className="size-4" />
            {copy.ranking.lateNight}
          </Link>
          <Link href="/classifica?aperto=1" className={quickLink}>
            <Clock aria-hidden className="size-4" />
            {copy.ranking.openNow}
          </Link>
          {(["Pigneto", "Trastevere", "Esquilino/Termini", "San Lorenzo"] as const).map((n) => (
            <Link key={n} href={`/classifica?quartiere=${encodeURIComponent(n)}`} className={quickLink}>
              {n}
            </Link>
          ))}
        </div>
      </section>

      <section className="flex flex-col gap-4">
        <div className="flex items-end justify-between gap-4">
          <h2 className="text-xl md:text-2xl">{copy.homeTop.title}</h2>
          <Link href="/classifica" className="text-sm text-primary underline-offset-4 hover:underline">
            {copy.homeTop.seeAll}
          </Link>
        </div>
        <Suspense
          fallback={
            <div className="flex flex-col gap-2">
              {Array.from({ length: 5 }, (_, i) => (
                <Skeleton key={i} className="h-24 rounded-xl" />
              ))}
            </div>
          }
        >
          <TopTen />
        </Suspense>
      </section>
    </div>
  );
}
