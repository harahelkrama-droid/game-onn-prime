-- ============================================================================
-- Meu Diário de Animes — banco de dados (Supabase / PostgreSQL)
--
-- Como usar:
--   1. Supabase Dashboard → SQL Editor → New query
--   2. cole este arquivo inteiro e clique em Run
--
-- Pode rodar mais de uma vez: tudo é criado com "if not exists" / "or replace".
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 1) Perfis — espelho público de auth.users + liberação automática do admin
--    O e-mail harahellima@gmail.com já nasce com is_admin = true automaticamente!
-- ---------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text,
  phone text,
  display_name text,
  birth_date date,
  age integer check (age is null or (age >= 0 and age <= 120)),
  profile_completed boolean not null default false,
  avatar_url text,
  has_password boolean not null default false,
  is_admin boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.profiles add column if not exists phone text;
alter table public.profiles add column if not exists birth_date date;
alter table public.profiles add column if not exists age integer;
alter table public.profiles add column if not exists profile_completed boolean not null default false;
alter table public.profiles add column if not exists has_password boolean not null default false;

-- Bloqueia no banco de dados domínios comuns de e-mails temporários/descartáveis
create or replace function public.is_disposable_email(target_email text)
returns boolean
language sql
immutable
as $$
  select lower(split_part(trim(coalesce(target_email, '')), '@', 2)) in (
    '10minutemail.com', '10minutemail.net', '20minutemail.com', 'burnermail.io',
    'discard.email', 'dispostable.com', 'dropmail.me', 'emailondeck.com',
    'emailtemporario.com.br', 'fakeinbox.com', 'fakemail.net', 'getnada.com',
    'grr.la', 'guerrillamail.com', 'guerrillamail.net', 'guerrillamail.org',
    'inboxkitten.com', 'invertexto.com', 'mailcatch.com', 'maildrop.cc',
    'mailinator.com', 'mailnesia.com', 'mailsac.com', 'mohmal.com', 'moakt.com',
    'mytemp.email', 'nada.email', 'sharklasers.com', 'temp-mail.io', 'temp-mail.org',
    'tempail.com', 'tempmail.com', 'tempmail.net', 'tempmail.org', 'tempmailo.com',
    'temporarioemail.com.br', 'throwaway.email', 'throwawaymail.com', 'tmpmail.net',
    'tmpmail.org', 'trashmail.com', 'trashmail.net', 'tuamaeaquelaursa.com',
    'wegwerfmail.de', 'yopmail.com', 'yopmail.fr', 'yopmail.net'
  );
$$;

alter table public.profiles drop constraint if exists profiles_no_disposable_email;
alter table public.profiles
  add constraint profiles_no_disposable_email
  check (email is null or not public.is_disposable_email(email));

create or replace function public.is_designated_admin_email(target_email text)
returns boolean
language sql
immutable
as $$
  select lower(trim(coalesce(target_email, ''))) in (
    'harahellima@gmail.com',
    'harahellima@gmail'
  );
