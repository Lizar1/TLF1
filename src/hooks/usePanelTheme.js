import { createContext, useCallback, useState } from "react"

const STORAGE_KEY = "panel-theme"
const THEMES = ["system", "light", "dark"]

// Dialogs render outside the panel element, so they read the theme from this context.
export const PanelThemeContext = createContext("system")

function readTheme() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    return THEMES.includes(saved) ? saved : "system"
  } catch {
    return "system"
  }
}

// "system", "light" or "dark", remembered in this browser.
export function usePanelTheme() {
  const [theme, setThemeState] = useState(readTheme)

  const setTheme = useCallback((next) => {
    setThemeState(next)
    try {
      localStorage.setItem(STORAGE_KEY, next)
    } catch {
      // Storage is blocked. The theme still changes for this visit.
    }
  }, [])

  return [theme, setTheme]
}
