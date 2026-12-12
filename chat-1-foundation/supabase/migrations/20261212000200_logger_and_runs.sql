-- =============================================================================
-- Phase 2d: live workout logger support and the manual run log.
--
-- NOT YET APPLIED. Apply after 20261212000000 and 20261212000100.
-- =============================================================================

-- ============================================================ workout_sessions

-- The session's own copy of the plan, taken when it starts. Later edits to
-- the program don't move a workout that's already under way, and exercises
-- added or swapped mid-session survive a reload.
alter table public.workout_sessions
  add column if not exists planned_exercises jsonb not null default '[]'::jsonb,
  add constraint workout_sessions_planned_is_array check (jsonb_typeof(planned_exercises) = 'array'),
  add constraint workout_sessions_notes_length check (notes is null or char_length(notes) <= 2000),
  add constraint workout_sessions_completed_after_start check (completed_at is null or completed_at >= started_at);

-- At most one unfinished session per user, so "resume" is never ambiguous.
create unique index if not exists workout_sessions_one_open_per_user
  on public.workout_sessions (user_id) where completed_at is null;

-- "Last time" lookups go through idx_exercise_logs_user_history
-- (user_id, exercise_id, logged_at desc), which already exists.

-- ============================================================= cardio_sessions

create table if not exists public.cardio_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  performed_on date not null,
  kind text not null default 'easy',
  distance_km numeric(6,2) not null,
  duration_sec integer not null,
  avg_hr integer,
  rpe numeric(3,1),
  notes text,
  created_at timestamptz not null default now(),
  constraint cardio_sessions_kind_check check (kind in ('easy', 'long', 'other')),
  constraint cardio_sessions_distance_check check (distance_km > 0 and distance_km <= 500),
  constraint cardio_sessions_duration_check check (duration_sec > 0 and duration_sec <= 86400),
  constraint cardio_sessions_hr_check check (avg_hr is null or avg_hr between 30 and 250),
  constraint cardio_sessions_rpe_check check (rpe is null or rpe between 1 and 10),
  constraint cardio_sessions_notes_length check (notes is null or char_length(notes) <= 2000)
);

alter table public.cardio_sessions enable row level security;

create policy "Users manage own cardio sessions" on public.cardio_sessions
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create index if not exists idx_cardio_sessions_user_date
  on public.cardio_sessions (user_id, performed_on desc);
