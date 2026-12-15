-- Weekly meal plans (nutrition phase 2): one plan per user per week.

create table if not exists public.meal_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  week_start date not null,
  plan jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint meal_plans_user_week_key unique (user_id, week_start),
  constraint meal_plans_week_start_monday check (extract(isodow from week_start) = 1),
  constraint meal_plans_plan_size check (pg_column_size(plan) < 200000)
);

alter table public.meal_plans enable row level security;

create policy "Users manage own meal plans" on public.meal_plans for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- Logging a planned built-in dish.
alter table public.food_logs drop constraint if exists food_logs_entry_method_check;
alter table public.food_logs add constraint food_logs_entry_method_check
  check (entry_method = any (array[
    'search', 'nlp_text', 'photo_vision', 'recipe_portion', 'saved_meal', 'hand_portion', 'quick_add', 'meal_plan'
  ]));
