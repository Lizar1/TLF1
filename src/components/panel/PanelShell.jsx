import { useEffect, useState } from "react"
import { useLocation, useNavigate } from "react-router-dom"
import BuyProxyDialog from "@/components/panel/BuyProxyDialog"
import PanelTopBar from "@/components/panel/PanelTopBar"
import RentDialog from "@/components/panel/RentDialog"
import UpgradeDialog from "@/components/panel/UpgradeDialog"
import { usePanel } from "@/hooks/usePanel"
import { clearUsername, getUsername } from "@/lib/auth"

// Page frame of the accounts panel: top bar with tabs, the page content and the shared dialogs.
export default function PanelShell({ title, children }) {
  const { view, speed, actions, theme, setTheme, tab, setTab, dialog, openDialog, closeDialog } = usePanel()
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
      />

      <main className="mx-auto max-w-[1440px] px-4 py-5 sm:px-5">{children}</main>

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
