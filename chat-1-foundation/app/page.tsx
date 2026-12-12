import { redirect } from 'next/navigation'

// Middleware sends signed-out visitors on to /login.
export default function Home() {
  redirect('/dashboard')
}
