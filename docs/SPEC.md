# Spiedo Romano — Specifica di prodotto e tecnica (v1)

Nome provvisorio. Obiettivo: la classifica più affidabile dei kebabbari di Roma.
Il valore rispetto a Google Maps è uno solo: **le recensioni pesano in base a quanto ci si può fidare di chi le scrive
e se la visita è stata verificata**. Tutto il resto (mappa, roulette, classifiche ingredienti) serve a far tornare la gente.

---

## 1. Scope

### MVP (fasi 0–6)
1. Schede dei kebabbari con voti per 4 criteri, formato, prezzo, porzione.
2. Classifica filtrabile (generale, per criterio, per quartiere, "aperto ora", "notturno").
3. Mappa di Roma con pin colorati per fascia di voto.
4. Recensioni con voto utile/non utile (stile Reddit), una per utente per locale.
5. Livelli di affidabilità utente (trust) calcolati automaticamente.
6. Recensioni verificate: foto scontrino/banco → coda admin → approva/rifiuta.
7. Pannello admin: verifiche, locali proposti, segnalazioni, ruoli.
8. Kebab Roulette: slot machine di ingredienti + "Kebab del giorno" uguale per tutti.
9. Classifica ingredienti più scelti (automatica, dai dati delle recensioni).
10. Proposta di nuovi locali da parte degli utenti (approvata da admin).
11. Segnala contenuto, privacy policy, cancellazione account.

### Dopo il lancio (v2)
- Risposta del titolare alla recensione (locale "rivendicato").
- Risposte/thread sotto le recensioni.
- Profili pubblici con statistiche, badge, "kebabbari visitati".
- Notifiche (la tua verifica è stata approvata, ecc.).
- Quartieri calcolati automaticamente da poligoni (ora è un campo scelto da lista).
- PWA installabile.

### Fuori scope (non farlo)
Chat, follower, feed social, prenotazioni, ordini, login con password, tema chiaro, app native.

---

## 2. Ruoli e permessi

| Ruolo | Può fare |
|---|---|
| Visitatore | Leggere tutto, usare mappa e roulette |
| Utente | + scrivere/modificare/cancellare la propria recensione, votare recensioni altrui, chiedere verifica, proporre locali, segnalare |
| Admin | + approvare/rifiutare verifiche, pubblicare/chiudere locali, nascondere recensioni, gestire segnalazioni, cambiare ruoli e assegnare "Ispettore Supremo" |

Il ruolo sta in `profiles.role` e si controlla **solo** lato DB (funzione `is_admin()`) e server. Mai dal client.

---

## 3. Modello dati (Postgres / Supabase)

Bozza di riferimento: trasformala in migrazioni vere, aggiungi indici e RLS.

