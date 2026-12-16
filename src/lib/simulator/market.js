// The marketplace where coins are sold for euros, modelled on the real one (the "Marketplace" tab).
// Prices are euros per 1M coins; coins are counted in units of 1M.
//
// - About 50 other sellers drift in price, stock and online status every game hour.
// - My lot shows the free coins of my selling accounts (balance above each account's threshold).
// - Buyers come more often the better my rank among online sellers with instant delivery.
// - An order is paid, delivered from the account with the least free coins that can cover it, then
//   confirmed (or refunded). Buyers who leave a review get a 7% bonus in coins.
// - The money waits on the marketplace balance and can be withdrawn to cash some hours after confirmation.

import * as C from "./constants.js"
import { panelCoins } from "./format.js"
import { noise, pickOne, random, randomId, randomNick } from "./random.js"

const MINUTES_PER_DAY = 1440
const clamp = (value, min, max) => Math.min(max, Math.max(min, value))
const roundCents = (value) => Math.round(value * 100) / 100
const euro = (value) => `€${value.toFixed(2)}`
const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]

export function weekdayOf(day) {
  return WEEKDAYS[(day - 1) % 7]
}

function newSeller(state, id) {
  const usual = roundCents(C.SELLER_PRICE_MIN + random(state) * (C.SELLER_PRICE_MAX - C.SELLER_PRICE_MIN))
  return {
    id,
    name: randomNick(state),
    usual,
    price: usual,
    stock: Math.round(200 + random(state) ** 2 * 60000),
    online: random(state) < C.SELLER_ONLINE_CHANCE,
    instant: random(state) < C.SELLER_INSTANT_CHANCE,
    reviews: Math.round(Math.exp(1.5 + random(state) * 7)),
    title: pickOne(state, C.SELLER_TITLES),
  }
}

function emptyDayStats(day) {
  return { day, orders: 0, coins: 0, revenue: 0, buyers: [], refunds: 0, refundEuros: 0 }
}

export function createMarket(state) {
  const market = {
    sellers: [],
    nextSellerId: 1,
    price: C.DEFAULT_PRICE,
    lastChange: null,
    lastChangeMinute: -1,
    stockLimit: 0,
    auto: {
      enabled: false,
      min: C.AUTO_PRICE_MIN,
      max: C.AUTO_PRICE_MAX,
      step: C.AUTO_PRICE_STEP,
      stockMin: 0,
      stockMax: 0,
      reviews: C.AUTO_PRICE_REVIEWS,
      every: C.AUTO_PRICE_EVERY_MINUTES,
      nextAt: -1,
      lastChange: null,
    },
    available: 0,
    withdrawn: 0,
    orders: [],
    dayStats: emptyDayStats(Math.floor(state.minute / MINUTES_PER_DAY) + 1),
    days: [],
    log: [],
    nextLogId: 1,
    history: [],
    reviews: 0,
    rankOneMinutes: 0,
    bestRankOneMinutes: 0,
    totals: { orders: 0, coins: 0, revenue: 0, refunds: 0 },
  }
  state.market = market
  for (let i = 0; i < C.SELLER_COUNT; i++) market.sellers.push(newSeller(state, market.nextSellerId++))
  // A week of competitor history before the game starts, so the price chart is not empty.
  for (let hour = C.COMPETITOR_HISTORY_HOURS; hour >= 1; hour--) {
    moveSellers(state)
    market.history.push({ minute: state.minute - hour * 60, price: bestOnlinePrice(market) })
  }
  return market
}

// ---------- Bot log ----------

// One line of the marketplace bot's log, like a terminal. level: D debug, I info, W warning, E error.
function log(state, source, level, text, second = Math.floor(random(state) * 60)) {
  const market = state.market
  market.log.unshift({ id: market.nextLogId++, minute: state.minute, second, source, level, text })
  if (market.log.length > C.BOT_LOG_LINES) market.log.length = C.BOT_LOG_LINES
}

// ---------- Sellers and rank ----------

