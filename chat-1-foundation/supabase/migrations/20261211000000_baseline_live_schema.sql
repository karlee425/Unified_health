-- Baseline: the public schema as it exists in the live Supabase project
-- ("Unified health and wellness"), read from the database catalog on 2026-12-12.
--
-- ALREADY APPLIED. Do not run this against the live project. It exists so
-- the repo's migration history starts from what is really there, and later
-- phase 2 migrations apply on top of it. If you use the Supabase CLI, mark it
-- as applied once with:
--   supabase migration repair --status applied 20261211000000
--
-- It replaces supabase/migrations/0001_user_profiles.sql, which never matched
-- the live table (different activity_level / biological_sex values, different
-- policies, no updated_at trigger).

create extension if not exists "uuid-ossp" with schema extensions;

-- ===================================================================== tables

create table public.user_profiles (
  user_id uuid not null,
  full_name text,
  dob date,
  biological_sex text,
  height_cm numeric(5,2),
  weight_kg numeric(5,2),
  activity_level text,
  primary_goal text,
  available_equipment jsonb default '["bodyweight"]'::jsonb,
  unit_preference text default 'imperial'::text,
  created_at timestamp with time zone default now(),
  updated_at timestamp with time zone default now(),
  constraint user_profiles_pkey PRIMARY KEY (user_id),
  constraint user_profiles_activity_level_check CHECK ((activity_level = ANY (ARRAY['sedentary'::text, 'lightly_active'::text, 'moderately_active'::text, 'very_active'::text, 'athlete'::text]))),
  constraint user_profiles_biological_sex_check CHECK ((biological_sex = ANY (ARRAY['male'::text, 'female'::text, 'other'::text]))),
  constraint user_profiles_primary_goal_check CHECK ((primary_goal = ANY (ARRAY['hypertrophy'::text, 'strength'::text, 'fat_loss'::text, 'endurance'::text, 'maintenance'::text]))),
  constraint user_profiles_unit_preference_check CHECK ((unit_preference = ANY (ARRAY['imperial'::text, 'metric'::text]))),
  constraint user_profiles_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
);
alter table public.user_profiles enable row level security;

create table public.exercises (
  id uuid default uuid_generate_v4() not null,
  name text not null,
  primary_muscle_group text not null,
  secondary_muscle_groups text[] default '{}'::text[],
  movement_pattern text not null,
  equipment_required text not null,
  biomechanical_notes text,
  is_custom boolean default false,
  created_by uuid,
  created_at timestamp with time zone default now(),
  constraint exercises_pkey PRIMARY KEY (id),
  constraint exercises_name_key UNIQUE (name),
  constraint exercises_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL
);
alter table public.exercises enable row level security;

create table public.workout_programs (
  id uuid default uuid_generate_v4() not null,
  user_id uuid not null,
  name text not null,
  goal text,
  split_type text,
  is_active boolean default true,
  created_at timestamp with time zone default now(),
  constraint workout_programs_pkey PRIMARY KEY (id),
  constraint workout_programs_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
);
alter table public.workout_programs enable row level security;

create table public.program_workouts (
  id uuid default uuid_generate_v4() not null,
  program_id uuid not null,
  day_index integer not null,
  name text not null,
  target_exercises jsonb default '[]'::jsonb not null,
  created_at timestamp with time zone default now(),
  constraint program_workouts_pkey PRIMARY KEY (id),
  constraint program_workouts_program_id_fkey FOREIGN KEY (program_id) REFERENCES workout_programs(id) ON DELETE CASCADE
);
alter table public.program_workouts enable row level security;

