import { redirect } from 'next/navigation'

// Wearable data now lives on the Today screen.
export default function WearablesPage() {
  redirect('/dashboard')
}
