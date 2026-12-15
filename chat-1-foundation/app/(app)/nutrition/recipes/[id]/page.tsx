import type { Metadata } from 'next'
import { notFound, redirect } from 'next/navigation'
import { z } from 'zod'
import { BackLink } from '@/components/back-link'
import { PageHeader } from '@/components/page-header'
import { RecipeEditor } from '@/components/nutrition/recipe-editor'
import { RecipePortion } from '@/components/nutrition/recipe-portion'
import { isAiConfigured } from '@/lib/ai/client'
import { APP_TIME_ZONE } from '@/lib/constants'
import { getRecipe } from '@/lib/data/food'
import { getCurrentUser } from '@/lib/data/session'
import { getNutritionTargets } from '@/lib/data/trainer'
import { MEAL_SLOTS, type MealSlot } from '@/lib/nutrition/logging'
import { proteinDensity, servingAdvice, type ServingAdvice } from '@/lib/nutrition/recipes'

export const metadata: Metadata = { title: 'Recipe' }

function slotForNow(): MealSlot {
  const hour = Number(new Date().toLocaleString('en-US', { hour: 'numeric', hour12: false, timeZone: APP_TIME_ZONE }))
  if (hour < 11) return 'breakfast'
  if (hour < 15) return 'lunch'
  return 'dinner'
}

export default async function RecipePage({ params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser()
  if (!user) redirect('/login')
  const { id } = await params
  if (!z.uuid().safeParse(id).success) notFound()

  const [recipe, targets] = await Promise.all([getRecipe(id), getNutritionTargets()])
  if (!recipe) notFound()

  const serving = {
    calories: recipe.per_serving_calories,
    protein_g: recipe.per_serving_protein_g,
    carbs_g: recipe.per_serving_carbs_g,
    fats_g: recipe.per_serving_fats_g,
  }
  const advice = targets
    ? (Object.fromEntries(MEAL_SLOTS.map((s) => [s, servingAdvice(serving, targets, s)])) as Record<
        MealSlot,
        ServingAdvice
      >)
    : null
  const density = proteinDensity(serving)

  return (
    <>
      <BackLink href="/nutrition/recipes">Recipes</BackLink>
      <PageHeader title={recipe.name} subtitle={`Makes ${recipe.total_servings} servings`} />

      <div className="space-y-6">
        <section className="rounded-3xl border border-stone-200 bg-white p-5 shadow-sm md:p-6">
          <p className="text-xs font-medium uppercase tracking-wide text-sage-700">Per serving</p>
          <dl className="mt-2 grid grid-cols-4 gap-2">
            {[
              ['kcal', Math.round(serving.calories)],
              ['Protein', `${serving.protein_g} g`],
              ['Carbs', `${serving.carbs_g} g`],
              ['Fat', `${serving.fats_g} g`],
            ].map(([label, value]) => (
              <div key={label} className="rounded-2xl bg-stone-50 p-2.5">
                <dt className="text-xs text-slate-500">{label}</dt>
                <dd className="text-base font-semibold tabular-nums text-slate-800">{value}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-3 text-xs text-slate-500">
            {density >= 7
              ? `High in protein: ${density} g per 100 kcal.`
              : density < 4
                ? `Lighter on protein (${density} g per 100 kcal), so pair it with a protein side when it's a main meal.`
                : `${density} g protein per 100 kcal.`}
          </p>
        </section>

        <RecipePortion recipeId={recipe.id} serving={serving} advice={advice} defaultSlot={slotForNow()} />

        <details className="group rounded-3xl border border-stone-200 bg-white p-5 shadow-sm md:p-6">
          <summary className="cursor-pointer list-none text-base font-semibold text-slate-800">
            Ingredients and edits
            <span className="ml-2 text-sm font-normal text-sage-700 group-open:hidden">Show</span>
          </summary>
          <div className="mt-4">
            <RecipeEditor
              aiEnabled={isAiConfigured()}
              initial={{
                id: recipe.id,
                name: recipe.name,
                total_servings: recipe.total_servings,
                ingredients: recipe.ingredients.map((i) => ({ ...i, amount: i.amount ?? '' })),
              }}
            />
          </div>
        </details>
      </div>
    </>
  )
}