$$;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.email is not null and public.is_disposable_email(new.email) then
    raise exception 'E-mails temporários ou descartáveis não são permitidos.';
  end if;

  insert into public.profiles (
    id,
    email,
    phone,
    display_name,
    birth_date,
    age,
    profile_completed,
    avatar_url,
    has_password,
    is_admin
  )
  values (
    new.id,
    coalesce(new.email, nullif(trim(new.raw_user_meta_data ->> 'bound_email'), '')),
    new.phone,
    coalesce(
      nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
      nullif(trim(new.raw_user_meta_data ->> 'name'), ''),
      split_part(coalesce(new.email, new.raw_user_meta_data ->> 'bound_email', new.phone, 'Usuário'), '@', 1)
    ),
    case
      when (new.raw_user_meta_data ->> 'birth_date') ~ '^\d{4}-\d{2}-\d{2}$'
        then (new.raw_user_meta_data ->> 'birth_date')::date
      else null
    end,
    case
      when (new.raw_user_meta_data ->> 'age') ~ '^\d+$'
        then (new.raw_user_meta_data ->> 'age')::integer
      else null
    end,
    coalesce((new.raw_user_meta_data ->> 'profile_completed')::boolean, false),
    coalesce(new.raw_user_meta_data ->> 'avatar_url', new.raw_user_meta_data ->> 'picture'),
    coalesce((new.raw_user_meta_data ->> 'has_password')::boolean, false),
    public.is_designated_admin_email(coalesce(new.email, new.raw_user_meta_data ->> 'bound_email'))
  )
  on conflict (id) do update
  set
    email = coalesce(excluded.email, public.profiles.email),
    phone = coalesce(excluded.phone, public.profiles.phone),
    display_name = coalesce(excluded.display_name, public.profiles.display_name),
    birth_date = coalesce(excluded.birth_date, public.profiles.birth_date),
    age = coalesce(excluded.age, public.profiles.age),
    profile_completed = public.profiles.profile_completed or excluded.profile_completed,
    has_password = public.profiles.has_password or excluded.has_password,
    avatar_url = coalesce(excluded.avatar_url, public.profiles.avatar_url),
    is_admin = public.profiles.is_admin or public.is_designated_admin_email(excluded.email);
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert or update on auth.users
  for each row execute function public.handle_new_user();

-- Sincroniza contas que já existiam antes deste script
insert into public.profiles (id, email, phone, display_name, avatar_url, is_admin)
select
  u.id,
  u.email,
  u.phone,
  coalesce(
    u.raw_user_meta_data ->> 'full_name',
    u.raw_user_meta_data ->> 'name',
    split_part(coalesce(u.email, u.phone, 'Usuário'), '@', 1)
  ),
  coalesce(u.raw_user_meta_data ->> 'avatar_url', u.raw_user_meta_data ->> 'picture'),
  public.is_designated_admin_email(u.email)
from auth.users u
on conflict (id) do update
set is_admin = public.profiles.is_admin or public.is_designated_admin_email(excluded.email);

-- Funções auxiliares usadas pelas regras de segurança (RLS)
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = (select auth.uid())
      and (p.is_admin or public.is_designated_admin_email(p.email))
  );
$$;

create or replace function public.has_any_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles p
    where p.is_admin or public.is_designated_admin_email(p.email)
  );
$$;

-- Visão pública de perfis (sem expor e-mail nem telefone das pessoas)
drop view if exists public.public_profiles;
create view public.public_profiles as
select
  p.id,
  coalesce(nullif(trim(p.display_name), ''), 'Otaku') as display_name,
  p.avatar_url,
  (p.is_admin or public.is_designated_admin_email(p.email)) as is_admin,
  p.created_at
from public.profiles p;

-- ---------------------------------------------------------------------------
-- 2) Animes da lista oficial do dono (dados puxados da API Jikan / MyAnimeList)
-- ---------------------------------------------------------------------------
create table if not exists public.animes (
  id uuid primary key default gen_random_uuid(),
  mal_id integer not null unique,
  title text not null,
  title_english text,
  title_japanese text,
  synopsis text,
  cover_url text not null,
  episodes integer,
  year integer,
  season text,
  air_status text,
  type text,
  mal_score numeric(4, 2),
  mal_url text,
  genres text[] not null default '{}',
  studios text[] not null default '{}',
  -- "Minha nota": nota do dono do diário (0 a 10)
  owner_rating numeric(3, 1) check (owner_rating is null or (owner_rating >= 0 and owner_rating <= 10)),
  added_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- 3) Notas da galera (uma nota de 0 a 10 por usuário por anime)
