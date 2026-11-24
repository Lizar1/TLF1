// Business simulator engine. Plain JavaScript with no React, so it can also run in Node for tests.
// The simulation advances in steps of one in-game minute. `stepMinute` changes the state in place
// (this keeps 10000x speed cheap); `summarize` turns the state into fresh objects for the UI.
//
// Money: the player has a cash balance in euros. Renting accounts costs cash up front, the server and
// proxies are paid per minute of use, and the bank account sells coins on the marketplace for cash.
// Nothing can be bought while cash is too low.

import * as C from "./constants.js"

const MINUTES_PER_DAY = 1440

export function defaultSettings() {
  return {
    vps: C.START_VPS,
    proxies: Array(C.MAX_ACCOUNTS).fill(true),
    strategy: "balanced",
    price: C.DEFAULT_PRICE,
    autoPrice: false,
    items: Object.fromEntries(C.ITEMS.map((item) => [item.id, true])),
    verbose: true,
  }
}

function emptyDay() {
  return {
    revenue: 0,
    costs: 0,
    costVps: 0,
    costRent: 0,
    costProxy: 0,
    costReplace: 0,
    coinsEarned: 0,
    coinsSold: 0,
    salesM: 0,
    orders: 0,
    missedOrders: 0,
    errors: 0,
    bans: 0,
  }
}

function emptyHour() {
  return { ...emptyDay(), onlineSum: 0, cpuSum: 0, ramSum: 0, minutes: 0 }
}

export function botName(slot) {
  return `bot_${String(slot + 1).padStart(2, "0")}`
}

function newAccount(slot, minute, rentUntil) {
  return {
    slot,
    name: botName(slot),
    handle: C.HANDLES[slot % C.HANDLES.length],
    status: "trading",
    note: "",
    coins: 0,
    earnedToday: 0,
    earnedYesterday: 0,
    rentUntil,
    bannedUntil: -1,
    errorUntil: -1,
    restartUntil: -1,
    proxyDownUntil: -1,
    disabled: false,
    holdsRam: false,
    lots: 0,
    lastActive: minute,
  }
}

const mod = (value, base) => ((value % base) + base) % base

export function createSimulation(seed = 20261123, settings = defaultSettings()) {
  const state = {
    seed: seed | 0,
    minute: C.START_MINUTE,
    accounts: [],
    cash: C.START_CASH,
    bank: 0,
    competitor: C.COMPETITOR_BASE,
    price: C.DEFAULT_PRICE,
    demandFactor: 1,
    online: 0,
    cpu: 0,
    ramUsed: 0,
    capacity: 0,
    serverSince: C.START_MINUTE,
    spikeUntil: -1,
    today: emptyDay(),
    yesterday: null,
    hour: emptyHour(),
    totals: { ...emptyDay(), lostCoins: 0 },
    history: [],
    samples: [],
    events: [],
    nextEventId: 1,
    goalReached: false,
  }
  for (let slot = 0; slot < C.START_ACCOUNTS; slot++) {
    const rentDays = C.START_RENT_DAYS[slot % C.START_RENT_DAYS.length]
    const account = newAccount(slot, state.minute, state.minute + rentDays * MINUTES_PER_DAY)
    account.lots = C.LOTS_MIN + Math.floor(random(state) * (C.LOT_SLOTS - C.LOTS_MIN + 1))
    state.accounts.push(account)
  }
  state.online = computeOnline(state, state.minute)
  allocate(state, settings)
  prefillSamples(state, settings)
  return state
}

// The panel shows a week of online, CPU and RAM history from the first second, so fill it in with
// the same formulas the simulation uses. No money moves here.
function prefillSamples(state, settings) {
  const vps = vpsById(settings.vps)
  const load = state.capacity > 0 ? state.accounts.filter((a) => a.holdsRam).length / state.capacity : 0
  const ramShare = (state.ramUsed / vps.ramGb) * 100
  for (let i = C.MAX_SAMPLES; i >= 1; i--) {
    const minute = state.minute - i * C.SAMPLE_MINUTES
    state.samples.push({
      minute,
      online: computeOnline(state, minute),
      cpu: clamp(3 + load * C.CPU_AT_FULL_CAPACITY + 2.5 * noise(state), 0, 100),
      ram: clamp(ramShare + 1.5 * noise(state), 0, 100),
    })
  }
}

