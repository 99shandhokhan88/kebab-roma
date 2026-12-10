-- Profili 1:1 con auth.users (SPEC §3)
create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  username text unique not null check (username ~ '^[a-z0-9_]{3,20}$'),
  avatar_url text check (avatar_url is null or char_length(avatar_url) <= 500),
  role public.user_role not null default 'user',
  is_inspector boolean not null default false,
  trust_points integer not null default 0,
  review_count integer not null default 0,
  verified_review_count integer not null default 0,
  upvotes_received integer not null default 0,
  downvotes_received integer not null default 0,
  rejected_verifications integer not null default 0 check (rejected_verifications >= 0),
  hidden_reviews integer not null default 0 check (hidden_reviews >= 0),
  created_at timestamptz not null default now()
);

create index profiles_trust_idx on public.profiles (trust_points desc);

-- Ruolo controllato SOLO nel DB. security definer: legge profiles senza passare dalle RLS.
create function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles where id = auth.uid() and role = 'admin'
  );
$$;

-- Username casuale, mai derivato dall'email (SPEC §3)
create function public.generate_username()
returns text
language plpgsql
volatile
set search_path = ''
as $$
declare
  candidate text;
begin
  loop
    candidate := 'spiedo_' || lpad((floor(random() * 1000000))::int::text, 6, '0');
    exit when not exists (select 1 from public.profiles where username = candidate);
  end loop;
  return candidate;
end;
$$;

create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, username) values (new.id, public.generate_username());
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
