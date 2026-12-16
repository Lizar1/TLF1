// Number formatting for the business simulator dashboard.

const MINUS = "−"

export function formatEur(value, digits = 2) {
  if (value === null || value === undefined || Number.isNaN(value)) return "—"
  const sign = value < -0.0049 ? MINUS : ""
  return `${sign}€${Math.abs(value).toLocaleString("en-US", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })}`
}

export function formatCoins(value) {
  if (value === null || value === undefined || Number.isNaN(value)) return "—"
  const digits = Math.abs(value) >= 100 ? 0 : 1
  return `${value.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits })}M`
}

export function formatPrice(value) {
  return `€${value.toFixed(4)}`
}

export function formatPercent(value, digits = 0) {
  if (value === null || value === undefined || Number.isNaN(value)) return "—"
  const sign = value < 0 ? MINUS : ""
  return `${sign}${Math.abs(value).toLocaleString("en-US", { maximumFractionDigits: digits })}%`
}

export function formatCount(value) {
  return Math.round(value).toLocaleString("en-US")
}

// ---------- Accounts panel style: "2 585M", "€1 195.51", spaces between thousands. ----------

const NBSP = " "

function grouped(value, digits) {
  const [whole, fraction] = Math.abs(value).toFixed(digits).split(".")
  const withSpaces = whole.replace(/\B(?=(\d{3})+(?!\d))/g, NBSP)
  return fraction ? `${withSpaces}.${fraction}` : withSpaces
}

function signed(value, text) {
  return value < 0 && Number(text.replace(/[^\d.]/g, "")) !== 0 ? `${MINUS}${text}` : text
}

const missing = (value) => value === null || value === undefined || Number.isNaN(value)

// Millions of coins. Whole numbers from 10M up, one decimal below that.
export function panelM(value) {
  if (missing(value)) return "—"
  if (Math.abs(value) < 0.05) return "0M"
  const digits = Math.abs(value) >= 10 ? 0 : 1
  return `${signed(value, grouped(value, digits))}M`
}

export function panelEur(value, digits = 2) {
  if (missing(value)) return "—"
  return signed(value, `€${grouped(value, digits)}`)
}

export function panelInt(value) {
  if (missing(value)) return "—"
  return signed(value, grouped(Math.round(value), 0))
}

// The engine counts coins in units of 1M coins.
const COINS_PER_UNIT = 1000000

// Engine units as coins: "13 400 coins". Numbers of a million or more are shortened to "2.1M coins"
// on cards. With { unit: false } (table cells) the full number is shown without the word.
export function panelCoins(units, { unit = true } = {}) {
  if (missing(units)) return "—"
  const coins = Math.round(units * COINS_PER_UNIT)
  const abs = Math.abs(coins)
  const text = unit && abs >= 1e6 ? `${(abs / 1e6).toFixed(abs >= 1e8 ? 0 : 1)}M` : grouped(abs, 0)
  const sign = coins < 0 ? MINUS : ""
  return `${sign}${text}${unit ? " coins" : ""}`
}

export function panelGb(value) {
  return `${grouped(value, 1)}${NBSP}GB`
}

// Simulated minutes as "8 d 19 h", "3 h 20 min" or "12 min".
export function panelDuration(minutes) {
  const total = Math.max(0, Math.floor(minutes))
  const days = Math.floor(total / 1440)
  const hours = Math.floor((total % 1440) / 60)
  const mins = total % 60
  if (days > 0) return `${days} d ${hours} h`
  if (hours > 0) return `${hours} h ${mins} min`
  return `${mins} min`
}

export function panelAgo(seconds) {
  if (seconds < 60) return `${Math.max(1, Math.round(seconds))} s ago`
  if (seconds < 3600) return `${Math.floor(seconds / 60)} min ago`
  if (seconds < 86400) return `${Math.floor(seconds / 3600)} h ago`
  return `${Math.floor(seconds / 86400)} d ago`
}

// Rent left: "12 d", or hours and minutes on the last day.
export function panelRentLeft(days) {
  return days >= 1 ? `${Math.floor(days)} d` : panelDuration(days * 1440)
}

// Short coin numbers for chart axes: "850", "12k", "1.2M". The chart title names the unit.
export function panelCoinsAxis(units) {
  if (missing(units)) return ""
  const coins = Math.round(units * COINS_PER_UNIT)
  const abs = Math.abs(coins)
  const sign = coins < 0 ? MINUS : ""
  if (abs >= 1e6) return `${sign}${(abs / 1e6).toFixed(abs >= 1e7 ? 0 : 1)}M`
  if (abs >= 1e4) return `${sign}${Math.round(abs / 1e3)}k`
  return `${sign}${grouped(abs, 0)}`
}

export function panelPercent(value, digits = 0) {
  if (missing(value)) return "—"
  const text = `${Math.abs(value).toFixed(digits)}%`
  return value > 0 ? `+${text}` : value < 0 ? `${MINUS}${text}` : text
}
