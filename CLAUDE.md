# Spiedo Romano — regole del progetto

Web app per classificare i kebabbari di Roma: recensioni con voti per criterio, voti utili/non utili,
livelli di affidabilità degli utenti, recensioni verificate dagli admin, mappa, Kebab Roulette.
La specifica completa è in `docs/SPEC.md`: leggila prima di ogni fase e trattala come fonte di verità.
Se una richiesta contraddice la SPEC, fermati e chiedi.

## Stack (non cambiarlo senza chiedere)
- Next.js (ultima stabile, App Router) + TypeScript `strict`
- Tailwind CSS + shadcn/ui per i componenti base
- Supabase: Postgres, Auth (Google + magic link), Storage, Row Level Security
- `@supabase/ssr` per i client server/browser
- React-Leaflet + tile CartoDB Dark Matter + clustering dei pin
- `motion` (ex Framer Motion) per le animazioni
- Zod per validare ogni input (form, server action, route handler)
- Vitest per test unitari, Playwright per i test end-to-end
- Deploy: Vercel

## Regole di codice
- Identificatori, tabelle e colonne in inglese; testi dell'interfaccia in italiano.
- Testi UI in un unico file `src/lib/copy.ts`, non sparsi nei componenti.
- Server Components di default; `"use client"` solo dove serve interattività.
- Le scritture passano da Server Actions con validazione Zod e controllo dell'utente lato server.
- Mai fidarsi del client per ruoli, punteggi o pesi: li calcola il database (trigger/funzioni) o il server.
- Ogni tabella ha RLS attiva. Nessuna tabella senza policy.
- La chiave `service_role` si usa solo negli script in `scripts/`, nelle Supabase Edge Functions (`supabase/functions/`)
  e nei test di integrazione `tests/db/` (solo per creare/cancellare utenti di test), **mai** nel codice Next.js (`src/`). Le azioni admin passano da funzioni SQL `security definer` chiamate con la sessione dell'utente.
- La mappa si importa con `dynamic(..., { ssr: false })`.
- Formula del ranking e calcolo del trust stanno in `src/lib/scoring.ts` come funzioni pure, con test Vitest,
  e la stessa logica è replicata nella funzione SQL (vedi SPEC §5). Se cambi una, cambia l'altra.
- Migrazioni in `supabase/migrations/`, una per modifica, mai modificare una migrazione già applicata.
- Rispetta `prefers-reduced-motion`: animazioni disattivate o ridotte.
- Next.js 16: la sessione si aggiorna in `src/proxy.ts` (non `middleware.ts`); `cacheComponents` è attivo. In caso di dubbio
  leggi la documentazione in `node_modules/next/dist/docs/` (vedi `AGENTS.md`).
- Colore metadati = `text-muted-foreground` (in shadcn `muted` è uno sfondo); token SPEC in `src/app/globals.css`.

## Flusso di lavoro
- Lavora per fasi (SPEC §10). Una fase alla volta, poi fermati e riassumi cosa hai fatto e cosa testare.
- Prima di scrivere codice in una fase nuova: piano breve file per file.
- Alla fine di ogni fase: `npm run lint`, `npm run typecheck`, `npm test` devono passare. Poi commit.
- Non installare librerie fuori dallo stack senza chiedere.

## Comandi
- `npm run dev` — sviluppo
- `npm run lint` / `npm run typecheck` / `npm test` / `npm run e2e`
- `npx supabase start` — Supabase locale (serve Docker)
- `npx supabase db reset` — riapplica migrazioni + `supabase/seed.sql`
