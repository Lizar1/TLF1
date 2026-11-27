import { useCallback, useState } from "react"
import { PanelContext } from "@/hooks/usePanel"
import { PanelThemeContext, usePanelTheme } from "@/hooks/usePanelTheme"
import { useSimulation } from "@/hooks/useSimulation"

// Holds the one simulation shared by the dashboard and the account pages.
export default function PanelProvider({ children }) {
  const simulation = useSimulation()
  const [theme, setTheme] = usePanelTheme()
  const [tab, setTab] = useState("accounts")
  // Open dialog: { type: "rent" | "extend" | "upgrade" | "proxy", slot, key }. The key gives each opening a fresh form.
  const [dialog, setDialog] = useState(null)

  const openDialog = useCallback((type, slot) => setDialog({ type, slot, key: Date.now() }), [])
  const closeDialog = useCallback(() => setDialog(null), [])

  const value = { ...simulation, theme, setTheme, tab, setTab, dialog, openDialog, closeDialog }

  return (
    <PanelContext.Provider value={value}>
      <PanelThemeContext.Provider value={theme}>{children}</PanelThemeContext.Provider>
    </PanelContext.Provider>
  )
}
