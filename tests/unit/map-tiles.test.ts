import { describe, expect, it } from "vitest";
import { cartoTileUrl, MAP_ATTRIBUTION } from "@/lib/map-tiles";

describe("tile CARTO", () => {
  it("aggiunge la chiave se presente", () => {
    expect(cartoTileUrl("abc_123")).toBe(
      "https://basemaps.cartocdn.com/rastertiles/dark_all/{z}/{x}/{y}{r}.png?key=abc_123",
    );
  });

  it("senza chiave (o con caratteri strani) usa l'URL nudo", () => {
    expect(cartoTileUrl("")).not.toContain("key=");
    expect(cartoTileUrl("x&evil=1")).not.toContain("key=");
  });

  it("attribuzioni obbligatorie", () => {
    expect(MAP_ATTRIBUTION).toContain("OpenStreetMap");
    expect(MAP_ATTRIBUTION).toContain("CARTO");
  });
});
