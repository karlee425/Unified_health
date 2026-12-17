create table if not exists public.mind_checkins (
  user_id uuid not null references auth.users (id) on delete cascade,
  date date not null,
  mood text not null check (mood in ('low', 'flat', 'ok', 'good')),
  primary key (user_id, date)
);

create table if not exists public.mind_journal (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  entry text not null check (char_length(entry) between 1 and 5000),
  created_at timestamptz not null default now()
);

alter table public.mind_checkins enable row level security;
alter table public.mind_journal enable row level security;

create policy "Users manage own check-ins" on public.mind_checkins
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Users manage own journal" on public.mind_journal
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