```sql
-- ENUM
create type user_role as enum ('user', 'admin');
create type place_status as enum ('pending', 'published', 'closed', 'rejected');
create type verification_status as enum ('none', 'pending', 'approved', 'rejected');
create type kebab_format as enum ('panino', 'piadina', 'piatto', 'box');
create type portion_size as enum ('leggerino', 'giusto', 'ti_sfama');
create type ingredient_category as enum ('base', 'carne', 'verdura', 'salsa', 'extra');
create type report_status as enum ('open', 'resolved', 'dismissed');

-- PROFILI (1:1 con auth.users, creato da trigger alla registrazione)
create table profiles (
  id uuid primary key references auth.users on delete cascade,
  username text unique not null check (username ~ '^[a-z0-9_]{3,20}$'),
  avatar_url text,
  role user_role not null default 'user',
  is_inspector boolean not null default false,      -- "Ispettore Supremo", solo admin
  trust_points integer not null default 0,           -- calcolato dal DB, vedi §5
  review_count integer not null default 0,
  verified_review_count integer not null default 0,
  created_at timestamptz not null default now()
);

-- LOCALI
create table places (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  name text not null,
  address text not null,
  neighborhood text not null,                         -- da lista fissa, vedi §8
  lat double precision not null,
  lng double precision not null,
  opening_hours text,                                 -- formato OSM, es. "Mo-Su 11:00-03:00"
  phone text,
  status place_status not null default 'pending',
  osm_id bigint unique,
  created_by uuid references profiles on delete set null,
  -- cache aggiornata da trigger
  score numeric(4,2),                                 -- 0–10, null se < 3 recensioni
  score_meat numeric(4,2),
  score_bread numeric(4,2),
  score_sauce numeric(4,2),
  score_value numeric(4,2),
  review_count integer not null default 0,
  verified_count integer not null default 0,
  avg_price numeric(5,2),
  created_at timestamptz not null default now(),
  check (lat between 41.6 and 42.1 and lng between 12.2 and 12.9)  -- area di Roma
);

-- RECENSIONI (una per utente per locale)
create table reviews (
  id uuid primary key default gen_random_uuid(),
  place_id uuid not null references places on delete cascade,
  user_id uuid not null references profiles on delete cascade,
  rating_meat  smallint not null check (rating_meat  between 1 and 10),
  rating_bread smallint not null check (rating_bread between 1 and 10),
  rating_sauce smallint not null check (rating_sauce between 1 and 10),
  rating_value smallint not null check (rating_value between 1 and 10),
  overall numeric(4,2) generated always as
    (rating_meat * 0.35 + rating_bread * 0.20 + rating_sauce * 0.25 + rating_value * 0.20) stored,
  body text not null check (char_length(body) between 30 and 2000),
  format kebab_format not null,
  price_paid numeric(5,2) check (price_paid between 1 and 50),
  portion portion_size,
  meat_cut_fresh boolean,                              -- tagliata al momento dallo spiedo?
  visited_on date not null check (visited_on <= current_date),
  verification verification_status not null default 'none',
  is_hidden boolean not null default false,            -- nascosta da admin
  upvotes integer not null default 0,
  downvotes integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (place_id, user_id)
);

-- VOTI SULLE RECENSIONI
create table review_votes (
  review_id uuid references reviews on delete cascade,
  user_id uuid references profiles on delete cascade,
  value smallint not null check (value in (-1, 1)),
  created_at timestamptz not null default now(),
  primary key (review_id, user_id)
);
-- vietato votare la propria recensione: controllo in policy RLS o trigger

-- RICHIESTE DI VERIFICA
create table verifications (
  id uuid primary key default gen_random_uuid(),
  review_id uuid unique not null references reviews on delete cascade,
  photo_path text,                                     -- bucket privato "verifications"; null dopo la pulizia
  submitted_at timestamptz not null default now(),
  decided_by uuid references profiles,
  decided_at timestamptz,
  decision verification_status not null default 'pending',
  reject_reason text
);

-- INGREDIENTI
create table ingredients (
  id serial primary key,
  slug text unique not null,
  name text not null,
  category ingredient_category not null,
  emoji text,
  is_active boolean not null default true
);

create table review_ingredients (
  review_id uuid references reviews on delete cascade,
  ingredient_id integer references ingredients on delete cascade,
  primary key (review_id, ingredient_id)
);

-- FOTO PUBBLICHE DEL KEBAB (opzionali, max 3 per recensione)
create table review_photos (
  id uuid primary key default gen_random_uuid(),
  review_id uuid not null references reviews on delete cascade,
  path text not null,                                  -- bucket pubblico "review-photos"
  created_at timestamptz not null default now()
);

-- SEGNALAZIONI
create table reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references profiles on delete cascade,
  review_id uuid references reviews on delete cascade,
  place_id uuid references places on delete cascade,
  reason text not null check (char_length(reason) between 5 and 500),
  status report_status not null default 'open',
  created_at timestamptz not null default now(),
  check ((review_id is null) <> (place_id is null))
);

-- STORICO AZIONI ADMIN (chi ha fatto cosa)
create table admin_log (
  id bigserial primary key,
  admin_id uuid not null references profiles,
  action text not null,
  target_type text not null,
  target_id text not null,
  note text,
  created_at timestamptz not null default now()
);
```

