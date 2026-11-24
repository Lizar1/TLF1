import { Bot, Coins, Percent, Receipt, ShieldAlert, TrendingUp, Trophy, Wallet } from "lucide-react"
import { Card } from "@/components/ui/card"
import AnimatedNumber from "@/components/simulator/AnimatedNumber"
import InfoTip from "@/components/simulator/InfoTip"
import { formatCoins, formatEur, formatPercent } from "@/lib/simulator/format"
import { cn } from "@/lib/utils"

const toneClass = (value) => (value === null ? "" : value >= 0 ? "text-success" : "text-destructive")

function Kpi({ icon: Icon, label, tip, value, format, sub, valueClass, highlight }) {
  return (
    <Card className={cn("flex flex-col gap-1 rounded-2xl p-4", highlight && "border-primary/40")}>
      <div className="flex items-center justify-between gap-1">
        <span className="flex items-center gap-1.5 text-sm font-semibold text-muted-foreground">
          <Icon className="h-4 w-4" />
          {label}
        </span>
        <InfoTip text={tip} className="-mr-1" />
      </div>
      <div className={cn("text-2xl font-extrabold tracking-tight xl:text-3xl", valueClass)}>
        {typeof value === "string" ? value : <AnimatedNumber value={value} format={format} />}
      </div>
      {sub && <div className="truncate text-xs font-semibold text-muted-foreground">{sub}</div>}
    </Card>
  )
}

export default function KpiGrid({ view }) {
  const { today, yesterday } = view

  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
      <Kpi
        icon={Coins}
        label="Coins"
        tip="All in-game coins you own right now: in the bank plus on the bots."
        value={view.totalCoins}
        format={formatCoins}
        sub={`Bank ${formatCoins(view.bank)} · bots ${formatCoins(view.coinsOnBots)}`}
      />
      <Kpi
        icon={Wallet}
        label="Revenue today"
        tip="Euros that buyers paid for your coins today."
        value={today.revenue}
        format={(v) => formatEur(v)}
        sub={yesterday ? `Yesterday ${formatEur(yesterday.revenue)}` : "First day"}
      />
      <Kpi
        icon={Receipt}
        label="Costs today"
        tip="Server, account rent, proxies and new accounts after bans, counted minute by minute."
        value={today.costs}
        format={(v) => formatEur(v)}
        sub={yesterday ? `Yesterday ${formatEur(yesterday.costs)}` : "First day"}
      />
      <Kpi
        icon={TrendingUp}
        label="Profit today"
        tip="Revenue minus costs today. Green means you are making money."
        value={today.profit}
        format={(v) => formatEur(v)}
        valueClass={toneClass(today.profit)}
        sub={yesterday ? `Yesterday ${formatEur(yesterday.profit)}` : "First day"}
        highlight
      />
      <Kpi
        icon={Trophy}
        label="Total profit"
        tip="All profit since the simulation started."
        value={view.totalProfit}
        format={(v) => formatEur(v)}
        valueClass={toneClass(view.totalProfit)}
        sub={`Revenue ${formatEur(view.totals.revenue, 0)} · costs ${formatEur(view.totals.costs, 0)}`}
        highlight
      />
      <Kpi
        icon={Percent}
        label="ROI"
        tip="Return on investment: profit for every €100 spent. 50% means each €100 of costs brought €150 back."
        value={view.roi === null ? "—" : view.roi}
        format={(v) => formatPercent(v)}
        valueClass={toneClass(view.roi)}
        sub="Profit ÷ costs"
      />
      <Kpi
        icon={Bot}
        label="Active bots"
        tip="Bots trading right now, out of all accounts you rent."
        value={`${view.activeBots}/${view.accounts.length}`}
        sub={view.waitingForRam > 0 ? `${view.waitingForRam} waiting for RAM` : "All bots have RAM"}
        valueClass={view.waitingForRam > 0 ? "text-primary" : undefined}
      />
      <Kpi
        icon={ShieldAlert}
        label="Errors / Bans"
        tip="Errors today (a bot crashed and restarted itself) and bans in total (the account was lost)."
        value={`${today.errors} / ${view.totals.bans}`}
        sub={view.totals.lostCoins > 0 ? `Lost in bans: ${formatCoins(view.totals.lostCoins)}` : "No coins lost yet"}
        valueClass={view.totals.bans > 0 ? "text-destructive" : undefined}
      />
    </div>
  )
}
