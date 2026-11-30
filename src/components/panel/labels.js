// Labels and pill colours shared by the panel pages.

import { panelAgo } from "@/lib/simulator/format"

export const BOT_STATUS = {
  trading: { tone: "good", label: "trading" },
  restarting: { tone: "warn", label: "restarting" },
  paused: { tone: "warn", label: "paused" },
  idle: { tone: "warn", label: "idle" },
  noram: { tone: "warn", label: "no RAM" },
  sleeping: { tone: "muted", label: "sleeping" },
  off: { tone: "muted", label: "disabled" },
  error: { tone: "bad", label: "error" },
  banned: { tone: "bad", label: "banned" },
}

export const EVENT_KINDS = {
  sale: { tone: "good", label: "sale" },
  order: { tone: "accent", label: "order created" },
  filled: { tone: "accent", label: "order filled" },
  cancelled: { tone: "muted", label: "order cancelled" },
  balance: { tone: "muted", label: "balance update" },
  transfer: { tone: "accent", label: "transfer to bank" },
  restart: { tone: "warn", label: "restart" },
  ban: { tone: "bad", label: "ban" },
  error: { tone: "bad", label: "error" },
  rent: { tone: "muted", label: "rent" },
  proxy: { tone: "warn", label: "proxy" },
  command: { tone: "muted", label: "command" },
  settings: { tone: "muted", label: "settings" },
  market: { tone: "good", label: "marketplace sale" },
  delivery: { tone: "good", label: "marketplace order" },
  refund: { tone: "bad", label: "refund" },
  withdraw: { tone: "accent", label: "withdrawal" },
  missed: { tone: "warn", label: "missed order" },
  server: { tone: "accent", label: "server" },
  game: { tone: "muted", label: "game" },
  goal: { tone: "good", label: "goal" },
}

// Groups for the filter on the Live tab.
export const LIVE_GROUPS = {
  sales: ["sale", "market", "delivery", "refund", "withdraw"],
  game: ["rent", "proxy", "ban", "error", "restart", "server", "command", "settings", "cancelled", "game", "missed", "goal"],
}

// "status 57 s ago" for a trading bot (simulated time since its last sale), otherwise what the bot is doing.
export function statusLine(account) {
  if (account.status !== "trading") return account.note || (BOT_STATUS[account.status]?.label ?? "")
  const seconds = account.idleMinutes > 0 ? account.idleMinutes * 60 : 3 + ((account.slot * 17) % 50)
  return `status ${panelAgo(seconds)}`
}
