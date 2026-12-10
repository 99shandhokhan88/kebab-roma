-- Viste pubbliche (SPEC §7, §9). security_invoker: valgono le RLS di chi legge.

-- Classifica ingredienti, ultimi 90 giorni, recensioni visibili. La base si ricava dal formato.
create view public.ingredient_ranking
with (security_invoker = true) as
with recent as (
  select id, overall, format
  from public.reviews
  where not is_hidden and created_at >= now() - interval '90 days'
),
totals as (
  select count(*) as n, avg(overall) as m from recent
),
picks as (
  select ri.ingredient_id, r.id as review_id, r.overall
  from public.review_ingredients ri
  join recent r on r.id = ri.review_id
  union all
  select i.id, r.id, r.overall
  from recent r
  join public.ingredients i on i.category = 'base' and i.slug = public.base_ingredient_slug(r.format)
)
select
  i.id as ingredient_id,
  i.slug,
  i.name,
  i.category,
  i.emoji,
  count(p.review_id)::integer as review_count,
  case when t.n = 0 then 0 else round(100.0 * count(p.review_id) / t.n, 1) end as pct,
  round(avg(p.overall), 2) as avg_overall,
  round(avg(p.overall) - t.m, 2) as lift
from public.ingredients i
cross join totals t
left join picks p on p.ingredient_id = i.id
where i.is_active
group by i.id, i.slug, i.name, i.category, i.emoji, t.n, t.m;

-- Top Recensori: ≥ 3 recensioni visibili, solo dati pubblici
create view public.top_reviewers
with (security_invoker = true) as
select
  p.id,
  p.username,
  p.avatar_url,
  public.user_trust_level(p) as level,
  p.trust_points,
  p.review_count,
  p.verified_review_count,
  case when p.upvotes_received + p.downvotes_received = 0 then null
       else round(100.0 * p.upvotes_received / (p.upvotes_received + p.downvotes_received))
  end as helpful_pct
from public.profiles p
where p.review_count >= 3;

grant select on public.ingredient_ranking, public.top_reviewers to anon, authenticated;

-- Ingredienti più scelti in un locale (scheda, SPEC §7)
create function public.place_top_ingredients(p_place uuid, p_limit integer default 6)
returns table (ingredient_id integer, slug text, name text, category public.ingredient_category,
               emoji text, review_count integer, pct numeric)
language sql
stable
security invoker
set search_path = ''
as $$
  with rv as (
    select id from public.reviews where place_id = p_place and not is_hidden
  ),
  n as (select count(*) as total from rv)
  select i.id, i.slug, i.name, i.category, i.emoji,
         count(*)::integer,
         round(100.0 * count(*) / nullif(n.total, 0), 1)
  from public.review_ingredients ri
  join rv on rv.id = ri.review_id
  join public.ingredients i on i.id = ri.ingredient_id
  cross join n
  group by i.id, i.slug, i.name, i.category, i.emoji, n.total
  order by count(*) desc, i.slug
  limit least(greatest(p_limit, 1), 30);
$$;