create table public.workout_sessions (
  id uuid default uuid_generate_v4() not null,
  user_id uuid not null,
  program_workout_id uuid,
  workout_name text not null,
  started_at timestamp with time zone default now(),
  completed_at timestamp with time zone,
  session_rpe numeric(3,1),
  notes text,
  constraint workout_sessions_pkey PRIMARY KEY (id),
  constraint workout_sessions_program_workout_id_fkey FOREIGN KEY (program_workout_id) REFERENCES program_workouts(id) ON DELETE SET NULL,
  constraint workout_sessions_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
);
alter table public.workout_sessions enable row level security;

create table public.exercise_logs (
  id uuid default uuid_generate_v4() not null,
  session_id uuid not null,
  user_id uuid not null,
  exercise_id uuid not null,
  set_number integer not null,
  weight_kg numeric(6,2) not null,
  reps integer not null,
  rir numeric(3,1),
  is_substituted boolean default false,
  original_exercise_id uuid,
  logged_at timestamp with time zone default now(),
  constraint exercise_logs_pkey PRIMARY KEY (id),
  constraint exercise_logs_exercise_id_fkey FOREIGN KEY (exercise_id) REFERENCES exercises(id) ON DELETE RESTRICT,
  constraint exercise_logs_original_exercise_id_fkey FOREIGN KEY (original_exercise_id) REFERENCES exercises(id) ON DELETE SET NULL,
  constraint exercise_logs_session_id_fkey FOREIGN KEY (session_id) REFERENCES workout_sessions(id) ON DELETE CASCADE,
  constraint exercise_logs_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
);
alter table public.exercise_logs enable row level security;

create table public.nutrition_targets (
  id uuid default uuid_generate_v4() not null,
  user_id uuid not null,
  calories integer not null,
  protein_g integer not null,
  carbs_g integer not null,
  fats_g integer not null,
  fiber_g integer default 30,
  calculation_method text default 'mifflin_st_jeor'::text,
  effective_date date default CURRENT_DATE,
  created_at timestamp with time zone default now(),
  constraint nutrition_targets_pkey PRIMARY KEY (id),
  constraint nutrition_targets_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
);
alter table public.nutrition_targets enable row level security;

create table public.recipes (
  id uuid default uuid_generate_v4() not null,
  user_id uuid not null,
  name text not null,
  total_servings numeric(5,2) default 1 not null,
  ingredients jsonb default '[]'::jsonb not null,
  per_serving_calories numeric(7,2) not null,
  per_serving_protein_g numeric(6,2) not null,
  per_serving_carbs_g numeric(6,2) not null,
  per_serving_fats_g numeric(6,2) not null,
  created_at timestamp with time zone default now(),
  constraint recipes_pkey PRIMARY KEY (id),
  constraint recipes_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
);
alter table public.recipes enable row level security;

create table public.saved_meals (
  id uuid default uuid_generate_v4() not null,
  user_id uuid not null,
  name text not null,
  items jsonb default '[]'::jsonb not null,
  total_calories numeric(7,2) not null,
  total_protein_g numeric(6,2) not null,
  total_carbs_g numeric(6,2) not null,
  total_fats_g numeric(6,2) not null,
  created_at timestamp with time zone default now(),
  constraint saved_meals_pkey PRIMARY KEY (id),
  constraint saved_meals_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
);
alter table public.saved_meals enable row level security;

create table public.food_logs (
  id uuid default uuid_generate_v4() not null,
  user_id uuid not null,
  logged_date date default CURRENT_DATE not null,
  meal_slot text,
  entry_method text,
  food_name text not null,
  serving_multiplier numeric(5,2) default 1.0,
  calories numeric(7,2) not null,
  protein_g numeric(6,2) not null,
  carbs_g numeric(6,2) not null,
  fats_g numeric(6,2) not null,
  photo_url text,
  raw_input_text text,
  ai_confidence_score numeric(3,2),
  created_at timestamp with time zone default now(),
  constraint food_logs_pkey PRIMARY KEY (id),
  constraint food_logs_entry_method_check CHECK ((entry_method = ANY (ARRAY['search'::text, 'nlp_text'::text, 'photo_vision'::text, 'recipe_portion'::text, 'saved_meal'::text]))),
  constraint food_logs_meal_slot_check CHECK ((meal_slot = ANY (ARRAY['breakfast'::text, 'lunch'::text, 'dinner'::text, 'snack'::text]))),
  constraint food_logs_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
);
alter table public.food_logs enable row level security;

