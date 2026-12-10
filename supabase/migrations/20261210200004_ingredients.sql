-- Ingredienti (SPEC §3, §8). Sono dati veri (non demo): stanno in una migrazione, non nel seed.
create table public.ingredients (
  id serial primary key,
  slug text unique not null check (slug ~ '^[a-z0-9_]+$'),
  name text not null,
  category public.ingredient_category not null,
  emoji text,
  is_active boolean not null default true
);

insert into public.ingredients (slug, name, category, emoji) values
  -- base (nel form recensione si ricava dal formato, vedi §9)
  ('panino', 'Panino', 'base', '🥖'),
  ('piadina', 'Piadina', 'base', '🌯'),
  ('pita', 'Pita', 'base', '🫓'),
  ('piatto', 'Piatto', 'base', '🍽️'),
  ('box_patatine', 'Box patatine', 'base', '🍟'),
  -- carne
  ('pollo', 'Pollo', 'carne', '🐔'),
  ('vitello', 'Vitello', 'carne', '🐄'),
  ('misto', 'Misto', 'carne', '🥩'),
  ('falafel', 'Falafel', 'carne', '🧆'),
  -- verdura
  ('insalata', 'Insalata', 'verdura', '🥬'),
  ('pomodoro', 'Pomodoro', 'verdura', '🍅'),
  ('cipolla', 'Cipolla', 'verdura', '🧅'),
  ('cipolla_rossa', 'Cipolla rossa', 'verdura', '🧅'),
  ('cavolo_rosso', 'Cavolo rosso', 'verdura', '🥗'),
  ('peperoncino', 'Peperoncino', 'verdura', '🌶️'),
  ('sottaceti', 'Sottaceti', 'verdura', '🥒'),
  ('mais', 'Mais', 'verdura', '🌽'),
  -- salsa
  ('yogurt', 'Yogurt', 'salsa', '🥛'),
  ('piccante', 'Piccante', 'salsa', '🔥'),
  ('aglio', 'Aglio', 'salsa', '🧄'),
  ('tahina', 'Tahina', 'salsa', '🫙'),
  ('harissa', 'Harissa', 'salsa', '🌶️'),
  ('maionese', 'Maionese', 'salsa', '🥚'),
  ('ketchup', 'Ketchup', 'salsa', '🍅'),
  ('salsa_rosa', 'Salsa rosa', 'salsa', '🩷'),
  -- extra
  ('patatine_dentro', 'Patatine dentro', 'extra', '🍟'),
  ('formaggio', 'Formaggio', 'extra', '🧀'),
  ('feta', 'Feta', 'extra', '🧀'),
  ('doppia_carne', 'Doppia carne', 'extra', '💪');

-- Mappatura formato della recensione → ingrediente base (SPEC §9)
create function public.base_ingredient_slug(f public.kebab_format)
returns text
language sql
immutable
set search_path = ''
as $$
  select case f when 'box' then 'box_patatine' else f::text end;
$$;
