import OpeningHours from "opening_hours";

/**
 * "Aperto ora" e "Notturno" (SPEC §8) sul campo OSM opening_hours, fuso Europe/Rome.
 * La libreria ragiona sull'ora locale del processo: le passiamo una Date "finta" la cui ora locale
 * coincide con l'ora di Roma, così il risultato non dipende dal fuso del server (Vercel = UTC).
 */

const NOMINATIM = { lat: "41.9", lon: "12.5", address: { country_code: "it", state: "Lazio" } };

const parsed = new Map<string, OpeningHours | null>();

function parse(value: string | null | undefined): OpeningHours | null {
  if (!value?.trim()) return null;
  if (!parsed.has(value)) {
    try {
      parsed.set(value, new OpeningHours(value, NOMINATIM));
    } catch {
      parsed.set(value, null); // stringa non valida = orari non disponibili
    }
  }
  return parsed.get(value) ?? null;
}

export function hasValidHours(value: string | null | undefined): boolean {
  return parse(value) !== null;
}

const romeParts = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Europe/Rome",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});

/** Date con ora LOCALE del processo = ora di Roma dell'istante `now`. */
export function romeWallClock(now: Date): Date {
  const p = Object.fromEntries(romeParts.formatToParts(now).map((x) => [x.type, x.value]));
  return new Date(Number(p.year), Number(p.month) - 1, Number(p.day), Number(p.hour), Number(p.minute), Number(p.second));
}

export type OpenState = "open" | "closed" | "unknown";

/** null/stringa non valida → "unknown": il locale non compare nel filtro "Aperto ora". */
export function openState(value: string | null | undefined, now: Date): OpenState {
  const oh = parse(value);
  if (!oh) return "unknown";
  const at = romeWallClock(now);
  if (oh.getUnknown(at)) return "unknown";
  return oh.getState(at) ? "open" : "closed";
}

export function isOpenNow(value: string | null | undefined, now: Date): boolean {
  return openState(value, now) === "open";
}

/** Settimana di riferimento senza festività (lun 2 febbraio 2026) per i calcoli "tipici". */
const REFERENCE_MONDAY = { y: 2026, m: 1, d: 2 };

/**
 * Notturno: aperto in un momento qualsiasi tra le 02:00 e le 05:00 di almeno un giorno della settimana.
 */
export function isLateNight(value: string | null | undefined): boolean {
  const oh = parse(value);
  if (!oh) return false;
  for (let day = 0; day < 7; day++) {
    const from = new Date(REFERENCE_MONDAY.y, REFERENCE_MONDAY.m, REFERENCE_MONDAY.d + day, 2, 0);
    const to = new Date(REFERENCE_MONDAY.y, REFERENCE_MONDAY.m, REFERENCE_MONDAY.d + day, 5, 0);
    if (oh.getOpenIntervals(from, to).some(([, , unknown]) => !unknown)) return true;
  }
  return false;
}

/** Prossimo cambio di stato in ora di Roma, es. "chiude alle 03:00". null se sconosciuto. */
export function nextChange(value: string | null | undefined, now: Date): { open: boolean; at: string } | null {
  const oh = parse(value);
  if (!oh) return null;
  const at = romeWallClock(now);
  const next = oh.getNextChange(at, new Date(at.getTime() + 7 * 86_400_000));
  if (!next) return null;
  const hh = String(next.getHours()).padStart(2, "0");
  const mm = String(next.getMinutes()).padStart(2, "0");
  return { open: oh.getState(at), at: `${hh}:${mm}` };
}

export type DaySchedule = {
  /** 0 = lunedì … 6 = domenica */
  day: number;
  /** intervalli "HH:MM"–"HH:MM"; la "giornata" va dalle 05:00 alle 05:00 del giorno dopo */
  intervals: { from: string; to: string }[];
  allDay: boolean;
};

const hhmm = (d: Date) => `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;

/** Orario settimanale tipico, per la scheda del locale. null se non disponibile. */
export function weeklySchedule(value: string | null | undefined): DaySchedule[] | null {
  const oh = parse(value);
  if (!oh) return null;
  const days: DaySchedule[] = [];
  for (let day = 0; day < 7; day++) {
    const from = new Date(REFERENCE_MONDAY.y, REFERENCE_MONDAY.m, REFERENCE_MONDAY.d + day, 5, 0);
    const to = new Date(REFERENCE_MONDAY.y, REFERENCE_MONDAY.m, REFERENCE_MONDAY.d + day + 1, 5, 0);
    const intervals = oh
      .getOpenIntervals(from, to)
      .filter(([, , unknown]) => !unknown)
      .map(([a, b]) => ({ from: hhmm(a), to: hhmm(b), full: a <= from && b >= to }));
    days.push({
      day,
      allDay: intervals.some((i) => i.full),
      intervals: intervals.map(({ from: f, to: t }) => ({ from: f, to: t })),
    });
  }
  return days;
}