### Trigger e funzioni DB necessari
- `handle_new_user()` — crea `profiles` alla registrazione (username generato, modificabile dopo).
- `is_admin()` — `security definer`, usata nelle policy.
- `on review_votes insert/update/delete` → aggiorna `reviews.upvotes/downvotes` e poi il trust dell'autore.
- `on reviews insert/update/delete` e `on verifications update` → `recompute_place_score(place_id)` e `recompute_trust(user_id)`.
- `recompute_place_score(uuid)` e `recompute_trust(uuid)` — vedi §5.
- Job notturno (pg_cron o Vercel Cron) che: ricalcola tutti i punteggi (per il decadimento nel tempo),
  cancella le foto di verifica decise da più di 30 giorni e mette `photo_path = null`.
- Vista `ingredient_ranking` (ultimi 90 giorni): ingrediente, categoria, numero di recensioni che lo includono,
  percentuale, voto medio delle recensioni che lo includono.

### RLS (riassunto)
| Tabella | Lettura | Scrittura |
|---|---|---|
| profiles | tutti (colonne pubbliche) | proprio profilo, solo `username`/`avatar_url`; `role`, `is_inspector`, `trust_points` solo da admin/trigger |
| places | `published`/`closed` a tutti; `pending` al creatore e admin | insert utenti (sempre `pending`); update solo admin |
| reviews | non nascoste a tutti; nascoste solo autore e admin | autore insert/update/delete propria; colonne `verification`, `is_hidden`, `upvotes`, `downvotes` solo da trigger/admin |
| review_votes | tutti | utente solo voti propri, mai sulla propria recensione |
| verifications | autore della recensione e admin | insert autore; update solo admin |
| reports | admin e chi l'ha creata | insert utenti; update admin |
| admin_log | admin | solo funzioni server |

Storage:
- `verifications` **privato**: upload solo nella cartella `{user_id}/`, lettura solo admin (URL firmati brevi).
- `review-photos` pubblico in lettura, upload solo nella propria cartella, max 5 MB, solo jpeg/png/webp.

---

## 4. Livelli utente (trust)

Punti calcolati dal DB, mai dal client:

| Evento | Punti |
|---|---|
| Recensione pubblicata | +5 |
| Recensione verificata approvata | +15 |
| Voto utile netto ricevuto (upvote − downvote), per recensione, max +10 a recensione | +1 |
| Verifica rifiutata | −10 |
| Recensione nascosta da admin | −30 |

| Livello | Condizione | Moltiplicatore nel ranking |
|---|---|---|
| Novizio del Cartoccio | < 15 punti oppure account < 7 giorni | 0.7 |
| Assaggiatore di Quartiere | ≥ 15 punti e almeno 1 recensione verificata | 1.0 |
| Sommelier dello Spiedo | ≥ 80 punti, ≥ 10 recensioni, ≥ 3 verificate, rapporto upvote ≥ 70% | 1.2 |
| Ispettore Supremo | assegnato a mano dall'admin (`is_inspector`) | 1.4 |

Il livello si mostra come badge accanto al nome. Punti negativi → minimo moltiplicatore 0.5.

---

## 5. Formula del ranking

Per ogni recensione non nascosta:

```
peso_i = base_i × trust_i × tempo_i
  base_i  = 2.5 se verificata, altrimenti 1
  trust_i = moltiplicatore del livello dell'autore (§4)
  tempo_i = 0.5 ^ (mesi_dalla_visita / 12)       -- una recensione di un anno fa conta metà
```

Punteggio del locale (media bayesiana, così un locale con una sola recensione da 10 non finisce primo):

```
score = (C × m + Σ peso_i × overall_i) / (C + Σ peso_i)
  m = media globale di overall su tutte le recensioni visibili
  C = 4
```