function moveSellers(state) {
  const market = state.market
  for (let i = 0; i < market.sellers.length; i++) {
    const seller = market.sellers[i]
    if (random(state) < C.SELLER_REPLACE_CHANCE) {
      market.sellers[i] = newSeller(state, market.nextSellerId++)
      continue
    }
    const pull = C.SELLER_PULL * (seller.usual - seller.price)
    seller.price = roundCents(clamp(seller.price + pull + C.SELLER_NOISE * noise(state), 0.6, 2))
    seller.stock = Math.max(50, Math.round(seller.stock * (0.85 + 0.3 * random(state))))
    if (random(state) < C.SELLER_FLIP_CHANCE) seller.online = !seller.online
  }
}

function bestOnlinePrice(market) {
  const online = market.sellers.filter((seller) => seller.online && seller.instant)
  return online.length > 0 ? Math.min(...online.map((seller) => seller.price)) : null
}

// The competitor auto-price follows: the cheapest online instant seller that passes the filters.
export function bestCompetitor(market) {
  const { reviews, stockMin, stockMax } = market.auto
  let best = null
  for (const seller of market.sellers) {
    if (!seller.online || !seller.instant || seller.reviews <= reviews - 1) continue
    if (stockMin > 0 && seller.stock < stockMin) continue
    if (stockMax > 0 && seller.stock > stockMax) continue
    if (!best || seller.price < best.price) best = seller
  }
  return best
}

// My place among online sellers with instant delivery: 1 = cheapest. null while the lot is hidden.
export function myRank(market, listed) {
  if (listed < C.ORDER_MIN) return null
  const cheaper = market.sellers.filter((seller) => seller.online && seller.instant && seller.price < market.price)
  return cheaper.length + 1
}

// ---------- Stock on my lot ----------

function isBanned(state, account) {
  return account.bannedUntil > state.minute
}

export function freeOf(state, account) {
  return isBanned(state, account) ? 0 : Math.max(0, account.coins - account.threshold)
}

// Accounts that can deliver coins right now: in the game, not banned, marketplace switched on.
function sellingAccounts(state) {
  return state.accounts.filter((account) => account.marketOn && account.holdsRam && !isBanned(state, account))
}

// The bank also delivers: it has no threshold and is always online.
function sources(state) {
  const list = sellingAccounts(state).map((account) => ({ name: account.name, free: freeOf(state, account), account }))
  if (state.bank >= C.ORDER_MIN) list.push({ name: "bank", free: state.bank, account: null })
  return list
}

export function listedStock(state) {
  const total = sources(state).reduce((sum, source) => sum + source.free, 0)
  return state.market.stockLimit > 0 ? Math.min(total, state.market.stockLimit) : total
}

function takeCoins(state, source, units) {
  if (source.account) source.account.coins -= units
  else state.bank -= units
}

// ---------- Every game minute ----------

function orderSize(state) {
  if (random(state) < C.ORDER_BIG_CHANCE) {
    return Math.round(C.ORDER_BIG_MIN + random(state) * (C.ORDER_BIG_MAX - C.ORDER_BIG_MIN))
  }
  // Mostly small: 5–100M, more small ones than big ones.
  return Math.round(C.ORDER_MIN + random(state) ** 2 * (C.ORDER_SMALL_MAX - C.ORDER_MIN))
}

