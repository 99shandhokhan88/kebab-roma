-- Dati demo, SOLO sviluppo (SPEC §8): 5 utenti, 15 locali (14 pubblicati + 1 in attesa), 60 recensioni.
-- Valori deterministici (hashtext), così classifica e test sono riproducibili. Locali e indirizzi sono di fantasia;
-- le coordinate sono reali (quartiere indicato).

-- ---------- utenti ----------
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change_token_new, email_change
)
select
  '00000000-0000-0000-0000-000000000000', u.id, 'authenticated', 'authenticated', u.email, '', now(),
  '{"provider":"email","providers":["email"]}', '{}', u.created_at, now(), '', '', '', ''
from (values
  ('a0000000-0000-4000-8000-000000000001'::uuid, 'admin@spiedo.test',     now() - interval '400 days'),
  ('a0000000-0000-4000-8000-000000000002'::uuid, 'ispettore@spiedo.test', now() - interval '380 days'),
  ('a0000000-0000-4000-8000-000000000003'::uuid, 'mario@spiedo.test',     now() - interval '300 days'),
  ('a0000000-0000-4000-8000-000000000004'::uuid, 'giulia@spiedo.test',    now() - interval '200 days'),
  ('a0000000-0000-4000-8000-000000000005'::uuid, 'nuovo@spiedo.test',     now() - interval '2 days')
) as u(id, email, created_at);

insert into auth.identities (provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
select u.id::text, u.id,
       jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true),
       'email', now(), now(), now()
from auth.users u
where u.email like '%@spiedo.test';

-- il trigger handle_new_user ha creato i profili con username casuale: li rendiamo leggibili
update public.profiles p set
  username = v.username,
  role = v.role::public.user_role,
  is_inspector = v.inspector,
  created_at = u.created_at
from (values
  ('a0000000-0000-4000-8000-000000000001'::uuid, 'admin_spiedo',    'admin', false),
  ('a0000000-0000-4000-8000-000000000002'::uuid, 'ispettore_kebab', 'user',  true),
  ('a0000000-0000-4000-8000-000000000003'::uuid, 'mario_carnivoro', 'user',  false),
  ('a0000000-0000-4000-8000-000000000004'::uuid, 'giulia_salse',    'user',  false),
  ('a0000000-0000-4000-8000-000000000005'::uuid, 'nuovo_arrivato',  'user',  false)
) as v(id, username, role, inspector)
join auth.users u on u.id = v.id
where p.id = v.id;

-- ---------- locali ----------
-- quality = qualità "vera" del locale, usata per generare voti plausibili
create temporary table seed_places (
  n int primary key, id uuid, slug text, name text, address text, neighborhood text,
  lat double precision, lng double precision, opening_hours text, status public.place_status,
  quality numeric, review_target int
) on commit drop;

