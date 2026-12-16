import { useEffect, useState } from "react"
import { useLocation, useNavigate } from "react-router-dom"
import BuyProxyDialog from "@/components/panel/BuyProxyDialog"
import ClockCheck from "@/components/panel/ClockCheck"
import GoalToast from "@/components/panel/goals/GoalToast"
import OpsAssistant from "@/components/panel/OpsAssistant"
import GoalsDrawer from "@/components/panel/goals/GoalsDrawer"
import { PanelCard } from "@/components/panel/PanelCard"
import PanelTopBar from "@/components/panel/PanelTopBar"
import RentDialog from "@/components/panel/RentDialog"
import UpgradeDialog from "@/components/panel/UpgradeDialog"
import { usePanel } from "@/hooks/usePanel"
import { clearUsername, getUsername } from "@/lib/auth"

// Page frame of the accounts panel: top bar with tabs, the page content and the shared dialogs.
export default function PanelShell({ title, children }) {
  const { view, speed, actions, ready, theme, setTheme, tab, setTab, dialog, openDialog, closeDialog } = usePanel()
  const [username] = useState(() => getUsername() || "Guest")
  const navigate = useNavigate()
  const location = useLocation()

  useEffect(() => {
    document.title = title
  }, [title])

  const selectTab = (id) => {
    setTab(id)
    if (location.pathname !== "/app/dashboard") navigate("/app/dashboard")
  }

  const logOut = () => {
    clearUsername()
    navigate("/")
  }

  const extendAccount = dialog?.type === "extend" ? view.accounts.find((a) => a.slot === dialog.slot) : null
  const onOpenChange = (isOpen) => {
    if (!isOpen) closeDialog()
  }

  return (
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
        onTab={selectTab}
        onGoals={() => openDialog("goals")}
        onHelp={() => actions.setTour(view.tour.done ? { open: true, done: false, step: 0 } : { open: true })}
      />

      <main className="mx-auto max-w-[1440px] px-4 py-5 sm:px-5">
        {ready ? (
          children
        ) : (
          <PanelCard className="max-w-md" role="status">
            <p className="font-semibold">Loading your saved game…</p>
            <p className="mt-1 text-p-muted">The clock starts once it is loaded.</p>
          </PanelCard>
        )}
      </main>
      {new URLSearchParams(location.search).has("clockcheck") && <ClockCheck />}
      {ready && <GoalToast goals={view.goals} onOpen={() => openDialog("goals")} />}
      {ready && (
        <OpsAssistant
          view={view}
          speed={speed}
          tab={tab}
          onDashboard={location.pathname === "/app/dashboard"}
          dialog={dialog}
          actions={{ setTour: actions.setTour, selectTab, openDialog }}
        />
      )}
      {dialog?.type === "goals" && (
        <GoalsDrawer open onOpenChange={onOpenChange} goals={view.goals} onClaim={actions.claimGoal} />
      )}

      {(dialog?.type === "rent" || extendAccount) && (
        <RentDialog
          key={dialog.key}
          open
          onOpenChange={onOpenChange}
          view={view}
          account={extendAccount}
          onConfirm={(days) => (extendAccount ? actions.extend(extendAccount.slot, days) : actions.rent(days))}
          onUpgrade={() => openDialog("upgrade")}
        />
      )}
      {dialog?.type === "proxy" && (
        <BuyProxyDialog key={dialog.key} open onOpenChange={onOpenChange} view={view} onConfirm={actions.buyProxy} />
      )}
      {dialog?.type === "upgrade" && (
        <UpgradeDialog key={dialog.key} open onOpenChange={onOpenChange} view={view} onConfirm={actions.setServer} />
      )}
    </div>
  )
}
