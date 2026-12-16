import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogClose, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import PanelDialogContent from "@/components/panel/PanelDialog"
import { NO_PROXY_BAN_MULTIPLIER, PROXY_QUALITIES } from "@/lib/simulator/constants"
import { panelEur } from "@/lib/simulator/format"
import { cn } from "@/lib/utils"

const QUALITY_TEXT = {
  good: "Rarely goes down, lowest ban risk.",
  average: "The usual choice.",
  poor: "Cheap, but riskier and goes down more often.",
}

// "+ Buy proxy": choose a quality. The new proxy is linked to the first account that has none.
export default function BuyProxyDialog({ open, onOpenChange, view, onConfirm }) {
  const [quality, setQuality] = useState("average")
  const [error, setError] = useState("")
  const waiting = view.accounts.filter((account) => !account.proxy && account.status !== "banned")
  const noCash = view.cash <= 0

  const confirm = () => {
    const result = onConfirm(quality)
    if (result.ok) onOpenChange(false)
    else setError(result.error)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <PanelDialogContent>
        <div className="flex flex-col gap-1.5">
          <DialogTitle className="text-[19px] font-bold">Buy proxy</DialogTitle>
          <DialogDescription className="text-[14px] text-p-muted">
            Without a proxy an account is banned about {NO_PROXY_BAN_MULTIPLIER} times more often. The proxy is paid per
            minute of use from cash.
          </DialogDescription>
        </div>

        <div role="radiogroup" aria-label="Proxy quality" className="flex flex-col gap-2">
          {Object.entries(PROXY_QUALITIES).map(([id, plan]) => (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={quality === id}
              onClick={() => {
                setQuality(id)
                setError("")
              }}
              className={cn(
                "grid grid-cols-[1fr_auto] items-center gap-3 rounded-xl border border-p-line px-4 py-3 text-left transition-colors outline-none hover:bg-p-surface-2 focus-visible:ring-2 focus-visible:ring-p-accent/50",
                quality === id && "border-p-accent bg-p-accent-soft hover:bg-p-accent-soft"
              )}
            >
              <span className="flex flex-col">
                <span className="font-semibold capitalize">{plan.label}</span>
                <span className="text-[13px] text-p-muted">{QUALITY_TEXT[id]}</span>
              </span>
              <span className="text-right font-panel-mono font-bold whitespace-nowrap tabular-nums">
                {panelEur(plan.costPerMonth)}
                <span className="font-normal text-p-muted"> / month</span>
              </span>
            </button>
          ))}
        </div>

        <p className="text-[14px] text-p-muted">
          {waiting.length > 0
            ? `It will be linked to ${waiting[0].name}, which has no proxy now.`
            : "Every account already has a proxy. The new one waits on the Proxies tab until you link it."}
        </p>

        {(error || noCash) && (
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
          <Button variant="panel" size="lg" className="px-4" disabled={noCash} onClick={confirm}>
            Buy for {panelEur(PROXY_QUALITIES[quality].costPerMonth)} / month
          </Button>
        </div>
      </PanelDialogContent>
    </Dialog>
  )
}