insert into seed_places values
  ( 1, 'b0000000-0000-4000-8000-000000000001', 'spiedo-d-oro',        'Spiedo d''Oro',          'Via del Pigneto 41',            'Pigneto',              41.8884, 12.5296, 'Mo-Su 11:00-03:00',                                  'published', 8.8, 5),
  ( 2, 'b0000000-0000-4000-8000-000000000002', 'kebab-er-bancone',    'Kebab Er Bancone',       'Viale di Trastevere 120',       'Trastevere',           41.8835, 12.4705, 'Mo-Su 11:00-02:00',                                  'published', 7.9, 5),
  ( 3, 'b0000000-0000-4000-8000-000000000003', 'anatolia-testaccio',  'Anatolia Testaccio',     'Via Marmorata 88',              'Testaccio',            41.8790, 12.4775, 'Mo-Sa 11:30-15:00,18:00-23:30',                      'published', 7.2, 5),
  ( 4, 'b0000000-0000-4000-8000-000000000004', 'doner-vittorio',      'Döner Vittorio',         'Piazza Vittorio Emanuele II 12','Esquilino/Termini',    41.8946, 12.5059, 'Mo-Th 11:00-24:00; Fr-Sa 11:00-04:00; Su 12:00-24:00','published', 8.3, 5),
  ( 5, 'b0000000-0000-4000-8000-000000000005', 'la-piadina-turca',    'La Piadina Turca',       'Via dei Volsci 30',             'San Lorenzo',          41.8981, 12.5148, 'Mo-Su 12:00-02:30',                                  'published', 6.4, 5),
  ( 6, 'b0000000-0000-4000-8000-000000000006', 'bosforo-torpigna',    'Bosforo Torpigna',       'Via della Marranella 55',       'Torpignattara',        41.8752, 12.5371, 'Mo-Su 10:30-23:00',                                  'published', 7.6, 5),
  ( 7, 'b0000000-0000-4000-8000-000000000007', 'kebab-centocelle',    'Kebab Centocelle 24',    'Via dei Castani 140',           'Centocelle',           41.8795, 12.5662, 'Mo-Su 00:00-24:00',                                  'published', 5.8, 5),
  ( 8, 'b0000000-0000-4000-8000-000000000008', 'il-sultano-prati',    'Il Sultano dei Prati',   'Via Cola di Rienzo 210',        'Prati',                41.9068, 12.4613, 'Mo-Sa 11:00-23:00',                                  'published', 6.9, 5),
  ( 9, 'b0000000-0000-4000-8000-000000000009', 'garbatella-grill',    'Garbatella Grill',       'Via Giacinto Pullino 22',       'Ostiense/Garbatella',  41.8619, 12.4865, 'Tu-Su 17:00-02:00',                                  'published', 7.4, 5),
  (10, 'b0000000-0000-4000-8000-000000000010', 'mezzaluna-nomentana', 'Mezzaluna Nomentana',    'Via Nomentana 310',             'Nomentano',            41.9172, 12.5190, 'Mo-Su 11:00-24:00',                                  'published', 6.1, 4),
  (11, 'b0000000-0000-4000-8000-000000000011', 'kebab-tuscolano',     'Tuscolo Kebab',          'Via Tuscolana 650',             'Tuscolano',            41.8640, 12.5470, null,                                                 'published', 4.9, 4),
  (12, 'b0000000-0000-4000-8000-000000000012', 'spiedo-san-giovanni', 'Spiedo San Giovanni',    'Via Appia Nuova 48',            'San Giovanni',         41.8849, 12.5108, 'Mo-Su 11:00-01:30',                                  'published', 7.0, 4),
  (13, 'b0000000-0000-4000-8000-000000000013', 'montesacro-doner',    'Montesacro Döner',       'Viale Adriatico 75',            'Montesacro',           41.9405, 12.5335, 'Mo-Su 12:00-23:00',                                  'published', 8.0, 2),
  (14, 'b0000000-0000-4000-8000-000000000014', 'eur-kebab-lounge',    'EUR Kebab Lounge',       'Viale Europa 100',              'EUR',                  41.8335, 12.4700, 'Mo-Fr 11:00-16:00',                                  'published', 9.0, 1),
  (15, 'b0000000-0000-4000-8000-000000000015', 'shawarma-flaminio',   'Shawarma Flaminio',      'Via Flaminia 300',              'Flaminio',             41.9230, 12.4700, 'Mo-Su 12:00-24:00',                                  'pending',   7.0, 0);

insert into public.places (id, slug, name, address, neighborhood, lat, lng, opening_hours, status, created_by, created_at)
select id, slug, name, address, neighborhood, lat, lng, opening_hours, status,
       case when n = 15 then 'a0000000-0000-4000-8000-000000000003'::uuid end,
       now() - interval '450 days'
from seed_places;

-- ---------- recensioni ----------
-- h(k) = intero deterministico 0..∞ da place + user + chiave
create function pg_temp.h(k text) returns int language sql immutable as $$ select abs(hashtext(k)) $$;
create function pg_temp.clamp10(x numeric) returns smallint language sql immutable as
  $$ select greatest(1, least(10, round(x)))::smallint $$;

create temporary table seed_reviews on commit drop as
select
  ('c' || lpad(sp.n::text, 3, '0') || '0000-0000-4000-8000-00000000000' || u.k)::uuid as id,
  sp.n, sp.id as place_id, u.id as user_id, u.k,
  sp.n || '-' || u.k as key,
  sp.quality
from seed_places sp
cross join (values
  (1, 'a0000000-0000-4000-8000-000000000001'::uuid),
  (2, 'a0000000-0000-4000-8000-000000000002'::uuid),
  (3, 'a0000000-0000-4000-8000-000000000003'::uuid),
  (4, 'a0000000-0000-4000-8000-000000000004'::uuid),
  (5, 'a0000000-0000-4000-8000-000000000005'::uuid)
) as u(k, id)
where u.k <= sp.review_target;

