-- Segnalazioni (SPEC §3, §6)
create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles on delete cascade,
  review_id uuid references public.reviews on delete cascade,
  place_id uuid references public.places on delete cascade,
  reason text not null check (char_length(reason) between 5 and 500),
  status public.report_status not null default 'open',
  created_at timestamptz not null default now(),
  check ((review_id is null) <> (place_id is null)),
  unique (reporter_id, review_id),
  unique (reporter_id, place_id)
);
create index reports_open_idx on public.reports (status, created_at);
create index reports_reporter_created_idx on public.reports (reporter_id, created_at);

-- Storico azioni admin: scritto solo dalle funzioni admin_* (security definer)
create table public.admin_log (
  id bigserial primary key,
  admin_id uuid references public.profiles on delete set null,
  action text not null,
  target_type text not null,
  target_id text not null,
  note text,
  created_at timestamptz not null default now()
);
create index admin_log_created_idx on public.admin_log (created_at desc);
