-- Richieste di verifica: storico (SPEC §3). Una sola richiesta aperta per recensione.
create table public.verifications (
  id uuid primary key default gen_random_uuid(),
  review_id uuid not null references public.reviews on delete cascade,
  photo_path text,
  submitted_at timestamptz not null default now(),
  decided_by uuid references public.profiles on delete set null,
  decided_at timestamptz,
  decision public.verification_status not null default 'pending',
  reject_reason text check (reject_reason is null or char_length(reject_reason) <= 500)
);
create unique index verifications_one_pending_idx on public.verifications (review_id) where decision = 'pending';
create index verifications_queue_idx on public.verifications (submitted_at) where decision = 'pending';
create index verifications_cleanup_idx on public.verifications (decided_at) where photo_path is not null;
