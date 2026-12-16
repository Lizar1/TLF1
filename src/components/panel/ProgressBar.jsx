import { Progress } from "@/components/ui/progress"
import { cn } from "@/lib/utils"

// Thin teal bar on a grey track, for CPU, RAM and disk.
export default function ProgressBar({ value, label, className }) {
  return (
    <Progress
      value={Math.min(100, Math.max(0, value))}
      aria-label={label}
      className={cn("h-1.5 bg-p-surface-2", className)}
      indicatorClassName="bg-p-bar"
    />
  )
}