- Stessa formula per ogni sotto-criterio (carne, pane, salse, prezzo/quantità).
- Un locale entra nella classifica principale solo con **≥ 3 recensioni**; sotto mostra "In prova".
- In classifica ordinamento per `score`, a parità `verified_count`, poi `review_count`.
- Le funzioni TS (`src/lib/scoring.ts`) e SQL devono dare lo stesso risultato: scrivi un test che lo verifica
  sugli stessi dati di esempio.

Colori dei pin e dei badge per fascia di `score`:
≥ 8.5 oro `#F5B700` · 7–8.49 arancio `#FF5A1F` · 5.5–6.99 panna `#F5F2EB` · < 5.5 grigio `#6B665E` · In prova: contorno tratteggiato.

---

## 6. Anti-abuso
- Una recensione per utente per locale (modificabile; la modifica aggiorna `updated_at`, la verifica torna `none` se cambiano i voti).
- Massimo 5 recensioni e 100 voti al giorno per utente (controllo nella Server Action + vincolo DB).
- Non si vota la propria recensione.
- Gli account nuovi (< 7 giorni) pesano poco (livello Novizio).
- Testo minimo 30 caratteri: niente "buono 10/10".
- Bottone "Segnala" su ogni recensione e locale.
- Verifica: istruzioni chiare all'utente di coprire numeri di carta e dati personali sullo scontrino.
  Data dello scontrino deve essere vicina a `visited_on`; l'admin controlla nome del locale e data.

---

## 7. Pagine

