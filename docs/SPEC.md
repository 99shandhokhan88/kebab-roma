# Spiedo Romano — Specifica di prodotto e tecnica (v1.1)

> v1.1 (2026-12-10): decisioni di allineamento approvate prima della fase 1 — vedi §13.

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
  trust_points integer not null default 0,           -- calcolato dal DB, vedi §4
  review_count integer not null default 0,           -- recensioni visibili
  verified_review_count integer not null default 0,
  upvotes_received integer not null default 0,       -- su recensioni visibili
  downvotes_received integer not null default 0,
  rejected_verifications integer not null default 0, -- penalità permanenti: solo funzioni admin,
  hidden_reviews integer not null default 0,         -- non scendono se l'utente cancella/modifica
  created_at timestamptz not null default now()
);
-- username di default casuale (es. "spiedo_4821"), mai derivato dall'email.
-- Colonne scrivibili dall'utente: solo username, avatar_url (GRANT UPDATE per colonna).

-- LOCALI
create table places (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  name text not null,
  address text not null,
  neighborhood text not null,                         -- da lista fissa, vedi §8 (check in DB = neighborhoods.ts)
  lat double precision not null,
  lng double precision not null,
  opening_hours text,                                 -- formato OSM, es. "Mo-Su 11:00-03:00"
  phone text,
  status place_status not null default 'pending',
  osm_id bigint unique,
  created_by uuid references profiles on delete set null,
  -- cache aggiornata da trigger
  score numeric(4,2),                                 -- 0–10, calcolato sempre (null solo con 0 recensioni)
  score_meat numeric(4,2),
  score_bread numeric(4,2),
  score_sauce numeric(4,2),
  score_value numeric(4,2),
  review_count integer not null default 0,
  is_ranked boolean generated always as (review_count >= 3) stored,  -- false = "In prova"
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
  -- ordinamenti (§7), generati: mai calcolati dal client
  wilson_score double precision generated always as (...) stored,   -- limite inferiore di Wilson 95% di up/(up+down)
  controversy double precision generated always as (...) stored,    -- (up+down) ^ (min(up,down)/max(up,down)), 0 se uno dei due è 0
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (place_id, user_id)
);
-- Si recensiscono solo locali 'published'. Le recensioni dei locali 'closed' restano visibili.
-- Colonne scrivibili dall'autore: voti, body, format, price_paid, portion, meat_cut_fresh, visited_on.

-- VOTI SULLE RECENSIONI
create table review_votes (
  review_id uuid references reviews on delete cascade,
  user_id uuid references profiles on delete cascade,
  value smallint not null check (value in (-1, 1)),
  created_at timestamptz not null default now(),
  primary key (review_id, user_id)
);
-- vietato votare la propria recensione e le recensioni nascoste: policy RLS

