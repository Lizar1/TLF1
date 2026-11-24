import { Server, TriangleAlert } from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"
import InfoTip from "@/components/simulator/InfoTip"
import LineChart from "@/components/simulator/LineChart"
import { CPU_OVERLOAD } from "@/lib/simulator/constants"
import { clockLabel } from "@/lib/simulator/engine"
import { formatPercent } from "@/lib/simulator/format"
import { cn } from "@/lib/utils"

export default function VpsCard({ view, className }) {
  const rows = view.recentHistory
  const ramShare = (view.ramUsed / view.vps.ramGb) * 100

  return (
    <Card className={cn("rounded-2xl", className)}>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-lg">
          <Server className="h-5 w-5 text-primary" />
          Server: size {view.vps.id}
          <InfoTip text="The rented computer that runs all the bots. CPU is how busy it is; RAM is its memory." />
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="grid grid-cols-2 gap-4">
          <div className="flex flex-col gap-1.5">
            <span className="flex items-center gap-1 text-sm font-semibold text-muted-foreground">
              CPU
              <InfoTip text={`How hard the processor works. Above ${CPU_OVERLOAD}% bots slow down and crash more often.`} />
            </span>
            <span className={cn("text-2xl font-extrabold tabular-nums", view.overloaded && "text-destructive")}>
              {formatPercent(view.cpu)}
            </span>
            <Progress value={view.cpu} indicatorClassName={view.overloaded ? "bg-destructive" : undefined} aria-label="CPU load" />
          </div>
          <div className="flex flex-col gap-1.5">
            <span className="flex items-center gap-1 text-sm font-semibold text-muted-foreground">
              RAM
              <InfoTip text="Memory in use. When it is full, extra bots cannot start." />
            </span>
            <span className="text-2xl font-extrabold tabular-nums">
              {view.ramUsed.toFixed(1)} / {view.vps.ramGb} GB
            </span>
            <Progress value={ramShare} indicatorClassName="bg-muted-foreground" aria-label="RAM in use" />
          </div>
        </div>
        {view.overloaded && (
          <p className="flex items-center gap-2 rounded-lg bg-destructive/15 px-3 py-2 text-sm font-semibold text-destructive">
            <TriangleAlert className="h-4 w-4 shrink-0" />
            Overloaded: bots trade at half speed.
          </p>
        )}
        <LineChart
          height={110}
          min={0}
          max={100}
          area={false}
          series={[
            { label: "CPU %", values: rows.map((row) => row.cpu), color: "var(--color-primary)", format: (v) => `${v.toFixed(0)}%` },
            { label: "RAM %", values: rows.map((row) => row.ram), color: "var(--color-muted-foreground)", dashed: true },
          ]}
          startLabel={rows.length ? clockLabel(rows[0].minute - 60) : ""}
          endLabel="now"
        />
      </CardContent>
    </Card>
  )
}
