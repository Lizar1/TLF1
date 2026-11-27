import AccountsTab from "@/components/panel/AccountsTab"
import { PanelCard } from "@/components/panel/PanelCard"
import PanelShell from "@/components/panel/PanelShell"
import { PANEL_TABS } from "@/components/panel/tabs"
import { usePanel } from "@/hooks/usePanel"

// Page after log in: a copy of the real accounts panel, driven by the business simulation.
export default function DashboardPage() {
  const { view, actions, tab, openDialog } = usePanel()

  return (
    <PanelShell title="Accounts panel · simulation">
      {tab === "accounts" ? (
        <AccountsTab
          view={view}
          onRent={() => openDialog("rent")}
          onExtend={(slot) => openDialog("extend", slot)}
          onUpgrade={() => openDialog("upgrade")}
          onSetEnabled={actions.setEnabled}
          onRestart={actions.restart}
          onBuyProxy={() => openDialog("proxy")}
        />
      ) : (
        <PanelCard className="max-w-xl">
          <p className="text-[17px] font-semibold">{PANEL_TABS.find((item) => item.id === tab).label}</p>
          <p className="mt-1 text-p-muted">This tab is rebuilt in the next step, after the account page is approved.</p>
        </PanelCard>
      )}
    </PanelShell>
  )
}
