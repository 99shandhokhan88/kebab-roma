import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Footer } from "@/components/layout/Footer";
import { ScoreBadge } from "@/components/place/ScoreBadge";
import { copy } from "@/lib/copy";
import { isActivePath, mainNav } from "@/lib/nav";

describe("navigazione", () => {
  it("ha le 4 voci della SPEC in ordine", () => {
    expect(mainNav.map((i) => i.label)).toEqual(["Classifica", "Mappa", "Roulette", "Profilo"]);
  });

  it("riconosce le sottopagine come attive", () => {
    expect(isActivePath("/classifica", "/classifica")).toBe(true);
    expect(isActivePath("/classifica/x", "/classifica")).toBe(true);
    expect(isActivePath("/classificazione", "/classifica")).toBe(false);
  });
});

describe("Footer", () => {
  it("mostra le attribuzioni OSM e CARTO", () => {
    render(<Footer />);
    expect(screen.getByText(copy.footer.osm)).toBeInTheDocument();
    expect(screen.getByText(copy.footer.carto)).toBeInTheDocument();
  });
});

describe("ScoreBadge", () => {
  it("mostra il punteggio con la fascia giusta", () => {
    render(<ScoreBadge score={8.7} />);
    const badge = screen.getByRole("img", { name: "Punteggio 8,7 su 10" });
    expect(badge).toHaveAttribute("data-band", "gold");
  });

  it("senza punteggio è 'In prova'", () => {
    render(<ScoreBadge score={null} />);
    expect(screen.getByRole("img", { name: copy.score.trial })).toHaveAttribute(
      "data-band",
      "trial",
    );
  });
});

describe("ScoreBadge grande", () => {
  it("mantiene il colore del testo della fascia anche alla misura 64px", () => {
    render(<ScoreBadge score={9.1} size="lg" />);
    const cls = screen.getByRole("img").className;
    expect(cls).toContain("text-bg");
    expect(cls).toContain("text-(length:--text-score)");
  });
});
