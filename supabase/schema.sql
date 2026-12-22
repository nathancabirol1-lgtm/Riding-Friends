-- Schéma de départ Riding Friends. À exécuter dans Supabase > SQL Editor.
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique not null,
  city text,
  scooter_model text,
  bio text,
  share_location boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.rides (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  city text not null,
  meeting_point text,
  starts_at timestamptz not null,
  skill_level text not null default 'Ouvert à tous',
  description text,
  created_at timestamptz not null default now()
);

create table if not exists public.ride_members (
  ride_id uuid references public.rides(id) on delete cascade,
  user_id uuid references public.profiles(id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (ride_id, user_id)
);

alter table public.profiles enable row level security;
alter table public.rides enable row level security;
alter table public.ride_members enable row level security;

-- Les profils sont lisibles par les membres authentifiés. Seul le propriétaire modifie son profil.
create policy "Profiles readable by authenticated users" on public.profiles
for select to authenticated using (true);
create policy "Users create own profile" on public.profiles
for insert to authenticated with check (auth.uid() = id);
create policy "Users update own profile" on public.profiles
for update to authenticated using (auth.uid() = id) with check (auth.uid() = id);

create policy "Rides readable by everyone" on public.rides
for select using (true);
create policy "Authenticated users create rides" on public.rides
for insert to authenticated with check (auth.uid() = creator_id);
create policy "Creators update own rides" on public.rides
for update to authenticated using (auth.uid() = creator_id) with check (auth.uid() = creator_id);
create policy "Creators delete own rides" on public.rides
for delete to authenticated using (auth.uid() = creator_id);

create policy "Ride memberships readable" on public.ride_members
for select to authenticated using (true);
create policy "Users join as themselves" on public.ride_members
for insert to authenticated with check (auth.uid() = user_id);
create policy "Users leave themselves" on public.ride_members
for delete to authenticated using (auth.uid() = user_id);

-- IMPORTANT : aucune coordonnée GPS précise n'est stockée dans ce schéma de départ.
