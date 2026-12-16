-- Strength goals shown on the Wearables page. Values are added per user, never committed here.
create table if not exists public.lift_goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  label text not null,
  exercise_slugs text[] not null,
  start_weight_lb numeric not null,
  start_reps int not null,
  goal_low_lb numeric not null,
  goal_high_lb numeric not null,
  rep_min int not null,
  rep_max int not null,
  step_lb numeric not null default 5,
  start_date date not null,
  target_date date not null,
  position int not null default 0
);

alter table public.lift_goals enable row level security;

create policy "Users read own lift goals" on public.lift_goals
  for select using (auth.uid() = user_id);
