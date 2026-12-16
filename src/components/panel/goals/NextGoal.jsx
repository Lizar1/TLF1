import { Target } from "lucide-react"
import { Button } from "@/components/ui/button"
import ProgressBar from "@/components/panel/ProgressBar"
import { nextGoal, percentOf, progressText } from "./shared"

// Small "Next goal" strip on the Accounts tab.
export default function NextGoal({ goals, onOpen, onClaim }) {
  const goal = nextGoal(goals)
  if (!goal) return null
  const ready = goal.status === "done"
  return (
    <div
      data-tour="next-goal"
      className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-[14px] border border-p-line bg-p-surface px-4 py-3 shadow-panel"
    >
      <Target aria-hidden="true" className="size-5 shrink-0 text-p-accent" />
      <div className="min-w-0 flex-1">
        <p className="text-[13px] text-p-muted">{ready ? "Goal done, reward waiting" : "Next goal"}</p>
        <p className="font-semibold">
          {goal.title} <span className="font-normal text-p-muted">· reward {goal.reward}</span>
        </p>
      </div>
      <div className="flex w-full flex-col gap-1 sm:w-56">
        <ProgressBar value={percentOf(goal)} label={`${goal.title}: ${progressText(goal)}`} />
        <span className="font-panel-mono text-[12px] text-p-muted tabular-nums">{progressText(goal)}</span>
      </div>
      {ready ? (
        <Button variant="panel" size="sm" onClick={() => onClaim(goal.id)}>
          Claim {goal.reward}
        </Button>
      ) : (
        <Button variant="panel-outline" size="sm" onClick={onOpen}>
          All goals
        </Button>
      )}
    </div>
  )
}