-- ---------------------------------------------------------------------------
create table if not exists public.ratings (
  id uuid primary key default gen_random_uuid(),
  anime_id uuid not null references public.animes (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  score smallint not null check (score >= 0 and score <= 10),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (anime_id, user_id)
);

-- ---------------------------------------------------------------------------
-- 4) Pedidos de vídeo ("Quero vídeo sobre esse" + tipo e descrição da ideia)
-- ---------------------------------------------------------------------------
create table if not exists public.video_requests (
  id uuid primary key default gen_random_uuid(),
  anime_id uuid not null references public.animes (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  author_name text not null default 'Otaku',
  video_type text not null default 'analise',
  idea text check (idea is null or char_length(idea) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (anime_id, user_id)
);

alter table public.video_requests add column if not exists author_name text not null default 'Otaku';
alter table public.video_requests add column if not exists video_type text not null default 'analise';
alter table public.video_requests add column if not exists idea text;
alter table public.video_requests add column if not exists updated_at timestamptz not null default now();

-- ---------------------------------------------------------------------------
-- 4b) Configuração pública do site (LivePix / financiamento do projeto)
-- ---------------------------------------------------------------------------
create table if not exists public.site_settings (
  id smallint primary key default 1 check (id = 1),
  livepix_url text not null default '',
  support_message text not null default 'Apoie pelo LivePix para manter o site no ar, financiar melhorias e impulsionar novos vídeos!',
  monthly_goal_brl integer,
  updated_at timestamptz not null default now()
);

insert into public.site_settings (id)
values (1)
on conflict (id) do nothing;

-- ---------------------------------------------------------------------------
-- 5) Comentários nos animes
-- ---------------------------------------------------------------------------
create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  anime_id uuid not null references public.animes (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  author_name text not null,
  author_avatar text,
  body text not null check (char_length(trim(body)) >= 1 and char_length(body) <= 1000),
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- 6) Lista pessoal de "Animes que já vi" (para compartilhar com colegas e redes)
-- ---------------------------------------------------------------------------
create table if not exists public.watched_animes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  mal_id integer not null,
  title text not null,
  cover_url text not null,
  episodes integer,
  year integer,
  season text,
  type text,
  mal_score numeric(4, 2),
  score smallint check (score is null or (score >= 0 and score <= 10)),
  note text check (note is null or char_length(note) <= 280),
  created_at timestamptz not null default now(),
  unique (user_id, mal_id)
);

-- Índices para as consultas do site
create index if not exists animes_created_at_idx on public.animes (created_at desc);
create index if not exists ratings_anime_id_idx on public.ratings (anime_id);
create index if not exists ratings_user_id_idx on public.ratings (user_id);
create index if not exists video_requests_anime_id_idx on public.video_requests (anime_id);
create index if not exists video_requests_user_id_idx on public.video_requests (user_id);
create index if not exists comments_anime_id_idx on public.comments (anime_id, created_at desc);
create index if not exists watched_animes_user_id_idx on public.watched_animes (user_id, created_at desc);

-- Mantém "updated_at" sempre em dia
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists animes_set_updated_at on public.animes;
create trigger animes_set_updated_at
  before update on public.animes
  for each row execute function public.set_updated_at();

drop trigger if exists ratings_set_updated_at on public.ratings;
create trigger ratings_set_updated_at
  before update on public.ratings
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 7) Segurança (Row Level Security)
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.animes enable row level security;
alter table public.ratings enable row level security;
alter table public.video_requests enable row level security;
alter table public.site_settings enable row level security;
alter table public.comments enable row level security;
alter table public.watched_animes enable row level security;

drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own"
  on public.profiles for select
  to authenticated
  using ((select auth.uid()) = id);

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own"
  on public.profiles for update
  to authenticated
  using ((select auth.uid()) = id)
  with check (
    (select auth.uid()) = id
    and is_admin = (select p.is_admin from public.profiles p where p.id = (select auth.uid()))
  );

drop policy if exists "animes_select_all" on public.animes;
create policy "animes_select_all"
  on public.animes for select
  to anon, authenticated
  using (true);

drop policy if exists "animes_insert_admin" on public.animes;
create policy "animes_insert_admin"
  on public.animes for insert
  to authenticated
  with check (public.is_admin());

