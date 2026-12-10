# Spiedo Romano

La classifica dei kebabbari di Roma, con recensioni pesate sulla fiducia.
Specifica: [`docs/SPEC.md`](docs/SPEC.md) · Regole di lavoro: [`CLAUDE.md`](CLAUDE.md).

## Requisiti
- Node.js 22.12+ (consigliato 24, vedi `.nvmrc`)
- Docker (per Supabase locale)

## Avvio in locale
```bash
npm install
cp .env.example .env.local     # poi riempi con l'output di `npx supabase status`
npm run db:start               # Supabase locale (Studio su http://127.0.0.1:54323)
npm run dev                    # http://localhost:3000
```

## Comandi
| Comando | Cosa fa |
|---|---|
| `npm run dev` | server di sviluppo |
| `npm run lint` | ESLint |
| `npm run typecheck` | tipi delle route (`next typegen`) + `tsc --noEmit` |
| `npm test` | test unitari (Vitest) |
| `npm run e2e` | test end-to-end (Playwright, viewport mobile 390×844 e desktop) |
| `npm run db:start` / `db:stop` | avvia / ferma Supabase locale |
| `npm run db:reset` | riapplica migrazioni + `supabase/seed.sql` |
| `npm run db:types` | genera `src/types/database.ts` dallo schema locale |

## Nota per macchine con poco spazio nella home
Cache di npm e browser di Playwright si possono spostare su un altro disco:
```bash
export npm_config_cache=/goinfre/$USER/.npm-cache
export PLAYWRIGHT_BROWSERS_PATH=/goinfre/$USER/.cache/ms-playwright
npx playwright install chromium
```

## Variabili d'ambiente
Vedi `.env.example`. `SUPABASE_SERVICE_ROLE_KEY` non deve mai avere il prefisso `NEXT_PUBLIC_`
e si usa solo negli script in `scripts/` e in moduli `server-only`.

## Attribuzioni
Dati delle mappe © OpenStreetMap contributors (ODbL) · Tile © CARTO.
