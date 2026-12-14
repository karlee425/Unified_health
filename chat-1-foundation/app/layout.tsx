import type { Metadata, Viewport } from 'next'
import type { ReactNode } from 'react'
import { APP_DESCRIPTION, APP_NAME } from '@/lib/constants'
import './globals.css'

export const metadata: Metadata = {
  title: { default: APP_NAME, template: `%s · ${APP_NAME}` },
  description: APP_DESCRIPTION,
  applicationName: APP_NAME,
  // Opened from the iPhone home screen, run full screen with the app's short name under the icon.
  appleWebApp: { capable: true, title: 'Wellness', statusBarStyle: 'default' },
  formatDetection: { telephone: false },
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#fafaf9',
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-dvh bg-stone-50 font-sans text-slate-800 antialiased">{children}</body>
    </html>
  )
}
