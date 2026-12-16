// Goals: small tasks with a cash reward (or a perk). They unlock in three steps: the first five are open
// from the start, the next four after 3 claimed goals, the last three after 6.
// Progress is read from the game state, so nothing has to be counted twice.

import * as C from "./constants.js"

const MINUTES_PER_DAY = 1440

export const GOALS = [
  {
    id: "rent",
    title: "Rent your first account",
    description: "Every bot needs an account to trade on.",
    target: 1,
    reward: { cash: 2 },
    tier: 0,
    progress: (state) => state.rentedTotal ?? 0,
  },
  {
    id: "proxy",
    title: "Buy and assign a proxy",
    description: "A bot without a proxy is banned about 5 times more often.",
    target: 1,
    reward: { cash: 1 },
    tier: 0,
    progress: (state) => (state.proxies.some((proxy) => proxy.slot !== null) ? 1 : 0),
  },
  {
    id: "earn10",
    title: "Earn your first 10M coins",
    description: "Bots earn coins by buying items cheap and selling them higher.",
    target: 10,
    reward: { cash: 1 },
    tier: 0,
    unit: "coins",
    progress: (state) => state.totals.coinsEarned,
  },
  {
    id: "sale",
    title: "Make your first marketplace sale",
    description: "Coins above an account's threshold are sold for euros on the Marketplace.",
    target: 1,
    reward: { cash: 2 },
    tier: 0,
    progress: (state) => state.market.totals.orders,
  },
  {
    id: "autoprice",
    title: "Turn on auto-price",
    description: "Auto-price keeps your lot just below the best competitor.",
    target: 1,
    reward: { cash: 1 },
    tier: 0,
    progress: (state) => (state.market.auto.enabled ? 1 : 0),
  },
  {
    id: "three",
    title: "Have 3 bots running at once",
    description: "Three bots trading at the same moment. The free server fits two, so plan ahead.",
    target: 3,
    reward: { cash: 5 },
    tier: 1,
    progress: (state) => state.accounts.filter((account) => account.status === "trading").length,
    keepBest: true,
  },
  {
    id: "rankone",
    title: "Be #1 for one game hour",
    description: "Stay the cheapest online seller with instant delivery for 60 game minutes in a row.",
    target: 60,
    reward: { cash: 5 },
    tier: 1,
    unit: "minutes",
    progress: (state) => state.market.bestRankOneMinutes,
  },
  {
    id: "upgrade",
    title: "Upgrade your server",
    description: "A bigger server runs more bots.",
    target: 1,
    reward: { cash: 5 },
    tier: 1,
    progress: (state) => (state.serverUpgraded ? 1 : 0),
  },
  {
    id: "cash100",
    title: "Reach €100 cash",
    description: "Withdraw your marketplace money to cash.",
    target: 100,
    reward: { perk: "rent10", label: "−10% on rent" },
    tier: 1,
    unit: "euros",
    progress: (state) => state.cash,
    keepBest: true,
  },
  {
    id: "noban",
    title: "7 game days without a ban",
    description: "Counts from your first rental or your last ban. Proxies help a lot.",
    target: 7,
    reward: { cash: 10 },
    tier: 2,
    unit: "days",
    progress: (state) => {
      if (!state.rentedTotal) return 0
      const since = Math.max(state.firstRentMinute ?? state.minute, state.lastBanMinute ?? -Infinity)
      return (state.minute - since) / MINUTES_PER_DAY
    },
    keepBest: true,
  },
  {
    id: "sell1000",
    title: "Sell 1 000M coins in total",
    description: "All marketplace orders together, without refunds.",
    target: 1000,
    reward: { cash: 15 },
    tier: 2,
    unit: "coins",
    progress: (state) => state.market.totals.coins,
  },
  {
    id: "lots50",
    title: "Fill all 50 lots on one account",
    description: "Give one bot enough slots and stock to list 50 lots at once.",
    target: C.LOT_SLOTS,
    reward: { cash: 10 },
    tier: 2,
    progress: (state) =>
      Math.max(
        0,
        ...state.accounts.map((account) =>
          C.ITEMS.reduce((sum, item) => {
            const cfg = account.items[item.id]
            return sum + (cfg.enabled ? Math.min(cfg.slots, cfg.stock) : 0)
          }, 0)
        )
      ),
    keepBest: true,
  },
]

const TIER_NEEDS = [0, 3, 6]

function goalState(state) {
  state.goals ??= {}
  for (const goal of GOALS) state.goals[goal.id] ??= { best: 0, doneAt: null, claimedAt: null }
  // Saves from before goals existed: count the days without a ban from now.
  if (state.rentedTotal && state.firstRentMinute == null) state.firstRentMinute = state.minute
  return state.goals
}

function claimedCount(goals) {
  return Object.values(goals).filter((goal) => goal.claimedAt !== null).length
}

// Updates progress and marks finished goals. Returns the goals that were finished just now.
export function checkGoals(state) {
  const goals = goalState(state)
  const claimed = claimedCount(goals)
  const finished = []
  for (const goal of GOALS) {
    const entry = goals[goal.id]
    if (entry.doneAt !== null || claimed < TIER_NEEDS[goal.tier]) continue
    const value = goal.progress(state)
    entry.best = goal.keepBest ? Math.max(entry.best, value) : value
    if (entry.best >= goal.target - 1e-9) {
      entry.doneAt = state.minute
      finished.push(goal)
    }
  }
  return finished
}

export function claimGoal(state, id) {
  const goals = goalState(state)
  const goal = GOALS.find((item) => item.id === id)
  const entry = goals[id]
  if (!goal || !entry) return { ok: false, error: "Unknown goal." }
  if (entry.doneAt === null) return { ok: false, error: "This goal is not done yet." }
  if (entry.claimedAt !== null) return { ok: false, error: "The reward was already claimed." }
  entry.claimedAt = state.minute
  if (goal.reward.cash) state.cash += goal.reward.cash
  if (goal.reward.perk) {
    state.perks ??= {}
    state.perks[goal.reward.perk] = true
  }
  return { ok: true, goal }
}

export function rewardLabel(reward) {
  return reward.cash ? `€${reward.cash.toFixed(0)}` : reward.label
}

// Rent costs 10% less after the "Reach €100 cash" perk.
export function rentPriceFactor(state) {
  return state.perks?.rent10 ? 0.9 : 1
}

export function summarizeGoals(state) {
  const goals = goalState(state)
  const claimed = claimedCount(goals)
  return GOALS.map((goal) => {
    const entry = goals[goal.id]
    const locked = claimed < TIER_NEEDS[goal.tier] && entry.doneAt === null
    let status = "active"
    if (entry.claimedAt !== null) status = "claimed"
    else if (entry.doneAt !== null) status = "done"
    else if (locked) status = "locked"
    return {
      id: goal.id,
      title: goal.title,
      description: goal.description,
      target: goal.target,
      unit: goal.unit ?? "",
      progress: Math.min(goal.target, entry.doneAt !== null ? goal.target : entry.best),
      reward: rewardLabel(goal.reward),
      status,
      unlockAfter: TIER_NEEDS[goal.tier],
      doneAt: entry.doneAt,
    }
  })
}
