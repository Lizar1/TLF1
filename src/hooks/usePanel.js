import { createContext, useContext } from "react"

// Shared state of the accounts panel: the running simulation, theme, active tab and open dialog.
// Provided once for every page after log in, so the simulation keeps running when you move between pages.
export const PanelContext = createContext(null)

export function usePanel() {
  return useContext(PanelContext)
}