insert into public.reviews (
  id, place_id, user_id, rating_meat, rating_bread, rating_sauce, rating_value, body, format,
  price_paid, portion, meat_cut_fresh, visited_on, created_at, updated_at
)
select
  r.id, r.place_id, r.user_id,
  pg_temp.clamp10(r.quality + 0.4 + (pg_temp.h(r.key || 'm') % 5 - 2) * 0.6),
  pg_temp.clamp10(r.quality - 0.3 + (pg_temp.h(r.key || 'b') % 5 - 2) * 0.6),
  pg_temp.clamp10(r.quality + (pg_temp.h(r.key || 's') % 5 - 2) * 0.6),
  pg_temp.clamp10(r.quality - 0.2 + (pg_temp.h(r.key || 'v') % 5 - 2) * 0.7),
  (array[
    'Carne tagliata al momento, piadina calda e croccante. Salsa yogurt fatta bene, tornerò sicuramente.',
    'Porzione onesta per il prezzo, il pane era un po'' gommoso ma la carne aveva un bel sapore di spiedo.',
    'Ottimo dopo una serata fuori: veloce, abbondante e la salsa piccante picchia davvero. Consigliato.',
    'Buono ma niente di speciale. Verdure fresche, carne un filo secca, servizio gentile e rapido.',
    'Il miglior kebab che ho mangiato in zona: spiedo vero, tagliato davanti a te, pita fatta in casa.',
    'Prezzo un po'' alto per quello che danno. La carne era tiepida e le patatine dentro erano molli.'
  ])[1 + pg_temp.h(r.key || 'body') % 6],
  (array['panino', 'piadina', 'piatto', 'box'])[1 + pg_temp.h(r.key || 'f') % 4]::public.kebab_format,
  4.5 + (pg_temp.h(r.key || 'p') % 11) * 0.5,
  (array['leggerino', 'giusto', 'giusto', 'ti_sfama'])[1 + pg_temp.h(r.key || 'po') % 4]::public.portion_size,
  pg_temp.h(r.key || 'cut') % 3 <> 0,
  current_date - (1 + pg_temp.h(r.key || 'd') % 540),
  (current_date - (1 + pg_temp.h(r.key || 'd') % 540)) + interval '20 hours',
  (current_date - (1 + pg_temp.h(r.key || 'd') % 540)) + interval '20 hours'
from seed_reviews r;

-- ingredienti: 1 carne, 2–3 verdure, 1–2 salse, 0–1 extra
insert into public.review_ingredients (review_id, ingredient_id)
select distinct r.id, i.id
from seed_reviews r
cross join lateral (
  select slug from (values
    ((array['pollo', 'vitello', 'misto', 'falafel'])[1 + pg_temp.h(r.key || 'c') % 4]),
    ((array['insalata', 'pomodoro', 'cipolla', 'cipolla_rossa', 'cavolo_rosso', 'peperoncino', 'sottaceti', 'mais'])[1 + pg_temp.h(r.key || 'v1') % 8]),
    ((array['insalata', 'pomodoro', 'cipolla', 'cipolla_rossa', 'cavolo_rosso', 'peperoncino', 'sottaceti', 'mais'])[1 + pg_temp.h(r.key || 'v2') % 8]),
    (case when pg_temp.h(r.key || 'v3?') % 2 = 0 then
      (array['insalata', 'pomodoro', 'cipolla', 'cipolla_rossa', 'cavolo_rosso', 'peperoncino', 'sottaceti', 'mais'])[1 + pg_temp.h(r.key || 'v3') % 8] end),
    ((array['yogurt', 'piccante', 'aglio', 'tahina', 'harissa', 'maionese', 'ketchup', 'salsa_rosa'])[1 + pg_temp.h(r.key || 's1') % 8]),
    (case when pg_temp.h(r.key || 's2?') % 2 = 0 then
      (array['yogurt', 'piccante', 'aglio', 'tahina', 'harissa', 'maionese', 'ketchup', 'salsa_rosa'])[1 + pg_temp.h(r.key || 's2') % 8] end),
    (case when pg_temp.h(r.key || 'e?') % 3 = 0 then
      (array['patatine_dentro', 'formaggio', 'feta', 'doppia_carne'])[1 + pg_temp.h(r.key || 'e') % 4] end)
  ) as picks(slug)
  where slug is not null
) p
join public.ingredients i on i.slug = p.slug;

-- voti: ognuno vota circa 2/3 delle recensioni altrui, per lo più "utile"
insert into public.review_votes (review_id, user_id, value, created_at)
select r.id, v.id,
       case when pg_temp.h(r.key || 'vote' || v.k) % 5 = 0 then -1 else 1 end,
       now() - interval '3 days'
from seed_reviews r
cross join (values
  (1, 'a0000000-0000-4000-8000-000000000001'::uuid),
  (2, 'a0000000-0000-4000-8000-000000000002'::uuid),
  (3, 'a0000000-0000-4000-8000-000000000003'::uuid),
  (4, 'a0000000-0000-4000-8000-000000000004'::uuid),
  (5, 'a0000000-0000-4000-8000-000000000005'::uuid)
) as v(k, id)
where v.id <> r.user_id
  and pg_temp.h(r.key || 'voter' || v.k) % 3 <> 0;

-- verifiche approvate (storico già deciso, foto già cancellata)
insert into public.verifications (review_id, photo_path, submitted_at, decided_by, decided_at, decision)
select r.id, null, now() - interval '10 days', 'a0000000-0000-4000-8000-000000000001', now() - interval '9 days', 'approved'
from seed_reviews r
where pg_temp.h(r.key || 'ver') % 4 = 0
  and r.k <> 1;  -- l'admin non approva le proprie

update public.reviews r set verification = 'approved'
from public.verifications v
where v.review_id = r.id and v.decision = 'approved';

-- ricalcolo completo (trust di tutti + punteggi di tutti i locali)
select public.nightly_recompute();
