-- Tipi enumerati (SPEC §3, §4)
create type public.user_role as enum ('user', 'admin');
create type public.place_status as enum ('pending', 'published', 'closed', 'rejected');
-- 'none' su una riga di verifications = richiesta annullata (voti modificati)
create type public.verification_status as enum ('none', 'pending', 'approved', 'rejected');
create type public.kebab_format as enum ('panino', 'piadina', 'piatto', 'box');
create type public.portion_size as enum ('leggerino', 'giusto', 'ti_sfama');
create type public.ingredient_category as enum ('base', 'carne', 'verdura', 'salsa', 'extra');
create type public.report_status as enum ('open', 'resolved', 'dismissed');
-- livelli di fiducia (SPEC §4): novice = Novizio del Cartoccio, taster = Assaggiatore di Quartiere,
-- sommelier = Sommelier dello Spiedo, inspector = Ispettore Supremo
create type public.trust_level as enum ('novice', 'taster', 'sommelier', 'inspector');
