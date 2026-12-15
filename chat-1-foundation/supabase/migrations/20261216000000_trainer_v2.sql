-- Trainer v2: a functional fitness day, a run schedule, new run kinds, and
-- one transaction for changes approved in the trainer chat. Additive only.
-- Vocabularies must match lib/fitness/runs.ts and lib/trainer/options.ts.

-- ===================================================== trainer_preferences

alter table public.trainer_preferences
  -- Weekday (0 = Monday) that is a functional fitness session, or null.
  add column if not exists functional_day integer,
  -- [{ "day_index": 0-6, "kind": "easy" | "moderate" | "tempo" | "long" }]
  add column if not exists runs jsonb not null default '[]'::jsonb;

alter table public.trainer_preferences
  drop constraint if exists trainer_preferences_functional_day_check,
  add constraint trainer_preferences_functional_day_check check (
    functional_day is null or (functional_day between 0 and 6 and functional_day = any (training_days))
  ),
  drop constraint if exists trainer_preferences_runs_check,
  add constraint trainer_preferences_runs_check check (
    jsonb_typeof(runs) = 'array' and jsonb_array_length(runs) <= 7
  );

-- ========================================================== cardio_sessions

alter table public.cardio_sessions
  drop constraint if exists cardio_sessions_kind_check,
  add constraint cardio_sessions_kind_check check (kind in ('easy', 'moderate', 'tempo', 'long', 'other'));

-- ================================================== apply_trainer_changes

-- Saves days changed by an approved trainer-chat proposal (and the run
-- schedule, when it changed) in one transaction. The app validates the
-- changes first; this only writes. Runs as the caller, so RLS applies.
create or replace function public.apply_trainer_changes(
  p_program_id uuid,
  p_days jsonb,
  p_runs jsonb
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_day record;
  v_count integer;
begin
  if not exists (select 1 from public.workout_programs where id = p_program_id) then
    raise exception 'program not found' using errcode = 'P0002';
  end if;

  for v_day in
    select *
    from jsonb_to_recordset(coalesce(p_days, '[]'::jsonb))
      as d(id uuid, day_index integer, name text, target_exercises jsonb)
  loop
    update public.program_workouts
    set day_index = v_day.day_index,
        name = v_day.name,
        target_exercises = v_day.target_exercises
    where id = v_day.id and program_id = p_program_id;
    get diagnostics v_count = row_count;
    if v_count <> 1 then
      raise exception 'program day not found' using errcode = 'P0002';
    end if;
  end loop;

  if p_runs is not null then
    update public.trainer_preferences
    set runs = p_runs, updated_at = now()
    where user_id = (select auth.uid());
  end if;
end;
$$;

revoke all on function public.apply_trainer_changes(uuid, jsonb, jsonb) from public, anon;
grant execute on function public.apply_trainer_changes(uuid, jsonb, jsonb) to authenticated;
