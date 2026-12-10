-- Azioni admin (SPEC §2, §3): security definer, controllano is_admin() e scrivono admin_log nella
-- stessa transazione. Le Server Actions le chiamano con la sessione dell'utente (niente service_role).

create function public.assert_admin()
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return auth.uid();
end;
$$;
revoke execute on function public.assert_admin() from public, anon, authenticated;

create function public.write_admin_log(p_admin uuid, p_action text, p_target_type text, p_target_id text, p_note text)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.admin_log (admin_id, action, target_type, target_id, note)
  values (p_admin, p_action, p_target_type, p_target_id, nullif(trim(p_note), ''));
$$;
revoke execute on function public.write_admin_log(uuid, text, text, text, text) from public, anon, authenticated;

-- Approva / rifiuta una verifica
create function public.admin_decide_verification(
  p_verification uuid,
  p_decision public.verification_status,
  p_reason text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := public.assert_admin();
  v public.verifications;
  author uuid;
begin
  if p_decision not in ('approved', 'rejected') then
    raise exception 'invalid_decision' using errcode = '22023';
  end if;
  if p_decision = 'rejected' and coalesce(trim(p_reason), '') = '' then
    raise exception 'reason_required' using errcode = '22023';
  end if;

  select * into v from public.verifications where id = p_verification for update;
  if not found or v.decision <> 'pending' then
    raise exception 'not_pending' using errcode = 'P0001';
  end if;

  select user_id into author from public.reviews where id = v.review_id;
  if author = me then
    raise exception 'own_review' using errcode = '42501';
  end if;

  if p_decision = 'rejected' then
    update public.profiles set rejected_verifications = rejected_verifications + 1 where id = author;
  end if;

  update public.verifications
     set decision = p_decision, decided_by = me, decided_at = now(),
         reject_reason = case when p_decision = 'rejected' then trim(p_reason) end
   where id = p_verification;

  update public.reviews set verification = p_decision where id = v.review_id;

  perform public.write_admin_log(me, 'verification_' || p_decision::text, 'verification', p_verification::text, p_reason);
end;
$$;

-- Nasconde / mostra una recensione (−30 punti all'autore, contatore permanente finché resta nascosta)
create function public.admin_set_review_hidden(p_review uuid, p_hidden boolean, p_note text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := public.assert_admin();
  r public.reviews;
begin
  select * into r from public.reviews where id = p_review for update;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  if r.is_hidden = p_hidden then
    return;
  end if;

  update public.profiles
     set hidden_reviews = greatest(0, hidden_reviews + case when p_hidden then 1 else -1 end)
   where id = r.user_id;
  update public.reviews set is_hidden = p_hidden where id = p_review;

  perform public.write_admin_log(me, case when p_hidden then 'review_hide' else 'review_unhide' end,
                                 'review', p_review::text, p_note);
end;
$$;

create function public.admin_set_role(p_user uuid, p_role public.user_role, p_note text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := public.assert_admin();
begin
  if p_user = me and p_role <> 'admin' then
    raise exception 'cannot_demote_self' using errcode = '42501';
  end if;
  update public.profiles set role = p_role where id = p_user;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  perform public.write_admin_log(me, 'set_role_' || p_role::text, 'profile', p_user::text, p_note);
end;
$$;

create function public.admin_set_inspector(p_user uuid, p_value boolean, p_note text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := public.assert_admin();
begin
  update public.profiles set is_inspector = p_value where id = p_user;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  -- il moltiplicatore cambia: ricalcola i locali recensiti dall'utente
  perform public.recompute_trust(p_user, true);
  perform public.write_admin_log(me, case when p_value then 'inspector_on' else 'inspector_off' end,
                                 'profile', p_user::text, p_note);
end;
$$;

create function public.admin_set_place_status(p_place uuid, p_status public.place_status, p_note text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := public.assert_admin();
begin
  update public.places set status = p_status where id = p_place;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  perform public.write_admin_log(me, 'place_' || p_status::text, 'place', p_place::text, p_note);
end;
$$;

create function public.admin_resolve_report(p_report uuid, p_status public.report_status, p_note text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := public.assert_admin();
begin
  if p_status = 'open' then
    raise exception 'invalid_status' using errcode = '22023';
  end if;
  update public.reports set status = p_status where id = p_report;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  perform public.write_admin_log(me, 'report_' || p_status::text, 'report', p_report::text, p_note);
end;
$$;

-- Richiesta di verifica da parte dell'autore. La foto deve essere già caricata nel bucket privato
-- in {uid}/{review_id}/... (SPEC §3).
create function public.request_verification(p_review uuid, p_photo_path text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  r public.reviews;
  new_id uuid;
begin
  if me is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;

  select * into r from public.reviews where id = p_review for update;
  if not found or r.user_id <> me then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  if r.is_hidden or r.verification in ('pending', 'approved') then
    raise exception 'not_allowed' using errcode = 'P0001';
  end if;
  if p_photo_path is null
     or p_photo_path not like me::text || '/' || p_review::text || '/%'
     or p_photo_path like '%..%'
     or not exists (select 1 from storage.objects o
                     where o.bucket_id = 'verifications' and o.name = p_photo_path) then
    raise exception 'invalid_photo' using errcode = '22023';
  end if;

  insert into public.verifications (review_id, photo_path) values (p_review, p_photo_path)
  returning id into new_id;
  update public.reviews set verification = 'pending' where id = p_review;
  return new_id;
end;
$$;

-- Cancellazione account (SPEC §7): i file nello Storage li cancella prima la Server Action con la
-- sessione dell'utente; qui si elimina l'utente (cascade su profilo, recensioni, voti, segnalazioni).
create function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
begin
  if me is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  delete from auth.users where id = me;
end;
$$;

revoke execute on function
  public.admin_decide_verification(uuid, public.verification_status, text),
  public.admin_set_review_hidden(uuid, boolean, text),
  public.admin_set_role(uuid, public.user_role, text),
  public.admin_set_inspector(uuid, boolean, text),
  public.admin_set_place_status(uuid, public.place_status, text),
  public.admin_resolve_report(uuid, public.report_status, text),
  public.request_verification(uuid, text),
  public.delete_my_account()
from public, anon;

grant execute on function
  public.admin_decide_verification(uuid, public.verification_status, text),
  public.admin_set_review_hidden(uuid, boolean, text),
  public.admin_set_role(uuid, public.user_role, text),
  public.admin_set_inspector(uuid, boolean, text),
  public.admin_set_place_status(uuid, public.place_status, text),
  public.admin_resolve_report(uuid, public.report_status, text),
  public.request_verification(uuid, text),
  public.delete_my_account()
to authenticated;
