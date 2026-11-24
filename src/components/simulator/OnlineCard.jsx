import { Users } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import InfoTip from "@/components/simulator/InfoTip"
import LineChart from "@/components/simulator/LineChart"
import { clockLabel } from "@/lib/simulator/engine"
import { formatCount } from "@/lib/simulator/format"
import { cn } from "@/lib/utils"

export default function OnlineCard({ view, className }) {
  const rows = view.recentHistory

  return (
    <Card className={cn("rounded-2xl", className)}>
      <CardHeader className="pb-3">
        <CardTitle className="flex flex-wrap items-center gap-2 text-lg">
          <Users className="h-5 w-5 text-primary" />
          Players on the game server
          <InfoTip text="More players online means items sell faster and more buyers visit the marketplace." />
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="flex flex-wrap items-end gap-3">
          <span className="text-3xl font-extrabold tabular-nums">{formatCount(view.online)}</span>
          <span className="pb-1 text-sm font-semibold text-muted-foreground">online now</span>
          {view.weekend && <Badge variant="secondary">Weekend</Badge>}
          {view.spike && <Badge className="bg-success text-primary-foreground">Online spike 🎉</Badge>}
        </div>
        <LineChart
          height={110}
          series={[
            {
              label: "Players",
              values: rows.map((row) => row.online),
              color: "var(--color-primary)",
              format: (v) => `${(v / 1000).toFixed(1)}k`,
            },
          ]}
          startLabel={rows.length ? clockLabel(rows[0].minute - 60) : ""}
          endLabel="now"
        />
        <p className="text-sm text-muted-foreground">Quiet at night, busiest in the evening.</p>
      </CardContent>
    </Card>
  )
}
