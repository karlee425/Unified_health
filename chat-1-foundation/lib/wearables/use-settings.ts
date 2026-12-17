'use client'

import { useEffect, useState } from 'react'
import { DEFAULT_SETTINGS, type Settings } from './readiness'

const STORAGE_KEY = 'wearables-settings-v1'

/** Readiness settings, remembered on this device. */
export function useSettings() {
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS)

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY)
      if (saved) setSettings({ ...DEFAULT_SETTINGS, ...JSON.parse(saved) })
    } catch {
      // Storage can be unavailable; defaults are fine.
    }
  }, [])

  function update(next: Settings) {
    setSettings(next)
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
    } catch {
      // Not saved, still applied.
    }
  }

  return [settings, update] as const
}
