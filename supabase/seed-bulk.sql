-- Dati demo "in massa", SOLO sviluppo. Gira dopo seed.sql.
-- 40 utenti in più, 25 locali in più (anche chiusi / in attesa / rifiutati), ~500 recensioni casuali,
-- voti, verifiche (approvate, rifiutate, in coda), recensioni nascoste e controverse, segnalazioni.
-- Locali, nomi e indirizzi sono di fantasia; le coordinate cadono nei quartieri indicati.
-- Casuale ma riproducibile (setseed).

select setseed(0.4242);

-- ---------- utenti ----------
create temporary table bulk_users on commit drop as
select
  n,
  ('d0000000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid as id,
  'utente' || n || '@spiedo.test' as email,
  left((array['kebab_lover', 'spiedo_fan', 'notturno', 'carnivoro', 'salsa_piccante', 'er_pita',
               'romanista', 'laziale', 'pigneto_boy', 'trasteverina', 'fuorisede', 'studente',
               'tassista', 'rider', 'nonna_rosa', 'vegetaria', 'falafel_king', 'doner_queen',
               'affamato', 'buongustaio'])[1 + (n - 1) % 20], 15) || '_' || n as username,
  -- 1 su 8 è un account nuovissimo (Novizio per età)
  case when n % 8 = 0 then now() - interval '3 days'
       else now() - (30 + floor(random() * 700)) * interval '1 day' end as created_at,
  0.15 + random() * 0.5 as activity,          -- probabilità di aver recensito un locale
  (random() * 2 - 1) * 1.2 as bias             -- severo (−) o generoso (+)
from generate_series(1, 40) as n;

insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change_token_new, email_change
)
select '00000000-0000-0000-0000-000000000000', id, 'authenticated', 'authenticated', email, '', now(),
       '{"provider":"email","providers":["email"]}', '{}', created_at, now(), '', '', '', ''
from bulk_users;