| Percorso | Contenuto |
|---|---|
| `/` | Hero breve + Top 10 Roma + filtri rapidi (Notturno, Aperto ora, quartiere) + anteprima mappa + Kebab del giorno |
| `/classifica` | Classifica completa; tab: Generale / Carne / Pane / Salse / Prezzo; filtri: quartiere, formato, fascia prezzo, aperto ora, notturno (aperto dopo l'1:00); vista lista + mappa affiancate su desktop, a schede su mobile |
| `/mappa` | Mappa a tutto schermo, cluster, filtri, card del locale al tap, pulsante "Portami lì" (link Google Maps / Apple Maps con coordinate) |
| `/kebabbari/[slug]` | Nome, indirizzo, orari, stato aperto/chiuso, punteggio grande + 4 barre per criterio, prezzo medio, distribuzione porzioni, % "carne tagliata al momento", ingredienti più scelti lì, mini-mappa, recensioni (ordina per: Più utili / Recenti / Solo verificate) |
| `/kebabbari/[slug]/recensisci` | Form: 4 slider 1–10, formato, prezzo pagato, porzione, carne tagliata al momento sì/no, ingredienti (chip a categorie), data visita, testo, foto opzionali, checkbox "Voglio farla verificare" → upload scontrino |
| `/proponi` | Proponi un nuovo locale (nome, indirizzo, punto sulla mappa, quartiere) |
| `/roulette` | Kebab Roulette + Kebab del giorno + classifica ingredienti |
| `/utenti/[username]` | Profilo pubblico minimo: livello, numero recensioni, ultime recensioni |
| `/account` | Modifica username/avatar, cancella account (cancella anche recensioni e foto) |
| `/admin` | Tab: Verifiche in coda, Locali proposti, Segnalazioni, Utenti (ruoli, ispettore), Log |
| `/privacy`, `/regole` | Privacy policy, regole della community, come funziona il ranking (spiegato in modo semplice: è un punto di fiducia) |

SEO: metadata e Open Graph per ogni scheda locale (immagine OG generata con punteggio), sitemap, dati strutturati `Restaurant` + `AggregateRating`.

---

## 8. Dati iniziali

- **Locali**: script `scripts/import-osm.ts` che interroga Overpass API per Roma
  (`amenity=fast_food` o `restaurant` con `cuisine~kebab|turkish|doner`, area del Comune di Roma),
  inserisce con `status = 'pending'`, `osm_id`, `opening_hours` se presente. L'admin pubblica dal pannello.
  Rispetta la licenza ODbL: attribuzione "© OpenStreetMap contributors" nel footer.
- **Quartieri** (lista fissa in `src/lib/neighborhoods.ts`): Centro Storico, Trastevere, Testaccio, Esquilino/Termini,
  San Lorenzo, Pigneto, Torpignattara, Centocelle, Tuscolano, Appio, San Giovanni, Prati, Monteverde, Ostiense/Garbatella,
  EUR, Nomentano, Trieste/Salario, Montesacro, Tiburtino, Flaminio, Balduina/Monte Mario, Primavalle, Ostia, Altro.
- **Ingredienti** (seed): base: panino, piadina, pita, piatto, box patatine · carne: pollo, vitello, misto, falafel ·
  verdura: insalata, pomodoro, cipolla, cipolla rossa, cavolo rosso, peperoncino, sottaceti, mais ·
  salsa: yogurt, piccante, aglio, tahina, harissa, maionese, ketchup, salsa rosa ·
  extra: patatine dentro, formaggio, feta, doppia carne.
- **Dati demo** (`supabase/seed.sql`, solo sviluppo): 15 locali finti con coordinate reali di Roma, 5 utenti, 60 recensioni,
  così classifica e mappa si vedono subito.

"Aperto ora" e "Notturno": calcolati con la libreria `opening_hours` (npm) sul campo OSM, fuso orario `Europe/Rome`.
Se l'orario manca, il locale non compare in questi filtri e la scheda mostra "Orari non disponibili".

---

## 9. Kebab Roulette

- Slot machine con 5 rulli: Base, Carne, Verdure (estrae 2–3), Salsa (estrae 1–2), Extra (0–1).
- Bottone "Gira!"; i rulli si fermano uno dopo l'altro (sfasati di 150 ms) con blur in movimento e piccolo rimbalzo finale.
- Lucchetto su ogni rullo per tenerlo fisso al giro successivo.
- "Copia ordine": testo pronto da mostrare al bancone, es. *"Piadina, pollo, insalata e cipolla, salsa yogurt e piccante, con patatine dentro"*.
- **Kebab del giorno**: stessa estrazione per tutti, generata da un seed = data di oggi a Roma (`YYYY-MM-DD`)
  con un generatore pseudo-casuale deterministico. Niente tabella nel DB. Mostra anche "il kebabbaro del giorno":
  un locale con score ≥ 7, scelto con lo stesso seed.
- **Classifica ingredienti** dalla vista `ingredient_ranking`: top per categoria, % di recensioni che lo scelgono,
  e "abbinamento più votato" (ingrediente con voto medio più alto, minimo 10 recensioni).

---

## 10. Fasi di sviluppo

| Fase | Contenuto | Fatto quando |
|---|---|---|
| 0 | Setup Next.js, Tailwind, shadcn, lint, Vitest, Playwright, Supabase locale, design tokens, layout base (header, footer con attribuzioni), pagina vuota con i font | `npm run dev` mostra il layout con i colori giusti; lint/test passano |
| 1 | Migrazioni complete, RLS, trigger, storage bucket, seed ingredienti + dati demo, auth (Google + magic link), creazione profilo | `supabase db reset` funziona; login/logout funzionano; test RLS base (un utente non può modificare dati altrui) |
| 2 | Locali: classifica, scheda, mappa, filtri, aperto ora/notturno, `scoring.ts` + funzione SQL con test | Classifica e mappa mostrano i dati demo ordinati correttamente |
| 3 | Recensioni (form, modifica, cancella), voti utile/non utile con UI ottimistica, livelli utente, segnala | Un utente recensisce, un altro vota, punteggio e livello cambiano |
| 4 | Verifiche (upload privato, coda admin), pannello admin completo, proponi locale, import OSM, log admin | Flusso completo: richiesta → approvazione → badge oro → punteggio aggiornato |
| 5 | Roulette, Kebab del giorno, classifica ingredienti | Stessa ricetta del giorno su due browser diversi |
| 6 | Rifinitura: animazioni, stati vuoti/caricamento/errore, accessibilità, SEO/OG, privacy, cancellazione account, job notturno, deploy Vercel | Lighthouse ≥ 90 su mobile per Performance e Accessibilità; e2e verdi |

---

## 11. Design system

Estetica: street-food notturno, insegne al neon, ma pulito ed editoriale. Solo tema scuro.

### Colori (token Tailwind)
| Token | Valore | Uso |
|---|---|---|
| `bg` | `#0F0E0D` | sfondo pagina |
| `surface` | `#1A1816` | card |
| `surface-2` | `#24211E` | hover, input |
| `border` | `#2E2A26` | bordi |
| `primary` | `#FF5A1F` | CTA, voto utile attivo, elementi "hot" |
| `gold` | `#F5B700` | **solo** recensioni verificate, #1 in classifica, Ispettore |
| `mint` | `#2EC4B6` | aperto ora, conferme, stato positivo |
| `danger` | `#E5484D` | errori, chiuso, voto non utile attivo |
| `text` | `#F5F2EB` | testo principale |
| `muted` | `#A39E93` | metadati |

Verifica il contrasto (WCAG AA): testo su `primary` va in `#0F0E0D`, non in bianco.

### Tipografia (via `next/font`)
- Titoli e numeri grandi: **Space Grotesk** 600–700, tracking leggermente stretto.
- Testo: **Inter** 400–500. Punteggi e prezzi con `font-variant-numeric: tabular-nums`.
- Scala: 12 / 14 / 16 / 20 / 28 / 40 / 64 (il 64 solo per il punteggio nella scheda).

### Componenti chiave
- `ScoreBadge` (cerchio con punteggio, colore per fascia), `CriteriaBars` (4 barre orizzontali),
  `TrustBadge` (livello utente), `VerifiedBadge` (oro), `VoteButtons`, `PlaceCard`, `ReviewCard`,
  `FilterBar` (chip), `MapView`, `SlotReel`, `EmptyState`.
- Raggio bordi: 12px card, 999px chip. Ombre quasi assenti; profondità data dai colori delle superfici.
- Il #1 in classifica ha un bordo oro sottile con un leggero bagliore; niente glow ovunque.

### Animazioni (`motion`, 150–250 ms, ease-out)
- Classifica: `layout` animation quando cambia filtro/tab (le card scivolano al nuovo posto).
- Voto: icona `scale 1 → 1.25 → 1`, colore immediato, contatore che scorre; aggiornamento ottimistico con rollback se fallisce.
- Hover su card della lista → il pin corrispondente sulla mappa pulsa (e viceversa).
- Roulette: rulli verticali con blur durante la rotazione, stop sfasati, rimbalzo finale, piccolo coriandolo solo al primo giro del giorno.
- Badge verificato: brillio singolo quando entra nello schermo.
- Caricamenti: skeleton, non spinner.
- `prefers-reduced-motion`: niente spostamenti, solo dissolvenze.

### Mobile first
La maggior parte delle visite arriverà da telefono, spesso di notte, per strada: barra di navigazione in basso
(Classifica · Mappa · Roulette · Profilo), bottoni grandi (min 44px), "Portami lì" sempre visibile nella scheda.

---

## 12. Note legali e privacy
- Footer: "© OpenStreetMap contributors", "© CARTO".
- Privacy policy (GDPR): dati raccolti, foto di verifica cancellate entro 30 giorni dalla decisione, diritto alla cancellazione.
- Regole della community: niente insulti, niente accuse non verificabili (es. igiene) senza prove, niente recensioni del proprio locale.
- Contatto per i titolari che vogliono segnalare errori o chiedere rettifiche.
- Nessun cookie di tracciamento nell'MVP (se aggiungi analytics, usane uno senza cookie, es. Plausible/Umami).
