import { Card } from "@/components/ui/card"
import { panelCoins } from "@/lib/simulator/format"
import { cn } from "@/lib/utils"

// White card with a thin border and soft shadow, as in the real panel.
export function PanelCard({ className, ...props }) {
  return (
    <Card
      className={cn("min-w-0 rounded-[16px] border-p-line bg-p-surface p-5 text-p-fg shadow-panel", className)}
      {...props}
    />
  )
}

// Small muted label, a big mono value and optional muted lines underneath.
// size "lg" is the card's main number, "md" the smaller value under a divider.
export function StatBlock({ label, value, sub, size = "lg", valueClassName, className }) {
  return (
    <div className={cn("flex flex-col gap-1", className)}>
      <p className="text-[13px] leading-snug text-p-muted">{label}</p>
      <p
        className={cn(
          "font-panel-mono font-bold tracking-tight tabular-nums",
          size === "lg" ? "text-[26px] leading-tight" : "text-[19px] leading-snug",
          valueClassName
        )}
      >
        {value}
      </p>
      {sub && <p className="text-[13px] leading-snug text-p-muted">{sub}</p>}
    </div>
  )
}

// Coins, with a negative number in red as in the real panel. Table cells leave out the word "coins".
export function Coins({ value, unit = true }) {
  return <span className={cn(value < -0.0005 && "text-p-bad")}>{panelCoins(value, { unit })}</span>
}

export function CardDivider() {
  return <hr className="my-3 border-p-line" />
}
