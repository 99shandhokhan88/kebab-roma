import { copy } from "@/lib/copy";
import type { Requirement, LevelProgress as Progress } from "@/lib/trust-progress";

function requirementText(r: Requirement): string {
  switch (r.kind) {
    case "points":
      return copy.progress.points(r.have, r.need);
    case "age":
      return copy.progress.age(r.daysLeft);
    case "verified":
      return copy.progress.verified(r.have, r.need);
    case "reviews":
      return copy.progress.reviews(r.have, r.need);
    case "votes":
      return copy.progress.votes(r.have, r.need);
    case "ratio":
      return copy.progress.ratio(r.havePct, r.needPct);
  }
}

/** Cosa manca per il livello successivo (SPEC §4). */
export function LevelProgress({ progress }: { progress: Progress }) {
  return (
    <section className="flex flex-col gap-2 rounded-xl border bg-card p-4 text-sm" data-testid="level-progress">
      <h2 className="text-lg">{copy.progress.title}</h2>
      {progress.level === "inspector" ? (
        <p>{copy.progress.inspector}</p>
      ) : progress.next === null ? (
        <p>{copy.progress.top}</p>
      ) : (
        <>
          <p>{copy.progress.toReach(copy.trust[progress.next])}</p>
          <ul className="list-disc pl-5">
            {progress.missing.map((r) => (
              <li key={r.kind}>{requirementText(r)}</li>
            ))}
          </ul>
        </>
      )}
      <p className="text-xs text-muted-foreground">{copy.progress.howPoints}</p>
    </section>
  );
}
