"use client";

import "leaflet/dist/leaflet.css";
import "react-leaflet-cluster/dist/assets/MarkerCluster.css";
import L from "leaflet";
import Link from "next/link";
import { useEffect, useLayoutEffect, useMemo, useState } from "react";
import { MapContainer, Marker, TileLayer, useMap } from "react-leaflet";
import MarkerClusterGroup from "react-leaflet-cluster";
import { X } from "lucide-react";
import { DirectionsLinks } from "@/components/place/DirectionsLinks";
import { ScoreBadge } from "@/components/place/ScoreBadge";
import { copy } from "@/lib/copy";
import { cartoTileUrl, MAP_ATTRIBUTION } from "@/lib/map-tiles";
import { formatScore, scoreBand } from "@/lib/score-band";
import { cn } from "@/lib/utils";
import { ROME_CENTER, type MapPlace } from "./types";

const TILES = cartoTileUrl();

function pinIcon(place: MapPlace, active: boolean) {
  const band = scoreBand(place.score);
  const label = place.score === null ? "" : formatScore(place.score);
  return L.divIcon({
    className: "",
    html: `<span class="sr-pin${active ? " sr-pin-active" : ""}" data-band="${band}">${label}</span>`,
    iconSize: [36, 36],
    iconAnchor: [18, 18],
  });
}

function clusterIcon(cluster: L.MarkerCluster) {
  return L.divIcon({
    className: "",
    html: `<span class="sr-cluster">${cluster.getChildCount()}</span>`,
    iconSize: [40, 40],
  });
}

function FitBounds({ places, single }: { places: MapPlace[]; single: boolean }) {
  const map = useMap();
  useEffect(() => {
    // la mappa può essere stata creata in una pagina nascosta (Activity): ricalcola le dimensioni
    map.invalidateSize();
    if (places.length === 0) return;
    if (single || places.length === 1) {
      map.setView([places[0]!.lat, places[0]!.lng], 16);
      return;
    }
    map.fitBounds(L.latLngBounds(places.map((p) => [p.lat, p.lng])), { padding: [32, 32], maxZoom: 15 });
  }, [map, places, single]);
  return null;
}

type Props = {
  places: MapPlace[];
  className?: string;
  /** mini-mappa della scheda: un solo pin, niente card */
  single?: boolean;
};

export default function MapView({ places, className, single = false }: Props) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = places.find((p) => p.id === selectedId) ?? null;

  // Next 16 (cacheComponents) tiene le pagine visitate in <Activity>: quando la pagina si nasconde
  // React esegue i cleanup e react-leaflet chiama map.remove(), ma quando torna visibile riusa la
  // stessa istanza ormai distrutta (crash "reading 'appendChild'"). Con una key nuova a ogni
  // nascondimento il MapContainer si ricrea da zero. Copre anche il doppio mount di StrictMode.
  const [generation, setGeneration] = useState(0);
  useLayoutEffect(() => () => setGeneration((g) => g + 1), []);

  const markers = useMemo(
    () =>
      places.map((p) => (
        <Marker
          key={p.id}
          position={[p.lat, p.lng]}
          icon={pinIcon(p, p.id === selectedId)}
          title={p.name}
          alt={p.name}
          keyboard
          eventHandlers={single ? undefined : { click: () => setSelectedId(p.id) }}
        />
      )),
    [places, selectedId, single],
  );

  return (
    <div className={cn("relative isolate overflow-hidden rounded-xl border", className)} aria-label={copy.map.label} role="region">
      <MapContainer
        key={generation}
        center={ROME_CENTER}
        zoom={12}
        scrollWheelZoom={!single}
        dragging={!single}
        zoomControl={!single}
        className="size-full bg-bg"
      >
        <TileLayer url={TILES} attribution={MAP_ATTRIBUTION} maxZoom={20} />
        <FitBounds places={places} single={single} />
        {single ? (
          markers
        ) : (
          <MarkerClusterGroup chunkedLoading iconCreateFunction={clusterIcon} showCoverageOnHover={false} maxClusterRadius={45}>
            {markers}
          </MarkerClusterGroup>
        )}
      </MapContainer>

      {selected ? (
        <div className="absolute inset-x-3 bottom-3 z-[1000] flex flex-col gap-3 rounded-xl border bg-surface/95 p-4 backdrop-blur">
          <div className="flex items-start gap-3">
            <ScoreBadge score={selected.score} />
            <div className="min-w-0 flex-1">
              <p className="truncate font-display text-base font-semibold">{selected.name}</p>
              <p className="text-xs text-muted-foreground">
                {selected.score === null ? copy.score.trial : selected.neighborhood}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSelectedId(null)}
              className="-m-2 inline-flex size-11 items-center justify-center rounded-full text-muted-foreground hover:text-foreground"
              aria-label={copy.map.close}
            >
              <X aria-hidden className="size-5" />
            </button>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Link
              href={`/kebabbari/${selected.slug}`}
              className="inline-flex min-h-11 items-center justify-center rounded-full border px-4 text-sm font-medium"
            >
              {copy.map.openPlace}
            </Link>
            <DirectionsLinks lat={selected.lat} lng={selected.lng} name={selected.name} className="flex-1" />
          </div>
        </div>
      ) : null}
    </div>
  );
}
