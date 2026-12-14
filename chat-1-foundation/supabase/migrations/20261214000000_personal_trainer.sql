-- Personal trainer: questionnaire answers, generated programs and nutrition
-- targets. Additive only. Vocabularies must match lib/trainer/options.ts and
-- lib/onboarding/options.ts.

-- ===================================================== trainer_preferences

create table if not exists public.trainer_preferences (
  user_id uuid primary key references auth.users (id) on delete cascade,
  experience text not null
    check (experience in ('beginner', 'intermediate', 'advanced')),
  emphasis text not null default 'balanced'
    check (emphasis in ('balanced', 'glutes', 'lower', 'upper')),
  session_minutes integer not null
    check (session_minutes in (30, 45, 60, 75, 90)),
  -- Weekdays, 0 = Monday ... 6 = Sunday, as in program_workouts.day_index.
  training_days integer[] not null
    check (
      cardinality(training_days) between 2 and 6
      and training_days <@ array[0, 1, 2, 3, 4, 5, 6]
    ),
  updated_at timestamptz not null default now()
);

alter table public.trainer_preferences enable row level security;

drop policy if exists "Users manage own trainer preferences" on public.trainer_preferences;
create policy "Users manage own trainer preferences" on public.trainer_preferences
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- ========================================================= workout_programs

-- Where a program came from, so the trainer can show its own plan.
alter table public.workout_programs
  add column if not exists source text not null default 'manual';

alter table public.workout_programs
  drop constraint if exists workout_programs_source_check,
  add constraint workout_programs_source_check check (source in ('manual', 'trainer'));

-- Creates a program and its days, then makes it the active one, in one
-- transaction. Runs as the caller, so RLS applies to every insert.
create or replace function public.create_trainer_program(
  p_name text,
  p_goal text,
  p_split text,
  p_days jsonb
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_program_id uuid;
begin
  if jsonb_typeof(p_days) <> 'array' or jsonb_array_length(p_days) = 0 then
    raise exception 'a program needs at least one day' using errcode = '22023';
  end if;

  insert into public.workout_programs (user_id, name, goal, split_type, is_active, source)
  values ((select auth.uid()), p_name, p_goal, p_split, false, 'trainer')
  returning id into v_program_id;

  insert into public.program_workouts (program_id, day_index, name, target_exercises)
  select v_program_id, d.day_index, d.name, d.target_exercises
  from jsonb_to_recordset(p_days) as d(day_index integer, name text, target_exercises jsonb);

  perform public.set_active_program(v_program_id);
  return v_program_id;
end;
$$;

revoke all on function public.create_trainer_program(text, text, text, jsonb) from public, anon;
grant execute on function public.create_trainer_program(text, text, text, jsonb) to authenticated;

-- ======================================================== nutrition_targets

alter table public.nutrition_targets
  add column if not exists goal text,
  add column if not exists bmr_kcal integer,
  add column if not exists maintenance_kcal integer;

alter table public.nutrition_targets
  drop constraint if exists nutrition_targets_values_check,
  add constraint nutrition_targets_values_check check (
    calories between 800 and 8000
    and protein_g between 0 and 600
    and carbs_g between 0 and 1200
    and fats_g between 0 and 400
    and (fiber_g is null or fiber_g between 0 and 150)
  ),
  drop constraint if exists nutrition_targets_goal_check,
  add constraint nutrition_targets_goal_check check (
    goal is null or goal in ('hypertrophy', 'strength', 'fat_loss', 'endurance', 'maintenance')
  );

-- "Current targets" is the newest row per person.
create index if not exists idx_nutrition_targets_user_latest
  on public.nutrition_targets (user_id, effective_date desc, created_at desc);

drop policy if exists "Users manage own nutrition targets" on public.nutrition_targets;
create policy "Users manage own nutrition targets" on public.nutrition_targets
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
