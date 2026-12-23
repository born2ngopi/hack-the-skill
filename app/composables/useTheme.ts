export type ThemeMode = 'dark' | 'light'

const STORAGE_KEY = 'hts-theme'

export function useTheme() {
  const theme = useState<ThemeMode>('hts-theme', () => 'dark')

  function applyTheme(next: ThemeMode) {
    theme.value = next
    if (import.meta.client) {
      document.documentElement.setAttribute('data-theme', next)
      try {
        localStorage.setItem(STORAGE_KEY, next)
      } catch {
        // Ignore storage errors in restricted environments
      }
    }
  }

  function initTheme() {
    if (!import.meta.client) return
    let saved: string | null = null
    try {
      saved = localStorage.getItem(STORAGE_KEY)
    } catch {
      saved = null
    }
    if (saved === 'light' || saved === 'dark') {
      applyTheme(saved)
      return
    }
    const prefersLight = window.matchMedia?.('(prefers-color-scheme: light)').matches
    applyTheme(prefersLight ? 'light' : 'dark')
  }

  function toggleTheme() {
    applyTheme(theme.value === 'dark' ? 'light' : 'dark')
  }

  return {
    theme,
    initTheme,
    toggleTheme,
  }
}
