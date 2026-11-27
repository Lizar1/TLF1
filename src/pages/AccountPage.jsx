import { useEffect } from "react"
import { Link, useParams } from "react-router-dom"
import { ArrowLeft } from "lucide-react"
import { Button } from "@/components/ui/button"
import AccountOverview from "@/components/panel/account/AccountOverview"
import { AccountRentCard, CommandsCard } from "@/components/panel/account/AccountControls"
import BotEvents from "@/components/panel/account/BotEvents"
import TradingSettings from "@/components/panel/account/TradingSettings"
import { BOT_STATUS } from "@/components/panel/labels"
import { PanelCard } from "@/components/panel/PanelCard"
import PanelShell from "@/components/panel/PanelShell"
import StatusPill from "@/components/panel/StatusPill"
import { usePanel } from "@/hooks/usePanel"

function BackLink() {
  return (
    <Link
      to="/app/dashboard"
      aria-label="Back to all accounts"
      className="rounded-md text-p-fg transition-colors hover:text-p-accent focus-visible:ring-2 focus-visible:ring-p-accent/50 focus-visible:outline-none"
    >
      <ArrowLeft className="size-6" strokeWidth={2.5} />
    </Link>
  )
}

// Page of one bot: /app/accounts/bot_02. Same simulation as the dashboard, so it keeps running.
export default function AccountPage() {
  const { botId } = useParams()
  const { view, actions, openDialog, setTab } = usePanel()
  const account = view.accounts.find((item) => item.name === botId)

  useEffect(() => {
    setTab("accounts")
    window.scrollTo(0, 0)
  }, [botId, setTab])

  if (!account) {
    return (
      <PanelShell title={`${botId} · Accounts panel`}>
        <div className="flex items-center gap-3">
          <BackLink />
          <h1 className="text-[22px] font-bold tracking-tight">{botId}</h1>
        </div>
        <PanelCard className="mt-4 max-w-xl">
          <p className="font-semibold">This account is not rented right now.</p>
          <p className="mt-1 text-p-muted">Its rent may have ended. Go back to the list to rent a new one.</p>
        </PanelCard>
      </PanelShell>
    )
  }

  const status = BOT_STATUS[account.status] ?? BOT_STATUS.idle
  const banned = account.status === "banned"

  return (
    <PanelShell title={`${account.name} · Accounts panel`}>
      <div className="flex flex-col gap-5">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-3">
          <BackLink />
          <h1 className="text-[22px] font-bold tracking-tight">
            {account.name} <span className="text-p-muted">{account.handle}</span>
          </h1>
          <StatusPill tone={status.tone}>{status.label}</StatusPill>
          {account.label && <span className="text-[14px] text-p-muted">· {account.label}</span>}
          <div className="ml-auto flex gap-2">
            <Button
              variant="panel-outline"
              size="lg"
              className="px-4"
              onClick={() => actions.setEnabled(account.slot, account.disabled)}
            >
              {account.disabled ? "Enable" : "Disable"}
            </Button>
            <Button
              variant="panel-outline"
              size="lg"
              className="px-4"
              disabled={banned || account.disabled}
              onClick={() => actions.restart(account.slot)}
            >
              Restart game
            </Button>
          </div>
        </div>

        <AccountOverview account={account} clock={view.clock} />

        <div className="grid items-start gap-4 lg:grid-cols-2">
          <CommandsCard key={`commands-${account.slot}`} account={account} minute={view.minute} actions={actions} />
          <AccountRentCard
            key={`rent-${account.slot}`}
            account={account}
            minute={view.minute}
            proxies={view.proxies}
            actions={actions}
            onExtend={() => openDialog("extend", account.slot)}
          />
        </div>

        <TradingSettings key={`settings-${account.slot}`} account={account} actions={actions} />
        <BotEvents events={account.events} />
      </div>
    </PanelShell>
  )
}
