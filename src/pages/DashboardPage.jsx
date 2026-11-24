import { useEffect, useState } from "react"
import { useNavigate } from "react-router-dom"
import AccountsTab from "@/components/panel/AccountsTab"
import { PanelCard } from "@/components/panel/PanelCard"
import PanelTopBar from "@/components/panel/PanelTopBar"
import RentDialog from "@/components/panel/RentDialog"
import UpgradeDialog from "@/components/panel/UpgradeDialog"
import { PANEL_TABS } from "@/components/panel/tabs"
import { PanelThemeContext, usePanelTheme } from "@/hooks/usePanelTheme"
import { useSimulation } from "@/hooks/useSimulation"
import { clearUsername, getUsername } from "@/lib/auth"

// Page after log in: a copy of the real accounts panel, driven by the business simulation.
export default function DashboardPage() {
  const { view, speed, actions } = useSimulation()
  const [theme, setTheme] = usePanelTheme()
  const [tab, setTab] = useState("accounts")
  // Open dialog: { type: "rent" | "extend" | "upgrade", slot, key }. The key gives each opening a fresh form.
  const [dialog, setDialog] = useState(null)
  const [username] = useState(() => getUsername() || "Guest")
  const navigate = useNavigate()

  useEffect(() => {
    document.title = "Accounts panel · simulation"
  }, [])

  const open = (type, slot) => setDialog({ type, slot, key: Date.now() })
  const closeOnFalse = (isOpen) => {
    if (!isOpen) setDialog(null)
  }
  const extendAccount = dialog?.type === "extend" ? view.accounts.find((a) => a.slot === dialog.slot) : null

  const logOut = () => {
    clearUsername()
    navigate("/")
  }

  return (
    <PanelThemeContext.Provider value={theme}>
      <div className="panel min-h-screen bg-p-bg text-[15px]" data-theme={theme}>
        <PanelTopBar
          view={view}
          speed={speed}
          onSpeed={actions.setSpeed}
          onReset={actions.reset}
          theme={theme}
          onTheme={setTheme}
          username={username}
          onLogout={logOut}
          tab={tab}
          onTab={setTab}
        />

        <main className="mx-auto max-w-[1440px] px-4 py-5 sm:px-5">
          {tab === "accounts" ? (
            <AccountsTab
              view={view}
              onRent={() => open("rent")}
              onExtend={(slot) => open("extend", slot)}
              onUpgrade={() => open("upgrade")}
              onSetEnabled={actions.setEnabled}
              onRestart={actions.restart}
            />
          ) : (
            <PanelCard className="max-w-xl">
              <p className="text-[17px] font-semibold">{PANEL_TABS.find((item) => item.id === tab).label}</p>
              <p className="mt-1 text-p-muted">
                This tab is rebuilt in the next step, after the Accounts tab is approved.
              </p>
            </PanelCard>
          )}
        </main>

        {(dialog?.type === "rent" || extendAccount) && (
          <RentDialog
            key={dialog.key}
            open
            onOpenChange={closeOnFalse}
            view={view}
            account={extendAccount}
            onConfirm={(days) => (extendAccount ? actions.extend(extendAccount.slot, days) : actions.rent(days))}
            onUpgrade={() => open("upgrade")}
          />
        )}
        {dialog?.type === "upgrade" && (
          <UpgradeDialog
            key={dialog.key}
            open
            onOpenChange={closeOnFalse}
            view={view}
            onConfirm={actions.setServer}
          />
        )}
      </div>
    </PanelThemeContext.Provider>
  )
}
