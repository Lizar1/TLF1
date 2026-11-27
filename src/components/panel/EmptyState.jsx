import { PanelCard } from "@/components/panel/PanelCard"
import { cn } from "@/lib/utils"

// Card shown where there is no data yet: a short title, one muted line, and an optional action.
export default function EmptyState({ title, children, action, className }) {
  return (
    <PanelCard className={cn("flex flex-col items-center gap-2 px-6 py-10 text-center", className)}>
      <p className="text-[17px] font-semibold">{title}</p>
      {children && <div className="max-w-xl text-[15px] text-p-muted">{children}</div>}
      {action && <div className="mt-3">{action}</div>}
    </PanelCard>
  )
}

// Muted one-liner for a card or chart without data yet.
export function EmptyNote({ children, height, className }) {
  return (
    <div
      className={cn("flex items-center justify-center px-4 text-center text-[14px] text-p-muted", className)}
      style={height ? { height } : undefined}
    >
      {children}
    </div>
  )
}
