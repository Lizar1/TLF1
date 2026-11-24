// Plain-English summary of how the simulated business is doing, with one tip at a time.

import { CPU_OVERLOAD } from "./constants.js"
import { formatEur } from "./format.js"

const COST_NAMES = {
  costRent: "account rent",
  costVps: "the server",
  costProxy: "proxies",
  costReplace: "replacing banned accounts",
}

const MIN_HOURS = 6

export function explain(view, settings) {
  const { rolling } = view
  const lines = []
  let tone = "info"

  if (rolling.hours < MIN_HOURS) {
    lines.push("The business just started. Speed up time to see how much it earns per day.")
  } else {
    const perDay = ((rolling.revenue - rolling.costs) / rolling.hours) * 24
    tone = perDay >= 0 ? "good" : "bad"
    lines.push(
      perDay >= 0
        ? `You earn about ${formatEur(perDay)} per day.`
        : `You lose about ${formatEur(-perDay)} per day: costs are higher than sales.`
    )
    const [biggestKey, biggestValue] = Object.keys(COST_NAMES)
      .map((key) => [key, rolling[key]])
      .sort((a, b) => b[1] - a[1])[0]
    lines.push(
      `Your biggest cost is ${COST_NAMES[biggestKey]} (${formatEur((biggestValue / rolling.hours) * 24)} per day).`
    )
  }

  return { tone, lines, tip: pickTip(view, settings) }
}

function pickTip(view, settings) {
  const enabledItems = Object.values(settings.items).filter(Boolean).length
  const perDay = view.rolling.hours >= MIN_HOURS
    ? ((view.rolling.revenue - view.rolling.costs) / view.rolling.hours) * 24
    : null

  if (enabledItems === 0) {
    return "Bots have nothing to trade. Turn on at least one item under Advanced."
  }
  if (view.waitingForRam > 0) {
    return `${view.waitingForRam} bot${view.waitingForRam > 1 ? "s are" : " is"} waiting for RAM, but you still pay their rent. Pick a bigger server or rent fewer accounts.`
  }
  if (view.withoutProxy > 0) {
    return "Accounts without a proxy get banned 5 times more often. Turn proxies on: they cost only €1.50 a month."
  }
  if (view.cpu > CPU_OVERLOAD) {
    return "The server is overloaded: bots trade slower and crash more. Use a bigger server or a calmer strategy."
  }
  if (view.bank > 150 && view.price >= view.competitor) {
    return "Coins are piling up unsold in the bank. Lower your price below the competitor's to get more buyers."
  }
  if (view.today.missedOrders >= 10 && view.price < view.competitor * 0.9) {
    return "Buyers want more coins than you have. You could raise your price a little."
  }
  if (perDay !== null && perDay < 0) {
    return "Try fewer accounts or a smaller server, so your costs fit what the bots earn."
  }
  if (settings.strategy === "safe") {
    return "Everything runs smoothly. Try the Balanced strategy to earn more."
  }
  if (!view.goal.reached) {
    return "Looking good! Speed up time to 10000× and watch a month go by."
  }
  return "Goal reached! Try the Big farm preset, or switch proxies off and see what happens."
}
