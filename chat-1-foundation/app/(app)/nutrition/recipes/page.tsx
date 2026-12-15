import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { ChevronRight, Plus } from 'lucide-react'
import { BackLink } from '@/components/back-link'
import { PageHeader } from '@/components/page-header'
import { getRecipes } from '@/lib/data/food'
import { getCurrentUser } from '@/lib/data/session'
import { proteinDensity } from '@/lib/nutrition/recipes'

export const metadata: Metadata = { title: 'Recipes' }

export default async function RecipesPage() {
  const user = await getCurrentUser()
  if (!user) redirect('/login')
  const recipes = await getRecipes()

  return (
    <>
      <BackLink href="/nutrition">Today</BackLink>
      <PageHeader title="Recipes" subtitle="Your own recipes, with how much to eat to fit your targets." />

      <div className="space-y-4">
        <Link
          href="/nutrition/recipes/new"
          className="inline-flex items-center gap-1.5 rounded-xl bg-sage-600 px-5 py-2.5 text-sm font-medium text-white shadow-sm hover:bg-sage-700"
        >
          <Plus className="h-4 w-4" aria-hidden /> Add a recipe
        </Link>

        {recipes.length === 0 ? (
          <p className="rounded-3xl border border-dashed border-stone-300 p-5 text-sm text-slate-500">
            No recipes yet. Paste one in, and you&apos;ll see the numbers per serving and how much fits each meal.
          </p>
        ) : (
          <ul className="space-y-3">
            {recipes.map((r) => {
              const per = {
                calories: r.per_serving_calories,
                protein_g: r.per_serving_protein_g,
                carbs_g: r.per_serving_carbs_g,
                fats_g: r.per_serving_fats_g,
              }
              return (
                <li key={r.id}>
                  <Link
                    href={`/nutrition/recipes/${r.id}`}
                    className="flex items-center gap-3 rounded-3xl border border-stone-200 bg-white p-4 shadow-sm transition hover:border-stone-300"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-slate-800">{r.name}</span>
                      <span className="block text-xs tabular-nums text-slate-500">
                        Per serving: {Math.round(per.calories)} kcal · P {Math.round(per.protein_g)} g · makes{' '}
                        {r.total_servings}
                        {proteinDensity(per) >= 7 ? ' · high protein' : ''}
                      </span>
                    </span>
                    <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" aria-hidden />
                  </Link>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </>
  )
}
