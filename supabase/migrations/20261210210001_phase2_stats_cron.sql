-- Fase 2: statistiche per la scheda locale, permessi per i test di parità, job notturno.

-- service_role (solo scripts/ e tests/db, mai nel browser) può lanciare i ricalcoli con un p_now fisso
grant execute on function public.place_scoring_inputs(timestamptz, uuid) to service_role;
grant execute on function public.recompute_place_score(uuid, timestamptz) to service_role;
grant execute on function public.recompute_all_scores(timestamptz) to service_role;
grant execute on function public.recompute_trust(uuid, boolean) to service_role;
grant execute on function public.nightly_recompute() to service_role;

-- Statistiche descrittive per locale (SPEC §7), solo recensioni visibili.
-- formats = formati scelti in almeno il 25% delle recensioni (filtro "formato" della classifica).
create view public.place_review_stats
with (security_invoker = true) as
select
  r.place_id,
  (select array_agg(f.format order by f.format)
     from (select r2.format
             from public.reviews r2
            where r2.place_id = r.place_id and not r2.is_hidden
            group by r2.format
           having count(*) >= 0.25 * (select count(*) from public.reviews r3
                                       where r3.place_id = r.place_id and not r3.is_hidden)) f
  ) as formats,
  count(*) filter (where r.portion = 'leggerino')::integer as portion_small,
  count(*) filter (where r.portion = 'giusto')::integer as portion_right,
  count(*) filter (where r.portion = 'ti_sfama')::integer as portion_big,
  count(*) filter (where r.meat_cut_fresh is not null)::integer as meat_answers,
  case when count(*) filter (where r.meat_cut_fresh is not null) = 0 then null
       else round(100.0 * count(*) filter (where r.meat_cut_fresh)
                  / count(*) filter (where r.meat_cut_fresh is not null))::integer
  end as meat_fresh_pct
from public.reviews r
where not r.is_hidden
group by r.place_id;

grant select on public.place_review_stats to anon, authenticated;

-- Job notturno (SPEC §3): ricalcolo di trust e punteggi alle 03:30 UTC (04:30/05:30 a Roma)
create extension if not exists pg_cron;

select cron.schedule('nightly-recompute', '30 3 * * *', $$select public.nightly_recompute()$$);
