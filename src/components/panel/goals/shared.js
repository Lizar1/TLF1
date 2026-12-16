import { panelCoins, panelEur } from "@/lib/simulator/format"

// "3.2M / 10M coins", "€41.20 / €100.00", "2.4 / 7 days" and so on.
export function progressText(goal) {
  const { progress, target, unit } = goal
  if (unit === "coins") return `${panelCoins(progress)} / ${panelCoins(target)}`
  if (unit === "euros") return `${panelEur(progress)} / ${panelEur(target)}`
  if (unit === "days") return `${progress.toFixed(1)} / ${target} days`
  if (unit === "minutes") return `${Math.floor(progress)} / ${target} min`
  return `${Math.floor(progress)} / ${target}`
}

export function percentOf(goal) {
  return goal.target > 0 ? Math.min(100, (goal.progress / goal.target) * 100) : 0
}

// The goal to show next: a reward waiting first, then the active goal closest to done.
export function nextGoal(goals) {
  const ready = goals.find((goal) => goal.status === "done")
  if (ready) return ready
  const active = goals.filter((goal) => goal.status === "active")
  active.sort((a, b) => percentOf(b) - percentOf(a))
  return active[0] ?? null
}

export const STATUS = {
  locked: { tone: "muted", label: "locked" },
  active: { tone: "accent", label: "in progress" },
  done: { tone: "good", label: "done" },
  claimed: { tone: "muted", label: "claimed" },
}
