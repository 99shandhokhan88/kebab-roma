"use client";

import { useRouter } from "next/navigation";
import { copy } from "@/lib/copy";
import { NEIGHBORHOODS } from "@/lib/neighborhoods";

type Props = {
  value: string | undefined;
  /** href per ogni quartiere ("" = tutti), calcolati lato server */
  hrefs: Record<string, string>;
};

export function NeighborhoodSelect({ value, hrefs }: Props) {
  const router = useRouter();
  return (
    <label className="inline-flex items-center">
      <span className="sr-only">{copy.ranking.neighborhoodLabel}</span>
      <select
        value={value ?? ""}
        onChange={(e) => router.push(hrefs[e.target.value] ?? hrefs[""]!, { scroll: false })}
        className="min-h-11 rounded-full border bg-surface-2 px-4 text-sm"
      >
        <option value="">{copy.ranking.allNeighborhoods}</option>
        {NEIGHBORHOODS.map((n) => (
          <option key={n} value={n}>
            {n}
          </option>
        ))}
      </select>
    </label>
  );
}
