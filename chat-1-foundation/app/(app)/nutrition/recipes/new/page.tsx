import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { BackLink } from '@/components/back-link'
import { PageHeader } from '@/components/page-header'
import { RecipeEditor } from '@/components/nutrition/recipe-editor'
import { isAiConfigured } from '@/lib/ai/client'
import { getCurrentUser } from '@/lib/data/session'

export const metadata: Metadata = { title: 'Add a recipe' }

export default async function NewRecipePage() {
  const user = await getCurrentUser()
  if (!user) redirect('/login')
  return (
    <>
      <BackLink href="/nutrition/recipes">Recipes</BackLink>
      <PageHeader title="Add a recipe" subtitle="Paste it in, check the numbers, save it once." />
      <RecipeEditor aiEnabled={isAiConfigured()} />
    </>
  )
}