create table public.journal_entries (
  id uuid default uuid_generate_v4() not null,
  user_id uuid not null,
  content text not null,
  mood_score integer,
  ai_tags text[] default '{}'::text[],
  created_at timestamp with time zone default now(),
  constraint journal_entries_pkey PRIMARY KEY (id),
  constraint journal_entries_mood_score_check CHECK (((mood_score >= 1) AND (mood_score <= 5))),
  constraint journal_entries_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
);
alter table public.journal_entries enable row level security;

create table public.therapy_chat_sessions (
  id uuid default uuid_generate_v4() not null,
  user_id uuid not null,
  title text default 'Reflection Session'::text,
  intent_mode text default 'listen'::text not null,
  tone_mode text default 'soft'::text not null,
  created_at timestamp with time zone default now(),
  constraint therapy_chat_sessions_pkey PRIMARY KEY (id),
  constraint therapy_chat_sessions_intent_mode_check CHECK ((intent_mode = ANY (ARRAY['listen'::text, 'feedback'::text]))),
  constraint therapy_chat_sessions_tone_mode_check CHECK ((tone_mode = ANY (ARRAY['soft'::text, 'harsh'::text]))),
  constraint therapy_chat_sessions_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
);
alter table public.therapy_chat_sessions enable row level security;

create table public.therapy_chat_messages (
  id uuid default uuid_generate_v4() not null,
  session_id uuid not null,
  user_id uuid not null,
  role text not null,
  content text not null,
  intent_mode_snapshot text,
  tone_mode_snapshot text,
  created_at timestamp with time zone default now(),
  constraint therapy_chat_messages_pkey PRIMARY KEY (id),
  constraint therapy_chat_messages_intent_mode_snapshot_check CHECK ((intent_mode_snapshot = ANY (ARRAY['listen'::text, 'feedback'::text]))),
  constraint therapy_chat_messages_role_check CHECK ((role = ANY (ARRAY['user'::text, 'assistant'::text]))),
  constraint therapy_chat_messages_tone_mode_snapshot_check CHECK ((tone_mode_snapshot = ANY (ARRAY['soft'::text, 'harsh'::text]))),
  constraint therapy_chat_messages_session_id_fkey FOREIGN KEY (session_id) REFERENCES therapy_chat_sessions(id) ON DELETE CASCADE,
  constraint therapy_chat_messages_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
);
alter table public.therapy_chat_messages enable row level security;

create table public.wearable_connections (
  id uuid default uuid_generate_v4() not null,
  user_id uuid not null,
  provider text not null,
  provider_user_id text,
  access_token_encrypted text not null,
  refresh_token_encrypted text,
  token_expires_at timestamp with time zone,
  last_synced_at timestamp with time zone,
  created_at timestamp with time zone default now(),
  constraint wearable_connections_pkey PRIMARY KEY (id),
  constraint wearable_connections_user_id_provider_key UNIQUE (user_id, provider),
  constraint wearable_connections_provider_check CHECK ((provider = ANY (ARRAY['whoop'::text, 'garmin'::text, 'oura'::text]))),
  constraint wearable_connections_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
);
alter table public.wearable_connections enable row level security;

