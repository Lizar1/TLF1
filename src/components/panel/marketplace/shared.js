// Small helpers shared by the Marketplace sub-tabs.
import { dayOf, timeOfDay } from "@/lib/simulator/engine"
import { panelCoins, panelEur } from "@/lib/simulator/format"

export const inputClass = "h-10 rounded-[10px] border-p-line bg-p-surface px-3.5 font-panel-mono text-[15px] md:text-[15px]"

export function parseNumber(text) {
  const value = Number(String(text).replace(",", ".").replace(/[€\s]/g, ""))
  return Number.isFinite(value) ? value : NaN
}

// "Day 3 06:44:48" for the bot log.
export function logTime(minute, second) {
  return `Day ${dayOf(minute)} ${timeOfDay(minute)}:${String(second).padStart(2, "0")}`
}

export function daySummary(stats) {
  return `${panelCoins(stats.coins)}, ${stats.orders} ${stats.orders === 1 ? "order" : "orders"}`
}

export const perMillion = (price) => panelEur(price)

// About six evenly spaced labels along the bottom of a chart.
export function ticksFor(labels, count = 6) {
  if (labels.length < 2) return []
  const every = Math.max(1, Math.ceil(labels.length / count))
  return labels.map((label, index) => ({ index, label })).filter((tick) => tick.index % every === 0)
}
