import { createContext, useContext } from 'react'
import type { User as FirebaseUser } from 'firebase/auth'

export interface AuthContextValue {
  user: FirebaseUser | null
  isLoading: boolean
  isConfigured: boolean
  signIn: (
    email: string,
    password: string,
    rememberMe?: boolean
  ) => Promise<FirebaseUser>
  signOut: () => Promise<void>
  getIdToken: (forceRefresh?: boolean) => Promise<string | null>
}

export const AuthContext = createContext<AuthContextValue | null>(null)

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth deve ser utilizado dentro de um AuthProvider.')
  }
  return context
}
