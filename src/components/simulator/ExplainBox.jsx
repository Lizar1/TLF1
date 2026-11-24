import { Lightbulb } from "lucide-react"
import { Card } from "@/components/ui/card"
import { explain } from "@/lib/simulator/explain"
import { cn } from "@/lib/utils"

const TONE_CLASS = {
  good: "text-success",
  bad: "text-destructive",
  info: "text-foreground",
}

// Plain-English summary for guests who have never seen the business before.
export default function ExplainBox({ view, settings }) {
  const { tone, lines, tip } = explain(view, settings)
  const [headline, ...rest] = lines

  return (
    <Card className="flex flex-col gap-3 rounded-2xl border-primary/40 bg-gradient-to-r from-primary/10 via-card to-card p-5 sm:flex-row sm:items-start sm:gap-4">
      <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-primary">
        <Lightbulb className="h-6 w-6" />
      </div>
      <div className="flex flex-col gap-1">
        <p className={cn("text-xl font-extrabold", TONE_CLASS[tone])}>{headline}</p>
        {rest.map((line) => (
          <p key={line} className="text-base font-semibold text-muted-foreground">
            {line}
          </p>
        ))}
        <p className="mt-1 text-base font-semibold">
          <span className="text-primary">Tip: </span>
          {tip}
        </p>
      </div>
    </Card>
  )
}
