'use client'

import * as React from 'react'

type Theme = 'dark' | 'light' | 'system'
type ThemeContextValue = {
  theme: Theme
  resolvedTheme: 'dark' | 'light'
  setTheme: (theme: Theme) => void
}

const ThemeContext = React.createContext<ThemeContextValue | null>(null)

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = React.useState<Theme>('dark')
  const [resolvedTheme, setResolvedTheme] = React.useState<'dark' | 'light'>('dark')

  React.useEffect(() => {
    const saved = localStorage.getItem('theme')
    const initial: Theme = saved === 'light' || saved === 'dark' || saved === 'system' ? saved : 'dark'
    setThemeState(initial)
  }, [])

  React.useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const apply = (next: Theme) => {
      const resolved = next === 'system' ? (media.matches ? 'dark' : 'light') : next
      document.documentElement.classList.toggle('dark', resolved === 'dark')
      document.documentElement.style.colorScheme = resolved
      setResolvedTheme(resolved)
    }
    apply(theme)
    const onSystemChange = () => apply(theme)
    media.addEventListener('change', onSystemChange)
    return () => media.removeEventListener('change', onSystemChange)
  }, [theme])

  const setTheme = React.useCallback((next: Theme) => {
    localStorage.setItem('theme', next)
    setThemeState(next)
    const resolved = next === 'system'
      ? (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
      : next
    document.documentElement.classList.toggle('dark', resolved === 'dark')
    document.documentElement.style.colorScheme = resolved
    setResolvedTheme(resolved)
  }, [])

  return <ThemeContext.Provider value={{ theme, resolvedTheme, setTheme }}>{children}</ThemeContext.Provider>
}

export function useTheme() {
  const value = React.useContext(ThemeContext)
  if (!value) throw new Error('useTheme deve ser usado dentro de ThemeProvider.')
  return value
}
