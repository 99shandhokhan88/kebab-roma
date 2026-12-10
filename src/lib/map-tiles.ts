import { z } from "zod";

/**
 * Tile CARTO Dark Matter (stack di CLAUDE.md). Da settembre 2026 CARTO chiede una chiave gratuita
 * (carto.com/basemaps/apikey); senza chiave le tile mostrano la scritta "API key required".
 * La chiave è pubblica per natura (sta nell'URL delle tile): limitala ai domini del sito dalla dashboard CARTO.
 */
const keySchema = z
  .string()
  .regex(/^[A-Za-z0-9_-]+$/)
  .optional()
  .catch(undefined);

export function cartoTileUrl(key: string | undefined = process.env.NEXT_PUBLIC_CARTO_BASEMAPS_KEY): string {
  const base = "https://basemaps.cartocdn.com/rastertiles/dark_all/{z}/{x}/{y}{r}.png";
  const k = keySchema.parse(key || undefined);
  return k ? `${base}?key=${k}` : base;
}

export const MAP_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>';