function newOrder(state, hooks, onlineFactor) {
  const market = state.market
  const listed = listedStock(state)
  const rank = myRank(market, listed)
  if (rank === null) return
  const perHour = (C.ORDER_RATE_TOP / rank ** C.ORDER_RANK_POWER) * onlineFactor
  if (random(state) >= perHour / 60) return

  const list = sources(state)
  const largest = Math.max(0, ...list.map((source) => source.free))
  let coins = Math.min(orderSize(state), Math.floor(largest), Math.floor(listed))
  if (coins < C.ORDER_MIN) return
  // Served by the source with the least free coins that can still cover the whole order.
  const source = list.filter((item) => item.free >= coins).sort((a, b) => a.free - b.free)[0]
  if (!source) return
  coins = Math.round(coins)

  const buyer = randomNick(state)
  const id = randomId(state)
  const euros = roundCents(coins * market.price)
  const confirmAt = state.minute + C.CONFIRM_MIN_MINUTES + Math.floor(random(state) * (C.CONFIRM_MAX_MINUTES - C.CONFIRM_MIN_MINUTES))
  takeCoins(state, source, coins)
  const order = {
    id,
    minute: state.minute,
    buyer,
    coins,
    price: market.price,
    euros,
    account: source.name,
    status: "delivered",
    bonus: 0,
    confirmAt,
    released: false,
  }
  market.orders.unshift(order)
  if (market.orders.length > C.MAX_ORDERS_KEPT) market.orders.length = C.MAX_ORDERS_KEPT

  const stats = market.dayStats
  stats.orders += 1
  stats.coins += coins
  stats.revenue += euros
  if (!stats.buyers.includes(buyer)) stats.buyers.push(buyer)
  market.totals.orders += 1
  market.totals.coins += coins
  market.totals.revenue += euros
  hooks.onSale(coins, euros)

  log(state, "delivery.py", "I", `Buyer ${buyer} paid for order #${id} (${coins}M)`, 5)
  log(state, "chat.py", "I", `-> ${buyer}: "Your in-game nick?"`, 9)
  log(state, "delivery.py", "I", `order ${id} ${coins}M -> ${source.name} (free)`, 17)
  log(state, "chat.py", "I", `-> ${buyer}: "Delivered. Please confirm the order."`, 25)
  hooks.onDelivery(source.account, `Order #${id}: delivered ${panelCoins(coins)} to ${buyer} for ${euro(euros)}`)
}

// Orders waiting for the buyer's confirmation: confirm (sometimes with a review and bonus) or refund.
function settleOrders(state, hooks) {
  const market = state.market
  for (const order of market.orders) {
    if (order.status === "delivered" && state.minute >= order.confirmAt) {
      if (random(state) < C.REFUND_CHANCE) {
        order.status = "refund"
        const stats = market.dayStats
        stats.refunds += 1
        stats.refundEuros += order.euros
        stats.revenue -= order.euros
        stats.coins -= order.coins
        market.totals.refunds += 1
        market.totals.revenue -= order.euros
        market.totals.coins -= order.coins
        hooks.onRefund(order.coins, order.euros)
        log(state, "marketplace", "W", `Order #${order.id} refunded to ${order.buyer} (${euro(order.euros)})`)
        continue
      }
      order.status = "closed"
      order.releaseAt = state.minute + C.WITHDRAW_AFTER_HOURS * 60
      log(state, "marketplace", "I", `Buyer ${order.buyer} confirmed order #${order.id}`)
      if (random(state) < C.REVIEW_CHANCE) {
        market.reviews += 1
        const bonus = Math.round(order.coins * C.REVIEW_BONUS * 10) / 10
        const source = sources(state).filter((item) => item.free >= bonus).sort((a, b) => a.free - b.free)[0]
        if (source && bonus > 0) {
          takeCoins(state, source, bonus)
          order.bonus = bonus
          log(state, "delivery.py", "I", `review bonus ${bonus}M -> ${order.buyer} from ${source.name}`)
        } else {
          log(state, "delivery.py", "W", `review bonus for #${order.id} skipped: no free coins`)
        }
      }
    }
    if (order.status === "closed" && !order.released && state.minute >= order.releaseAt) {
      order.released = true
      market.available += order.euros
    }
  }
}

// Auto-price: at most every N minutes, set the price one step below the best competitor, within limits.
function runAutoPrice(state, hooks) {
  const market = state.market
  const auto = market.auto
  if (!auto.enabled || state.minute < auto.nextAt) return
  auto.nextAt = state.minute + auto.every
  const best = bestCompetitor(market)
  const target = roundCents(clamp(best ? best.price - auto.step : auto.max, auto.min, auto.max))
  if (Math.abs(target - market.price) < 0.005) return
  const from = market.price
  market.price = target
  auto.lastChange = { from, to: target, minute: state.minute }
  const reason = best ? `best competitor ${best.price.toFixed(2)}` : "no competitor online"
  log(state, "autoprice", "I", `price ${from.toFixed(2)} -> ${target.toFixed(2)} (${reason})`, 0)
  hooks.onAutoPrice(from, target)
}

