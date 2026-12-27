-- Additive only: new phone_* tables. Existing AKWANTUO tables and data are not touched.
-- Wallet, shop, assets, Chale chat, phone numbers and properties already exist and are reused through their akwantuo_* functions.
-- NOTE: this migration is ALREADY APPLIED to the AKWANTUO database (version 20261223002521). It is stored here so the repo matches the database. Do not apply it again.

create table if not exists public.phone_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  settings jsonb not null default '{}'::jsonb,
  installed_apps text[] not null default array['bank','id','phone','msg','camera','photos','contacts','clock','maps','calc','store','set'],
  face_id_enabled boolean not null default false,
  updated_at timestamptz not null default now()
);

create table if not exists public.phone_notes (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  title text not null default '' check (char_length(title) <= 40),
  body text not null default '' check (char_length(body) <= 20000),
  updated_at timestamptz not null default now()
);

create table if not exists public.phone_alarms (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  at_time text not null check (at_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  label text not null default '' check (char_length(label) <= 20),
  enabled boolean not null default true
);

create table if not exists public.phone_calls (
  id bigint generated always as identity primary key,
  owner_id uuid not null references auth.users(id) on delete cascade,
  contact text not null check (char_length(contact) <= 60),
  direction text not null check (direction in ('out','in','missed')),
  created_at timestamptz not null default now()
);
create index if not exists phone_calls_owner_idx on public.phone_calls (owner_id, created_at desc);

create table if not exists public.phone_photos (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  storage_path text not null,
  favourite boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists phone_photos_owner_idx on public.phone_photos (owner_id, created_at desc);

create table if not exists public.phone_social (
  user_id uuid primary key references auth.users(id) on delete cascade,
  username text not null unique check (username ~ '^[a-z0-9_]{3,20}$'),
  full_name text not null check (char_length(full_name) between 2 and 30),
  bio text not null default '' check (char_length(bio) <= 80)
);

create table if not exists public.phone_posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references auth.users(id) on delete cascade,
  caption text not null default '' check (char_length(caption) <= 300),
  image_path text,
  created_at timestamptz not null default now()
);
create index if not exists phone_posts_author_idx on public.phone_posts (author_id, created_at desc);

create table if not exists public.phone_follows (
  follower_id uuid not null references auth.users(id) on delete cascade,
  followed_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, followed_id),
  check (follower_id <> followed_id)
);
create index if not exists phone_follows_followed_idx on public.phone_follows (followed_id);

alter table public.phone_settings enable row level security;
alter table public.phone_notes    enable row level security;
alter table public.phone_alarms   enable row level security;
alter table public.phone_calls    enable row level security;
alter table public.phone_photos   enable row level security;
alter table public.phone_social   enable row level security;
alter table public.phone_posts    enable row level security;
alter table public.phone_follows  enable row level security;

revoke all on table public.phone_settings, public.phone_notes, public.phone_alarms, public.phone_calls,
  public.phone_photos, public.phone_social, public.phone_posts, public.phone_follows from anon;

create policy "phone settings own" on public.phone_settings for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "phone notes own" on public.phone_notes for all to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy "phone alarms own" on public.phone_alarms for all to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy "phone calls own" on public.phone_calls for all to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy "phone photos own" on public.phone_photos for all to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));

create policy "social read" on public.phone_social for select to authenticated using (true);
create policy "social insert own" on public.phone_social for insert to authenticated with check (user_id = (select auth.uid()));
create policy "social update own" on public.phone_social for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "posts read" on public.phone_posts for select to authenticated using (true);
create policy "posts insert own" on public.phone_posts for insert to authenticated with check (author_id = (select auth.uid()));
create policy "posts delete own" on public.phone_posts for delete to authenticated using (author_id = (select auth.uid()));
create policy "follows read own" on public.phone_follows for select to authenticated
  using (follower_id = (select auth.uid()) or followed_id = (select auth.uid()));
create policy "follows insert own" on public.phone_follows for insert to authenticated with check (follower_id = (select auth.uid()));
create policy "follows delete own" on public.phone_follows for delete to authenticated using (follower_id = (select auth.uid()));

insert into storage.buckets (id, name, public) values ('phone-photos', 'phone-photos', false) on conflict (id) do nothing;
insert into storage.buckets (id, name, public) values ('vibes-posts', 'vibes-posts', false) on conflict (id) do nothing;

create policy "phone photos read own" on storage.objects for select to authenticated
  using (bucket_id = 'phone-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "phone photos insert own" on storage.objects for insert to authenticated
  with check (bucket_id = 'phone-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "phone photos delete own" on storage.objects for delete to authenticated
  using (bucket_id = 'phone-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "vibes posts read" on storage.objects for select to authenticated using (bucket_id = 'vibes-posts');
create policy "vibes posts insert own" on storage.objects for insert to authenticated
  with check (bucket_id = 'vibes-posts' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "vibes posts delete own" on storage.objects for delete to authenticated
  using (bucket_id = 'vibes-posts' and (storage.foldername(name))[1] = (select auth.uid())::text);