create table public.daily_biometrics (
  id uuid default uuid_generate_v4() not null,
  user_id uuid not null,
  date date not null,
  provider text not null,
  recovery_score numeric(5,2),
  hrv_ms numeric(6,2),
  resting_hr integer,
  sleep_duration_min integer,
  sleep_quality_score numeric(5,2),
  strain_score numeric(5,2),
  raw_payload jsonb,
  created_at timestamp with time zone default now(),
  constraint daily_biometrics_pkey PRIMARY KEY (id),
  constraint daily_biometrics_user_id_date_provider_key UNIQUE (user_id, date, provider),
  constraint daily_biometrics_provider_check CHECK ((provider = ANY (ARRAY['whoop'::text, 'garmin'::text, 'oura'::text]))),
  constraint daily_biometrics_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
);
alter table public.daily_biometrics enable row level security;

create table public.daily_briefings (
  id uuid default uuid_generate_v4() not null,
  user_id uuid not null,
  date date default CURRENT_DATE not null,
  summary_markdown text not null,
  workout_adjustment_suggestion text,
  nutrition_adjustment_suggestion text,
  generated_at timestamp with time zone default now(),
  constraint daily_briefings_pkey PRIMARY KEY (id),
  constraint daily_briefings_user_id_date_key UNIQUE (user_id, date),
  constraint daily_briefings_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
);
alter table public.daily_briefings enable row level security;

-- ==================================================================== indexes

create index idx_exercise_logs_user_history on public.exercise_logs using btree (user_id, exercise_id, logged_at desc);
create index idx_food_logs_user_date on public.food_logs using btree (user_id, logged_date desc);

-- =================================================================== policies

create policy "Users manage own profile" on public.user_profiles for all to public
  using ((auth.uid() = user_id));
create policy "Read global or own exercises" on public.exercises for select to public
  using (((is_custom = false) or (created_by = auth.uid())));
create policy "Insert custom exercises" on public.exercises for insert to public
  with check (((is_custom = true) and (created_by = auth.uid())));
create policy "Update own custom exercises" on public.exercises for update to public
  using (((is_custom = true) and (created_by = auth.uid())));
create policy "Users manage own programs" on public.workout_programs for all to public
  using ((auth.uid() = user_id));
create policy "Users manage own program workouts" on public.program_workouts for all to public
  using ((exists (select 1 from workout_programs wp
    where ((wp.id = program_workouts.program_id) and (wp.user_id = auth.uid())))));
create policy "Users manage own sessions" on public.workout_sessions for all to public
  using ((auth.uid() = user_id));
create policy "Users manage own exercise logs" on public.exercise_logs for all to public
  using ((auth.uid() = user_id));
create policy "Users manage own nutrition targets" on public.nutrition_targets for all to public
  using ((auth.uid() = user_id));
create policy "Users manage own recipes" on public.recipes for all to public
  using ((auth.uid() = user_id));
create policy "Users manage own saved meals" on public.saved_meals for all to public
  using ((auth.uid() = user_id));
create policy "Users manage own food logs" on public.food_logs for all to public
  using ((auth.uid() = user_id));
create policy "Users manage own journal entries" on public.journal_entries for all to public
  using ((auth.uid() = user_id));
create policy "Users manage own chat sessions" on public.therapy_chat_sessions for all to public
  using ((auth.uid() = user_id));
create policy "Users manage own chat messages" on public.therapy_chat_messages for all to public
  using ((auth.uid() = user_id));
create policy "Users manage own wearable connections" on public.wearable_connections for all to public
  using ((auth.uid() = user_id));
create policy "Users manage own biometrics" on public.daily_biometrics for all to public
  using ((auth.uid() = user_id));
create policy "Users manage own briefings" on public.daily_briefings for all to public
  using ((auth.uid() = user_id));

-- ========================================================= sign-up trigger

-- New auth user -> blank profile row (primary_goal is null), which routes
-- them into /onboarding. The onboarding action upserts either way.
create or replace function public.handle_new_user()
 returns trigger
 language plpgsql
 security definer
as $function$
BEGIN
    INSERT INTO public.user_profiles (user_id, full_name)
    VALUES (NEW.id, NEW.raw_user_meta_data->>'full_name');
    RETURN NEW;
END;
$function$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
