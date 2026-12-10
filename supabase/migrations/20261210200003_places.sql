-- Locali (SPEC §3). La lista dei quartieri deve coincidere con src/lib/neighborhoods.ts (test unitario).
create table public.places (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null default '' check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 80),
  name text not null check (char_length(name) between 2 and 100),
  address text not null check (char_length(address) between 5 and 200),
  neighborhood text not null check (neighborhood in (
    'Centro Storico', 'Trastevere', 'Testaccio', 'Esquilino/Termini', 'San Lorenzo', 'Pigneto',
    'Torpignattara', 'Centocelle', 'Tuscolano', 'Appio', 'San Giovanni', 'Prati', 'Monteverde',
    'Ostiense/Garbatella', 'EUR', 'Nomentano', 'Trieste/Salario', 'Montesacro', 'Tiburtino',
    'Flaminio', 'Balduina/Monte Mario', 'Primavalle', 'Ostia', 'Altro'
  )),
  lat double precision not null,
  lng double precision not null,
  opening_hours text check (opening_hours is null or char_length(opening_hours) <= 255),
  phone text check (phone is null or char_length(phone) <= 30),
  status public.place_status not null default 'pending',
  osm_id bigint unique,
  created_by uuid references public.profiles on delete set null,
  -- cache aggiornata da recompute_place_score()
  score numeric(4,2),
  score_meat numeric(4,2),
  score_bread numeric(4,2),
  score_sauce numeric(4,2),
  score_value numeric(4,2),
  review_count integer not null default 0,
  is_ranked boolean generated always as (review_count >= 3) stored,
  verified_count integer not null default 0,
  avg_price numeric(5,2),
  created_at timestamptz not null default now(),
  check (lat between 41.6 and 42.1 and lng between 12.2 and 12.9)
);

create index places_status_idx on public.places (status);
create index places_ranking_idx on public.places (is_ranked, score desc nulls last, verified_count desc, review_count desc)
  where status = 'published';
create index places_neighborhood_idx on public.places (neighborhood);
create index places_created_by_idx on public.places (created_by);

-- Slug generato dal DB, mai dal client (non è tra le colonne concesse): nome normalizzato + suffisso casuale.
-- Il default '' serve solo a renderlo facoltativo nell'insert; il trigger lo sostituisce prima del check.
create function public.places_set_slug()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  base text;
begin
  if new.slug is null or new.slug = '' then
    base := lower(public.unaccent_simple(new.name));
    base := regexp_replace(base, '[^a-z0-9]+', '-', 'g');
    base := trim(both '-' from base);
    if base = '' then base := 'kebabbaro'; end if;
    base := left(base, 60);
    new.slug := base || '-' || substr(md5(random()::text), 1, 5);
  end if;
  return new;
end;
$$;

-- Traslitterazione minima delle lettere accentate italiane (evita l'estensione unaccent).
create function public.unaccent_simple(t text)
returns text
language sql
immutable
set search_path = ''
as $$
  select translate(t, 'àáâäèéêëìíîïòóôöùúûüçñÀÁÂÄÈÉÊËÌÍÎÏÒÓÔÖÙÚÛÜÇÑ''',
                      'aaaaeeeeiiiioooouuuucnAAAAEEEEIIIIOOOOUUUUCN ');
$$;

create trigger places_set_slug
  before insert on public.places
  for each row execute function public.places_set_slug();
