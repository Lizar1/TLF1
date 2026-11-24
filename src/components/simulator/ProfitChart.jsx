import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import InfoTip from "@/components/simulator/InfoTip"
import LineChart from "@/components/simulator/LineChart"
import { dayOf } from "@/lib/simulator/engine"
import { formatEur } from "@/lib/simulator/format"
import { cn } from "@/lib/utils"

export default function ProfitChart({ view, className }) {
  const rows = view.profitHistory
  const positive = view.totalProfit >= 0
  const color = positive ? "var(--color-success)" : "var(--color-destructive)"

  return (
    <Card className={cn("rounded-2xl", className)}>
      <CardHeader className="flex flex-row items-start justify-between gap-2 space-y-0 pb-3">
        <CardTitle className="flex items-center gap-1 text-lg">
          Total profit over time
          <InfoTip text="Everything earned minus everything spent, since the start. Above the dashed line means you are ahead." />
        </CardTitle>
        <span className={cn("text-2xl font-extrabold tabular-nums", positive ? "text-success" : "text-destructive")}>
          {formatEur(view.totalProfit)}
        </span>
      </CardHeader>
      <CardContent>
        <LineChart
          height={210}
          zeroLine
          series={[
            {
              label: "Total profit",
              values: rows.map((row) => row.totalProfit),
              color,
              format: (value) => formatEur(value, Math.abs(value) >= 10 ? 0 : 2),
            },
          ]}
          startLabel={rows.length ? `Day ${dayOf(rows[0].minute - 1)}` : ""}
          endLabel={`Day ${view.day}`}
        />
      </CardContent>
    </Card>
  )
}
