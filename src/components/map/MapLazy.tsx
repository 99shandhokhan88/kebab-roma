"use client";

import dynamic from "next/dynamic";
import { Skeleton } from "@/components/ui/skeleton";

/** Leaflet usa window: la mappa si carica solo nel browser (CLAUDE.md). */
export const MapLazy = dynamic(() => import("./MapView"), {
  ssr: false,
  loading: () => <Skeleton className="size-full min-h-64 rounded-xl" />,
});
