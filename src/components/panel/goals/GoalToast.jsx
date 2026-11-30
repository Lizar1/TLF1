import { useEffect, useRef, useState } from "react"
import { PartyPopper, X } from "lucide-react"
import { Button } from "@/components/ui/button"

// Shows a toast when a goal turns "done" while the player watches. Goals already done when the
// saved game loads do not pop up again.
export default function GoalToast({ goals, onOpen }) {
  const seen = useRef(null)
  const [toasts, setToasts] = useState([])

  useEffect(() => {
    const done = new Set(goals.filter((goal) => goal.status !== "active" && goal.status !== "locked").map((goal) => goal.id))
    if (seen.current) {
      const fresh = goals.filter((goal) => done.has(goal.id) && !seen.current.has(goal.id) && goal.status === "done")
      if (fresh.length) {
        setToasts((list) => [...list, ...fresh.map((goal) => ({ id: goal.id, title: goal.title, reward: goal.reward }))].slice(-3))
      }
    }
    seen.current = done
  }, [goals])

  useEffect(() => {
    if (!toasts.length) return
    const timer = setTimeout(() => setToasts((list) => list.slice(1)), 6000)
    return () => clearTimeout(timer)
  }, [toasts])

  if (!toasts.length) return null
  return (
    <div className="pointer-events-none fixed bottom-5 left-4 z-40 flex w-[min(26rem,calc(100%-2rem))] flex-col gap-2 sm:left-5" aria-live="polite">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          role="status"
          className="pointer-events-auto flex items-center gap-3 rounded-[14px] border border-p-good bg-p-surface px-4 py-3 shadow-panel animate-in fade-in-0 slide-in-from-bottom-2"
        >
          <PartyPopper aria-hidden="true" className="size-5 shrink-0 text-p-good" />
          <div className="min-w-0 flex-1">
            <p className="font-semibold">Goal done: {toast.title}</p>
            <p className="text-[13px] text-p-muted">Reward {toast.reward} is waiting.</p>
          </div>
          <Button variant="panel" size="sm" onClick={onOpen}>
            Claim
          </Button>
          <button
            type="button"
            aria-label="Close"
            onClick={() => setToasts((list) => list.filter((item) => item.id !== toast.id))}
            className="rounded p-1 text-p-muted hover:text-p-fg"
          >
            <X aria-hidden="true" className="size-4" />
          </button>
        </div>
      ))}
    </div>
  )
}