// Called once per game minute by the engine. hooks connect the market to the rest of the game.
export function marketMinute(state, hooks, onlineFactor) {
  const market = state.market
  runAutoPrice(state, hooks)
  settleOrders(state, hooks)
  newOrder(state, hooks, onlineFactor)
  const rank = myRank(market, listedStock(state))
  market.rankOneMinutes = rank === 1 ? market.rankOneMinutes + 1 : 0
  market.bestRankOneMinutes = Math.max(market.bestRankOneMinutes, market.rankOneMinutes)
}

export function marketHour(state) {
  const market = state.market
  moveSellers(state)
  market.history.push({ minute: state.minute, price: bestOnlinePrice(market) })
  if (market.history.length > C.COMPETITOR_HISTORY_HOURS) market.history.splice(0, market.history.length - C.COMPETITOR_HISTORY_HOURS)
  log(state, "delivery.py", "D", `sales history: ${market.totals.orders} orders known, 0 new`, 0)
  for (const account of state.accounts) {
    if (account.marketOn && !account.holdsRam && !isBanned(state, account)) log(state, "delivery.py", "W", `${account.name} offline, skipped`, 0)
  }
}

export function marketDay(state, day) {
  const market = state.market
  market.days.push(market.dayStats)
  if (market.days.length > C.DAYS_KEPT) market.days.splice(0, market.days.length - C.DAYS_KEPT)
  market.dayStats = emptyDayStats(day)
}

// ---------- Player actions ----------

export function changeLotPrice(state, price, confirm = false) {
  const market = state.market
  if (!(price >= C.PRICE_MIN && price <= C.PRICE_MAX)) {
    return { ok: false, error: `The price must be between ${euro(C.PRICE_MIN)} and ${euro(C.PRICE_MAX)} per 1M coins.` }
  }
  if (market.auto.enabled) return { ok: false, error: "Auto-price is on. Turn it off to set the price by hand." }
  if (market.lastChangeMinute === state.minute) {
    return { ok: false, error: "The price can change at most once per game minute. Try again in a moment." }
  }
  if (Math.abs(price - market.price) < 0.0001) return { ok: false, error: "This is already the lot price." }
  const change = Math.abs(price - market.price) / market.price
  if (change > C.PRICE_CONFIRM_CHANGE && !confirm) {
    return { ok: false, needsConfirm: true, change, error: `That is a ${Math.round(change * 100)}% change.` }
  }
  market.lastChange = { from: market.price, to: price, minute: state.minute }
  market.lastChangeMinute = state.minute
  log(state, "marketplace", "I", `lot price ${market.price.toFixed(2)} -> ${price.toFixed(2)} (by hand)`, 0)
  market.price = price
  return { ok: true }
}

export function setStockLimit(state, units) {
  if (!(units >= 0)) return { ok: false, error: "Enter 0 or a positive number of coins." }
  state.market.stockLimit = Math.round(units)
  log(state, "marketplace", "I", units > 0 ? `stock limit ${Math.round(units)}M` : "stock limit off", 0)
  return { ok: true }
}

export function setAutoPrice(state, next) {
  const auto = state.market.auto
  const { enabled, min, max, step, stockMin, stockMax, reviews, every } = { ...auto, ...next }
  if (!(min >= C.PRICE_MIN && max <= C.PRICE_MAX && min <= max)) {
    return { ok: false, error: `Min and max must be between ${euro(C.PRICE_MIN)} and ${euro(C.PRICE_MAX)}, and min not above max.` }
  }
  if (!(step > 0 && step <= 1)) return { ok: false, error: "The step must be above €0 and at most €1." }
  if (!(every >= 30)) return { ok: false, error: "Auto-price can change at most every 30 minutes." }
  if (!(stockMin >= 0 && stockMax >= 0) || (stockMax > 0 && stockMin > stockMax)) {
    return { ok: false, error: "Check the competitor stock range (0 means no limit)." }
  }
  if (!(reviews >= 0)) return { ok: false, error: "Reviews must be 0 or more." }
  Object.assign(auto, { enabled, min, max, step, stockMin, stockMax, reviews: Math.round(reviews), every: Math.round(every) })
  // Turning it on, or saving new limits, makes it look at the competitors at once.
  auto.nextAt = state.minute
  log(state, "autoprice", "I", enabled ? `auto-price on, ${min.toFixed(2)}–${max.toFixed(2)}, step ${step.toFixed(2)}` : "auto-price off", 0)
  return { ok: true }
}

