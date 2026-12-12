-- Phase 2 (fitness core): schema tidy-up on top of the baseline.
-- NOT YET APPLIED to the live project. Additive and safe on empty tables;
-- every phase 2 table had zero rows when this was written (2026-12-12).
--
-- Vocabularies here must match lib/fitness/vocab.ts.

-- ================================================================ exercises

alter table public.exercises
  add column if not exists slug text,
  add column if not exists aliases text[] not null default '{}'::text[];

alter table public.exercises
  add constraint exercises_slug_key unique (slug),
  add constraint exercises_slug_format check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$');

-- Global (seeded) exercises need a slug; custom ones get one from the app.
alter table public.exercises alter column slug set not null;

alter table public.exercises
  add constraint exercises_primary_muscle_group_check check (primary_muscle_group in (
    'quads', 'hamstrings', 'glutes', 'adductors', 'abductors', 'calves',
    'chest', 'lats', 'upper_back', 'lower_back', 'traps',
    'front_delts', 'side_delts', 'rear_delts',
    'biceps', 'triceps', 'forearms', 'abs', 'obliques'
  )),
  add constraint exercises_secondary_muscle_groups_check check (secondary_muscle_groups <@ array[
    'quads', 'hamstrings', 'glutes', 'adductors', 'abductors', 'calves',
    'chest', 'lats', 'upper_back', 'lower_back', 'traps',
    'front_delts', 'side_delts', 'rear_delts',
    'biceps', 'triceps', 'forearms', 'abs', 'obliques'
  ]::text[]),
  add constraint exercises_movement_pattern_check check (movement_pattern in (
    'squat', 'hinge', 'lunge', 'hip_thrust', 'hip_extension', 'knee_extension', 'knee_flexion',
    'hip_abduction', 'hip_adduction', 'calf_raise',
    'horizontal_push', 'vertical_push', 'chest_fly',
    'horizontal_pull', 'vertical_pull', 'pullover', 'shrug',
    'lateral_raise', 'rear_delt_fly', 'front_raise',
    'elbow_flexion', 'elbow_extension', 'wrist',
    'core_flexion', 'core_anti_extension', 'core_rotation', 'back_extension', 'carry'
  )),
  -- Same words as onboarding's available_equipment.
  add constraint exercises_equipment_required_check check (equipment_required in (
    'barbell', 'dumbbell', 'cable', 'machine', 'bodyweight', 'kettlebell'
  )),
  add constraint exercises_name_length check (char_length(name) between 1 and 80);

-- Names: unique across the shared library, and unique within each person's
-- own custom exercises, so two people can each have a "Hip Thrust (band)".
alter table public.exercises drop constraint if exists exercises_name_key;
create unique index if not exists exercises_global_name_key
  on public.exercises (lower(name)) where not is_custom;
create unique index if not exists exercises_custom_name_key
  on public.exercises (created_by, lower(name)) where is_custom;

-- is_custom must be known for the indexes and RLS above.
update public.exercises set is_custom = false where is_custom is null;
alter table public.exercises
  alter column is_custom set default false,
  alter column is_custom set not null;

-- Swap lookups: same primary muscle and movement pattern.
create index if not exists idx_exercises_primary_pattern
  on public.exercises (primary_muscle_group, movement_pattern);

-- ============================================================ exercise_logs

-- Bodyweight moves have no load; null means "bodyweight only".
alter table public.exercise_logs alter column weight_kg drop not null;

alter table public.exercise_logs
  add column if not exists set_type text not null default 'working';

alter table public.exercise_logs
  add constraint exercise_logs_set_type_check check (set_type in ('warmup', 'working', 'drop')),
  add constraint exercise_logs_weight_check check (weight_kg is null or weight_kg >= 0),
  add constraint exercise_logs_reps_check check (reps >= 0),
  add constraint exercise_logs_rir_check check (rir is null or rir between 0 and 10),
  add constraint exercise_logs_set_number_check check (set_number >= 1);

-- A log's session must belong to the same user (composite FK).
alter table public.workout_sessions
  add constraint workout_sessions_id_user_id_key unique (id, user_id);

alter table public.exercise_logs
  add constraint exercise_logs_session_owner_fkey
  foreign key (session_id, user_id) references public.workout_sessions (id, user_id) on delete cascade;

