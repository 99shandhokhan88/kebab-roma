"use client";

import { useSyncExternalStore } from "react";
import { MapLazy } from "./MapLazy";
import type { MapPlace } from "./types";

const QUERY = "(min-width: 768px)";

function subscribe(cb: () => void) {
  const mq = window.matchMedia(QUERY);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
}

/**
 * Mappa accanto alla lista su desktop; su mobile solo nella vista "Mappa"
 * (così su telefono Leaflet non si scarica se non serve).
 */
export function ResponsiveMap({ places, mobileVisible, className }: { places: MapPlace[]; mobileVisible: boolean; className?: string }) {
  const desktop = useSyncExternalStore(subscribe, () => window.matchMedia(QUERY).matches, () => false);
  if (!desktop && !mobileVisible) return null;
  return <MapLazy places={places} className={className} />;
}
