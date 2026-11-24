import { ArrowLeftRight } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import InfoTip from "@/components/simulator/InfoTip"
import LineChart from "@/components/simulator/LineChart"
import { AUCTION_TAX, ITEMS } from "@/lib/simulator/constants"
import { clockLabel, itemProfit } from "@/lib/simulator/engine"
import { formatCoins } from "@/lib/simulator/format"
import { cn } from "@/lib/utils"

export default function TradingCard({ view, settings, className }) {
  const rows = view.recentHistory

  return (
    <Card className={cn("rounded-2xl", className)}>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-lg">
          <ArrowLeftRight className="h-5 w-5 text-primary" />
          Trading on the auction
          <InfoTip text="Bots buy items cheap on the in-game auction and resell them higher. The difference is their profit in coins." />
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="flex items-end justify-between gap-2">
          <span className="text-sm font-semibold text-muted-foreground">Coins earned per hour</span>
          <span className="text-sm font-semibold text-muted-foreground">
            Last 24h: <span className="text-lg font-extrabold text-foreground tabular-nums">{formatCoins(view.rolling.coinsEarned)}</span>
          </span>
        </div>
        <LineChart
          height={100}
          series={[
            {
              label: "Coins per hour",
              values: rows.map((row) => row.coinsEarned),
              color: "var(--color-primary)",
              format: (v) => formatCoins(Math.max(0, v)),
            },
          ]}
          startLabel={rows.length ? clockLabel(rows[0].minute - 60) : ""}
          endLabel="now"
        />
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs font-bold tracking-wide text-muted-foreground uppercase">
                <th className="py-2 pr-2 font-bold">Item</th>
                <th className="px-2 py-2 text-right font-bold">Buy</th>
                <th className="px-2 py-2 text-right font-bold">Sell</th>
                <th className="py-2 pl-2 text-right font-bold">
                  <span className="inline-flex items-center gap-0.5">
                    Profit
                    <InfoTip text={`Profit per resale after the ${AUCTION_TAX * 100}% auction tax on buying and on selling.`} />
                  </span>
                </th>
              </tr>
            </thead>
            <tbody>
              {ITEMS.map((item) => {
                const enabled = settings.items[item.id]
                return (
                  <tr key={item.id} className={cn("border-t border-border", !enabled && "opacity-40")}>
                    <td className="py-2 pr-2">
                      <span className="flex flex-wrap items-center gap-1.5 font-semibold">
                        {item.name}
                        <Badge variant="outline">{enabled ? item.speed : "Off"}</Badge>
                      </span>
                    </td>
                    <td className="px-2 py-2 text-right tabular-nums">{item.buy.toFixed(2)}M</td>
                    <td className="px-2 py-2 text-right tabular-nums">{item.sell.toFixed(2)}M</td>
                    <td className="py-2 pl-2 text-right font-bold text-success tabular-nums">
                      +{itemProfit(item).toFixed(2)}M
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  )
}
