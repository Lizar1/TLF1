import AccountsTab from "@/components/panel/AccountsTab"
import CommandLogTab from "@/components/panel/CommandLogTab"
import LiveTab from "@/components/panel/LiveTab"
import MarketplaceTab from "@/components/panel/MarketplaceTab"
import PanelShell from "@/components/panel/PanelShell"
import ProxiesTab from "@/components/panel/ProxiesTab"
import TradingTab from "@/components/panel/TradingTab"
import { usePanel } from "@/hooks/usePanel"

// Page after log in: a copy of the real accounts panel, driven by the business simulation.
export default function DashboardPage() {
  const { view, actions, tab, openDialog } = usePanel()
  const rent = () => openDialog("rent")

  let content
  switch (tab) {
    case "trading":
      content = <TradingTab view={view} actions={actions} onRent={rent} />
      break
    case "live":
      content = <LiveTab view={view} onRent={rent} />
      break
    case "marketplace":
      content = <MarketplaceTab view={view} actions={actions} />
      break
    case "proxies":
      content = <ProxiesTab view={view} actions={actions} onBuy={() => openDialog("proxy")} />
      break
    case "log":
      content = <CommandLogTab view={view} />
      break
    default:
      content = (
        <AccountsTab
          view={view}
          onRent={rent}
          onExtend={(slot) => openDialog("extend", slot)}
          onUpgrade={() => openDialog("upgrade")}
          onSetEnabled={actions.setEnabled}
          onRestart={actions.restart}
          onBuyProxy={() => openDialog("proxy")}
          onGoals={() => openDialog("goals")}
          onClaim={actions.claimGoal}
        />
      )
  }

  return <PanelShell title="Accounts panel · simulation">{content}</PanelShell>
}
