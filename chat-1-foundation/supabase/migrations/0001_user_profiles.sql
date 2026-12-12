-- Chat 1 · Identity & baselines
-- Idempotent: safe to run whether or not user_profiles already exists.

create table if not exists public.user_profiles (
  user_id             uuid primary key references auth.users (id) on delete cascade,
  full_name           text,
  unit_preference     text not null default 'imperial'
                        check (unit_preference in ('imperial', 'metric')),
  dob                 date,
  biological_sex      text check (biological_sex in ('male', 'female')),
  height_cm           numeric(5, 1) check (height_cm is null or height_cm between 90 and 250),
  weight_kg           numeric(5, 1) check (weight_kg is null or weight_kg between 30 and 400),
  activity_level      text check (activity_level in
                        ('sedentary', 'light', 'moderate', 'active', 'very_active')),
  primary_goal        text check (primary_goal in
                        ('hypertrophy', 'strength', 'fat_loss', 'endurance', 'maintenance')),
  available_equipment jsonb not null default '[]'::jsonb,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);

-- If the table pre-existed without these two columns:
alter table public.user_profiles add column if not exists full_name text;
alter table public.user_profiles add column if not exists unit_preference text not null default 'imperial';

-- ---------------------------------------------------------------- RLS
alter table public.user_profiles enable row level security;

drop policy if exists "Users can read their own profile" on public.user_profiles;
create policy "Users can read their own profile"
  on public.user_profiles for select
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can insert their own profile" on public.user_profiles;
create policy "Users can insert their own profile"
  on public.user_profiles for insert
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can update their own profile" on public.user_profiles;
create policy "Users can update their own profile"
  on public.user_profiles for update
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- ---------------------------------------------------------- updated_at
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists user_profiles_set_updated_at on public.user_profiles;
create trigger user_profiles_set_updated_at
  before update on public.user_profiles
  for each row execute function public.set_updated_at();

-- ------------------------------------- blank profile row on sign-up
-- A new auth user gets an empty row (primary_goal IS NULL), which is what
-- routes them into /onboarding. The onboarding action upserts either way.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.user_profiles (user_id)
  values (new.id)
  on conflict (user_id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
