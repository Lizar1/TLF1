import { Gift, Lock } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import PanelDialogContent from "@/components/panel/PanelDialog"
import ProgressBar from "@/components/panel/ProgressBar"
import StatusPill from "@/components/panel/StatusPill"
import { cn } from "@/lib/utils"
import { STATUS, percentOf, progressText } from "./shared"

function GoalRow({ goal, onClaim }) {
  const status = STATUS[goal.status]
  const locked = goal.status === "locked"
  return (
    <li
      data-goal={goal.id}
      className={cn(
        "flex flex-col gap-2 rounded-[14px] border border-p-line bg-p-surface px-4 py-3",
        goal.status === "done" && "border-p-good bg-p-good-soft",
        (locked || goal.status === "claimed") && "opacity-70"
      )}
    >
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1.5 font-semibold">
            {locked && <Lock aria-hidden="true" className="size-3.5 text-p-muted" />}
            {goal.title}
          </p>
          <p className="text-[13px] text-p-muted">
            {locked ? `Unlocks after ${goal.unlockAfter} claimed goals.` : goal.description}
          </p>
        </div>
        <StatusPill tone={status.tone}>{status.label}</StatusPill>
      </div>
      {!locked && (
        <>
          <ProgressBar value={percentOf(goal)} label={`${goal.title}: ${progressText(goal)}`} />
          <div className="flex items-center justify-between gap-3 text-[13px]">
            <span className="font-panel-mono text-p-muted tabular-nums">{progressText(goal)}</span>
            <span className="flex items-center gap-2">
              <span className="flex items-center gap-1 font-semibold">
                <Gift aria-hidden="true" className="size-3.5 text-p-accent" />
                {goal.reward}
              </span>
              {goal.status === "done" && (
                <Button variant="panel" size="sm" onClick={() => onClaim(goal.id)}>
                  Claim
                </Button>
              )}
            </span>
          </div>
        </>
      )}
    </li>
  )
}

// Side drawer with all goals. Goals unlock in groups as rewards are claimed.
export default function GoalsDrawer({ open, onOpenChange, goals, onClaim }) {
  const claimed = goals.filter((goal) => goal.status === "claimed").length
  const order = { done: 0, active: 1, locked: 2, claimed: 3 }
  const sorted = [...goals].sort((a, b) => order[a.status] - order[b.status])
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <PanelDialogContent
        data-tour="goals-drawer"
        className="top-0 right-0 left-auto flex h-dvh w-full max-w-full translate-x-0 translate-y-0 flex-col gap-4 overflow-y-auto rounded-none border-y-0 border-r-0 sm:max-w-[26rem] data-open:zoom-in-100 data-open:slide-in-from-right data-closed:zoom-out-100 data-closed:slide-out-to-right"
      >
        <div className="flex flex-col gap-1 pr-8">
          <DialogTitle className="text-[19px] font-bold">Goals</DialogTitle>
          <DialogDescription className="text-[14px] text-p-muted">
            {claimed} of {goals.length} claimed. Finish a goal, then claim its reward here.
          </DialogDescription>
        </div>
        <ul className="flex flex-col gap-2.5">
          {sorted.map((goal) => (
            <GoalRow key={goal.id} goal={goal} onClaim={onClaim} />
          ))}
        </ul>
      </PanelDialogContent>
    </Dialog>
  )
}
