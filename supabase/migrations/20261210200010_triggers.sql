-- Trigger (SPEC §3, §6). Le funzioni trigger sono security definer: aggiornano colonne che
-- authenticated non può scrivere (GRANT per colonna, vedi migrazione RLS).

-- Inizio del giorno corrente a Roma
create function public.rome_day_start()
returns timestamptz
language sql
stable
set search_path = ''
as $$
  select date_trunc('day', now() at time zone 'Europe/Rome') at time zone 'Europe/Rome';
$$;

-- ---------- reviews ----------

create function public.reviews_before_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select count(*) from public.reviews
       where user_id = new.user_id and created_at >= public.rome_day_start()) >= 5 then
    raise exception 'daily_review_limit' using errcode = 'P0001',
      hint = 'Massimo 5 recensioni al giorno';
  end if;
  return new;
end;
$$;

create trigger reviews_before_insert
  before insert on public.reviews
  for each row execute function public.reviews_before_insert();

-- Modifica: updated_at; se cambiano i voti la verifica torna 'none' e la richiesta aperta/approvata
-- viene annullata (la foto la cancella la Edge Function di pulizia). Le penalità restano.
create function public.reviews_before_update()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.updated_at := now();
  if (new.rating_meat, new.rating_bread, new.rating_sauce, new.rating_value)
     is distinct from (old.rating_meat, old.rating_bread, old.rating_sauce, old.rating_value)
     and old.verification in ('pending', 'approved') then
    new.verification := 'none';
    update public.verifications
       set decision = 'none', decided_at = coalesce(decided_at, now())
     where review_id = new.id and decision in ('pending', 'approved');
  end if;
  return new;
end;
$$;

create trigger reviews_before_update
  before update on public.reviews
  for each row execute function public.reviews_before_update();

create function public.reviews_after_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    perform public.recompute_place_score(old.place_id);
    perform public.recompute_trust(old.user_id);
    return old;
  end if;

  if tg_op = 'INSERT'
     or (new.rating_meat, new.rating_bread, new.rating_sauce, new.rating_value, new.visited_on,
         new.verification, new.is_hidden, new.price_paid)
        is distinct from
        (old.rating_meat, old.rating_bread, old.rating_sauce, old.rating_value, old.visited_on,
         old.verification, old.is_hidden, old.price_paid) then
    perform public.recompute_place_score(new.place_id);
  end if;

  if tg_op = 'INSERT'
     or (new.verification, new.is_hidden, new.upvotes, new.downvotes)
        is distinct from (old.verification, old.is_hidden, old.upvotes, old.downvotes) then
    perform public.recompute_trust(new.user_id);
  end if;
  return new;
end;
$$;

create trigger reviews_after_change
  after insert or update or delete on public.reviews
  for each row execute function public.reviews_after_change();

-- ---------- review_votes ----------

create function public.review_votes_before_write()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  r record;
begin
  select user_id, is_hidden into r from public.reviews where id = new.review_id;
  if r.user_id = new.user_id then
    raise exception 'own_review_vote' using errcode = 'P0001', hint = 'Non puoi votare la tua recensione';
  end if;
  if r.is_hidden then
    raise exception 'hidden_review_vote' using errcode = 'P0001';
  end if;
  if tg_op = 'INSERT' and (select count(*) from public.review_votes
       where user_id = new.user_id and created_at >= public.rome_day_start()) >= 100 then
    raise exception 'daily_vote_limit' using errcode = 'P0001', hint = 'Massimo 100 voti al giorno';
  end if;
  return new;
end;
$$;

create trigger review_votes_before_write
  before insert or update on public.review_votes
  for each row execute function public.review_votes_before_write();

create function public.review_votes_after_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  rid uuid := coalesce(new.review_id, old.review_id);
begin
  update public.reviews r set
    upvotes = (select count(*) from public.review_votes v where v.review_id = rid and v.value = 1),
    downvotes = (select count(*) from public.review_votes v where v.review_id = rid and v.value = -1)
  where r.id = rid;
  return null;
end;
$$;

create trigger review_votes_after_change
  after insert or update or delete on public.review_votes
  for each row execute function public.review_votes_after_change();

-- ---------- review_ingredients / review_photos ----------

-- La categoria "base" si ricava dal formato (SPEC §9): non si inserisce a mano.
create function public.review_ingredients_before_insert()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if exists (select 1 from public.ingredients
              where id = new.ingredient_id and (category = 'base' or not is_active)) then
    raise exception 'invalid_ingredient' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

create trigger review_ingredients_before_insert
  before insert on public.review_ingredients
  for each row execute function public.review_ingredients_before_insert();

create function public.review_photos_before_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select count(*) from public.review_photos where review_id = new.review_id) >= 3 then
    raise exception 'photo_limit' using errcode = 'P0001', hint = 'Massimo 3 foto per recensione';
  end if;
  return new;
end;
$$;

create trigger review_photos_before_insert
  before insert on public.review_photos
  for each row execute function public.review_photos_before_insert();

-- ---------- reports ----------

create function public.reports_before_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select count(*) from public.reports
       where reporter_id = new.reporter_id and created_at >= public.rome_day_start()) >= 20 then
    raise exception 'daily_report_limit' using errcode = 'P0001', hint = 'Massimo 20 segnalazioni al giorno';
  end if;
  return new;
end;
$$;

create trigger reports_before_insert
  before insert on public.reports
  for each row execute function public.reports_before_insert();

-- ---------- verifications ----------

create function public.verifications_after_update()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid;
begin
  if new.decision is distinct from old.decision then
    select user_id into uid from public.reviews where id = new.review_id;
    perform public.recompute_trust(uid);
  end if;
  return null;
end;
$$;

create trigger verifications_after_update
  after update on public.verifications
  for each row execute function public.verifications_after_update();