-- RICHIESTE DI VERIFICA (storico: una recensione può averne più d'una nel tempo)
create table verifications (
  id uuid primary key default gen_random_uuid(),
  review_id uuid not null references reviews on delete cascade,
  photo_path text,                                     -- bucket privato "verifications"; null dopo la pulizia
  submitted_at timestamptz not null default now(),
  decided_by uuid references profiles,
  decided_at timestamptz,
  decision verification_status not null default 'pending',
  reject_reason text
);
create unique index on verifications (review_id) where decision = 'pending';  -- una sola richiesta aperta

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
  check ((review_id is null) <> (place_id is null)),
  unique (reporter_id, review_id),
  unique (reporter_id, place_id)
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
- `handle_new_user()` — crea `profiles` alla registrazione (username casuale, modificabile dopo).
- `is_admin()` — `security definer`, usata nelle policy.
- `on review_votes insert/update/delete` → aggiorna `reviews.upvotes/downvotes` e poi il trust dell'autore.
- `on reviews insert/update/delete` e `on verifications update` → `recompute_place_score(place_id)` e `recompute_trust(user_id)`.
- `recompute_place_score(p_place uuid, p_now timestamptz default now())` — vedi §5. `p_now` rende il calcolo
  deterministico per il test di parità con `src/lib/scoring.ts`.
- `recompute_trust(p_user uuid)` — ricalcola i punti **da zero** (idempotente, vedi §4). Se il **livello** dell'autore
  cambia, ricalcola anche i locali che ha recensito (cambia il peso delle sue recensioni).
- `trust_level(profile, p_now)` — livello e moltiplicatore calcolati al momento (dipendono dall'età dell'account).
- Vista `place_scoring_inputs` — per ogni recensione visibile: voti, peso e sue componenti. Usata dalla funzione SQL e dal test.
- Limiti giornalieri (§6): trigger `BEFORE INSERT` che contano le righe del giorno (Europe/Rome) e sollevano errore.
- Azioni admin = funzioni `security definer` (`admin_decide_verification`, `admin_hide_review`, `admin_set_role`,
  `admin_set_inspector`, `admin_set_place_status`, `admin_resolve_report`…): controllano `is_admin()` e scrivono
  `admin_log` **nella stessa transazione**. Le Server Actions le chiamano con la sessione dell'utente (niente `service_role`).
- `delete_my_account()` — `security definer`, cancella l'utente corrente da `auth.users` (cascade sui dati).
- Job notturno (`pg_cron`): ricalcola tutti i punteggi (decadimento nel tempo, variazioni di `m`).
- Pulizia foto di verifica: **Supabase Edge Function** `cleanup-verifications` invocata da `pg_cron` (via `pg_net`), che
  cancella i file dallo Storage e mette `photo_path = null`: foto **approvate subito dopo la decisione**, foto
  **rifiutate dopo 30 giorni** (tempo per un ricorso). La `service_role` resta dentro Supabase, mai in Next.js.
- Vista `ingredient_ranking` (§9) e funzione `place_top_ingredients(place_id)`.
- Vista `top_reviewers` (§7): utenti con ≥ 3 recensioni visibili, solo dati pubblici.

### RLS (riassunto)
| Tabella | Lettura | Scrittura |
|---|---|---|
| profiles | tutti (colonne pubbliche) | proprio profilo, solo `username`/`avatar_url`; `role`, `is_inspector`, `trust_points` solo da admin/trigger |
| places | `published`/`closed` a tutti; `pending` al creatore e admin | insert utenti (sempre `pending`); update solo admin |
| reviews | non nascoste a tutti; nascoste solo autore e admin | autore insert/update/delete propria; colonne `verification`, `is_hidden`, `upvotes`, `downvotes` solo da trigger/admin |
| review_votes | tutti | utente solo voti propri, mai sulla propria recensione |
| verifications | autore della recensione e admin | insert autore; update solo admin |
| reports | admin e chi l'ha creata | insert utenti; update admin |
| admin_log | admin | solo funzioni `security definer` |
| ingredients | tutti | solo admin |
| review_ingredients, review_photos | come la recensione | autore della recensione |

Le restrizioni per colonna (es. `role`, `trust_points`, `verification`, `is_hidden`, `upvotes`) non si fanno con le RLS,
che sono per riga: `REVOKE UPDATE` sulla tabella + `GRANT UPDATE (colonne ammesse)` al ruolo `authenticated`.

Storage:
- `verifications` **privato**: upload solo in `{user_id}/{review_id}/{uuid}.webp`, lettura **solo admin** (neanche
  l'autore la rilegge) tramite URL firmato di 60 s generato con la sessione dell'admin. Max 5 MB, jpeg/png/webp.
- `review-photos` pubblico in lettura, upload solo nella propria cartella, max 5 MB, solo jpeg/png/webp.
- Tutte le foto sono ricodificate nel browser prima dell'upload (canvas → webp, max 1600 px): spariscono EXIF e GPS.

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

Formula (ricalcolata da zero a ogni evento, mai incrementale):

```
trust_points = 5 × recensioni_visibili
             + 15 × recensioni_verificate_approvate (visibili)
             + Σ clamp(upvotes − downvotes, 0, 10)   per ogni recensione visibile
             − 10 × rejected_verifications            (contatore permanente)
             − 30 × hidden_reviews                    (contatore permanente)
```

I contatori di penalità li incrementano solo le funzioni admin e non scendono se l'utente cancella o modifica la
recensione (altrimenti basterebbe cancellarla per togliersi il −30). Scendono solo se l'admin annulla la sua decisione.

| Livello | Condizione | Moltiplicatore nel ranking |
|---|---|---|
| Novizio del Cartoccio | < 15 punti oppure account < 7 giorni | 0.7 |
| Assaggiatore di Quartiere | ≥ 15 punti e almeno 1 recensione verificata | 1.0 |
| Sommelier dello Spiedo | ≥ 80 punti, ≥ 10 recensioni, ≥ 3 verificate, ≥ 20 voti ricevuti e rapporto upvote ≥ 70% | 1.2 |
| Ispettore Supremo | assegnato a mano dall'admin (`is_inspector`) | 1.4 |

Ordine di valutazione (vince la prima che vale):
1. `is_inspector` → Ispettore Supremo (1.4)
2. punti < 0 → Novizio con moltiplicatore 0.5
3. account < 7 giorni oppure punti < 15 → Novizio (0.7)
4. condizioni Sommelier → 1.2
5. condizioni Assaggiatore → 1.0
6. altrimenti (es. ≥ 15 punti ma nessuna verificata) → Novizio (0.7)

Rapporto upvote = `upvotes_received / (upvotes_received + downvotes_received)` sulle recensioni visibili.
Il livello si calcola al momento (`trust_level()` in SQL, `trustLevel()` in `scoring.ts`), perché la soglia dei 7 giorni
scade senza eventi. Si mostra come badge accanto al nome.

---

## 5. Formula del ranking

Per ogni recensione non nascosta:

```
peso_i = base_i × trust_i × tempo_i
  base_i  = 2.5 se verification = 'approved', altrimenti 1
  trust_i = moltiplicatore del livello dell'autore (§4), calcolato a p_now
  tempo_i = 0.5 ^ (giorni_dalla_visita / 365.25)  -- una recensione di un anno fa conta metà
            giorni_dalla_visita = (data di p_now a Roma) − visited_on, minimo 0
```

Punteggio del locale (media bayesiana, così un locale con una sola recensione da 10 non finisce primo):

```
score_k = (C × m_k + Σ peso_i × voto_k,i) / (C + Σ peso_i)
  m_k = media globale NON pesata del criterio k su tutte le recensioni visibili
  C   = 4
```

- Stessa formula per `overall` (→ `score`) e per ogni sotto-criterio, ciascuno con la sua media globale `m_k`.
- Sotto-voti (etichette UI): **Carne** · **Pane/Piadina** · **Salse** · **Qualità-prezzo e sazietà** (`rating_value`).
  La `portion` è solo descrittiva (distribuzione nella scheda) e non entra nel punteggio.
- I voti utile/non utile **non** cambiano direttamente il punteggio del locale: agiscono solo tramite i punti e quindi
  il livello dell'autore.
- Recensioni nascoste: escluse da score, `m`, conteggi e punti.
- `score` è calcolato sempre. Un locale entra nella classifica principale solo con **≥ 3 recensioni** (`is_ranked`);
  sotto compare nella sezione separata **"In prova"** con il cerchio tratteggiato **senza numero**.
- In classifica ordinamento per `score`, a parità `verified_count`, poi `review_count`.
- Ricalcolo: il trigger ricalcola subito il locale toccato; `pg_cron` ricalcola tutti i locali ogni notte
  (decadimento nel tempo e variazioni di `m`).
- Le funzioni TS (`src/lib/scoring.ts`) e SQL devono dare lo stesso risultato: test sugli stessi dati di esempio con
  lo stesso `p_now` (tolleranza 0.005 per l'arrotondamento a `numeric(4,2)`).

Esempi (m = 6.8): 1 recensione da 10 di un Novizio, fresca → 7.28; la stessa verificata → 7.77; la stessa di un
Ispettore verificata → 8.29.

Colori dei pin e dei badge per fascia di `score`:
≥ 8.5 oro `#F5B700` · 7–8.49 arancio `#FF5A1F` · 5.5–6.99 panna `#F5F2EB` · < 5.5 grigio `#6B665E` · In prova: contorno tratteggiato.
(La fascia ≥ 8.5 è l'unico uso dell'oro oltre a quelli elencati in §11.)

---

## 6. Anti-abuso
- Una recensione per utente per locale (modificabile; la modifica aggiorna `updated_at`). Se cambiano i voti la verifica
  torna `none`: la richiesta aperta viene annullata, la foto cancellata, si perdono i +15 (le penalità restano).
  L'utente può chiedere di nuovo la verifica.
- Massimo 5 recensioni, 100 voti e 20 segnalazioni al giorno per utente (giorno di Roma; controllo nella Server Action
  per un messaggio chiaro + trigger nel DB). Cambiare o togliere un voto esistente non conta.
- Non si vota la propria recensione né una recensione nascosta. Ripremere lo stesso voto lo toglie.
- Gli account nuovi (< 7 giorni) pesano poco (livello Novizio).
- Testo minimo 30 caratteri: niente "buono 10/10".
- Bottone "Segnala" su ogni recensione e locale; una sola segnalazione per utente per contenuto.
  Nessun nascondimento automatico (rischio di segnalazioni di massa): la coda admin si ordina per numero di segnalazioni.
- Verifica: istruzioni chiare all'utente di coprire numeri di carta e dati personali sullo scontrino.
  Data dello scontrino deve essere vicina a `visited_on`; l'admin controlla nome del locale e data.

---

## 7. Pagine

| Percorso | Contenuto |
|---|---|
| `/` | Hero breve + Top 10 Roma + filtri rapidi (Notturno, Aperto ora, quartiere) + anteprima mappa + Kebab del giorno |
| `/classifica` | Selettore **Kebabbari / Recensori**. Kebabbari: tab Generale / Carne / Pane / Salse / Qualità-prezzo; filtri: quartiere, formato, fascia prezzo (< 6 €, 6–9 €, > 9 € su `avg_price`), aperto ora, notturno; sezione separata "In prova"; vista lista + mappa affiancate su desktop, a schede su mobile. Recensori (Top Recensori, vista `top_reviewers`): utenti con ≥ 3 recensioni visibili ordinati per punti, poi verificate; mostra username, livello, recensioni, verificate, % voti utili |
| `/mappa` | Mappa a tutto schermo, cluster, filtri, card del locale al tap, pulsante "Portami lì" (link Google Maps / Apple Maps con coordinate) |
| `/kebabbari/[slug]` | Nome, indirizzo, orari, stato aperto/chiuso, punteggio grande + 4 barre per criterio, prezzo medio, distribuzione porzioni, % "carne tagliata al momento", ingredienti più scelti lì, mini-mappa, recensioni (ordina per: Più utili (`wilson_score`) / Controverse (`controversy`) / Recenti / Solo verificate) |
| `/kebabbari/[slug]/recensisci` | Form: 4 slider 1–10, formato, prezzo pagato, porzione, carne tagliata al momento sì/no, ingredienti (chip a categorie; la categoria "base" non compare, si ricava dal formato), data visita, testo, foto opzionali, checkbox "Voglio farla verificare" → upload scontrino con istruzioni per coprire i dati personali |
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
- **Aperto ora**: calcolato a ogni richiesta (non si salva) sulla lista dei locali in cache.
- **Notturno**: aperto in un momento qualsiasi tra le **02:00 e le 05:00** di almeno un giorno della settimana.
Se l'orario manca, il locale non compare in questi filtri e la scheda mostra "Orari non disponibili".

---

## 9. Kebab Roulette

- Slot machine con 5 rulli: Base (1), Carne (1), Verdure (estrae 2–3), Salsa (estrae 1–2), Extra (0–1).
- Bottone "Gira!"; i rulli si fermano uno dopo l'altro (sfasati di 150 ms) con blur in movimento e piccolo rimbalzo finale.
- Lucchetto su ogni rullo: blocca **l'intero rullo** (es. carne = pollo) al giro successivo; girano solo gli altri.
- Regole di compatibilità: falafel esclude "doppia carne"; base "piatto" esclude "patatine dentro".
- "Copia ordine": testo pronto da mostrare al bancone, es. *"Piadina, pollo, insalata e cipolla, salsa yogurt e piccante, con patatine dentro"*.
  Su mobile anche "Condividi" (Web Share API).
- Logica in `src/lib/roulette.ts`, funzioni pure con test: `romeDateKey(now)`, hash cyrb53 del seed, PRNG mulberry32,
  `draw(rng, catalog, locks)`, `formatOrder(result)`.
- Catalogo = ingredienti attivi dal DB **ordinati per slug** (ordine stabile).
- **Kebab del giorno**: stessa estrazione per tutti, generata da un seed = data di oggi a Roma (`YYYY-MM-DD`)
  con un generatore pseudo-casuale deterministico. Niente tabella nel DB; la cache lato server usa la data come chiave.
  Mostra anche "il kebabbaro del giorno": un locale `is_ranked` con score ≥ 7 (ordinati per id), scelto con lo stesso seed.
  Limite accettato: se cambiano gli ingredienti attivi o i locali idonei durante la giornata, il risultato può cambiare.
- Coriandoli solo al primo giro del giorno (ricordato in `localStorage`, nessun cookie), fatti con motion/CSS.
- **Classifica ingredienti** dalla vista `ingredient_ranking` (ultimi 90 giorni, solo recensioni visibili), per ingrediente:
  `n` recensioni che lo includono, `pct` sul totale delle recensioni del periodo, `avg_overall`, e
  `lift = avg_overall − media globale` (quanto "rende più buono" il kebab).
  - **Più scelti**: top per categoria per `pct`.
  - **Più apprezzati / abbinamento più votato**: top per `lift`, minimo 10 recensioni.
  - I dati vengono dalle chip strutturate del form (`review_ingredients`), non dall'analisi del testo.
    La categoria "base" si ricava dal `format` della recensione.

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
| `gold` | `#F5B700` | **solo** recensioni verificate, #1 in classifica, Ispettore, fascia di punteggio ≥ 8.5 (§5) |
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
- Privacy policy (GDPR): dati raccolti, foto di verifica cancellate subito dopo l'approvazione ed entro 30 giorni
  dal rifiuto, metadati EXIF/GPS rimossi da tutte le foto, diritto alla cancellazione.
- Regole della community: niente insulti, niente accuse non verificabili (es. igiene) senza prove, niente recensioni del proprio locale.
- Contatto per i titolari che vogliono segnalare errori o chiedere rettifiche.
- Nessun cookie di tracciamento nell'MVP (se aggiungi analytics, usane uno senza cookie, es. Plausible/Umami).

---

## 13. Registro decisioni

| Data | Decisione |
|---|---|
| 2026-12-10 | Restrizioni per colonna con `GRANT UPDATE (colonne)`; azioni admin come funzioni `security definer` che scrivono `admin_log` nella stessa transazione (§3). |
| 2026-12-10 | `service_role` mai in Next.js: pulizia foto con Edge Function + `pg_cron`, cancellazione account con `delete_my_account()` (§3). Primo admin con `scripts/make-admin.ts`. |
| 2026-12-10 | Trust ricalcolato da zero, penalità permanenti, ordine di valutazione dei livelli, minimo 20 voti per il rapporto upvote (§4). |
| 2026-12-10 | Decadimento in giorni/365.25, `m` per criterio, `score` sempre calcolato + `is_ranked`, "In prova" senza numero in sezione separata (§5). |
| 2026-12-10 | Verifiche come storico; foto approvate cancellate subito, rifiutate dopo 30 giorni; EXIF rimossi nel browser (§3, §12). |
| 2026-12-10 | Notturno = aperto tra 02:00 e 05:00; fasce di prezzo < 6 / 6–9 / > 9 € (§7, §8). |
| 2026-12-10 | Ordinamenti Più utili (Wilson) e Controverse; Top Recensori come selettore in `/classifica` (§7). |
| 2026-12-10 | Username di default casuale; recensioni solo su locali `published` (§3). |
| 2026-12-10 | Oro anche per la fascia ≥ 8.5; nel codice il colore metadati è `text-muted-foreground` perché in shadcn `muted` è uno sfondo (§11). |
| 2026-12-10 | Roulette: lucchetto per rullo intero, regole di compatibilità, catalogo ordinato per slug; classifica ingredienti con `lift` (§9). |
| 2026-12-10 | Next.js 16: `src/proxy.ts` al posto di `middleware.ts`; Node ≥ 22.12 (richiesto da Vitest 5). |
| 2026-12-10 | Tile CARTO Dark Matter con chiave gratuita in `NEXT_PUBLIC_CARTO_BASEMAPS_KEY` (obbligatoria da settembre 2026; senza chiave le tile mostrano "API key required"). |
| 2026-12-10 | Pagine pubbliche lette con un client anon senza cookie dentro `use cache` (tag `places`, `reviewers`), da invalidare nelle scritture di fase 3–4; "Aperto ora" calcolato a ogni richiesta. |
| 2026-12-11 | Fase 3: recensione + ingredienti salvati con la funzione `save_review` (security invoker, una transazione). Foto della recensione e "Voglio farla verificare" nel form passano alla fase 4 (stesso upload delle verifiche). |
