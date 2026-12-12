import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import {
  browserLocalPersistence,
  browserSessionPersistence,
  onAuthStateChanged,
  setPersistence,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
  type User as FirebaseUser,
} from 'firebase/auth'
import { auth, isFirebaseConfigured } from '@/lib/firebase'
import { AuthContext, type AuthContextValue } from './use-auth'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<FirebaseUser | null>(null)
  const [isLoading, setIsLoading] = useState<boolean>(isFirebaseConfigured)

  useEffect(() => {
    if (!auth) return

    const unsubscribe = onAuthStateChanged(
      auth,
      (firebaseUser) => {
        setUser(firebaseUser)
        setIsLoading(false)
        if (firebaseUser) {
          firebaseUser
            .getIdToken()
            .then((token) => {
              console.log('[Firebase ID Token]', token)
            })
            .catch((error) => {
              console.error('[AuthProvider] Erro ao obter ID token:', error)
            })
        }
      },
      (error) => {
        console.error('[AuthProvider] Erro ao observar sessão:', error)
        setUser(null)
        setIsLoading(false)
      }
    )

    return unsubscribe
  }, [])

  const signIn = useCallback(
    async (email: string, password: string, rememberMe = true) => {
      if (!auth) {
        throw new Error(
          'Firebase não está configurado. Verifique as variáveis VITE_FIREBASE_*.'
        )
      }

      await setPersistence(
        auth,
        rememberMe ? browserLocalPersistence : browserSessionPersistence
      )
      const credential = await signInWithEmailAndPassword(auth, email, password)
      return credential.user
    },
    []
  )

  const signOut = useCallback(async () => {
    if (!auth) return
    await firebaseSignOut(auth)
  }, [])

  const getIdToken = useCallback(async (forceRefresh = false) => {
    if (!auth?.currentUser) return null
    return auth.currentUser.getIdToken(forceRefresh)
  }, [])

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isLoading,
      isConfigured: isFirebaseConfigured,
      signIn,
      signOut,
      getIdToken,
    }),
    [user, isLoading, signIn, signOut, getIdToken]
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
