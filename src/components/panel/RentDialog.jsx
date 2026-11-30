import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogClose, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import PanelDialogContent from "@/components/panel/PanelDialog"
import { RENT_OPTIONS } from "@/lib/simulator/constants"
import { panelDuration, panelEur } from "@/lib/simulator/format"
import { cn } from "@/lib/utils"

// "+ Rent account" and "Extend rent". Without an `account` it rents a new one.
export default function RentDialog({ open, onOpenChange, view, account, onConfirm, onUpgrade }) {
  const [days, setDays] = useState(14)
  const [error, setError] = useState("")
  const option = RENT_OPTIONS.find((item) => item.days === days)
  // The "Reach €100 cash" goal gives 10% off rent.
  const cost = (item) => Math.round(item.price * (view.rentFactor ?? 1) * 100) / 100
  const freeSlots = view.capacity - view.ramSlotsUsed
  const tooExpensive = view.cash < cost(option)
  const extending = Boolean(account)

  const confirm = () => {
    const result = onConfirm(days)
    if (result.ok) onOpenChange(false)
    else setError(result.error)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <PanelDialogContent>
        <div className="flex flex-col gap-1.5">
          <DialogTitle className="text-[19px] font-bold">
            {extending ? `Extend rent · ${account.name}` : "Rent account"}
          </DialogTitle>
          <DialogDescription className="text-[14px] text-p-muted">
            {extending
              ? `Rent ends in ${panelDuration(account.rentDaysLeft * 1440)}. The extra days are added to the end.`
              : "The new account starts trading as soon as the server has free RAM. Rent is paid up front from cash."}
          </DialogDescription>
        </div>

        <div role="radiogroup" aria-label="Rental length" className="grid grid-cols-3 gap-2">
          {RENT_OPTIONS.map((item) => (
            <button
              key={item.days}
              type="button"
              role="radio"
              aria-checked={days === item.days}
              onClick={() => {
                setDays(item.days)
                setError("")
              }}
              className={cn(
                "flex flex-col items-start gap-0.5 rounded-xl border border-p-line px-3 py-2.5 text-left transition-colors outline-none hover:bg-p-surface-2 focus-visible:ring-2 focus-visible:ring-p-accent/50",
                days === item.days && "border-p-accent bg-p-accent-soft hover:bg-p-accent-soft"
              )}
            >
              <span className="font-semibold">{item.days} days</span>
              <span className="font-panel-mono text-[15px] font-bold tabular-nums">{panelEur(cost(item))}</span>
              <span className="font-panel-mono text-[12px] text-p-muted tabular-nums">
                {panelEur(cost(item) / item.days)}/day
              </span>
            </button>
          ))}
        </div>

        <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1.5 text-[14px]">
          <dt className="text-p-muted">Cash</dt>
          <dd className={cn("text-right font-panel-mono font-semibold tabular-nums", tooExpensive && "text-p-bad")}>
            {panelEur(view.cash)}
          </dd>
          {!extending && (
            <>
              <dt className="text-p-muted">Free bot slots on the server</dt>
              <dd className="text-right font-panel-mono font-semibold tabular-nums">
                {Math.max(0, freeSlots)} of {view.capacity}
              </dd>
            </>
          )}
        </dl>

        {!extending && freeSlots <= 0 && (
          <div className="rounded-xl bg-p-warn-soft px-4 py-3 text-[14px] text-p-warn">
            The server has no free RAM. The new bot will wait with status “no RAM” until you upgrade the server.{" "}
            <button type="button" onClick={onUpgrade} className="font-semibold underline underline-offset-2">
              Upgrade server
            </button>
          </div>
        )}

        {(error || tooExpensive) && (
          <p role="alert" className="text-[14px] font-semibold text-p-bad">
            {error || "Not enough cash. Sell coins on the marketplace first."}
          </p>
        )}

        <div className="flex justify-end gap-2">
          <DialogClose asChild>
            <Button variant="panel-outline" size="lg" className="px-4">
              Cancel
            </Button>
          </DialogClose>
          <Button variant="panel" size="lg" className="px-4" disabled={tooExpensive} onClick={confirm}>
            {extending ? "Extend" : "Rent"} for {panelEur(cost(option))}
          </Button>
        </div>
      </PanelDialogContent>
    </Dialog>
  )
}
