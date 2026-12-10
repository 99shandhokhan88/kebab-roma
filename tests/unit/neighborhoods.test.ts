import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { NEIGHBORHOODS } from "@/lib/neighborhoods";

const migrationsDir = join(process.cwd(), "supabase", "migrations");

/** Estrae la lista del check su places.neighborhood dall'ultima migrazione che la definisce. */
function dbNeighborhoods(): string[] {
  const files = readdirSync(migrationsDir).filter((f) => f.endsWith(".sql")).sort();
  let list: string[] | null = null;
  for (const f of files) {
    const sql = readFileSync(join(migrationsDir, f), "utf8");
    const match = /neighborhood\s+text\s+not\s+null\s+check\s*\(\s*neighborhood\s+in\s*\(([\s\S]*?)\)\s*\)/i.exec(sql);
    if (match?.[1]) {
      list = [...match[1].matchAll(/'((?:[^']|'')*)'/g)].map((m) => (m[1] ?? "").replaceAll("''", "'"));
    }
  }
  if (!list) throw new Error("check sui quartieri non trovato nelle migrazioni");
  return list;
}

describe("quartieri", () => {
  it("la lista TS coincide con il check del database", () => {
    expect(dbNeighborhoods()).toEqual([...NEIGHBORHOODS]);
  });

  it("non ha duplicati e termina con Altro", () => {
    expect(new Set(NEIGHBORHOODS).size).toBe(NEIGHBORHOODS.length);
    expect(NEIGHBORHOODS.at(-1)).toBe("Altro");
  });
});
