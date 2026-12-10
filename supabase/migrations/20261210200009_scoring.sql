-- Trust (SPEC §4) e ranking (SPEC §5). La stessa logica è in src/lib/scoring.ts: se cambi una, cambia l'altra.

-- Livello calcolato al momento (dipende dall'età dell'account). Ordine di valutazione: SPEC §4.
create function public.user_trust_level(p public.profiles, p_now timestamptz default now())
returns public.trust_level
language sql
stable
set search_path = ''
as $$
  select case
    when p.is_inspector then 'inspector'::public.trust_level
    when p.trust_points < 0 then 'novice'
    when p.created_at > p_now - interval '7 days' or p.trust_points < 15 then 'novice'
    when p.trust_points >= 80
      and p.review_count >= 10
      and p.verified_review_count >= 3
      and (p.upvotes_received + p.downvotes_received) >= 20
      and p.upvotes_received::numeric / (p.upvotes_received + p.downvotes_received) >= 0.7
      then 'sommelier'
    when p.verified_review_count >= 1 then 'taster'
    else 'novice'
  end;
$$;

create function public.user_trust_multiplier(p public.profiles, p_now timestamptz default now())
returns numeric
language sql
stable
set search_path = ''
as $$
  select case
    when p.is_inspector then 1.4
    when p.trust_points < 0 then 0.5
    else case public.user_trust_level(p, p_now)
      when 'sommelier' then 1.2
      when 'taster' then 1.0
      else 0.7
    end
  end;
$$;

-- Comodità per l'API: livello e moltiplicatore di un utente dato l'id
create function public.trust_level_of(p_user uuid)
returns public.trust_level
language sql
stable
set search_path = ''
as $$
  select public.user_trust_level(p) from public.profiles p where p.id = p_user;
$$;

-- Peso di ogni recensione visibile (SPEC §5). p_place = null → tutte.
create function public.place_scoring_inputs(p_now timestamptz default now(), p_place uuid default null)
returns table (
  review_id uuid,
  place_id uuid,
  user_id uuid,
  overall numeric,
  rating_meat smallint,
  rating_bread smallint,
  rating_sauce smallint,
  rating_value smallint,
  is_verified boolean,
  base numeric,
  trust numeric,
  decay double precision,
  weight double precision
)
language sql
stable
set search_path = ''
as $$
  select
    r.id, r.place_id, r.user_id, r.overall,
    r.rating_meat, r.rating_bread, r.rating_sauce, r.rating_value,
    r.verification = 'approved',
    case when r.verification = 'approved' then 2.5 else 1 end,
    public.user_trust_multiplier(pr, p_now),
    power(0.5, greatest(0, ((p_now at time zone 'Europe/Rome')::date - r.visited_on))::double precision / 365.25),
    (case when r.verification = 'approved' then 2.5 else 1 end)
      * public.user_trust_multiplier(pr, p_now)
      * power(0.5, greatest(0, ((p_now at time zone 'Europe/Rome')::date - r.visited_on))::double precision / 365.25)
  from public.reviews r
  join public.profiles pr on pr.id = r.user_id
  where not r.is_hidden
    and (p_place is null or r.place_id = p_place);
$$;

-- Media bayesiana per criterio, C = 4, m_k = media globale non pesata (SPEC §5)
create function public.recompute_place_score(p_place uuid, p_now timestamptz default now())
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  c constant double precision := 4;
  g record;
  s record;
begin
  select avg(overall)::double precision as m,
         avg(rating_meat)::double precision as m_meat,
         avg(rating_bread)::double precision as m_bread,
         avg(rating_sauce)::double precision as m_sauce,
         avg(rating_value)::double precision as m_value
    into g
    from public.reviews
   where not is_hidden;

  select count(*) as n,
         count(*) filter (where i.is_verified) as n_verified,
         sum(i.weight) as w,
         sum(i.weight * i.overall) as w_overall,
         sum(i.weight * i.rating_meat) as w_meat,
         sum(i.weight * i.rating_bread) as w_bread,
         sum(i.weight * i.rating_sauce) as w_sauce,
         sum(i.weight * i.rating_value) as w_value
    into s
    from public.place_scoring_inputs(p_now, p_place) i;

  update public.places pl set
    review_count = s.n,
    verified_count = s.n_verified,
    score       = case when s.n = 0 then null else (c * g.m       + s.w_overall) / (c + s.w) end,
    score_meat  = case when s.n = 0 then null else (c * g.m_meat  + s.w_meat)    / (c + s.w) end,
    score_bread = case when s.n = 0 then null else (c * g.m_bread + s.w_bread)   / (c + s.w) end,
    score_sauce = case when s.n = 0 then null else (c * g.m_sauce + s.w_sauce)   / (c + s.w) end,
    score_value = case when s.n = 0 then null else (c * g.m_value + s.w_value)   / (c + s.w) end,
    avg_price = (select avg(r.price_paid) from public.reviews r
                  where r.place_id = p_place and not r.is_hidden)
  where pl.id = p_place;
end;
$$;

create function public.recompute_all_scores(p_now timestamptz default now())
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  pid uuid;
begin
  for pid in select id from public.places loop
    perform public.recompute_place_score(pid, p_now);
  end loop;
end;
$$;

-- Punti ricalcolati da zero (SPEC §4). Se cambia il moltiplicatore dell'autore (o p_force_places),
-- ricalcola i locali che ha recensito.
create function public.recompute_trust(p_user uuid, p_force_places boolean default false)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  before_row public.profiles;
  after_row public.profiles;
  pid uuid;
begin
  select * into before_row from public.profiles where id = p_user;
  if not found then
    return;
  end if;

  with agg as (
    select
      count(*) filter (where not is_hidden) as n_visible,
      count(*) filter (where not is_hidden and verification = 'approved') as n_verified,
      coalesce(sum(upvotes) filter (where not is_hidden), 0) as ups,
      coalesce(sum(downvotes) filter (where not is_hidden), 0) as downs,
      coalesce(sum(least(10, greatest(0, upvotes - downvotes))) filter (where not is_hidden), 0) as helpful
    from public.reviews
    where user_id = p_user
  )
  update public.profiles p set
    review_count = agg.n_visible,
    verified_review_count = agg.n_verified,
    upvotes_received = agg.ups,
    downvotes_received = agg.downs,
    trust_points = 5 * agg.n_visible
                 + 15 * agg.n_verified
                 + agg.helpful
                 - 10 * p.rejected_verifications
                 - 30 * p.hidden_reviews
  from agg
  where p.id = p_user
  returning p.* into after_row;

  if p_force_places
     or public.user_trust_multiplier(before_row) <> public.user_trust_multiplier(after_row) then
    for pid in select distinct place_id from public.reviews where user_id = p_user loop
      perform public.recompute_place_score(pid);
    end loop;
  end if;
end;
$$;

-- Job notturno (SPEC §3): decadimento nel tempo, soglia dei 7 giorni, variazioni di m.
create function public.nightly_recompute()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid;
begin
  for uid in select id from public.profiles loop
    perform public.recompute_trust(uid);
  end loop;
  perform public.recompute_all_scores();
end;
$$;

-- Funzioni interne: non chiamabili via API
revoke execute on function public.place_scoring_inputs(timestamptz, uuid) from public, anon, authenticated;
revoke execute on function public.recompute_place_score(uuid, timestamptz) from public, anon, authenticated;
revoke execute on function public.recompute_all_scores(timestamptz) from public, anon, authenticated;
revoke execute on function public.recompute_trust(uuid, boolean) from public, anon, authenticated;
revoke execute on function public.nightly_recompute() from public, anon, authenticated;