drop policy if exists "animes_update_admin" on public.animes;
create policy "animes_update_admin"
  on public.animes for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "animes_delete_admin" on public.animes;
create policy "animes_delete_admin"
  on public.animes for delete
  to authenticated
  using (public.is_admin());

drop policy if exists "ratings_select_all" on public.ratings;
create policy "ratings_select_all"
  on public.ratings for select
  to anon, authenticated
  using (true);

drop policy if exists "ratings_insert_own" on public.ratings;
create policy "ratings_insert_own"
  on public.ratings for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "ratings_update_own" on public.ratings;
create policy "ratings_update_own"
  on public.ratings for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "ratings_delete_own" on public.ratings;
create policy "ratings_delete_own"
  on public.ratings for delete
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "video_requests_select_all" on public.video_requests;
create policy "video_requests_select_all"
  on public.video_requests for select
  to anon, authenticated
  using (true);

drop policy if exists "video_requests_insert_own" on public.video_requests;
create policy "video_requests_insert_own"
  on public.video_requests for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "video_requests_update_own" on public.video_requests;
create policy "video_requests_update_own"
  on public.video_requests for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "video_requests_delete_own" on public.video_requests;
create policy "video_requests_delete_own"
  on public.video_requests for delete
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "site_settings_select_all" on public.site_settings;
create policy "site_settings_select_all"
  on public.site_settings for select
  to anon, authenticated
  using (true);

drop policy if exists "site_settings_upsert_admin" on public.site_settings;
create policy "site_settings_upsert_admin"
  on public.site_settings for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- Comentários: leitura pública, autor cria, autor ou admin apaga
drop policy if exists "comments_select_all" on public.comments;
create policy "comments_select_all"
  on public.comments for select
  to anon, authenticated
  using (true);

drop policy if exists "comments_insert_own" on public.comments;
create policy "comments_insert_own"
  on public.comments for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "comments_delete_own_or_admin" on public.comments;
create policy "comments_delete_own_or_admin"
  on public.comments for delete
  to authenticated
  using ((select auth.uid()) = user_id or public.is_admin());

-- Animes assistidos: leitura pública (para compartilhar link), cada um edita a sua lista
drop policy if exists "watched_select_all" on public.watched_animes;
create policy "watched_select_all"
  on public.watched_animes for select
  to anon, authenticated
  using (true);

drop policy if exists "watched_insert_own" on public.watched_animes;
create policy "watched_insert_own"
  on public.watched_animes for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "watched_update_own" on public.watched_animes;
create policy "watched_update_own"
  on public.watched_animes for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "watched_delete_own" on public.watched_animes;
create policy "watched_delete_own"
  on public.watched_animes for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- ---------------------------------------------------------------------------
-- 8) Visão com a média da galera, votos, pedidos de vídeo e comentários
-- ---------------------------------------------------------------------------
drop view if exists public.anime_stats;
create view public.anime_stats as
select
  a.id as anime_id,
  count(r.id)::int as rating_count,
  round(avg(r.score), 2)::float8 as rating_avg,
  (
    select count(*)
    from public.video_requests v
    where v.anime_id = a.id
  )::int as request_count,
  (
    select count(*)
    from public.comments c
    where c.anime_id = a.id
  )::int as comment_count
from public.animes a
left join public.ratings r on r.anime_id = a.id
group by a.id;

-- ---------------------------------------------------------------------------
-- 9) Permissões
-- ---------------------------------------------------------------------------
grant usage on schema public to anon, authenticated;

grant select on public.animes, public.ratings, public.video_requests, public.site_settings, public.comments, public.watched_animes to anon, authenticated;
grant insert, update, delete on public.animes, public.ratings, public.video_requests, public.site_settings, public.watched_animes to authenticated;
grant insert, delete on public.comments to authenticated;
grant select, update on public.profiles to authenticated;
grant select on public.anime_stats, public.public_profiles to anon, authenticated;

grant execute on function public.has_any_admin() to anon, authenticated;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.is_designated_admin_email(text) to anon, authenticated;
