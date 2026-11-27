// Business simulator engine. Plain JavaScript with no React, so it can also run in Node for tests.
// The simulation advances in steps of one in-game minute. `stepMinute` changes the state in place
// (this keeps high speeds cheap); `summarize` turns the state into fresh objects for the UI.
//
// Units: coins are counted in units of 1 000 coins (the panel shows them as coins). Money is in euros.
// The player has a cash balance. Renting accounts costs cash up front, the server and proxies are paid
// per minute of use, and the bank account sells coins on the marketplace for cash.
//
// Every bot has its own character (efficiency, strategy, game memory, items and their settings, proxy),
// so no two bots behave the same.

import * as C from "./constants.js"
import { panelCoins } from "./format.js"

const MINUTES_PER_DAY = 1440

export function defaultSettings() {
  return {
    vps: C.START_VPS,
    price: C.DEFAULT_PRICE,
    autoPrice: false,
    autoMin: C.AUTO_PRICE_FLOOR,
    autoMax: C.AUTO_PRICE_CEILING,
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

const mod = (value, base) => ((value % base) + base) % base
const clamp = (value, min, max) => Math.min(max, Math.max(min, value))
const round = (value, step) => Math.round(value / step) * step
const perItem = (make) => Object.fromEntries(C.ITEMS.map((item) => [item.id, make(item)]))
const formatCash = (euros) => `€${euros.toFixed(2)}`
// Lot prices are kept per 1 000 coins; the marketplace shows them per 1M coins.
const formatPerMillion = (price) => `€${(price * 1000).toFixed(2)}`

export function botName(slot) {
  return `bot_${String(slot + 1).padStart(2, "0")}`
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

// A whole number of events from an expected rate, for example 2.3 gives 2 or sometimes 3.
function draw(state, expected) {
  return Math.floor(expected) + (random(state) < expected % 1 ? 1 : 0)
}

function pickStrategy(state) {
  const r = random(state)
  return r < 0.25 ? "safe" : r < 0.85 ? "balanced" : "aggressive"
}

// Which items a new bot trades and how. 2 to 4 items, with slots and budget around the usual values.
// Items switched off for all bots on the Trading tab stay off, and the budget stays under its cap.
function newBotItems(state) {
  const order = [...C.ITEMS].sort(() => random(state) - 0.5)
  const enabled = new Set(order.slice(0, 2 + Math.floor(random(state) * 3)).map((item) => item.id))
  return perItem((item) => {
    const rule = state.itemRules?.[item.id] ?? { enabled: true, maxBudget: null }
    const on = enabled.has(item.id) && rule.enabled
    const slots = clamp(Math.round(item.defaultSlots * (0.75 + 0.5 * random(state))), 1, C.MAX_ITEM_SLOTS)
    const budget = Math.round(item.defaultBudget * (0.7 + 0.6 * random(state)))
    return {
      enabled: on,
      sellOnly: on && random(state) < 0.12,
      budget: rule.maxBudget === null ? budget : Math.min(budget, rule.maxBudget),
      slots,
      priceMode: random(state) < 0.15 ? "fixed" : "market",
      stock: on ? slots + Math.floor(random(state) * slots) : 0,
      orders: 0,
    }
  })
}

function newAccount(state, slot, minute, rentUntil) {
  return {
    slot,
    name: botName(slot),
    handle: C.HANDLES[slot % C.HANDLES.length],
    label: "",
    status: "trading",
    note: "",
    coins: 0,
    earnedToday: 0,
    earnedYesterday: 0,
    earnedDays: [],
    rentUntil,
    bannedUntil: -1,
    errorUntil: -1,
    restartUntil: -1,
    proxyDownUntil: -1,
    noOrdersUntil: -1,
    disabled: false,
    paused: false,
    sleeping: false,
    holdsRam: false,
    lastActive: minute,
    skill: 0.75 + 0.5 * random(state),
    strategy: pickStrategy(state),
    memBaseMb: C.MEMORY_BASE_MIN_MB + Math.round(C.MEMORY_BASE_RANGE_MB * random(state)),
    gameSince: minute,
    scriptSince: minute,
    proxyId: null,
    items: newBotItems(state),
    soldNow: perItem(() => 0),
    revNow: perItem(() => 0),
    soldHours: perItem(() => []),
    revHours: perItem(() => []),
    revenueHours: [],
    revenueNow: 0,
    events: [],
  }
}

function newProxy(state, quality) {
  const index = state.nextProxy++
  return {
    id: `px-${String(index + 1).padStart(2, "0")}`,
    country: C.PROXY_COUNTRIES[Math.floor(random(state) * C.PROXY_COUNTRIES.length)],
    quality,
    slot: null,
    boughtAt: state.minute,
  }
}

function proxyOf(state, account) {
  return account.proxyId ? state.proxies.find((proxy) => proxy.id === account.proxyId) ?? null : null
}

function linkProxy(state, account, proxy) {
  const old = proxyOf(state, account)
  if (old) old.slot = null
  account.proxyId = proxy ? proxy.id : null
  if (proxy) proxy.slot = account.slot
}

export function createSimulation(seed = 20261123, settings = defaultSettings()) {
  const state = {
    seed: seed | 0,
    minute: C.START_MINUTE,
    accounts: [],
    proxies: [],
    nextProxy: 0,
    itemRules: perItem(() => ({ enabled: true, maxBudget: null })),
    prices: perItem((item) => ({ sell: item.sell, buy: item.buy })),
    priceSamples: [],
    itemCum: perItem(() => emptyTradeCount()),
    botCum: {},
    marks: [],
    cash: C.START_CASH,
    bank: 0,
    competitor: C.COMPETITOR_BASE,
    competitorName: "",
    sellers: C.SELLERS.map((seller) => ({ ...seller, price: C.COMPETITOR_BASE + seller.offset, online: true })),
    autoValue: null,
    autoNextAt: -1,
    priceChange: null,
    orders: [],
    nextOrder: 1001,
    commands: [],
    days: [],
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
  // A new game starts empty: no accounts, no proxies, no history. Charts fill in as time passes.
  // Only the item prices on the auction have a first sample, because the market exists without you.
  state.online = computeOnline(state, state.minute)
  pickCompetitor(state)
  samplePrices(state)
  markHour(state)
  allocate(state, settings)
  return state
}

function emptyTradeCount() {
  return { sold: 0, revenue: 0, bought: 0, spent: 0 }
}

function copyCounts(map) {
  return Object.fromEntries(Object.entries(map).map(([key, value]) => [key, { ...value }]))
}

// Hourly snapshot of the running totals, so the Trading tab can tell what happened in any period.
function markHour(state) {
  pushCapped(state.marks, { minute: state.minute, items: copyCounts(state.itemCum), bots: copyCounts(state.botCum) }, C.TRADING_HOURS + 1)
}

function samplePrices(state) {
  const prices = {}
  for (const item of C.ITEMS) {
    const price = state.prices[item.id]
    prices[item.id] = { sell: price.sell, buy: price.buy }
  }
  pushCapped(state.priceSamples, { minute: state.minute, prices }, C.PRICE_SAMPLES)
}

// Item prices drift a little every few minutes, pulled back towards their usual level.
function movePrices(state) {
  for (const item of C.ITEMS) {
    const price = state.prices[item.id]
    for (const side of ["sell", "buy"]) {
      const base = item[side]
      const next = price[side] + C.ITEM_PRICE_PULL * (base - price[side]) + C.ITEM_PRICE_NOISE * base * noise(state)
      price[side] = clamp(next, base * (1 - C.ITEM_PRICE_DRIFT_MAX), base * (1 + C.ITEM_PRICE_DRIFT_MAX))
    }
    price.sell = Math.max(price.sell, price.buy * C.ITEM_MIN_SPREAD)
  }
}

function countTrade(state, account, itemId, field, amount) {
  state.itemCum[itemId][field] += amount
  const bot = (state.botCum[account.name] ??= { handle: account.handle, ...emptyTradeCount() })
  bot.handle = account.handle
  bot[field] += amount
}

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

// The competitor is the cheapest seller who is online, delivers at once and has enough reviews.
function pickCompetitor(state) {
  const counted = state.sellers.filter(
    (seller) => seller.online && seller.instant && seller.reviews >= C.COMPETITOR_MIN_REVIEWS
  )
  const pool = counted.length > 0 ? counted : state.sellers
  const cheapest = pool.reduce((best, seller) => (seller.price < best.price ? seller : best))
  state.competitor = cheapest.price
  state.competitorName = cheapest.name
}

function autoPriceFor(state, settings) {
  return clamp(round(state.competitor - C.AUTO_PRICE_UNDERCUT, 0.0001), settings.autoMin, settings.autoMax)
}

// My lot price per unit (1 000 coins). Auto-price keeps the value it last picked until it looks again.
export function marketPrice(state, settings) {
  if (!settings.autoPrice) return settings.price
  return state.autoValue ?? autoPriceFor(state, settings)
}

export function demandFactorFor(price, competitor) {
  return clamp((competitor / price) ** C.DEMAND_ELASTICITY, C.DEMAND_FACTOR_MIN, C.DEMAND_FACTOR_MAX)
}

// The shared event feed (Live tab). `kind` matches the bot event kinds below where there is one.
export function logEvent(state, text, tone = "info", bot = "", kind = "") {
  state.events.unshift({ id: state.nextEventId++, minute: state.minute, text, tone, bot, kind })
  if (state.events.length > C.MAX_EVENTS) state.events.length = C.MAX_EVENTS
}

const KIND_TONE = {
  sale: "sale",
  order: "info",
  filled: "info",
  cancelled: "warn",
  balance: "info",
  transfer: "info",
  restart: "info",
  ban: "bad",
  error: "warn",
  rent: "info",
  proxy: "warn",
  command: "info",
  settings: "info",
}

// A bot's own event list (account page). With toFeed it also goes to the shared feed.
function botEvent(state, account, kind, text, toFeed = false) {
  account.events.unshift({ id: state.nextEventId++, minute: state.minute, kind, text })
  if (account.events.length > C.MAX_BOT_EVENTS) account.events.length = C.MAX_BOT_EVENTS
  if (toFeed) logEvent(state, text, KIND_TONE[kind] ?? "info", account.name, kind)
}

// Command log: what was asked of the panel, by whom, and whether it was done.
// source is "you" for the player's actions, or "script" / "panel" / "auto-price" for automatic ones.
export function logCommand(state, { target = "", command, detail = "", ok = true, source = "you" }) {
  state.commands.unshift({ id: state.nextEventId++, minute: state.minute, target, command, detail, ok, source })
  if (state.commands.length > C.MAX_COMMANDS) state.commands.length = C.MAX_COMMANDS
}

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

function pushCapped(list, value, max) {
  list.push(value)
  if (list.length > max) list.splice(0, list.length - max)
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

  for (const account of state.accounts) {
    pushCapped(account.revenueHours, account.revenueNow, 24)
    account.revenueNow = 0
    for (const item of C.ITEMS) {
      pushCapped(account.soldHours[item.id], account.soldNow[item.id], 24)
      pushCapped(account.revHours[item.id], account.revNow[item.id], 24)
      account.soldNow[item.id] = 0
      account.revNow[item.id] = 0
    }
    if (account.holdsRam && account.bannedUntil < state.minute) {
      botEvent(state, account, "balance", `Balance ${panelCoins(account.coins)}`)
    }
  }

  // Every seller's price drifts around their usual level, and sellers come and go.
  for (const seller of state.sellers) {
    const usual = C.COMPETITOR_BASE + seller.offset
    const pull = C.COMPETITOR_PULL * (usual - seller.price)
    seller.price = clamp(
      round(seller.price + pull + C.COMPETITOR_NOISE * noise(state), 0.0001),
      C.COMPETITOR_MIN,
      C.COMPETITOR_MAX
    )
    seller.online = random(state) < C.SELLER_ONLINE_CHANCE
  }
  pickCompetitor(state)

  if (state.minute >= state.spikeUntil && random(state) < C.SPIKE_CHANCE_PER_HOUR) {
    state.spikeUntil = state.minute + C.SPIKE_MINUTES
    if (state.accounts.length > 0) logEvent(state, "Online spike: many players joined, sales speed up", "good", "", "game")
  }
}

function closeDay(state) {
  pushCapped(state.days, { day: dayOf(state.minute - 1), ...state.today }, C.DAYS_KEPT)
  state.yesterday = state.today
  state.today = emptyDay()
  for (const account of state.accounts) {
    account.earnedYesterday = account.earnedToday
    pushCapped(account.earnedDays, account.earnedToday, 6)
    account.earnedToday = 0
  }
  const day = dayOf(state.minute)
  // Before the first rental there is nothing to report, so the feed stays empty.
  if (state.accounts.length === 0) return
  if (isWeekend(state.minute) && !isWeekend(state.minute - 1)) {
    logEvent(state, `Day ${day}: weekend, more players online`, "good", "", "game")
  } else {
    logEvent(state, `Day ${day} begins`, "info", "", "game")
  }
}

export function proxyCostPerMonth(state) {
  return state.proxies.reduce((total, proxy) => total + C.PROXY_QUALITIES[proxy.quality].costPerMonth, 0)
}

export function memoryOf(account, minute) {
  if (!account.holdsRam) return 0
  const hours = Math.max(0, minute - account.gameSince) / 60
  return account.memBaseMb + Math.min(C.MEMORY_GROWTH_MAX_MB, hours * C.MEMORY_GROWTH_MB_PER_HOUR)
}

// Apply the current state without moving the clock: return accounts whose rent ended, replace banned
// accounts whose wait is over, hand out RAM in account order and update CPU and RAM load.
// Called at the start of every minute, and directly after every player action.
export function allocate(state, settings) {
  const minute = state.minute
  const vps = vpsById(settings.vps)
  const capacity = capacityOf(vps)
  state.capacity = capacity

  for (let i = state.accounts.length - 1; i >= 0; i--) {
    const account = state.accounts[i]
    if (minute < account.rentUntil) continue
    if (account.bannedUntil <= minute) state.bank += account.coins
    linkProxy(state, account, null)
    state.accounts.splice(i, 1)
    logEvent(state, "Rent ended, account returned", "warn", account.name, "rent")
    logCommand(state, { target: account.name, command: "Return account", detail: "rent ended", source: "panel" })
  }

  let holders = 0
  let cpuWeight = 0
  let memoryMb = 0
  for (const account of state.accounts) {
    if (account.bannedUntil >= 0 && minute >= account.bannedUntil) {
      const keep = { proxyId: account.proxyId, events: account.events, label: account.label }
      Object.assign(account, newAccount(state, account.slot, minute, account.rentUntil), keep)
      addCost(state, "costReplace", C.REPLACE_COST)
      botEvent(state, account, "rent", `New account rented to replace the banned one (−${formatCash(C.REPLACE_COST)})`, true)
      logCommand(state, { target: account.name, command: "Replace banned account", detail: `−${formatCash(C.REPLACE_COST)}`, source: "panel" })
    }
    if (account.bannedUntil > minute) {
      account.status = "banned"
      account.note = "Waiting for a new account"
      account.holdsRam = false
    } else if (account.disabled) {
      account.status = "off"
      account.note = "Disabled"
      account.holdsRam = false
    } else if (account.sleeping) {
      account.status = "sleeping"
      account.note = "Logged out"
      account.holdsRam = false
    } else if (holders < capacity) {
      if (!account.holdsRam) account.gameSince = minute
      account.holdsRam = true
      holders += 1
      cpuWeight += strategyById(account.strategy).cpu
      memoryMb += memoryOf(account, minute)
      if (account.paused) {
        account.status = "paused"
        account.note = "Paused"
      } else if (["noram", "off", "sleeping", "paused"].includes(account.status)) {
        account.status = "trading"
        account.note = ""
      }
    } else {
      account.holdsRam = false
      account.status = "noram"
      account.note = "Not enough RAM"
    }
  }

  const load = capacity > 0 ? holders / capacity : 0
  const averageCpu = holders > 0 ? cpuWeight / holders : 1
  state.cpu = clamp(3 + load * C.CPU_AT_FULL_CAPACITY * averageCpu + 2.5 * noise(state), 0, 100)
  state.ramUsed = Math.min(vps.ramGb, C.SYSTEM_RAM_GB + memoryMb / 1024)
}

// One minute of trading for one bot that is running and holds RAM.
function tradeMinute(state, account, speed, verbose) {
  const minute = state.minute
  const strategy = strategyById(account.strategy)
  const active = C.ITEMS.filter((item) => account.items[item.id].enabled)
  const totalSlots = active.reduce((sum, item) => sum + account.items[item.id].slots, 0)
  const slotScale = totalSlots > C.LOT_SLOTS ? C.LOT_SLOTS / totalSlots : 1
  const buyingAllowed = minute >= account.noOrdersUntil

  for (const item of active) {
    const cfg = account.items[item.id]
    const buying = buyingAllowed && !cfg.sellOnly
    const fixed = cfg.priceMode === "fixed"
    const capital = cfg.slots * item.buy * C.ORDER_UNITS
    const budgetFactor = clamp(cfg.budget / capital, 0.15, 1)
    const rate =
      (item.tradesPerHour / 60) *
      speed *
      strategy.trades *
      account.skill *
      (cfg.slots / item.defaultSlots) ** 0.7 *
      budgetFactor *
      (fixed ? C.FIXED_PRICE_RATE : 1) *
      slotScale

    const market = state.prices[item.id]
    const trades = Math.min(draw(state, rate), cfg.stock)
    if (trades > 0) {
      const sellPrice = market.sell * (fixed ? 1 + C.FIXED_PRICE_MARKUP : 1)
      const profitEach = sellPrice * (1 - C.AUCTION_TAX) - market.buy * (1 + C.AUCTION_TAX)
      const coins = trades * profitEach * strategy.profit * (0.85 + 0.3 * random(state))
      const gross = trades * sellPrice
      cfg.stock -= trades
      account.coins += coins
      account.earnedToday += coins
      account.lastActive = minute
      account.soldNow[item.id] += trades
      account.revNow[item.id] += gross
      account.revenueNow += gross
      addTo("coinsEarned", coins, state.today, state.hour, state.totals)
      addTo("salesM", gross, state.today, state.hour, state.totals)
      countTrade(state, account, item.id, "sold", trades)
      countTrade(state, account, item.id, "revenue", gross)
      // Every sale goes to the bot's own events. The shared live feed gets all of them at normal speeds,
      // and one in ten when time runs fast, so the feed stays readable.
      botEvent(
        state,
        account,
        "sale",
        `${trades} × ${item.name} · ${panelCoins(gross)} (${panelCoins(sellPrice)} each)`,
        verbose || random(state) < 0.1
      )
    }

    // Buy orders keep the stock topped up to about twice the market slots.
    if (buying) {
      cfg.orders = Math.max(1, Math.round(cfg.slots / 2))
      const room = cfg.slots * 2 - cfg.stock
      if (room > 0) {
        const fills = Math.min(draw(state, rate * 1.1), room)
        if (fills > 0) {
          cfg.stock += fills
          countTrade(state, account, item.id, "bought", fills)
          countTrade(state, account, item.id, "spent", fills * market.buy * (1 + C.AUCTION_TAX))
          if (random(state) < 0.08) {
            botEvent(state, account, "filled", `Buy order filled · ${fills} × ${item.name} at ${panelCoins(market.buy)} each`)
          }
        }
      }
      if (random(state) < 0.004) {
        botEvent(state, account, "order", `Buy order created · ${C.ORDER_UNITS} × ${item.name} at ${panelCoins(market.buy)}`)
      }
    } else {
      cfg.orders = 0
    }
  }
}

export function stepMinute(state, settings) {
  const minute = state.minute
  const vps = vpsById(settings.vps)
  const verbose = settings.verbose

  state.online = computeOnline(state, minute)
  const onlineFactor = state.online / C.ONLINE_REFERENCE

  // 1. Accounts, RAM and CPU.
  allocate(state, settings)
  const overloaded = state.cpu > C.CPU_OVERLOAD
  const speed = onlineFactor * (overloaded ? C.OVERLOAD_SPEED : 1)

  // 2. Each running bot trades, and may get banned, crash or lose its proxy.
  for (const account of state.accounts) {
    if (!account.holdsRam) continue
    const proxy = proxyOf(state, account)
    const quality = proxy ? C.PROXY_QUALITIES[proxy.quality] : null
    const strategy = strategyById(account.strategy)

    if (account.restartUntil > minute) {
      account.status = "restarting"
      account.note = "Restarting"
      continue
    }
    if (account.restartUntil >= 0) {
      account.restartUntil = -1
      botEvent(state, account, "restart", "Back online and trading", verbose)
    }
    if (account.errorUntil > minute) {
      account.status = "error"
      account.note = "Restarting after a crash"
      continue
    }
    if (account.errorUntil >= 0) {
      account.errorUntil = -1
      botEvent(state, account, "restart", "Restarted after the crash", verbose)
    }
    if (account.paused) {
      account.status = "paused"
      account.note = "Paused"
      continue
    }
    if (proxy && account.proxyDownUntil > minute) {
      account.status = "idle"
      account.note = "Proxy down"
      continue
    }
    if (account.proxyDownUntil >= 0) {
      account.proxyDownUntil = -1
      botEvent(state, account, "proxy", "Proxy is back", verbose)
    }
    if (!C.ITEMS.some((item) => account.items[item.id].enabled)) {
      account.status = "idle"
      account.note = "No items to trade"
      continue
    }

    account.status = "trading"
    account.note = proxy ? "" : "No proxy"
    tradeMinute(state, account, speed, verbose)

    const banChance =
      (C.BAN_CHANCE_PER_DAY / MINUTES_PER_DAY) * (quality ? quality.ban : C.NO_PROXY_BAN_MULTIPLIER) * strategy.ban
    if (random(state) < banChance) {
      const lost = account.coins
      account.coins = 0
      account.earnedToday = 0
      for (const item of C.ITEMS) {
        account.items[item.id].stock = 0
        account.items[item.id].orders = 0
      }
      account.bannedUntil = minute + C.REPLACE_MINUTES
      account.status = "banned"
      account.note = "Waiting for a new account"
      addTo("bans", 1, state.today, state.totals)
      state.totals.lostCoins += lost
      const reason = proxy ? "" : " (no proxy)"
      botEvent(state, account, "ban", `Banned${reason}, lost ${panelCoins(lost)}`, true)
      continue
    }

    const errorChance = (C.ERROR_CHANCE_PER_HOUR / 60) * strategy.errors * (overloaded ? C.OVERLOAD_ERRORS : 1)
    if (random(state) < errorChance) {
      account.errorUntil = minute + C.ERROR_RESTART_MINUTES
      account.status = "error"
      account.note = "Restarting after a crash"
      addTo("errors", 1, state.today, state.totals)
      botEvent(state, account, "error", `Game crashed, restarting in ${C.ERROR_RESTART_MINUTES} min`, true)
      continue
    }

    if (quality && random(state) < (C.PROXY_DOWN_CHANCE_PER_HOUR / 60) * quality.down) {
      account.proxyDownUntil = minute + C.PROXY_DOWN_MINUTES
      account.status = "idle"
      account.note = "Proxy down"
      botEvent(state, account, "proxy", `Proxy down, bot paused for ${C.PROXY_DOWN_MINUTES} min`, true)
    }
  }

  // 3. Running costs, spread over every minute. Rent is paid up front when an account is rented.
  addCost(state, "costVps", vps.costPerMonth / 30 / MINUTES_PER_DAY)
  addCost(state, "costProxy", proxyCostPerMonth(state) / 30 / MINUTES_PER_DAY)

  // 4. Every few hours the bots send their coins above the threshold to the bank account.
  if (minute % (C.TRANSFER_EVERY_HOURS * 60) === 0) {
    let sent = 0
    for (const account of state.accounts) {
      if (account.bannedUntil > minute || account.coins <= 0) continue
      const amount = account.coins
      sent += amount
      account.coins = 0
      botEvent(state, account, "transfer", `Sent ${panelCoins(amount)} to the bank`)
    }
    if (sent > 0) {
      state.bank += sent
      logEvent(state, `Bots sent ${panelCoins(sent)} to the bank`, "info", "", "transfer")
      logCommand(state, { target: "all bots", command: "Transfer to bank", detail: panelCoins(sent), source: "script" })
    }
  }

  // 5. Buyers on the marketplace. Cheaper than the competitor means more orders.
  if (settings.autoPrice && minute >= state.autoNextAt) {
    const next = autoPriceFor(state, settings)
    if (state.autoValue !== null && Math.abs(next - state.autoValue) >= 0.00005) {
      const change = `${formatPerMillion(state.autoValue)} → ${formatPerMillion(next)} per 1M coins`
      logEvent(state, `Auto-price: lot price ${change}`, "info", "", "settings")
      logCommand(state, { target: "marketplace", command: "Change lot price", detail: change, source: "auto-price" })
    }
    state.autoValue = next
    state.autoNextAt = minute + C.AUTO_PRICE_EVERY_MINUTES
  }
  state.price = marketPrice(state, settings)
  state.demandFactor = demandFactorFor(state.price, state.competitor)
  const demandPerHour = C.BASE_DEMAND_PER_HOUR * onlineFactor * state.demandFactor
  const ordersPerMinute = demandPerHour / ((C.ORDER_MIN + C.ORDER_MAX) / 2) / 60
  // With fewer coins in the bank than the smallest order, the lot is not listed and no buyer comes.
  const listed = state.bank >= C.ORDER_MIN
  if (listed && random(state) < ordersPerMinute) {
    const size = Math.round(C.ORDER_MIN + random(state) * (C.ORDER_MAX - C.ORDER_MIN))
    if (state.bank >= size) {
      const euros = size * state.price
      state.bank -= size
      state.cash += euros
      addTo("revenue", euros, state.today, state.hour, state.totals)
      addTo("coinsSold", size, state.today, state.hour, state.totals)
      addTo("orders", 1, state.today, state.hour, state.totals)
      state.orders.unshift({ id: state.nextOrder++, minute, coins: size, price: state.price, euros })
      if (state.orders.length > C.MAX_ORDERS_KEPT) state.orders.length = C.MAX_ORDERS_KEPT
      if (verbose) logEvent(state, `Marketplace order #${state.orders[0].id}: ${panelCoins(size)} for ${formatCash(euros)}`, "money", "", "market")
    } else {
      addTo("missedOrders", 1, state.today, state.hour, state.totals)
      if (verbose) {
        logEvent(state, `A buyer wanted ${panelCoins(size)}, but the bank had only ${panelCoins(state.bank)}`, "warn", "", "missed")
      }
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
    movePrices(state)
    samplePrices(state)
  }

  state.minute += 1
  if (state.minute % 60 === 0) {
    closeHour(state)
    markHour(state)
  }
  if (state.minute % MINUTES_PER_DAY === 0) closeDay(state)

  if (!state.goalReached && state.totals.revenue - state.totals.costs >= C.GOAL_EUR) {
    state.goalReached = true
    logEvent(state, `Goal reached: €${C.GOAL_EUR} total profit`, "good", "", "game")
  }
}

// ---------- Player actions. Each returns { ok: true } or { ok: false, error } for the UI. ----------

const GONE = { ok: false, error: "This account is no longer rented." }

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
  const account = newAccount(state, slot, state.minute, state.minute + days * MINUTES_PER_DAY)
  const proxy = state.proxies.find((item) => item.slot === null)
  if (proxy) linkProxy(state, account, proxy)
  state.accounts.push(account)
  state.accounts.sort((a, b) => a.slot - b.slot)
  addCost(state, "costRent", option.price)
  const proxyText = proxy ? `, proxy ${proxy.id}` : ", no free proxy"
  botEvent(state, account, "rent", `Rented for ${days} days (−${formatCash(option.price)})${proxyText}`, true)
  allocate(state, settings)
  return { ok: true, name: account.name }
}

export function extendRent(state, settings, slot, days) {
  const option = rentOption(days)
  const account = findAccount(state, slot)
  if (!option || !account) return GONE
  if (state.cash < option.price) return { ok: false, error: "Not enough cash." }
  account.rentUntil += days * MINUTES_PER_DAY
  addCost(state, "costRent", option.price)
  botEvent(state, account, "rent", `Rent extended by ${days} days (−${formatCash(option.price)})`, true)
  return { ok: true }
}

export function setAccountEnabled(state, settings, slot, enabled) {
  const account = findAccount(state, slot)
  if (!account) return GONE
  account.disabled = !enabled
  botEvent(state, account, "command", enabled ? "Enabled" : "Disabled", true)
  allocate(state, settings)
  return { ok: true }
}

export function setPaused(state, settings, slot, paused) {
  const account = findAccount(state, slot)
  if (!account) return GONE
  if (account.paused === paused) return { ok: true }
  account.paused = paused
  botEvent(state, account, "command", paused ? "Paused: no trading until resumed" : "Resumed", true)
  allocate(state, settings)
  return { ok: true }
}

// Sleep logs the bot out of the game, which also frees its memory on the server.
export function setSleeping(state, settings, slot, sleeping) {
  const account = findAccount(state, slot)
  if (!account) return GONE
  if (account.sleeping === sleeping) return { ok: true }
  account.sleeping = sleeping
  botEvent(state, account, "command", sleeping ? "Logged out (sleep)" : "Woke up and logged in", true)
  allocate(state, settings)
  return { ok: true }
}

// "Restart game": the game and the script start again, and game memory drops back to its base.
export function restartAccount(state, settings, slot) {
  const account = findAccount(state, slot)
  if (!account) return GONE
  if (account.bannedUntil > state.minute) return { ok: false, error: "A banned account cannot be restarted." }
  const back = state.minute + C.MANUAL_RESTART_MINUTES
  account.restartUntil = back
  account.errorUntil = -1
  account.gameSince = back
  account.scriptSince = back
  if (account.holdsRam) {
    account.status = "restarting"
    account.note = "Restarting"
  }
  botEvent(state, account, "restart", "Game restart requested", true)
  return { ok: true }
}

export function restartScript(state, settings, slot) {
  const account = findAccount(state, slot)
  if (!account) return GONE
  if (account.bannedUntil > state.minute) return { ok: false, error: "A banned account cannot be restarted." }
  account.restartUntil = state.minute + C.SCRIPT_RESTART_MINUTES
  account.scriptSince = state.minute + C.SCRIPT_RESTART_MINUTES
  if (account.holdsRam) {
    account.status = "restarting"
    account.note = "Restarting the script"
  }
  botEvent(state, account, "restart", "Script restarted", true)
  return { ok: true }
}

// Collects the goods from open orders first, then cancels them. No new orders for an hour.
export function cancelOrders(state, settings, slot) {
  const account = findAccount(state, slot)
  if (!account) return GONE
  account.noOrdersUntil = state.minute + C.ORDER_PAUSE_MINUTES
  for (const item of C.ITEMS) account.items[item.id].orders = 0
  botEvent(state, account, "cancelled", "All buy orders cancelled, goods collected first. No new orders for 1 hour", true)
  return { ok: true }
}

export function transferToBank(state, settings, slot, units) {
  const account = findAccount(state, slot)
  if (!account) return GONE
  if (account.bannedUntil > state.minute) return { ok: false, error: "A banned account cannot send coins." }
  if (!(units > 0)) return { ok: false, error: "Enter an amount above zero." }
  if (units > account.coins + 1e-9) return { ok: false, error: `The balance is only ${panelCoins(account.coins)}.` }
  account.coins -= units
  state.bank += units
  botEvent(state, account, "transfer", `Sent ${panelCoins(units)} to the bank`, true)
  return { ok: true }
}

export function setLabel(state, settings, slot, label) {
  const account = findAccount(state, slot)
  if (!account) return GONE
  account.label = String(label).slice(0, 40)
  return { ok: true }
}

// Buy a proxy of the chosen quality. It is linked at once to the first account that has none.
// Like the server it is paid per minute, so buying needs cash above zero.
export function buyProxy(state, settings, quality) {
  const plan = C.PROXY_QUALITIES[quality]
  if (!plan) return { ok: false, error: "Choose a proxy quality." }
  if (state.proxies.length >= C.MAX_PROXIES) return { ok: false, error: `The panel holds at most ${C.MAX_PROXIES} proxies.` }
  if (state.cash <= 0) return { ok: false, error: "Not enough cash to buy a proxy." }
  const proxy = newProxy(state, quality)
  state.proxies.push(proxy)
  const account = state.accounts.find((item) => !item.proxyId && item.bannedUntil <= state.minute)
  if (account) {
    linkProxy(state, account, proxy)
    botEvent(state, account, "proxy", `Proxy ${proxy.id} (${proxy.country}, ${quality}) bought and linked`, true)
  } else {
    logEvent(state, `Proxy ${proxy.id} (${proxy.country}, ${quality}) bought, not linked yet`, "info", "", "proxy")
  }
  allocate(state, settings)
  return { ok: true, id: proxy.id, bot: account ? account.name : null }
}

// Cancel a proxy: it stops costing money, and its account runs without one.
export function removeProxy(state, settings, proxyId) {
  const index = state.proxies.findIndex((proxy) => proxy.id === proxyId)
  if (index < 0) return { ok: false, error: "This proxy no longer exists." }
  const proxy = state.proxies[index]
  const account = proxy.slot === null ? null : findAccount(state, proxy.slot)
  if (account) {
    linkProxy(state, account, null)
    botEvent(state, account, "proxy", `Proxy ${proxy.id} cancelled, the account has no proxy now`, true)
  } else {
    logEvent(state, `Proxy ${proxy.id} cancelled`, "info", "", "proxy")
  }
  state.proxies.splice(index, 1)
  allocate(state, settings)
  return { ok: true }
}

// Link a proxy to an account, or pass null to run without one.
export function assignProxy(state, settings, slot, proxyId) {
  const account = findAccount(state, slot)
  if (!account) return GONE
  const proxy = proxyId ? state.proxies.find((item) => item.id === proxyId) : null
  if (proxyId && !proxy) return { ok: false, error: "This proxy no longer exists." }
  // Moving a proxy that another account uses leaves that account without one.
  const previous = proxy && proxy.slot !== null && proxy.slot !== slot ? findAccount(state, proxy.slot) : null
  if (previous) {
    linkProxy(state, previous, null)
    botEvent(state, previous, "proxy", `Proxy ${proxy.id} moved to ${account.name}, no proxy now`, true)
  }
  linkProxy(state, account, proxy)
  botEvent(state, account, "proxy", proxy ? `Proxy changed to ${proxy.id} (${proxy.country})` : "Proxy removed", true)
  allocate(state, settings)
  return { ok: true }
}

// Trading tab: switch an item on or off for every bot and cap the budget each bot may use for it.
// New accounts follow the same rule. maxBudget is in units of 1 000 coins, or null for no cap.
export function setItemForAll(state, settings, itemId, rule) {
  const item = C.ITEMS.find((entry) => entry.id === itemId)
  if (!item) return { ok: false, error: "Unknown item." }
  const current = state.itemRules[itemId]
  const next = {
    enabled: rule.enabled ?? current.enabled,
    maxBudget: rule.maxBudget === undefined ? current.maxBudget : rule.maxBudget,
  }
  if (next.maxBudget !== null) {
    if (!(next.maxBudget > 0)) return { ok: false, error: "Enter a budget above zero, or leave it empty for no limit." }
    next.maxBudget = Math.min(C.MAX_ITEM_BUDGET, Math.round(next.maxBudget))
  }
  state.itemRules[itemId] = next
  for (const account of state.accounts) {
    const cfg = account.items[itemId]
    if (rule.enabled !== undefined) {
      cfg.enabled = next.enabled
      if (!cfg.enabled) cfg.orders = 0
    }
    if (next.maxBudget !== null) cfg.budget = Math.min(cfg.budget, next.maxBudget)
  }
  const parts = []
  if (rule.enabled !== undefined) parts.push(next.enabled ? "traded by all bots" : "not traded by any bot")
  if (rule.maxBudget !== undefined) {
    parts.push(next.maxBudget === null ? "no budget limit" : `budget limit ${panelCoins(next.maxBudget)} per bot`)
  }
  logEvent(state, `${item.name}: ${parts.join(", ")}`, "info", "", "settings")
  return { ok: true }
}

// Save the trading settings of one bot. `items` holds { enabled, sellOnly, budget, slots, priceMode } per item.
export function setBotItems(state, settings, slot, items) {
  const account = findAccount(state, slot)
  if (!account) return GONE
  for (const item of C.ITEMS) {
    const next = items[item.id]
    if (!next) continue
    const cfg = account.items[item.id]
    cfg.enabled = Boolean(next.enabled)
    cfg.sellOnly = Boolean(next.sellOnly)
    cfg.budget = clamp(Math.round(Number(next.budget) || 0), 0, C.MAX_ITEM_BUDGET)
    cfg.slots = clamp(Math.round(Number(next.slots) || 1), 1, C.MAX_ITEM_SLOTS)
    cfg.priceMode = next.priceMode === "fixed" ? "fixed" : "market"
    if (!cfg.enabled || cfg.sellOnly) cfg.orders = 0
  }
  botEvent(state, account, "settings", "Trading settings saved", true)
  return { ok: true }
}

// "Change price" on the Marketplace tab. `price` is per unit (1 000 coins). A change of more than 30%
// needs confirm: true, like the real panel. The caller stores the new price in the settings.
export function checkLotPrice(state, settings, price, confirm = false) {
  if (!(price >= C.PRICE_MIN && price <= C.PRICE_MAX)) {
    return {
      ok: false,
      error: `The price must be between ${formatPerMillion(C.PRICE_MIN)} and ${formatPerMillion(C.PRICE_MAX)} per 1M coins.`,
    }
  }
  const current = marketPrice(state, settings)
  if (Math.abs(price - current) < 1e-9) return { ok: false, error: "This is already the lot price." }
  const change = Math.abs(price - current) / current
  if (change > C.PRICE_CONFIRM_CHANGE && !confirm) {
    return { ok: false, needsConfirm: true, error: `That is a ${Math.round(change * 100)}% change. Press again to confirm.` }
  }
  state.priceChange = { from: current, to: price, minute: state.minute }
  logEvent(state, `Lot price changed: ${formatPerMillion(current)} → ${formatPerMillion(price)} per 1M coins`, "info", "", "settings")
  return { ok: true }
}

// Auto-price settings: min and max per unit. Turning it on picks a price at once.
export function checkAutoPrice(state, settings, { enabled, min, max }) {
  if (!(min >= C.PRICE_MIN && max <= C.PRICE_MAX && min <= max)) {
    return {
      ok: false,
      error: `Min and max must be between ${formatPerMillion(C.PRICE_MIN)} and ${formatPerMillion(C.PRICE_MAX)}, and min not above max.`,
    }
  }
  state.autoValue = null
  state.autoNextAt = state.minute
  if (enabled) {
    state.autoValue = autoPriceFor(state, { ...settings, autoMin: min, autoMax: max })
    state.autoNextAt = state.minute + C.AUTO_PRICE_EVERY_MINUTES
  }
  const range = `${formatPerMillion(min)}–${formatPerMillion(max)}`
  logEvent(state, enabled ? `Auto-price on, ${range} per 1M coins` : "Auto-price off", "info", "", "settings")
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
  logEvent(state, `Server ${verb} to plan ${next.id} (${next.ramGb} GB RAM, ${next.cores} cores)`, "info", "", "server")
  return { ok: true }
}

// ---------- Summary for the UI ----------

const sum = (list) => list.reduce((total, value) => total + value, 0)

function sumHistory(rows, key) {
  return rows.reduce((total, row) => total + row[key], 0)
}

function downsample(rows, maxPoints) {
  if (rows.length <= maxPoints) return rows
  const every = Math.ceil(rows.length / maxPoints)
  const result = rows.filter((_, index) => index % every === 0)
  if (result[result.length - 1] !== rows[rows.length - 1]) result.push(rows[rows.length - 1])
  return result
}

function summarizeAccount(state, account) {
  const minute = state.minute
  const banned = account.bannedUntil > minute
  const proxy = proxyOf(state, account)
  let listedTotal = 0
  let lotsValue = 0
  let ordersValue = 0
  let stockCost = 0
  let stockUnits = 0
  const items = C.ITEMS.map((item) => {
    const cfg = account.items[item.id]
    const onMarket = cfg.enabled ? Math.min(cfg.slots, cfg.stock) : 0
    listedTotal += onMarket
    lotsValue += onMarket * item.sell
    ordersValue += cfg.orders * C.ORDER_UNITS * item.buy
    stockCost += cfg.stock * item.buy
    stockUnits += cfg.stock
    return {
      id: item.id,
      name: item.name,
      enabled: cfg.enabled,
      sellOnly: cfg.sellOnly,
      budget: cfg.budget,
      slots: cfg.slots,
      priceMode: cfg.priceMode,
      sold24: sum(account.soldHours[item.id]) + account.soldNow[item.id],
      revenue24: sum(account.revHours[item.id]) + account.revNow[item.id],
      onMarket,
      orders: cfg.orders,
      inventory: cfg.stock - onMarket,
    }
  })
  const coins = banned ? 0 : account.coins
  const strategy = strategyById(account.strategy)

  return {
    name: account.name,
    handle: account.handle,
    label: account.label,
    slot: account.slot,
    status: account.status,
    note: account.note,
    coins,
    ordersValue,
    stockCost,
    stockUnits,
    totalBalance: coins + ordersValue + stockCost,
    earnedToday: account.earnedToday,
    earnedYesterday: account.earnedYesterday,
    earnedWeek: account.earnedToday + sum(account.earnedDays),
    lots: Math.min(C.LOT_SLOTS, listedTotal),
    lotsValue,
    items,
    revenue24: sum(account.revenueHours) + account.revenueNow,
    revenueHours: [...account.revenueHours, account.revenueNow],
    freeForMarket: Math.max(0, coins - C.FREE_THRESHOLD),
    memoryMb: memoryOf(account, minute),
    rentUntil: account.rentUntil,
    rentDaysLeft: Math.max(0, (account.rentUntil - minute) / MINUTES_PER_DAY),
    disabled: account.disabled,
    paused: account.paused,
    sleeping: account.sleeping,
    ordersPausedUntil: account.noOrdersUntil > minute ? account.noOrdersUntil : null,
    holdsRam: account.holdsRam,
    idleMinutes: minute - account.lastActive,
    scriptSince: account.scriptSince,
    skill: account.skill,
    strategy: strategy.id,
    strategyLabel: strategy.label,
    proxy: proxy ? { id: proxy.id, country: proxy.country, quality: proxy.quality } : null,
    events: account.events.slice(0, 50),
  }
}

// Periods of the Trading tab: how far back they look and how many hours each chart point covers.
export const TRADING_PERIODS = {
  day: { hours: 24, bucketHours: 1, label: "24 h" },
  week: { hours: 7 * 24, bucketHours: 6, label: "7 days" },
  month: { hours: 30 * 24, bucketHours: 24, label: "30 days" },
}

function diffCounts(now, before) {
  const base = before ?? emptyTradeCount()
  return {
    sold: now.sold - base.sold,
    revenue: now.revenue - base.revenue,
    bought: now.bought - base.bought,
    spent: now.spent - base.spent,
  }
}

function bucketLabel(minute, bucketHours) {
  if (bucketHours >= 24) return `Day ${dayOf(minute)}`
  if (bucketHours > 1) return `D${dayOf(minute)} ${timeOfDay(minute)}`
  return timeOfDay(minute)
}

// Hourly profit and sales grouped into chart points. The last point is the period that is still running.
function bucketSeries(state, { hours, bucketHours }) {
  const size = bucketHours * 60
  const currentStart = Math.floor(state.minute / size) * size
  const count = Math.ceil(hours / bucketHours)
  const firstStart = Math.max(currentStart - count * size, Math.floor(C.START_MINUTE / size) * size)
  const points = []
  for (let start = firstStart; start <= currentStart; start += size) {
    points.push({ start, profit: 0, sales: 0 })
  }
  for (let i = state.history.length - 1; i >= 0; i--) {
    const row = state.history[i]
    const rowStart = row.minute - 60
    if (rowStart < firstStart) break
    const point = points[Math.floor((rowStart - firstStart) / size)]
    if (point) {
      point.profit += row.coinsEarned
      point.sales += row.salesM
    }
  }
  const last = points[points.length - 1]
  last.profit += state.hour.coinsEarned
  last.sales += state.hour.salesM
  return points.map((point) => ({ ...point, label: bucketLabel(point.start, bucketHours) }))
}

function tradingPeriod(state, period) {
  const marks = state.marks
  const base = marks.length > period.hours ? marks[marks.length - 1 - period.hours] : marks[0]
  const items = C.ITEMS.map((item) => ({ id: item.id, name: item.name, ...diffCounts(state.itemCum[item.id], base?.items[item.id]) }))
  const rented = new Set(state.accounts.map((account) => account.name))
  const bots = Object.entries(state.botCum)
    .map(([name, now]) => ({ name, handle: now.handle, rented: rented.has(name), ...diffCounts(now, base?.bots[name]) }))
    .filter((row) => row.rented || row.sold > 0 || row.bought > 0)
    .sort((a, b) => a.name.localeCompare(b.name))
  const points = bucketSeries(state, period)
  const samples = state.priceSamples.slice(-Math.max(2, period.hours * (60 / C.SAMPLE_MINUTES)))
  const shown = downsample(samples, 160)
  return {
    points,
    profitTotal: sum(points.map((point) => point.profit)),
    salesTotal: sum(points.map((point) => point.sales)),
    items,
    bots,
    prices: shown.map((sample) => ({ minute: sample.minute, ...sample.prices })),
  }
}

// Everything the dashboard shows, as fresh objects so React sees the change.
export function summarize(state, settings) {
  const vps = vpsById(settings.vps)
  const capacity = capacityOf(vps)
  const minute = state.minute
  const accounts = state.accounts.map((account) => summarizeAccount(state, account))
  const coinsOnBots = sum(accounts.map((account) => account.coins))
  const assetsOnBots = sum(accounts.map((account) => account.totalBalance - account.coins))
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
    ramSlotsUsed: accounts.filter((account) => account.holdsRam).length,
    accounts,
    proxies: state.proxies.map((proxy) => {
      const account = proxy.slot === null ? null : state.accounts.find((item) => item.slot === proxy.slot)
      return {
        ...proxy,
        bot: account ? account.name : null,
        handle: account ? account.handle : null,
        down: Boolean(account && account.proxyDownUntil > minute),
        costPerMonth: C.PROXY_QUALITIES[proxy.quality].costPerMonth,
      }
    }),
    proxyCostPerMonth: proxyCostPerMonth(state),
    activeBots: accounts.filter((account) => account.status === "trading").length,
    enabledBots: accounts.filter((account) => !account.disabled).length,
    errorBots: accounts.filter((account) => account.status === "error" || account.status === "banned").length,
    waitingForRam: accounts.filter((account) => account.status === "noram").length,
    withoutProxy: accounts.filter((account) => !account.proxy).length,
    rentExpiringSoon: accounts.filter((account) => account.rentDaysLeft <= C.RENT_WARNING_DAYS).length,
    bank: state.bank,
    coinsOnBots,
    totalCoins: state.bank + coinsOnBots + assetsOnBots,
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
    competitorName: state.competitorName,
    demandFactor: demandFactorFor(price, state.competitor),
    sellers: state.sellers.map((seller) => ({
      ...seller,
      counted: seller.online && seller.instant && seller.reviews >= C.COMPETITOR_MIN_REVIEWS,
    })),
    orders: state.orders.slice(0, 60),
    days: state.days.slice(),
    priceChange: state.priceChange,
    autoNextAt: settings.autoPrice ? state.autoNextAt : null,
    freeOnAccounts: sum(accounts.map((account) => account.freeForMarket)),
    largestFree: Math.max(0, ...accounts.map((account) => account.freeForMarket)),
    samples: state.samples.slice(),
    trading: {
      day: tradingPeriod(state, TRADING_PERIODS.day),
      week: tradingPeriod(state, TRADING_PERIODS.week),
      month: tradingPeriod(state, TRADING_PERIODS.month),
    },
    itemRules: copyCounts(state.itemRules),
    itemPrices: copyCounts(state.prices),
    itemUse: Object.fromEntries(
      C.ITEMS.map((item) => [item.id, state.accounts.filter((account) => account.items[item.id].enabled).length])
    ),
    profitHistory: downsample(state.history, 240),
    recentHistory: state.history.slice(-48),
    events: state.events.slice(0, 200),
    commands: state.commands.slice(0, 200),
    goal: { target: C.GOAL_EUR, reached: state.goalReached },
  }
}
