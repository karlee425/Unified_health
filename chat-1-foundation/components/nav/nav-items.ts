import { Brain, Dumbbell, LayoutDashboard, Utensils, Watch, type LucideIcon } from 'lucide-react'

export interface NavItem {
  href: string
  label: string
  icon: LucideIcon
}

export const NAV_ITEMS: readonly NavItem[] = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/fitness', label: 'Fitness', icon: Dumbbell },
  { href: '/nutrition', label: 'Nutrition', icon: Utensils },
  { href: '/mind', label: 'Mind', icon: Brain },
  { href: '/wearables', label: 'Wearables', icon: Watch },
]
