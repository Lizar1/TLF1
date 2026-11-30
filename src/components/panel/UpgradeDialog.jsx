import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogClose, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import PanelDialogContent from "@/components/panel/PanelDialog"
import StatusPill from "@/components/panel/StatusPill"
import { BOT_RAM_GB, VPS_SIZES } from "@/lib/simulator/constants"
import { panelEur } from "@/lib/simulator/format"
import { cn } from "@/lib/utils"

const botsFor = (plan) => Math.floor(plan.ramGb / BOT_RAM_GB)

// "Upgrade server": pick a plan. The price is paid per minute of use from cash.
export default function UpgradeDialog({ open, onOpenChange, view, onConfirm }) {
  const current = view.vps.id
  const firstBigger = VPS_SIZES.find((plan) => botsFor(plan) > view.capacity)
  const [selected, setSelected] = useState(firstBigger?.id ?? current)
  const [error, setError] = useState("")
  const wanted = view.accounts.filter((account) => !account.disabled).length

  const confirm = () => {
    const result = onConfirm(selected)
    if (result.ok) onOpenChange(false)
    else setError(result.error)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <PanelDialogContent className="sm:max-w-xl">
        <div className="flex flex-col gap-1.5">
          <DialogTitle className="text-[19px] font-bold">Upgrade server</DialogTitle>
          <DialogDescription className="text-[14px] text-p-muted">
            Each bot needs {BOT_RAM_GB} GB of RAM. {wanted} enabled bots, {view.capacity} fit on plan {current} now.
          </DialogDescription>
        </div>

        <div role="radiogroup" aria-label="Server plan" className="flex flex-col gap-2">
          {VPS_SIZES.map((plan) => (
            <button
              key={plan.id}
              type="button"
              role="radio"
              aria-checked={selected === plan.id}
              onClick={() => {
                setSelected(plan.id)
                setError("")
              }}
              className={cn(
                "grid grid-cols-[2.5rem_1fr_auto] items-center gap-3 rounded-xl border border-p-line px-4 py-3 text-left transition-colors outline-none hover:bg-p-surface-2 focus-visible:ring-2 focus-visible:ring-p-accent/50",
                selected === plan.id && "border-p-accent bg-p-accent-soft hover:bg-p-accent-soft"
              )}
            >
              <span className="font-panel-mono text-[17px] font-bold">{plan.id}</span>
              <span className="flex flex-col">
                <span className="flex items-center gap-2 font-semibold">
                  {plan.ramGb} GB RAM · {plan.cores} {plan.cores === 1 ? "core" : "cores"} · {plan.diskGb} GB disk
                  {plan.id === current && (
                    <StatusPill tone="accent" dot={false} className="h-5 px-2 text-[12px]">
                      current
                    </StatusPill>
                  )}
                </span>
                <span className="text-[13px] text-p-muted">Up to {botsFor(plan)} bots</span>
              </span>
              <span className="text-right font-panel-mono font-bold whitespace-nowrap tabular-nums">
                {plan.costPerWeek === 0 ? "free" : panelEur(plan.costPerWeek, 0)}
                {plan.costPerWeek > 0 && <span className="font-normal text-p-muted"> / week</span>}
              </span>
            </button>
          ))}
        </div>

        <p className="text-[13px] text-p-muted">
          Paid per minute of use from cash. Switching restarts the server, so its uptime starts again.
        </p>

        {error && (
          <p role="alert" className="text-[14px] font-semibold text-p-bad">
            {error}
          </p>
        )}

        <div className="flex justify-end gap-2">
          <DialogClose asChild>
            <Button variant="panel-outline" size="lg" className="px-4">
              Cancel
            </Button>
          </DialogClose>
          <Button variant="panel" size="lg" className="px-4" disabled={selected === current} onClick={confirm}>
            Switch to plan {selected}
          </Button>
        </div>
      </PanelDialogContent>
    </Dialog>
  )
}
