-- Voti utile / non utile (SPEC §3, §6)
create table public.review_votes (
  review_id uuid references public.reviews on delete cascade,
  user_id uuid references public.profiles on delete cascade,
  value smallint not null check (value in (-1, 1)),
  created_at timestamptz not null default now(),
  primary key (review_id, user_id)
);
create index review_votes_user_created_idx on public.review_votes (user_id, created_at);