export function withdraw(state) {
  const market = state.market
  const amount = roundCents(market.available)
  if (amount <= 0) return { ok: false, error: "Nothing to withdraw yet." }
  market.available = 0
  market.withdrawn += amount
  state.cash += amount
  log(state, "marketplace", "I", `withdrawal ${euro(amount)} to cash`, 0)
  return { ok: true, amount }
}

export function setAccountMarket(state, account, on) {
  account.marketOn = on
  log(state, "delivery.py", "I", `${account.name}: marketplace ${on ? "on" : "off"}`, 0)
  return { ok: true }
}

// ---------- Summary for the UI ----------

const sumBy = (list, key) => list.reduce((sum, item) => sum + item[key], 0)

export function summarizeMarket(state) {
  const market = state.market
  const minute = state.minute
  const list = sources(state)
  const listed = listedStock(state)
  const rank = myRank(market, listed)
  const best = bestCompetitor(market)
  const onlineInstant = market.sellers.filter((seller) => seller.online && seller.instant)
  const cheapestOnline = onlineInstant.length > 0 ? onlineInstant.reduce((a, b) => (b.price < a.price ? b : a)) : null
  const held = market.orders.filter((order) => !order.released && order.status !== "refund")
  const small = list.filter((source) => source.free >= C.ORDER_MIN).sort((a, b) => a.free - b.free)[0] ?? null
  const accounts = state.accounts.map((account) => {
    const banned = isBanned(state, account)
    let status = "selling"
    if (!account.marketOn) status = "off"
    else if (banned || !account.holdsRam) status = "offline"
    return {
      name: account.name,
      handle: account.handle,
      slot: account.slot,
      free: freeOf(state, account),
      balance: banned ? 0 : account.coins,
      threshold: account.threshold,
      onAuction: banned ? 0 : C.ITEMS.reduce((sum, item) => sum + (account.items[item.id].enabled ? Math.min(account.items[item.id].slots, account.items[item.id].stock) : 0), 0),
      status,
      marketOn: account.marketOn,
      updated: account.lastActive,
    }
  })
  const days = [...market.days, market.dayStats].map((day) => ({ ...day, buyers: day.buyers.length, weekday: weekdayOf(day.day) }))
  const sumDays = (count) => {
    const rows = days.slice(-count)
    return { revenue: sumBy(rows, "revenue"), coins: sumBy(rows, "coins"), orders: sumBy(rows, "orders"), refunds: sumBy(rows, "refunds") }
  }

  return {
    price: market.price,
    lastChange: market.lastChange,
    stockLimit: market.stockLimit,
    auto: { ...market.auto },
    listed,
    rank,
    rankOneMinutes: market.rankOneMinutes,
    bestRankOneMinutes: market.bestRankOneMinutes,
    reviews: market.reviews,
    best: best ? { ...best } : null,
    cheapestOnline: cheapestOnline ? { ...cheapestOnline } : null,
    offers: market.sellers.filter((seller) => seller.online).length,
    sellers: market.sellers.map((seller) => ({ ...seller })),
    history: market.history.slice(),
    inStock: list.reduce((sum, source) => sum + source.free, 0),
    largestFree: Math.max(0, ...list.map((source) => source.free)),
    smallOrderBy: small ? small.name : null,
    accounts,
    bank: state.bank,
    balance: market.available + sumBy(held, "euros"),
    available: market.available,
    withdrawn: market.withdrawn,
    nextRelease: held.filter((order) => order.status === "closed").reduce((min, order) => Math.min(min, order.releaseAt), Infinity),
    orders: market.orders.slice(0, 300),
    days,
    today: sumDays(1),
    yesterday: days.length > 1 ? { ...days[days.length - 2] } : null,
    week: sumDays(7),
    month: sumDays(30),
    totals: { ...market.totals },
    log: market.log.slice(),
    minute,
  }
}