insert into auth.identities (provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
select id::text, id, jsonb_build_object('sub', id::text, 'email', email, 'email_verified', true),
       'email', now(), now(), now()
from bulk_users;

update public.profiles p set username = b.username, created_at = b.created_at
from bulk_users b where p.id = b.id;

-- ---------- locali ----------
create temporary table bulk_places on commit drop as
with hoods(i, neighborhood, lat, lng) as (values
  ( 1, 'Centro Storico', 41.8986, 12.4769), ( 2, 'Trastevere', 41.8867, 12.4695),
  ( 3, 'Testaccio', 41.8768, 12.4757), ( 4, 'Esquilino/Termini', 41.8990, 12.5010),
  ( 5, 'San Lorenzo', 41.8975, 12.5170), ( 6, 'Pigneto', 41.8895, 12.5265),
  ( 7, 'Torpignattara', 41.8735, 12.5340), ( 8, 'Centocelle', 41.8775, 12.5600),
  ( 9, 'Tuscolano', 41.8610, 12.5500), (10, 'Appio', 41.8700, 12.5200),
  (11, 'San Giovanni', 41.8860, 12.5070), (12, 'Prati', 41.9080, 12.4620),
  (13, 'Monteverde', 41.8780, 12.4560), (14, 'Ostiense/Garbatella', 41.8650, 12.4800),
  (15, 'EUR', 41.8320, 12.4680), (16, 'Nomentano', 41.9160, 12.5200),
  (17, 'Trieste/Salario', 41.9220, 12.5050), (18, 'Montesacro', 41.9400, 12.5350),
  (19, 'Tiburtino', 41.9070, 12.5400), (20, 'Flaminio', 41.9250, 12.4700),
  (21, 'Balduina/Monte Mario', 41.9200, 12.4400), (22, 'Primavalle', 41.9250, 12.4150),
  (23, 'Ostia', 41.7350, 12.2900)
)
select
  n,
  ('b0000000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid as id,
  nm.name,
  lower(regexp_replace(translate(nm.name, 'öÖ''', 'oO '), '[^a-zA-Z0-9]+', '-', 'g')) || '-' || n as slug,
  'Via Immaginaria ' || (10 + n * 3) as address,
  h.neighborhood,
  h.lat + (random() - 0.5) * 0.008 as lat,
  h.lng + (random() - 0.5) * 0.008 as lng,
  (array['Mo-Su 11:00-03:00', 'Mo-Su 11:00-24:00', 'Mo-Sa 11:30-15:00,18:00-23:30',
         'Mo-Th 11:00-24:00; Fr-Sa 11:00-05:00; Su 12:00-24:00', 'Mo-Su 00:00-24:00',
         'Tu-Su 17:00-02:30', 'Mo-Fr 11:00-16:00', null])[1 + floor(random() * 8)::int] as opening_hours,
  case n when 38 then 'rejected' when 39 then 'closed' when 40 then 'pending'
         else 'published' end::public.place_status as status,
  -- qualità "vera": due eccellenze (fascia oro), il resto sparso
  case n when 16 then 9.4 when 17 then 9.1 when 18 then 2.0 when 25 then 2.8
         else round((4 + random() * 4.8)::numeric, 1) end as quality
from generate_series(16, 40) as n
join hoods h on h.i = 1 + (n - 16) % 23
cross join lateral (
  select (array['Kebab', 'Döner', 'Shawarma', 'Spiedo', 'Grill', 'Pita'])[1 + n % 6] || ' ' ||
         (array['del Corso', 'Bella Roma', 'Istanbul', 'Notturno', 'Express', 'da Ahmed', 'dello Stadio',
                'Imperiale', 'al Volo', 'Mezzanotte', 'Cappadocia', 'Bosforo', 'del Mercato', 'Er Rotolo',
                'de Borgata', 'Smirne', 'Antiochia', 'del Quartiere', 'Sultano', 'Stazione', 'Re Mida',
                'Sole', 'Aurora', 'Galata', 'Efeso'])[n - 15] as name
) nm;

insert into public.places (id, slug, name, address, neighborhood, lat, lng, opening_hours, status, created_by, created_at)
select id, slug, name, address, neighborhood, lat, lng, opening_hours, status,
       case when status in ('pending', 'rejected') then 'd0000000-0000-4000-8000-000000000003'::uuid end,
       now() - interval '500 days'
from bulk_places;

-- ---------- recensioni (trigger spenti durante il carico, ricalcolo completo alla fine) ----------
alter table public.reviews disable trigger user;
alter table public.review_votes disable trigger user;
alter table public.review_ingredients disable trigger user;
alter table public.verifications disable trigger user;
alter table public.reports disable trigger user;

create temporary table all_places on commit drop as
select p.id, coalesce(bp.quality, sp.quality) as quality
from public.places p
left join bulk_places bp on bp.id = p.id
left join (values
  ('b0000000-0000-4000-8000-000000000001'::uuid, 8.8), ('b0000000-0000-4000-8000-000000000002'::uuid, 7.9),
  ('b0000000-0000-4000-8000-000000000003'::uuid, 7.2), ('b0000000-0000-4000-8000-000000000004'::uuid, 8.3),
  ('b0000000-0000-4000-8000-000000000005'::uuid, 6.4), ('b0000000-0000-4000-8000-000000000006'::uuid, 7.6),
  ('b0000000-0000-4000-8000-000000000007'::uuid, 5.8), ('b0000000-0000-4000-8000-000000000008'::uuid, 6.9),
  ('b0000000-0000-4000-8000-000000000009'::uuid, 7.4), ('b0000000-0000-4000-8000-000000000010'::uuid, 6.1),
  ('b0000000-0000-4000-8000-000000000011'::uuid, 4.9), ('b0000000-0000-4000-8000-000000000012'::uuid, 7.0),
  ('b0000000-0000-4000-8000-000000000013'::uuid, 8.0), ('b0000000-0000-4000-8000-000000000014'::uuid, 9.0)
) as sp(id, quality) on sp.id = p.id
where p.status in ('published', 'closed')
  -- lascia "In prova" i locali 13–14 del seed base e il 37 di questo file
  and p.id not in ('b0000000-0000-4000-8000-000000000013', 'b0000000-0000-4000-8000-000000000014',
                   'b0000000-0000-4000-8000-000000000037');

create temporary table bulk_reviews on commit drop as
select
  gen_random_uuid() as id,
  p.id as place_id,
  u.id as user_id,
  p.quality,
  u.bias,
  current_date - (1 + floor(power(random(), 1.6) * 900))::int as visited_on
from bulk_users u
cross join all_places p
where random() < u.activity;

-- "In prova": il locale 37 ha solo 2 recensioni
insert into bulk_reviews
select gen_random_uuid(), 'b0000000-0000-4000-8000-000000000037', u.id, 7.5, 0, current_date - 20
from bulk_users u where u.n in (1, 2);

create function pg_temp.r10(x double precision) returns smallint language sql as
  $$ select greatest(1, least(10, round(x)))::smallint $$;

insert into public.reviews (
  id, place_id, user_id, rating_meat, rating_bread, rating_sauce, rating_value, body, format,
  price_paid, portion, meat_cut_fresh, visited_on, created_at, updated_at
)
select
  r.id, r.place_id, r.user_id,
  pg_temp.r10(r.quality + r.bias + 0.3 + (random() + random() + random() - 1.5) * 1.6),
  pg_temp.r10(r.quality + r.bias - 0.4 + (random() + random() + random() - 1.5) * 1.6),
  pg_temp.r10(r.quality + r.bias + (random() + random() + random() - 1.5) * 1.6),
  pg_temp.r10(r.quality + r.bias - 0.2 + (random() + random() + random() - 1.5) * 1.8),
  (array[
    'Carne tagliata al momento, piadina calda e croccante. Salsa yogurt fatta bene, tornerò sicuramente.',
    'Porzione onesta per il prezzo, il pane era un po'' gommoso ma la carne aveva un bel sapore di spiedo.',
    'Ottimo dopo una serata fuori: veloce, abbondante e la salsa piccante picchia davvero. Consigliato.',
    'Buono ma niente di speciale. Verdure fresche, carne un filo secca, servizio gentile e rapido.',
    'Il miglior kebab che ho mangiato in zona: spiedo vero, tagliato davanti a te, pita fatta in casa.',
    'Prezzo un po'' alto per quello che danno. La carne era tiepida e le patatine dentro erano molli.',
    'Alle tre di notte era l''unico aperto e mi ha salvato. Onesto, caldo, porzione da camionista.',
    'Piadina sottile e bruciacchiata al punto giusto, ma la salsa aglio era decisamente troppo forte.',
    'Falafel croccanti fuori e morbidi dentro, tahina buonissima. Opzione veg finalmente fatta bene.',
    'Carne chiaramente non dallo spiedo, sembrava riscaldata. Peccato perché il pane era buono.',
    'Box patatine enorme, carne saporita, ketchup e maionese a volontà. Da dividere in due.',
    'Locale pulito, personale simpatico, kebab nella media. Ci torno se sono in zona, non apposta.',
    'Mi aspettavo di più dopo tutte le recensioni: niente di male, ma nemmeno da mettere in classifica.',
    'Harissa fatta in casa spettacolare, carne di vitello tenerissima. Uno dei migliori di Roma.',
    'Attesa lunghissima il sabato sera, ma il kebab vale la fila. Prendete la salsa rosa, fidatevi.'
  ])[1 + floor(random() * 15)::int],
  (array['panino', 'piadina', 'piatto', 'box'])[1 + floor(random() * 4)::int]::public.kebab_format,
  round((4 + random() * 7 + greatest(0, r.quality - 7) * 0.5)::numeric * 2) / 2,
  (array['leggerino', 'giusto', 'giusto', 'ti_sfama', null])[1 + floor(random() * 5)::int]::public.portion_size,
  case when random() < 0.15 then null else random() < r.quality / 11 end,
  r.visited_on,
  r.visited_on + (8 + floor(random() * 14)) * interval '1 hour',
  r.visited_on + (8 + floor(random() * 14)) * interval '1 hour'
from bulk_reviews r;

-- ingredienti: 1 carne, 2–3 verdure, 1–2 salse, 0–1 extra
insert into public.review_ingredients (review_id, ingredient_id)
select distinct r.id, i.id
from bulk_reviews r
cross join lateral (
  select unnest(array[
    (array['pollo', 'pollo', 'vitello', 'misto', 'misto', 'falafel'])[1 + floor(random() * 6)::int],
    (array['insalata', 'pomodoro', 'cipolla', 'cipolla_rossa', 'cavolo_rosso', 'peperoncino', 'sottaceti', 'mais'])[1 + floor(random() * 8)::int],
    (array['insalata', 'pomodoro', 'cipolla', 'cipolla_rossa', 'cavolo_rosso', 'peperoncino', 'sottaceti', 'mais'])[1 + floor(random() * 8)::int],
    case when random() < 0.5 then (array['insalata', 'pomodoro', 'cipolla', 'cavolo_rosso', 'mais'])[1 + floor(random() * 5)::int] end,
    (array['yogurt', 'yogurt', 'piccante', 'aglio', 'tahina', 'harissa', 'maionese', 'ketchup', 'salsa_rosa'])[1 + floor(random() * 9)::int],
    case when random() < 0.5 then (array['yogurt', 'piccante', 'aglio', 'salsa_rosa', 'harissa'])[1 + floor(random() * 5)::int] end,
    case when random() < 0.35 then (array['patatine_dentro', 'patatine_dentro', 'formaggio', 'feta', 'doppia_carne'])[1 + floor(random() * 5)::int] end
  ]) as slug
  where r.id is not null  -- rende la subquery correlata: estrazione diversa per ogni recensione
) p
join public.ingredients i on i.slug = p.slug
where p.slug is not null;

-- un po' di "verità" negli ingredienti, così la classifica per gradimento (lift) mostra qualcosa
update public.reviews r set rating_sauce = least(10, rating_sauce + 1)
where r.id in (select ri.review_id from public.review_ingredients ri join public.ingredients i on i.id = ri.ingredient_id
               where i.slug in ('tahina', 'harissa'))
  and r.id in (select id from bulk_reviews);
update public.reviews r set rating_sauce = greatest(1, rating_sauce - 1)
where r.id in (select ri.review_id from public.review_ingredients ri join public.ingredients i on i.id = ri.ingredient_id
               where i.slug = 'ketchup')
  and r.id in (select id from bulk_reviews);

-- ---------- voti ----------
-- il 5% delle recensioni è "controverso": tanti voti, metà e metà
create temporary table controversial on commit drop as
select id from bulk_reviews where random() < 0.05;

create temporary table voters on commit drop as
select id from public.profiles;

insert into public.review_votes (review_id, user_id, value, created_at)
select r.id, v.id,
  case
    when c.id is not null then case when random() < 0.5 then 1 else -1 end
    -- recensioni in linea con la qualità del locale piacciono di più
    when abs(rv.overall - r.quality) < 1.5 then case when random() < 0.85 then 1 else -1 end
    else case when random() < 0.45 then 1 else -1 end
  end,
  now() - (1 + floor(random() * 60)) * interval '1 day'
from bulk_reviews r
join public.reviews rv on rv.id = r.id
left join controversial c on c.id = r.id
cross join voters v
where v.id <> r.user_id
  and random() < case when c.id is not null then 0.5 else 0.12 end;

-- ---------- verifiche ----------
create temporary table verif_plan on commit drop as
select r.id as review_id, r.user_id,
       case when x < 0.20 then 'approved' when x < 0.24 then 'rejected' when x < 0.27 then 'pending' end as decision
from bulk_reviews r cross join lateral (select random() as x where r.id is not null) rnd
where x < 0.27;

insert into public.verifications (review_id, photo_path, submitted_at, decided_by, decided_at, decision, reject_reason)
select review_id,
       -- in coda: percorso fittizio (il file non esiste, l'anteprima admin mostrerà "foto mancante")
       case when decision = 'pending' then user_id::text || '/' || review_id::text || '/scontrino.webp' end,
       now() - interval '5 days',
       case when decision <> 'pending' then 'a0000000-0000-4000-8000-000000000001'::uuid end,
       case when decision <> 'pending' then now() - interval '4 days' end,
       decision::public.verification_status,
       case when decision = 'rejected'
            then (array['Scontrino illeggibile', 'Data dello scontrino lontana dalla visita',
                        'Il nome del locale non corrisponde'])[1 + floor(random() * 3)::int] end
from verif_plan;

update public.reviews r set verification = v.decision::public.verification_status
from verif_plan v where v.review_id = r.id;

update public.profiles p set rejected_verifications = rejected_verifications + x.n
from (select user_id, count(*) as n from verif_plan where decision = 'rejected' group by user_id) x
where p.id = x.user_id;

insert into public.admin_log (admin_id, action, target_type, target_id, note, created_at)
select 'a0000000-0000-4000-8000-000000000001', 'verification_' || v.decision, 'verification', v.id::text,
       v.reject_reason, v.decided_at
from public.verifications v
where v.decision in ('approved', 'rejected') and v.review_id in (select id from bulk_reviews);

-- ---------- recensioni nascoste (−30 all'autore) ----------
create temporary table hidden_plan on commit drop as
select id, user_id from bulk_reviews where random() < 0.02;

update public.reviews set is_hidden = true where id in (select id from hidden_plan);
update public.profiles p set hidden_reviews = hidden_reviews + x.n
from (select user_id, count(*) as n from hidden_plan group by user_id) x
where p.id = x.user_id;
insert into public.admin_log (admin_id, action, target_type, target_id, note, created_at)
select 'a0000000-0000-4000-8000-000000000001', 'review_hide', 'review', id::text, 'Insulti / accuse senza prove', now() - interval '2 days'
from hidden_plan;

-- ---------- segnalazioni ----------
insert into public.reports (reporter_id, review_id, reason, status, created_at)
select distinct on (r.id)
  v.id, r.id,
  (array['Linguaggio offensivo', 'Sembra una recensione del proprietario', 'Accuse sull''igiene senza prove',
         'Testo copiato da un''altra recensione', 'Spam / pubblicità'])[1 + floor(random() * 5)::int],
  case when random() < 0.7 then 'open' else 'resolved' end::public.report_status,
  now() - (1 + floor(random() * 20)) * interval '1 day'
from (select id, user_id from bulk_reviews where random() < 0.04) r
cross join lateral (select id from voters where id <> r.user_id order by random() limit 1) v;

insert into public.reports (reporter_id, place_id, reason, created_at)
select 'd0000000-0000-4000-8000-000000000005', id, 'Orari sbagliati: di domenica è chiuso', now() - interval '3 days'
from public.places where status = 'published' order by random() limit 3;

-- ---------- riaccende i trigger e ricalcola tutto ----------
alter table public.reviews enable trigger user;
alter table public.review_votes enable trigger user;
alter table public.review_ingredients enable trigger user;
alter table public.verifications enable trigger user;
alter table public.reports enable trigger user;

update public.reviews r set
  upvotes = coalesce(v.up, 0),
  downvotes = coalesce(v.down, 0)
from (select review_id,
             count(*) filter (where value = 1) as up,
             count(*) filter (where value = -1) as down
      from public.review_votes group by review_id) v
where v.review_id = r.id;

select public.nightly_recompute();
