import { createContext, useContext } from 'react'

/**
 * Guests can browse the catalog; actions that need an account call requireAuth(), which returns
 * true for a signed-in user and otherwise opens the sign-in screen and returns false.
 */
export const AuthGateContext = createContext<{ requireAuth: () => boolean }>({ requireAuth: () => true })

export function useAuthGate() {
  return useContext(AuthGateContext)
}