// mulberry32: a small seeded random generator, so a reset with the same seed replays the same run.
function random(state) {
  state.seed = (state.seed + 0x6d2b79f5) | 0
  let t = state.seed
  t = Math.imul(t ^ (t >>> 15), t | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

// Roughly bell-shaped noise between -1 and 1.
function noise(state) {
  return (random(state) + random(state) + random(state) - 1.5) / 1.5
}

const clamp = (value, min, max) => Math.min(max, Math.max(min, value))
const round = (value, step) => Math.round(value / step) * step

export function itemProfit(item) {
  return item.sell * (1 - C.AUCTION_TAX) - item.buy * (1 + C.AUCTION_TAX)
}

export function vpsById(id) {
  return C.VPS_SIZES.find((vps) => vps.id === id) ?? C.VPS_SIZES[0]
}

export function strategyById(id) {
  return C.STRATEGIES.find((strategy) => strategy.id === id) ?? C.STRATEGIES[1]
}

export function capacityOf(vps) {
  return Math.floor(vps.ramGb / C.BOT_RAM_GB)
}

export function rentOption(days) {
  return C.RENT_OPTIONS.find((option) => option.days === days)
}

export function dayOf(minute) {
  return Math.floor(minute / MINUTES_PER_DAY) + 1
}

export function isWeekend(minute) {
  return mod(dayOf(minute) - 1, 7) >= 5
}

export function timeOfDay(minute) {
  const inDay = mod(minute, MINUTES_PER_DAY)
  const hh = String(Math.floor(inDay / 60)).padStart(2, "0")
  const mm = String(inDay % 60).padStart(2, "0")
  return `${hh}:${mm}`
}

export function clockLabel(minute) {
  return `Day ${dayOf(minute)} · ${timeOfDay(minute)}`
}

function computeOnline(state, minute) {
  const hourFloat = mod(minute, MINUTES_PER_DAY) / 60
  const hour = Math.floor(hourFloat)
  const from = C.ONLINE_CURVE[hour]
  const to = C.ONLINE_CURVE[(hour + 1) % 24]
  const share = from + (to - from) * (hourFloat - hour)
  let online = C.ONLINE_MIN + (C.ONLINE_MAX - C.ONLINE_MIN) * share
  if (isWeekend(minute)) online *= C.WEEKEND_ONLINE
  if (minute < state.spikeUntil) online *= C.SPIKE_ONLINE
  return Math.round(online * (1 + 0.01 * noise(state)))
}

export function marketPrice(state, settings) {
  if (!settings.autoPrice) return settings.price
  return Math.max(C.AUTO_PRICE_FLOOR, round(state.competitor - C.AUTO_PRICE_UNDERCUT, 0.0001))
}

export function demandFactorFor(price, competitor) {
  return clamp((competitor / price) ** C.DEMAND_ELASTICITY, C.DEMAND_FACTOR_MIN, C.DEMAND_FACTOR_MAX)
}

export function logEvent(state, text, tone = "info", bot = "") {
  state.events.unshift({ id: state.nextEventId++, minute: state.minute, text, tone, bot })
  if (state.events.length > C.MAX_EVENTS) state.events.length = C.MAX_EVENTS
}

const formatM = (coins) => `${coins.toFixed(coins >= 100 ? 0 : 1)}M`
const formatCash = (euros) => `€${euros.toFixed(2)}`

// Every cost is taken from cash and counted in today's, this hour's and the all-time totals.
function addCost(state, kind, amount) {
  state.cash -= amount
  for (const bucket of [state.today, state.hour, state.totals]) {
    bucket[kind] += amount
    bucket.costs += amount
  }
}

function addTo(kind, amount, ...buckets) {
  for (const bucket of buckets) bucket[kind] += amount
}

function closeHour(state) {
  const hour = state.hour
  const minutes = Math.max(1, hour.minutes)
  state.history.push({
    minute: state.minute,
    revenue: hour.revenue,
    costs: hour.costs,
    costVps: hour.costVps,
    costRent: hour.costRent,
    costProxy: hour.costProxy,
    costReplace: hour.costReplace,
    profit: hour.revenue - hour.costs,
    totalProfit: state.totals.revenue - state.totals.costs,
    coinsEarned: hour.coinsEarned,
    coinsSold: hour.coinsSold,
    salesM: hour.salesM,
    online: hour.onlineSum / minutes,
    cpu: hour.cpuSum / minutes,
    ram: hour.ramSum / minutes,
    price: state.price,
    competitor: state.competitor,
  })
  if (state.history.length > C.MAX_HISTORY_HOURS) state.history.splice(0, state.history.length - C.MAX_HISTORY_HOURS)
  state.hour = emptyHour()

  // The competitor's price drifts, pulled back towards its usual level.
  const pull = C.COMPETITOR_PULL * (C.COMPETITOR_BASE - state.competitor)
  state.competitor = clamp(
    round(state.competitor + pull + C.COMPETITOR_NOISE * noise(state), 0.0001),
    C.COMPETITOR_MIN,
    C.COMPETITOR_MAX
  )

  if (state.minute >= state.spikeUntil && random(state) < C.SPIKE_CHANCE_PER_HOUR) {
    state.spikeUntil = state.minute + C.SPIKE_MINUTES
    logEvent(state, "Online spike: many players joined, sales speed up", "good")
  }
}

function closeDay(state) {
  state.yesterday = state.today
  state.today = emptyDay()
  for (const account of state.accounts) {
    account.earnedYesterday = account.earnedToday
    account.earnedToday = 0
  }
  const day = dayOf(state.minute)
  if (isWeekend(state.minute) && !isWeekend(state.minute - 1)) {
    logEvent(state, `Day ${day}: weekend, more players online`, "good")
  } else {
    logEvent(state, `Day ${day} begins`, "info")
  }
}

// Apply the current settings without moving the clock: return accounts whose rent ended, replace banned
// accounts whose wait is over, hand out RAM in account order and update CPU and RAM load.
// Called at the start of every minute, and directly after every player action.
export function allocate(state, settings) {
  const minute = state.minute
  const vps = vpsById(settings.vps)
  const strategy = strategyById(settings.strategy)
  const capacity = capacityOf(vps)
  state.capacity = capacity

  for (let i = state.accounts.length - 1; i >= 0; i--) {
    const account = state.accounts[i]
    if (minute < account.rentUntil) continue
    if (account.bannedUntil <= minute) state.bank += account.coins
    state.accounts.splice(i, 1)
    logEvent(state, `Rent ended, account returned`, "warn", account.name)
  }

  let holders = 0
  for (const account of state.accounts) {
    if (account.bannedUntil >= 0 && minute >= account.bannedUntil) {
      Object.assign(account, newAccount(account.slot, minute, account.rentUntil))
      addCost(state, "costReplace", C.REPLACE_COST)
      logEvent(state, `New account rented to replace the banned one (−${formatCash(C.REPLACE_COST)})`, "warn", account.name)
    }
    if (account.bannedUntil > minute) {
      account.status = "banned"
      account.note = "Waiting for a new account"
      account.holdsRam = false
    } else if (account.disabled) {
      account.status = "off"
      account.note = "Disabled"
      account.holdsRam = false
    } else if (holders < capacity) {
      account.holdsRam = true
      holders += 1
      if (account.status === "noram" || account.status === "off") account.status = "trading"
      if (account.status === "trading") account.note = settings.proxies[account.slot] ? "" : "No proxy"
    } else {
      account.holdsRam = false
      account.status = "noram"
      account.note = "Not enough RAM"
    }
  }

  const load = capacity > 0 ? holders / capacity : 0
  state.cpu = clamp(3 + load * C.CPU_AT_FULL_CAPACITY * strategy.cpu + 2.5 * noise(state), 0, 100)
  state.ramUsed = Math.min(vps.ramGb, C.SYSTEM_RAM_GB + holders * C.BOT_RAM_GB)
}

export function stepMinute(state, settings) {
  const minute = state.minute
  const vps = vpsById(settings.vps)
  const strategy = strategyById(settings.strategy)
  const verbose = settings.verbose
  const items = C.ITEMS.filter((item) => settings.items[item.id])

  state.online = computeOnline(state, minute)
  const onlineFactor = state.online / C.ONLINE_REFERENCE

  // 1. Accounts, RAM and CPU.
  allocate(state, settings)
  const overloaded = state.cpu > C.CPU_OVERLOAD
  const speed = onlineFactor * strategy.trades * (overloaded ? C.OVERLOAD_SPEED : 1)

  // 2. Each bot with RAM trades, and may get banned, crash or lose its proxy.
  for (const account of state.accounts) {
    if (!account.holdsRam) continue
    const hasProxy = Boolean(settings.proxies[account.slot])

    if (account.restartUntil > minute) {
      account.status = "restarting"
      account.note = "Restarting"
      continue
    }
    if (account.restartUntil >= 0) {
      account.restartUntil = -1
      if (verbose) logEvent(state, "Restarted and trading again", "info", account.name)
    }
    if (account.errorUntil > minute) {
      account.status = "error"
      account.note = "Restarting after a crash"
      continue
    }
    if (account.errorUntil >= 0) {
      account.errorUntil = -1
      if (verbose) logEvent(state, "Restarted and trading again", "info", account.name)
    }
    if (hasProxy && account.proxyDownUntil > minute) {
      account.status = "idle"
      account.note = "Proxy down"
      continue
    }
    if (account.proxyDownUntil >= 0) {
      account.proxyDownUntil = -1
      if (verbose) logEvent(state, "Proxy is back", "info", account.name)
    }
    if (items.length === 0) {
      account.status = "idle"
      account.note = "No items selected"
      continue
    }

    account.status = "trading"
    account.note = hasProxy ? "" : "No proxy"
    for (const item of items) {
      const expected = (item.tradesPerHour / 60) * speed
      const trades = Math.floor(expected) + (random(state) < expected % 1 ? 1 : 0)
      if (trades === 0) continue
      const coins = trades * itemProfit(item) * strategy.profit * (0.8 + 0.4 * random(state))
      account.coins += coins
      account.earnedToday += coins
      account.lastActive = minute
      addTo("coinsEarned", coins, state.today, state.hour, state.totals)
      addTo("salesM", trades * item.sell, state.today, state.hour, state.totals)
      if (verbose && random(state) < 0.06) {
        logEvent(state, `${trades} × ${item.name} · ${formatM(trades * item.sell)}`, "sale", account.name)
      }
    }
    // Lots on the auction come and go as items sell and get relisted.
    if (random(state) < 0.3) {
      account.lots = clamp(account.lots + (random(state) < 0.5 ? -1 : 1), C.LOTS_MIN, C.LOT_SLOTS)
    }

    const banChance =
      (C.BAN_CHANCE_PER_DAY / MINUTES_PER_DAY) * (hasProxy ? 1 : C.NO_PROXY_BAN_MULTIPLIER) * strategy.ban
    if (random(state) < banChance) {
      const lost = account.coins
      account.coins = 0
      account.earnedToday = 0
      account.lots = 0
      account.bannedUntil = minute + C.REPLACE_MINUTES
      account.status = "banned"
      account.note = "Waiting for a new account"
      addTo("bans", 1, state.today, state.totals)
      state.totals.lostCoins += lost
      const reason = hasProxy ? "" : " (no proxy)"
      logEvent(state, `Banned${reason}, lost ${formatM(lost)}`, "bad", account.name)
      continue
    }

    const errorChance = (C.ERROR_CHANCE_PER_HOUR / 60) * strategy.errors * (overloaded ? C.OVERLOAD_ERRORS : 1)
    if (random(state) < errorChance) {
      account.errorUntil = minute + C.ERROR_RESTART_MINUTES
      account.status = "error"
      account.note = "Restarting after a crash"
      addTo("errors", 1, state.today, state.totals)
      logEvent(state, `Crashed, restarting in ${C.ERROR_RESTART_MINUTES} min`, "warn", account.name)
      continue
    }

    if (hasProxy && random(state) < C.PROXY_DOWN_CHANCE_PER_HOUR / 60) {
      account.proxyDownUntil = minute + C.PROXY_DOWN_MINUTES
      account.status = "idle"
      account.note = "Proxy down"
      logEvent(state, `Proxy down, bot paused for ${C.PROXY_DOWN_MINUTES} min`, "warn", account.name)
    }
  }

  // 3. Running costs, spread over every minute. Rent is paid up front when an account is rented.
  const proxies = state.accounts.filter((account) => settings.proxies[account.slot]).length
  addCost(state, "costVps", vps.costPerMonth / 30 / MINUTES_PER_DAY)
  addCost(state, "costProxy", (proxies * C.PROXY_COST_PER_MONTH) / 30 / MINUTES_PER_DAY)

  // 4. Every few hours the bots send their coins to the bank account.
  if (minute % (C.TRANSFER_EVERY_HOURS * 60) === 0) {
    let sent = 0
    for (const account of state.accounts) {
      if (account.bannedUntil > minute || account.coins <= 0) continue
      sent += account.coins
      account.coins = 0
    }
    if (sent > 0) {
      state.bank += sent
      logEvent(state, `Bots sent ${formatM(sent)} to the bank`, "info")
    }
  }

  // 5. Buyers on the marketplace. Cheaper than the competitor means more orders.
  state.price = marketPrice(state, settings)
  state.demandFactor = demandFactorFor(state.price, state.competitor)
  const demandPerHour = C.BASE_DEMAND_PER_HOUR * onlineFactor * state.demandFactor
  const ordersPerMinute = demandPerHour / ((C.ORDER_MIN + C.ORDER_MAX) / 2) / 60
  if (random(state) < ordersPerMinute) {
    const size = Math.round(C.ORDER_MIN + random(state) * (C.ORDER_MAX - C.ORDER_MIN))
    if (state.bank >= size) {
      const euros = size * state.price
      state.bank -= size
      state.cash += euros
      addTo("revenue", euros, state.today, state.hour, state.totals)
      addTo("coinsSold", size, state.today, state.hour, state.totals)
      addTo("orders", 1, state.today, state.hour, state.totals)
      if (verbose) logEvent(state, `Marketplace order: ${size}M for ${formatCash(euros)}`, "money")
    } else {
      addTo("missedOrders", 1, state.today, state.hour, state.totals)
      if (verbose) logEvent(state, `A buyer wanted ${size}M, but the bank had only ${formatM(state.bank)}`, "warn")
    }
  }

  // 6. Averages and samples for the charts.
  state.hour.onlineSum += state.online
  state.hour.cpuSum += state.cpu
  state.hour.ramSum += (state.ramUsed / vps.ramGb) * 100
  state.hour.minutes += 1
  if (minute % C.SAMPLE_MINUTES === 0) {
    state.samples.push({ minute, online: state.online, cpu: state.cpu, ram: (state.ramUsed / vps.ramGb) * 100 })
    if (state.samples.length > C.MAX_SAMPLES) state.samples.splice(0, state.samples.length - C.MAX_SAMPLES)
  }

  state.minute += 1
  if (state.minute % 60 === 0) closeHour(state)
  if (state.minute % MINUTES_PER_DAY === 0) closeDay(state)

  if (!state.goalReached && state.totals.revenue - state.totals.costs >= C.GOAL_EUR) {
    state.goalReached = true
    logEvent(state, `Goal reached: €${C.GOAL_EUR} total profit`, "good")
  }
}

// ---------- Player actions. Each returns { ok: true } or { ok: false, error } for the UI. ----------

function findAccount(state, slot) {
  return state.accounts.find((account) => account.slot === slot)
}

export function rentAccount(state, settings, days) {
  const option = rentOption(days)
  if (!option) return { ok: false, error: "Choose a rental length." }
  if (state.accounts.length >= C.MAX_ACCOUNTS) {
    return { ok: false, error: `The panel holds at most ${C.MAX_ACCOUNTS} accounts.` }
  }
  if (state.cash < option.price) return { ok: false, error: "Not enough cash." }

  const used = new Set(state.accounts.map((account) => account.slot))
  let slot = 0
  while (used.has(slot)) slot += 1
  const account = newAccount(slot, state.minute, state.minute + days * MINUTES_PER_DAY)
  account.lots = C.LOTS_MIN
  state.accounts.push(account)
  state.accounts.sort((a, b) => a.slot - b.slot)
  addCost(state, "costRent", option.price)
  logEvent(state, `Rented for ${days} days (−${formatCash(option.price)})`, "info", account.name)
  allocate(state, settings)
  return { ok: true, name: account.name }
}

export function extendRent(state, settings, slot, days) {
  const option = rentOption(days)
  const account = findAccount(state, slot)
  if (!option || !account) return { ok: false, error: "This account is no longer rented." }
  if (state.cash < option.price) return { ok: false, error: "Not enough cash." }
  account.rentUntil += days * MINUTES_PER_DAY
  addCost(state, "costRent", option.price)
  logEvent(state, `Rent extended by ${days} days (−${formatCash(option.price)})`, "info", account.name)
  return { ok: true }
}

export function setAccountEnabled(state, settings, slot, enabled) {
  const account = findAccount(state, slot)
  if (!account) return { ok: false, error: "This account is no longer rented." }
  account.disabled = !enabled
  logEvent(state, enabled ? "Enabled" : "Disabled", enabled ? "info" : "warn", account.name)
  allocate(state, settings)
  return { ok: true }
}

export function restartAccount(state, settings, slot) {
  const account = findAccount(state, slot)
  if (!account) return { ok: false, error: "This account is no longer rented." }
  if (account.bannedUntil > state.minute) return { ok: false, error: "A banned account cannot be restarted." }
  account.restartUntil = state.minute + C.MANUAL_RESTART_MINUTES
  account.errorUntil = -1
  if (account.holdsRam) {
    account.status = "restarting"
    account.note = "Restarting"
  }
  logEvent(state, "Restart requested", "info", account.name)
  return { ok: true }
}

// Moving to a bigger server is a purchase, so it needs cash above zero. Moving down is always allowed.
// Either way the server restarts, which resets its uptime.
export function changeServer(state, settings, vpsId) {
  const next = vpsById(vpsId)
  const current = vpsById(settings.vps)
  if (next.id === current.id) return { ok: false, error: "This plan is already active." }
  if (next.costPerMonth > current.costPerMonth && state.cash <= 0) {
    return { ok: false, error: "Not enough cash to move to a bigger server." }
  }
  state.serverSince = state.minute
  const verb = next.costPerMonth > current.costPerMonth ? "upgraded" : "moved"
  logEvent(state, `Server ${verb} to plan ${next.id} (${next.ramGb} GB RAM, ${next.cores} cores)`, "info")
  return { ok: true }
}

// ---------- Summary for the UI ----------

function sumHistory(rows, key) {
  return rows.reduce((sum, row) => sum + row[key], 0)
}

function downsample(rows, maxPoints) {
  if (rows.length <= maxPoints) return rows
  const every = Math.ceil(rows.length / maxPoints)
  const result = rows.filter((_, index) => index % every === 0)
  if (result[result.length - 1] !== rows[rows.length - 1]) result.push(rows[rows.length - 1])
  return result
}

const AVERAGE_ITEM_COST = C.ITEMS.reduce((sum, item) => sum + item.buy, 0) / C.ITEMS.length

// Everything the dashboard shows, as fresh objects so React sees the change.
export function summarize(state, settings) {
  const vps = vpsById(settings.vps)
  const capacity = capacityOf(vps)
  const minute = state.minute
  const accounts = state.accounts.map((account) => {
    const banned = account.bannedUntil > minute
    const stock = banned ? 0 : account.lots * AVERAGE_ITEM_COST
    return {
      name: account.name,
      handle: account.handle,
      slot: account.slot,
      status: account.status,
      note: account.note,
      coins: banned ? 0 : account.coins,
      totalBalance: (banned ? 0 : account.coins) + stock,
      earnedToday: account.earnedToday,
      earnedYesterday: account.earnedYesterday,
      lots: banned ? 0 : account.lots,
      rentDaysLeft: Math.max(0, (account.rentUntil - minute) / MINUTES_PER_DAY),
      disabled: account.disabled,
      holdsRam: account.holdsRam,
      idleMinutes: minute - account.lastActive,
      proxy: Boolean(settings.proxies[account.slot]),
    }
  })
  const coinsOnBots = accounts.reduce((sum, account) => sum + account.coins, 0)
  const stockOnBots = accounts.reduce((sum, account) => sum + account.totalBalance - account.coins, 0)
  const last24 = state.history.slice(-24)
  const rolling = {
    hours: last24.length,
    revenue: sumHistory(last24, "revenue"),
    costs: sumHistory(last24, "costs"),
    costVps: sumHistory(last24, "costVps"),
    costRent: sumHistory(last24, "costRent"),
    costProxy: sumHistory(last24, "costProxy"),
    costReplace: sumHistory(last24, "costReplace"),
    coinsEarned: sumHistory(last24, "coinsEarned"),
    coinsSold: sumHistory(last24, "coinsSold"),
    // The current, unfinished hour counts too, so the card moves at once.
    salesM: sumHistory(last24.slice(1), "salesM") + state.hour.salesM,
  }
  const totalProfit = state.totals.revenue - state.totals.costs
  // Worked out here too, so a price change shows at once even while the clock is paused.
  const price = marketPrice(state, settings)
  const ramSlotsUsed = accounts.filter((account) => account.holdsRam).length
  const days = (minute - C.START_MINUTE) / MINUTES_PER_DAY

  return {
    minute,
    clock: clockLabel(minute),
    day: dayOf(minute),
    weekend: isWeekend(minute),
    spike: minute < state.spikeUntil,
    cash: state.cash,
    vps,
    capacity,
    ramSlotsUsed,
    accounts,
    activeBots: accounts.filter((account) => account.status === "trading").length,
    enabledBots: accounts.filter((account) => !account.disabled).length,
    errorBots: accounts.filter((account) => account.status === "error" || account.status === "banned").length,
    waitingForRam: accounts.filter((account) => account.status === "noram").length,
    withoutProxy: accounts.filter((account) => !account.proxy).length,
    rentExpiringSoon: accounts.filter((account) => account.rentDaysLeft <= C.RENT_WARNING_DAYS).length,
    bank: state.bank,
    coinsOnBots,
    totalCoins: state.bank + coinsOnBots + stockOnBots,
    today: { ...state.today, profit: state.today.revenue - state.today.costs },
    yesterday: state.yesterday ? { ...state.yesterday, profit: state.yesterday.revenue - state.yesterday.costs } : null,
    totals: { ...state.totals },
    totalProfit,
    roi: state.totals.costs >= 0.5 ? (totalProfit / state.totals.costs) * 100 : null,
    rolling,
    online: state.online,
    cpu: state.cpu,
    cpuLoad: (state.cpu / 100) * vps.cores * 1.6,
    overloaded: state.cpu > C.CPU_OVERLOAD,
    ramUsed: state.ramUsed,
    diskUsed: Math.min(
      vps.diskGb * 0.95,
      C.DISK_SYSTEM_GB + accounts.length * C.DISK_PER_ACCOUNT_GB + days * C.DISK_LOG_GB_PER_DAY
    ),
    uptimeMinutes: minute - state.serverSince,
    price,
    competitor: state.competitor,
    demandFactor: demandFactorFor(price, state.competitor),
    samples: state.samples.slice(),
    profitHistory: downsample(state.history, 240),
    recentHistory: state.history.slice(-48),
    events: state.events.slice(0, 40),
    goal: { target: C.GOAL_EUR, reached: state.goalReached },
  }
}
