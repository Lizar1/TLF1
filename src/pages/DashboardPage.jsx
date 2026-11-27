import AccountsTab from "@/components/panel/AccountsTab"
import LiveTab from "@/components/panel/LiveTab"
import MarketplaceTab from "@/components/panel/MarketplaceTab"
import { PanelCard } from "@/components/panel/PanelCard"
import PanelShell from "@/components/panel/PanelShell"
import ProxiesTab from "@/components/panel/ProxiesTab"
import TradingTab from "@/components/panel/TradingTab"
import { PANEL_TABS } from "@/components/panel/tabs"
import { usePanel } from "@/hooks/usePanel"

// Page after log in: a copy of the real accounts panel, driven by the business simulation.
export default function DashboardPage() {
  const { view, settings, actions, tab, openDialog } = usePanel()

  let content
  if (tab === "accounts") {
    content = (
      <AccountsTab
        view={view}
        onRent={() => openDialog("rent")}
        onExtend={(slot) => openDialog("extend", slot)}
        onUpgrade={() => openDialog("upgrade")}
        onSetEnabled={actions.setEnabled}
        onRestart={actions.restart}
        onBuyProxy={() => openDialog("proxy")}
      />
    )
  } else if (tab === "trading") {
    content = <TradingTab view={view} actions={actions} onRent={() => openDialog("rent")} />
  } else if (tab === "live") {
    content = <LiveTab view={view} onRent={() => openDialog("rent")} />
  } else if (tab === "marketplace") {
    content = <MarketplaceTab view={view} settings={settings} actions={actions} />
  } else if (tab === "proxies") {
    content = <ProxiesTab view={view} actions={actions} onBuy={() => openDialog("proxy")} />
  } else {
    content = (
      <PanelCard className="max-w-xl">
        <p className="text-[17px] font-semibold">{PANEL_TABS.find((item) => item.id === tab).label}</p>
        <p className="mt-1 text-p-muted">This tab is being built.</p>
      </PanelCard>
    )
  }

  return <PanelShell title="Accounts panel · simulation">{content}</PanelShell>
}
