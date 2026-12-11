-- Fase 3: crea o modifica la propria recensione e i suoi ingredienti in un'unica transazione.
-- security invoker: valgono RLS, GRANT per colonna e trigger (limite giornaliero, verifica annullata
-- se cambiano i voti, ricalcolo di punteggio e trust). Una recensione per utente per locale.
create function public.save_review(
  p_place uuid,
  p_rating_meat smallint,
  p_rating_bread smallint,
  p_rating_sauce smallint,
  p_rating_value smallint,
  p_body text,
  p_format public.kebab_format,
  p_visited_on date,
  p_ingredients integer[],
  p_price_paid numeric default null,
  p_portion public.portion_size default null,
  p_meat_cut_fresh boolean default null
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  rid uuid;
begin
  if me is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;

  select id into rid from public.reviews where place_id = p_place and user_id = me;

  if rid is null then
    insert into public.reviews (place_id, user_id, rating_meat, rating_bread, rating_sauce, rating_value,
                                body, format, price_paid, portion, meat_cut_fresh, visited_on)
    values (p_place, me, p_rating_meat, p_rating_bread, p_rating_sauce, p_rating_value,
            p_body, p_format, p_price_paid, p_portion, p_meat_cut_fresh, p_visited_on)
    returning id into rid;
  else
    update public.reviews set
      rating_meat = p_rating_meat,
      rating_bread = p_rating_bread,
      rating_sauce = p_rating_sauce,
      rating_value = p_rating_value,
      body = p_body,
      format = p_format,
      price_paid = p_price_paid,
      portion = p_portion,
      meat_cut_fresh = p_meat_cut_fresh,
      visited_on = p_visited_on
    where id = rid;
  end if;

  delete from public.review_ingredients where review_id = rid;
  insert into public.review_ingredients (review_id, ingredient_id)
  select rid, i from unnest(coalesce(p_ingredients, '{}')) as u(i)
  on conflict do nothing;

  return rid;
end;
$$;

revoke execute on function public.save_review(uuid, smallint, smallint, smallint, smallint, text,
  public.kebab_format, date, integer[], numeric, public.portion_size, boolean) from public, anon;
grant execute on function public.save_review(uuid, smallint, smallint, smallint, smallint, text,
  public.kebab_format, date, integer[], numeric, public.portion_size, boolean) to authenticated;
