import { ScoreBadge } from "@/components/place/ScoreBadge";
import { copy } from "@/lib/copy";

// Pagina segnaposto della fase 0: serve a controllare a occhio token, font e fasce di punteggio.
const swatches = [
  { name: "bg", className: "bg-bg" },
  { name: "surface", className: "bg-surface" },
  { name: "surface-2", className: "bg-surface-2" },
  { name: "border", className: "bg-border" },
  { name: "primary", className: "bg-primary" },
  { name: "gold", className: "bg-gold" },
  { name: "mint", className: "bg-mint" },
  { name: "danger", className: "bg-danger" },
  { name: "text", className: "bg-fg" },
  { name: "muted", className: "bg-muted-foreground" },
] as const;

const exampleScores = [9.1, 7.8, 6.2, 4.9, null] as const;

export default function HomePage() {
  return (
    <div className="flex flex-col gap-12">
      <section className="flex max-w-2xl flex-col gap-4">
        <h1 className="text-2xl md:text-4xl">{copy.home.title}</h1>
        <p className="text-base text-muted-foreground">{copy.home.intro}</p>
        <p className="text-sm text-mint">{copy.home.comingSoon}</p>
      </section>

      <section className="flex flex-col gap-4">
        <h2 className="text-xl">{copy.home.scoreExample}</h2>
        <div className="flex flex-wrap items-center gap-4">
          <ScoreBadge score={9.1} size="lg" />
          {exampleScores.map((score) => (
            <ScoreBadge key={String(score)} score={score} />
          ))}
        </div>
      </section>

      <section className="flex flex-col gap-4">
        <h2 className="text-xl">{copy.home.paletteTitle}</h2>
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          {swatches.map((s) => (
            <li key={s.name} className="rounded-xl border bg-card p-3">
              <div className={`h-12 rounded-md border ${s.className}`} />
              <p className="mt-2 font-mono text-xs text-muted-foreground">{s.name}</p>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
