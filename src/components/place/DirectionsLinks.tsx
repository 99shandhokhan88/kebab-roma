import { Navigation } from "lucide-react";
import { copy } from "@/lib/copy";
import { cn } from "@/lib/utils";

type Props = { lat: number; lng: number; name: string; className?: string };

/** "Portami lì": apre la navigazione con le coordinate (SPEC §7). */
export function DirectionsLinks({ lat, lng, name, className }: Props) {
  const google = `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
  const apple = `https://maps.apple.com/?daddr=${lat},${lng}&q=${encodeURIComponent(name)}`;
  return (
    <div className={cn("flex items-center gap-2", className)}>
      <a
        href={google}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground"
      >
        <Navigation aria-hidden className="size-4" />
        {copy.place.directions}
        <span className="sr-only">({copy.place.googleMaps})</span>
      </a>
      <a
        href={apple}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex min-h-11 items-center justify-center rounded-full border px-4 text-sm font-medium text-muted-foreground hover:text-foreground"
      >
        {copy.place.appleMaps}
      </a>
    </div>
  );
}
