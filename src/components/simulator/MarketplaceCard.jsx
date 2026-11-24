import { Store } from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import InfoTip from "@/components/simulator/InfoTip"
import LineChart from "@/components/simulator/LineChart"
import { clockLabel } from "@/lib/simulator/engine"
import { formatCoins, formatCount, formatEur, formatPrice } from "@/lib/simulator/format"
import { cn } from "@/lib/utils"

function demandText(factor) {
  if (factor >= 1.3) return { text: "Cheaper than the competitor: lots of orders", tone: "text-success" }
  if (factor >= 0.8) return { text: "About the same price: normal orders", tone: "text-foreground" }
  return { text: "Pricier than the competitor: few orders", tone: "text-destructive" }
}

function Stat({ label, value, tip }) {
  return (
    <div className="flex flex-col rounded-xl bg-muted/50 px-3 py-2">
      <span className="flex items-center gap-0.5 text-xs font-semibold text-muted-foreground">
        {label}
        {tip && <InfoTip text={tip} />}
      </span>
      <span className="text-lg font-extrabold tabular-nums">{value}</span>
    </div>
  )
}

export default function MarketplaceCard({ view, className }) {
  const rows = view.recentHistory
  const demand = demandText(view.demandFactor)

  return (
    <Card className={cn("rounded-2xl", className)}>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-lg">
          <Store className="h-5 w-5 text-primary" />
          Marketplace
          <InfoTip text="Where the bank account sells coins to players for real euros." />
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="grid grid-cols-2 gap-3">
          <div className="flex flex-col">
            <span className="text-sm font-semibold text-muted-foreground">My price / 1M</span>
            <span className="text-2xl font-extrabold text-primary tabular-nums">{formatPrice(view.price)}</span>
          </div>
          <div className="flex flex-col">
            <span className="flex items-center gap-0.5 text-sm font-semibold text-muted-foreground">
              Competitor / 1M
              <InfoTip text="Another seller. Their price moves up and down on its own." />
            </span>
            <span className="text-2xl font-extrabold tabular-nums">{formatPrice(view.competitor)}</span>
          </div>
        </div>
        <p className={cn("text-sm font-bold", demand.tone)}>{demand.text}</p>
        <LineChart
          height={90}
          area={false}
          series={[
            { label: "My price", values: rows.map((row) => row.price), color: "var(--color-primary)", format: (v) => formatPrice(v) },
            { label: "Competitor", values: rows.map((row) => row.competitor), color: "var(--color-muted-foreground)", dashed: true },
          ]}
          startLabel={rows.length ? clockLabel(rows[0].minute - 60) : ""}
          endLabel="now"
        />
        <div className="grid grid-cols-2 gap-2">
          <Stat label="Orders today" value={formatCount(view.today.orders)} />
          <Stat label="Earned today" value={formatEur(view.today.revenue)} />
          <Stat
            label="Coins sold, 24h"
            value={formatCoins(view.rolling.coinsSold)}
            tip="Coins sold to buyers in the last 24 in-game hours."
          />
          <Stat
            label="Missed orders today"
            value={formatCount(view.today.missedOrders)}
            tip="Buyers who wanted more coins than the bank had."
          />
        </div>
      </CardContent>
    </Card>
  )
}