alter table public.workout_sessions
  add constraint workout_sessions_rpe_check check (session_rpe is null or session_rpe between 1 and 10);

-- ========================================================= workout_programs

-- One active program per user. New programs start inactive; the app turns
-- one on with set_active_program(), which swaps in a single transaction.
update public.workout_programs set is_active = false where is_active is null;
alter table public.workout_programs
  alter column is_active set default false,
  alter column is_active set not null,
  add constraint workout_programs_name_check check (char_length(name) between 1 and 80);

create unique index if not exists workout_programs_one_active_per_user
  on public.workout_programs (user_id) where is_active;

-- day_index is the weekday: 0 = Monday ... 6 = Sunday. One workout per
-- weekday per program, so "today's workout" is a single lookup.
alter table public.program_workouts
  add constraint program_workouts_day_index_check check (day_index between 0 and 6),
  add constraint program_workouts_name_check check (char_length(name) between 1 and 60),
  add constraint program_workouts_target_exercises_is_array check (jsonb_typeof(target_exercises) = 'array'),
  add constraint program_workouts_program_day_key unique (program_id, day_index);

create or replace function public.set_active_program(p_program_id uuid)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.workout_programs
    where id = p_program_id and user_id = (select auth.uid())
  ) then
    raise exception 'program not found' using errcode = 'P0002';
  end if;

  update public.workout_programs set is_active = false
  where user_id = (select auth.uid()) and is_active and id <> p_program_id;

  update public.workout_programs set is_active = true
  where id = p_program_id and user_id = (select auth.uid());
end;
$$;

revoke all on function public.set_active_program(uuid) from public, anon;
grant execute on function public.set_active_program(uuid) to authenticated;

-- ================================================================== indexes

create index if not exists idx_workout_sessions_user_started
  on public.workout_sessions (user_id, started_at desc);
create index if not exists idx_exercise_logs_session
  on public.exercise_logs (session_id);
create index if not exists idx_workout_programs_user
  on public.workout_programs (user_id);

-- ===================================================================== RLS
-- Same rules as before, written with (select auth.uid()) so Postgres
-- evaluates it once per query instead of once per row, and scoped to
-- signed-in users only.

drop policy if exists "Users manage own profile" on public.user_profiles;
create policy "Users manage own profile" on public.user_profiles
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Read global or own exercises" on public.exercises;
create policy "Read global or own exercises" on public.exercises
  for select to authenticated
  using (is_custom = false or created_by = (select auth.uid()));

drop policy if exists "Insert custom exercises" on public.exercises;
create policy "Insert custom exercises" on public.exercises
  for insert to authenticated
  with check (is_custom = true and created_by = (select auth.uid()));

drop policy if exists "Update own custom exercises" on public.exercises;
create policy "Update own custom exercises" on public.exercises
  for update to authenticated
  using (is_custom = true and created_by = (select auth.uid()))
  with check (is_custom = true and created_by = (select auth.uid()));

drop policy if exists "Delete own custom exercises" on public.exercises;
create policy "Delete own custom exercises" on public.exercises
  for delete to authenticated
  using (is_custom = true and created_by = (select auth.uid()));

drop policy if exists "Users manage own programs" on public.workout_programs;
create policy "Users manage own programs" on public.workout_programs
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users manage own program workouts" on public.program_workouts;
create policy "Users manage own program workouts" on public.program_workouts
  for all to authenticated
  using (exists (
    select 1 from public.workout_programs wp
    where wp.id = program_workouts.program_id and wp.user_id = (select auth.uid())
  ))
  with check (exists (
    select 1 from public.workout_programs wp
    where wp.id = program_workouts.program_id and wp.user_id = (select auth.uid())
  ));

drop policy if exists "Users manage own sessions" on public.workout_sessions;
create policy "Users manage own sessions" on public.workout_sessions
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users manage own exercise logs" on public.exercise_logs;
create policy "Users manage own exercise logs" on public.exercise_logs
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- ======================================================= sign-up trigger
-- Pin search_path (Supabase security advisor) and tolerate a re-run.

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.user_profiles (user_id, full_name)
  values (new.id, new.raw_user_meta_data->>'full_name')
  on conflict (user_id) do nothing;
  return new;
end;
$$;
