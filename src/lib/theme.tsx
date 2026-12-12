import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react'

export type Scheme = 'light' | 'dark' | 'system'

interface ThemeContextValue {
  scheme: Scheme
  setScheme: (scheme: Scheme) => void
  isDark: boolean
}

const STORAGE_KEY = 'scheme'

const ThemeContext = createContext<ThemeContextValue | null>(null)

function getInitialScheme(): Scheme {
  if (typeof window === 'undefined') return 'system'
  const stored = window.localStorage.getItem(STORAGE_KEY)
  if (stored === 'light' || stored === 'dark' || stored === 'system') {
    return stored
  }
  return 'system'
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [scheme, setSchemeState] = useState<Scheme>(getInitialScheme)
  const [prefersDark, setPrefersDark] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false
    return window.matchMedia('(prefers-color-scheme: dark)').matches
  })

  useEffect(() => {
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)')
    const handleChange = (event: MediaQueryListEvent) => {
      setPrefersDark(event.matches)
    }

    mediaQuery.addEventListener('change', handleChange)
    return () => mediaQuery.removeEventListener('change', handleChange)
  }, [])

  const isDark = scheme === 'dark' || (scheme === 'system' && prefersDark)

  useEffect(() => {
    const root = document.documentElement
    root.classList.toggle('dark', isDark)
    root.classList.toggle('light', !isDark)
    window.localStorage.setItem(STORAGE_KEY, scheme)
  }, [isDark, scheme])

  const setScheme = (nextScheme: Scheme) => {
    setSchemeState(nextScheme)
  }

  return (
    <ThemeContext.Provider value={{ scheme, setScheme, isDark }}>
      {children}
    </ThemeContext.Provider>
  )
}

export function useTheme(): ThemeContextValue {
  const context = useContext(ThemeContext)
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider')
  }
  return context
}
