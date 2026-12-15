-- Food logging (nutrition phase 1): hand-portion and quick-add entries,
-- sane bounds on logged numbers, and saved meals that remember their usual slot.

-- food_logs: allow the new entry methods.
alter table public.food_logs drop constraint if exists food_logs_entry_method_check;
alter table public.food_logs add constraint food_logs_entry_method_check
  check (entry_method = any (array[
    'search', 'nlp_text', 'photo_vision', 'recipe_portion', 'saved_meal', 'hand_portion', 'quick_add'
  ]));

-- food_logs: numbers must be non-negative; an entry belongs to a meal.
alter table public.food_logs add constraint food_logs_macros_nonnegative
  check (calories >= 0 and protein_g >= 0 and carbs_g >= 0 and fats_g >= 0);
alter table public.food_logs add constraint food_logs_confidence_range
  check (ai_confidence_score is null or (ai_confidence_score >= 0 and ai_confidence_score <= 1));
update public.food_logs set meal_slot = 'snack' where meal_slot is null;
alter table public.food_logs alter column meal_slot set not null;

-- RLS: the baseline policy has USING only; make the insert/update check explicit.
drop policy if exists "Users manage own food logs" on public.food_logs;
create policy "Users manage own food logs" on public.food_logs for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- saved_meals: remember the usual slot and how often it is used, so the
-- quick-log list can show favourites first.
alter table public.saved_meals add column if not exists meal_slot text;
alter table public.saved_meals add constraint saved_meals_meal_slot_check
  check (meal_slot is null or meal_slot = any (array['breakfast', 'lunch', 'dinner', 'snack']));
alter table public.saved_meals add column if not exists use_count integer not null default 0;
alter table public.saved_meals add column if not exists last_used_at timestamptz;
alter table public.saved_meals add constraint saved_meals_totals_nonnegative
  check (total_calories >= 0 and total_protein_g >= 0 and total_carbs_g >= 0 and total_fats_g >= 0);
alter table public.saved_meals add constraint saved_meals_name_length
  check (char_length(name) between 1 and 80);
create index if not exists idx_saved_meals_user on public.saved_meals (user_id, use_count desc);

drop policy if exists "Users manage own saved meals" on public.saved_meals;
create policy "Users manage own saved meals" on public.saved_meals for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- Log every item of a saved meal in one statement and bump its usage.
-- Security invoker: RLS still applies to every read and write.
create or replace function public.log_saved_meal(p_meal_id uuid, p_date date, p_slot text)
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_meal public.saved_meals%rowtype;
  v_count integer;
begin
  select * into v_meal from public.saved_meals where id = p_meal_id;
  if not found then
    raise exception 'saved meal not found';
  end if;

  insert into public.food_logs
    (user_id, logged_date, meal_slot, entry_method, food_name, calories, protein_g, carbs_g, fats_g)
  select v_meal.user_id, p_date, p_slot, 'saved_meal',
         left(item->>'food_name', 120),
         (item->>'calories')::numeric, (item->>'protein_g')::numeric,
         (item->>'carbs_g')::numeric, (item->>'fats_g')::numeric
  from jsonb_array_elements(v_meal.items) as item;
  get diagnostics v_count = row_count;

  update public.saved_meals
     set use_count = use_count + 1, last_used_at = now()
   where id = p_meal_id;

  return v_count;
end;
$$;

revoke execute on function public.log_saved_meal(uuid, date, text) from public, anon;
grant execute on function public.log_saved_meal(uuid, date, text) to authenticated;
