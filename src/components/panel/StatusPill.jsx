import { cn } from "@/lib/utils"

const TONES = {
  good: "bg-p-good-soft text-p-good",
  warn: "bg-p-warn-soft text-p-warn",
  bad: "bg-p-bad-soft text-p-bad",
  muted: "bg-p-surface-2 text-p-muted",
  accent: "bg-p-accent-soft text-p-accent",
}

// Rounded status label with a small dot, for example a green "trading".
export default function StatusPill({ tone = "good", dot = true, className, children }) {
  return (
    <span
      className={cn(
        "inline-flex h-6 items-center gap-1.5 rounded-full px-2.5 text-[13px] font-semibold whitespace-nowrap",
        TONES[tone],
        className
      )}
    >
      {dot && <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-current" />}
      {children}
    </span>
  )
}
