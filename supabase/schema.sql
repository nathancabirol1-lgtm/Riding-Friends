-- Riding Friends : structure initiale de la base de données
-- À coller dans Supabase > SQL Editor, puis à exécuter une seule fois.
-- Les positions précises ne sont pas stockées dans cette première version.

create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique,
  display_name text,
  bio text,
  avatar_url text,
  scooter_model text,
  show_nearby boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.rides (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  description text,
  meeting_area text,
  starts_at timestamptz not null,
  max_participants integer check (max_participants is null or max_participants > 0),
  created_at timestamptz not null default now()
);

create table if not exists public.ride_participants (
  ride_id uuid not null references public.rides(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (ride_id, user_id)
);

create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles(id) on delete cascade,
  content text not null check (char_length(content) between 1 and 5000),
  created_at timestamptz not null default now()
);

create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  content text not null check (char_length(content) between 1 and 2000),
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
alter table public.rides enable row level security;
alter table public.ride_participants enable row level security;
alter table public.posts enable row level security;
alter table public.comments enable row level security;

drop policy if exists "Profiles are viewable" on public.profiles;
create policy "Profiles are viewable" on public.profiles
  for select to authenticated using (true);

drop policy if exists "Users create their profile" on public.profiles;
create policy "Users create their profile" on public.profiles
  for insert to authenticated with check (auth.uid() = id);

drop policy if exists "Users update their profile" on public.profiles;
create policy "Users update their profile" on public.profiles
  for update to authenticated using (auth.uid() = id) with check (auth.uid() = id);

drop policy if exists "Rides are viewable" on public.rides;
create policy "Rides are viewable" on public.rides
  for select to authenticated using (true);

drop policy if exists "Users create rides" on public.rides;
create policy "Users create rides" on public.rides
  for insert to authenticated with check (auth.uid() = creator_id);

drop policy if exists "Creators update rides" on public.rides;
create policy "Creators update rides" on public.rides
  for update to authenticated using (auth.uid() = creator_id) with check (auth.uid() = creator_id);

drop policy if exists "Creators delete rides" on public.rides;
create policy "Creators delete rides" on public.rides
  for delete to authenticated using (auth.uid() = creator_id);

drop policy if exists "Participants are viewable" on public.ride_participants;
create policy "Participants are viewable" on public.ride_participants
  for select to authenticated using (true);

drop policy if exists "Users join rides as themselves" on public.ride_participants;
create policy "Users join rides as themselves" on public.ride_participants
  for insert to authenticated with check (auth.uid() = user_id);

drop policy if exists "Users leave rides as themselves" on public.ride_participants;
create policy "Users leave rides as themselves" on public.ride_participants
  for delete to authenticated using (auth.uid() = user_id);

drop policy if exists "Posts are viewable" on public.posts;
create policy "Posts are viewable" on public.posts
  for select to authenticated using (true);

drop policy if exists "Users create posts" on public.posts;
create policy "Users create posts" on public.posts
  for insert to authenticated with check (auth.uid() = author_id);

drop policy if exists "Authors update posts" on public.posts;
create policy "Authors update posts" on public.posts
  for update to authenticated using (auth.uid() = author_id) with check (auth.uid() = author_id);

drop policy if exists "Authors delete posts" on public.posts;
create policy "Authors delete posts" on public.posts
  for delete to authenticated using (auth.uid() = author_id);

drop policy if exists "Comments are viewable" on public.comments;
create policy "Comments are viewable" on public.comments
  for select to authenticated using (true);

drop policy if exists "Users create comments" on public.comments;
create policy "Users create comments" on public.comments
  for insert to authenticated with check (auth.uid() = author_id);

drop policy if exists "Authors delete comments" on public.comments;
create policy "Authors delete comments" on public.comments
  for delete to authenticated using (auth.uid() = author_id);
