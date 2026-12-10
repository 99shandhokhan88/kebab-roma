-- RLS + permessi per colonna (SPEC §3). Le RLS sono per riga; le colonne protette si chiudono
-- togliendo i GRANT di default di Supabase e ridando solo le colonne ammesse.

alter table public.profiles enable row level security;
alter table public.places enable row level security;
alter table public.reviews enable row level security;
alter table public.review_votes enable row level security;
alter table public.verifications enable row level security;
alter table public.ingredients enable row level security;
alter table public.review_ingredients enable row level security;
alter table public.review_photos enable row level security;
alter table public.reports enable row level security;
alter table public.admin_log enable row level security;

revoke all on table
  public.profiles, public.places, public.reviews, public.review_votes, public.verifications,
  public.ingredients, public.review_ingredients, public.review_photos, public.reports, public.admin_log
from anon, authenticated;
revoke all on sequence public.ingredients_id_seq, public.admin_log_id_seq from anon, authenticated;

-- ---------- profiles: lettura pubblica, l'utente cambia solo username/avatar ----------
grant select on public.profiles to anon, authenticated;
grant update (username, avatar_url) on public.profiles to authenticated;

create policy "profiles_select_all" on public.profiles
  for select to anon, authenticated using (true);
create policy "profiles_update_own" on public.profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- ---------- places: pubblicati/chiusi a tutti, pending al creatore e agli admin ----------
grant select on public.places to anon, authenticated;
grant insert (name, address, neighborhood, lat, lng, opening_hours, phone, created_by)
  on public.places to authenticated;

create policy "places_select_visible" on public.places
  for select to anon, authenticated
  using (
    status in ('published', 'closed')
    or created_by = (select auth.uid())
    or (select public.is_admin())
  );
create policy "places_insert_pending" on public.places
  for insert to authenticated
  with check (created_by = (select auth.uid()) and status = 'pending');
-- update/delete: solo funzioni admin_* (security definer)

-- ---------- reviews ----------
grant select on public.reviews to anon, authenticated;
grant insert (place_id, user_id, rating_meat, rating_bread, rating_sauce, rating_value, body, format,
              price_paid, portion, meat_cut_fresh, visited_on)
  on public.reviews to authenticated;
grant update (rating_meat, rating_bread, rating_sauce, rating_value, body, format,
              price_paid, portion, meat_cut_fresh, visited_on)
  on public.reviews to authenticated;
grant delete on public.reviews to authenticated;

create policy "reviews_select_visible" on public.reviews
  for select to anon, authenticated
  using (not is_hidden or user_id = (select auth.uid()) or (select public.is_admin()));
create policy "reviews_insert_own_on_published" on public.reviews
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.places p where p.id = place_id and p.status = 'published')
  );
create policy "reviews_update_own" on public.reviews
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
create policy "reviews_delete_own" on public.reviews
  for delete to authenticated
  using (user_id = (select auth.uid()));

-- ---------- review_votes ----------
grant select on public.review_votes to anon, authenticated;
grant insert (review_id, user_id, value) on public.review_votes to authenticated;
grant update (value) on public.review_votes to authenticated;
grant delete on public.review_votes to authenticated;

create policy "review_votes_select_all" on public.review_votes
  for select to anon, authenticated using (true);
create policy "review_votes_insert_own" on public.review_votes
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.reviews r
       where r.id = review_id and r.user_id <> (select auth.uid()) and not r.is_hidden
    )
  );
create policy "review_votes_update_own" on public.review_votes
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
create policy "review_votes_delete_own" on public.review_votes
  for delete to authenticated
  using (user_id = (select auth.uid()));

-- ---------- verifications: lettura autore + admin; scrittura solo via funzioni ----------
grant select on public.verifications to authenticated;

create policy "verifications_select_author_admin" on public.verifications
  for select to authenticated
  using (
    (select public.is_admin())
    or exists (select 1 from public.reviews r where r.id = review_id and r.user_id = (select auth.uid()))
  );

-- ---------- ingredients ----------
grant select on public.ingredients to anon, authenticated;
create policy "ingredients_select_all" on public.ingredients
  for select to anon, authenticated using (true);

-- ---------- review_ingredients / review_photos: come la recensione ----------
grant select on public.review_ingredients, public.review_photos to anon, authenticated;
grant insert, delete on public.review_ingredients to authenticated;
grant insert (review_id, path) on public.review_photos to authenticated;
grant delete on public.review_photos to authenticated;

create policy "review_ingredients_select" on public.review_ingredients
  for select to anon, authenticated
  using (exists (select 1 from public.reviews r where r.id = review_id));
create policy "review_ingredients_write_own" on public.review_ingredients
  for insert to authenticated
  with check (exists (select 1 from public.reviews r where r.id = review_id and r.user_id = (select auth.uid())));
create policy "review_ingredients_delete_own" on public.review_ingredients
  for delete to authenticated
  using (exists (select 1 from public.reviews r where r.id = review_id and r.user_id = (select auth.uid())));

create policy "review_photos_select" on public.review_photos
  for select to anon, authenticated
  using (exists (select 1 from public.reviews r where r.id = review_id));
create policy "review_photos_insert_own" on public.review_photos
  for insert to authenticated
  with check (
    exists (select 1 from public.reviews r where r.id = review_id and r.user_id = (select auth.uid()))
    and path like (select auth.uid())::text || '/%'
  );
create policy "review_photos_delete_own" on public.review_photos
  for delete to authenticated
  using (exists (select 1 from public.reviews r where r.id = review_id and r.user_id = (select auth.uid())));

-- ---------- reports ----------
grant select on public.reports to authenticated;
grant insert (reporter_id, review_id, place_id, reason) on public.reports to authenticated;

create policy "reports_select_own_admin" on public.reports
  for select to authenticated
  using (reporter_id = (select auth.uid()) or (select public.is_admin()));
create policy "reports_insert_own" on public.reports
  for insert to authenticated
  with check (reporter_id = (select auth.uid()));

-- ---------- admin_log: solo lettura admin ----------
grant select on public.admin_log to authenticated;
create policy "admin_log_select_admin" on public.admin_log
  for select to authenticated using ((select public.is_admin()));
