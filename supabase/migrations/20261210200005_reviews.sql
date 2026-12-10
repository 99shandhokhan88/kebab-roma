-- Recensioni (SPEC §3). Una per utente per locale.
create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  place_id uuid not null references public.places on delete cascade,
  user_id uuid not null references public.profiles on delete cascade,
  rating_meat  smallint not null check (rating_meat  between 1 and 10),
  rating_bread smallint not null check (rating_bread between 1 and 10),
  rating_sauce smallint not null check (rating_sauce between 1 and 10),
  rating_value smallint not null check (rating_value between 1 and 10),
  overall numeric(4,2) generated always as
    (rating_meat * 0.35 + rating_bread * 0.20 + rating_sauce * 0.25 + rating_value * 0.20) stored,
  body text not null check (char_length(body) between 30 and 2000),
  format public.kebab_format not null,
  price_paid numeric(5,2) check (price_paid between 1 and 50),
  portion public.portion_size,
  meat_cut_fresh boolean,
  visited_on date not null check (visited_on <= current_date and visited_on >= date '2000-01-01'),
  verification public.verification_status not null default 'none',
  is_hidden boolean not null default false,
  upvotes integer not null default 0 check (upvotes >= 0),
  downvotes integer not null default 0 check (downvotes >= 0),
  -- "Più utili": limite inferiore di Wilson (95%) della quota di voti utili
  wilson_score double precision generated always as (
    case when upvotes + downvotes = 0 then 0
    else (
      (upvotes::double precision / (upvotes + downvotes)) + 1.9208 / (upvotes + downvotes)
      - 1.96 * sqrt(
          ((upvotes::double precision / (upvotes + downvotes))
            * (1 - upvotes::double precision / (upvotes + downvotes))
            + 0.9604 / (upvotes + downvotes)) / (upvotes + downvotes)
        )
    ) / (1 + 3.8416 / (upvotes + downvotes))
    end
  ) stored,
  -- "Controverse": tanti voti ed equilibrati
  controversy double precision generated always as (
    case when upvotes = 0 or downvotes = 0 then 0
    else power((upvotes + downvotes)::double precision,
               least(upvotes, downvotes)::double precision / greatest(upvotes, downvotes))
    end
  ) stored,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (place_id, user_id)
);

create index reviews_place_idx on public.reviews (place_id) where not is_hidden;
create index reviews_user_idx on public.reviews (user_id);
create index reviews_user_created_idx on public.reviews (user_id, created_at);
create index reviews_created_idx on public.reviews (created_at);

create table public.review_ingredients (
  review_id uuid references public.reviews on delete cascade,
  ingredient_id integer references public.ingredients on delete cascade,
  primary key (review_id, ingredient_id)
);
create index review_ingredients_ingredient_idx on public.review_ingredients (ingredient_id);

create table public.review_photos (
  id uuid primary key default gen_random_uuid(),
  review_id uuid not null references public.reviews on delete cascade,
  path text not null unique check (char_length(path) <= 300),
  created_at timestamptz not null default now()
);
create index review_photos_review_idx on public.review_photos (review_id);
