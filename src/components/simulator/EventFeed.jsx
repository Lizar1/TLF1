import { ScrollText } from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import InfoTip from "@/components/simulator/InfoTip"
import { clockLabel } from "@/lib/simulator/engine"
import { cn } from "@/lib/utils"

const TONE = {
  good: "border-l-success",
  bad: "border-l-destructive bg-destructive/10",
  warn: "border-l-primary",
  money: "border-l-success/60",
  info: "border-l-border",
}

export default function EventFeed({ events, className }) {
  return (
    <Card className={cn("flex flex-col rounded-2xl", className)}>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-lg">
          <ScrollText className="h-5 w-5 text-primary" />
          Event log
          <InfoTip text="Everything that happens, newest on top. Small sales are only shown at 100× speed or slower." />
        </CardTitle>
      </CardHeader>
      <CardContent className="min-h-0 flex-1">
        <ol className="flex max-h-[17rem] flex-col gap-1.5 overflow-y-auto pr-1">
          {events.map((event) => (
            <li
              key={event.id}
              className={cn(
                "animate-in rounded-r-lg border-l-4 bg-muted/40 px-3 py-1.5 text-sm duration-300 fade-in slide-in-from-top-1",
                TONE[event.tone]
              )}
            >
              <span className="mr-2 font-mono text-xs text-muted-foreground">{clockLabel(event.minute)}</span>
              <span className="font-semibold">{event.text}</span>
            </li>
          ))}
        </ol>
      </CardContent>
    </Card>
  )
}
