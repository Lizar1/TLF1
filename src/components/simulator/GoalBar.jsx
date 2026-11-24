import { Target, Trophy } from "lucide-react"
import { Progress } from "@/components/ui/progress"
import InfoTip from "@/components/simulator/InfoTip"
import { formatEur } from "@/lib/simulator/format"

const CONFETTI_COLORS = ["var(--color-primary)", "var(--color-success)", "var(--color-foreground)", "var(--color-destructive)"]
const PIECES = Array.from({ length: 70 }, (_, index) => ({
  left: (index * 37) % 100,
  delay: ((index * 53) % 90) / 100,
  duration: 2.2 + ((index * 29) % 15) / 10,
  drift: ((index * 41) % 200) - 100,
  color: CONFETTI_COLORS[index % CONFETTI_COLORS.length],
  size: 6 + ((index * 17) % 7),
}))

// Plays once when it mounts, then stays invisible.
function Confetti() {
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-50 overflow-hidden">
      {PIECES.map((piece, index) => (
        <span
          key={index}
          className="absolute top-0 block rounded-[2px] opacity-0"
          style={{
            left: `${piece.left}%`,
            width: piece.size,
            height: piece.size * 0.45,
            background: piece.color,
            "--confetti-drift": `${piece.drift}px`,
            animation: `sim-confetti ${piece.duration}s ease-in ${piece.delay}s forwards`,
          }}
        />
      ))}
    </div>
  )
}

export default function GoalBar({ goal, totalProfit }) {
  const share = Math.max(0, Math.min(100, (totalProfit / goal.target) * 100))

  return (
    <div className="flex min-w-60 flex-1 flex-col gap-2 rounded-2xl border border-border bg-card px-4 py-3">
      <div className="flex items-center justify-between gap-2 text-sm font-bold">
        <span className="flex items-center gap-1.5">
          {goal.reached ? <Trophy className="h-4 w-4 text-primary" /> : <Target className="h-4 w-4 text-primary" />}
          {goal.reached ? "Goal reached!" : `Goal: ${formatEur(goal.target, 0)} total profit`}
          <InfoTip text="A target to aim for. Change the settings and speed up time to reach it." />
        </span>
        <span className="tabular-nums">{Math.round(share)}%</span>
      </div>
      <Progress value={share} indicatorClassName={goal.reached ? "bg-success" : undefined} aria-label="Goal progress" />
      {goal.reached && <Confetti />}
    </div>
  )
}
