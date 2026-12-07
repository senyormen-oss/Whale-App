import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { Specialist } from './types'
import { fetchSpecialists } from './lib/queries'
import { useAuth } from './auth'

interface SpecialistsState {
  /** Everything this user may read (own pending listings included): used to resolve orders and chats. */
  specialists: Specialist[]
  /** Only approved, published listings: what clients browse. */
  catalog: Specialist[]
  loading: boolean
  error: string | null
  reload: () => void
}

const SpecialistsContext = createContext<SpecialistsState | null>(null)

export function SpecialistsProvider({ children }: { children: ReactNode }) {
  const [specialists, setSpecialists] = useState<Specialist[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [reloadTick, setReloadTick] = useState(0)
  const userId = useAuth().user?.id

  useEffect(() => {
    let cancelled = false
    // `loading` starts true and is only flipped by the first load: later reloads
    // refresh the list silently instead of unmounting the whole app behind a
    // full-screen loader (which used to reset navigation back to Home).
    fetchSpecialists()
      .then(data => {
        if (!cancelled) {
          setSpecialists(data)
          setError(null)
        }
      })
      .catch(err => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Failed to load specialists.')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
    // Reload on sign-in/out: a signed-in owner also sees their own unpublished listings.
  }, [reloadTick, userId])

  return (
    <SpecialistsContext.Provider
      value={{ specialists, catalog: specialists.filter(sp => sp.approved && sp.published), loading, error, reload: () => setReloadTick(t => t + 1) }}
    >
      {children}
    </SpecialistsContext.Provider>
  )
}

export function useSpecialists(): SpecialistsState {
  const ctx = useContext(SpecialistsContext)
  if (!ctx) throw new Error('useSpecialists must be used within SpecialistsProvider')
  return ctx
}
