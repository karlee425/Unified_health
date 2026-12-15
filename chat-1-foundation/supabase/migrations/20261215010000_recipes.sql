-- Recipes (nutrition phase 2): keep the pasted source text, sane bounds,
-- explicit RLS with-check, and an updated_at for sorting.

alter table public.recipes add column if not exists source_text text;
alter table public.recipes add column if not exists updated_at timestamptz not null default now();

alter table public.recipes add constraint recipes_servings_range
  check (total_servings >= 0.5 and total_servings <= 50);
alter table public.recipes add constraint recipes_per_serving_nonnegative
  check (per_serving_calories >= 0 and per_serving_protein_g >= 0
         and per_serving_carbs_g >= 0 and per_serving_fats_g >= 0);
alter table public.recipes add constraint recipes_name_length
  check (char_length(name) between 1 and 100);
alter table public.recipes add constraint recipes_source_length
  check (source_text is null or char_length(source_text) <= 8000);

create index if not exists idx_recipes_user on public.recipes (user_id, updated_at desc);

drop policy if exists "Users manage own recipes" on public.recipes;
create policy "Users manage own recipes" on public.recipes for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
