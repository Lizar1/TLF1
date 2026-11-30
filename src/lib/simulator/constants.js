// Every number the business simulator uses lives here, so the model can be tuned in one place.
// All prices are made up for the demo. The engine counts coins in units of 1M coins;
// the panel always shows them as coins (see COINS_PER_UNIT). Money is in euros.

// The smallest server is free. Bigger ones cost money per week, paid per minute of use.
export const VPS_SIZES = [
  { id: "S", ramGb: 4, cores: 1, diskGb: 10, costPerWeek: 0 },
  { id: "M", ramGb: 8, cores: 2, diskGb: 20, costPerWeek: 5 },
  { id: "L", ramGb: 16, cores: 4, diskGb: 32, costPerWeek: 12 },
  { id: "XL", ramGb: 32, cores: 8, diskGb: 64, costPerWeek: 25 },
]

// A new game starts from nothing: €25 of cash, the smallest server with nothing running on it,
// no accounts and no proxies. The player rents the first account and buys the first proxy.
// €25 covers both (a 7-day rent is €3, a proxy about €1.50 a month) with plenty left over.
export const START_VPS = "S"
export const START_CASH = 25

// Accounts are rented up front from cash. Longer rentals are cheaper per day.
export const RENT_OPTIONS = [
  { days: 7, price: 3 },
  { days: 14, price: 5.5 },
  { days: 30, price: 11 },
]
export const RENT_WARNING_DAYS = 7
// Made-up in-game names for the accounts. Never real players.
export const HANDLES = [
  "MossyTrader", "IronMaple", "QuietOtter", "AmberFinch", "NorthPike", "CopperWren", "SilentBirch",
  "VelvetLynx", "RustyComet", "PaleHeron", "BrightCedar", "LunarMoth", "CobaltFox", "StormyKite",
  "EmberVole", "FrostyGull", "OliveBadger", "TidalCrane", "SolarMink", "WillowHawk",
]
// Every bot can list this many lots on the market at once.
export const LOT_SLOTS = 50
export const MANUAL_RESTART_MINUTES = 2

// Disk use on the server grows with the number of accounts and a little every day from logs.
export const DISK_SYSTEM_GB = 3
export const DISK_PER_ACCOUNT_GB = 1.2
export const DISK_LOG_GB_PER_DAY = 0.05

// Online, CPU and RAM are sampled every 10 minutes and kept for a week, like the real panel.
export const SAMPLE_MINUTES = 10
export const MAX_SAMPLES = 7 * 144

export const BOT_RAM_GB = 2
export const SYSTEM_RAM_GB = 0.5
// CPU load when the server is full of bots on the Balanced strategy. Above CPU_OVERLOAD bots slow down.
export const CPU_AT_FULL_CAPACITY = 70
export const CPU_OVERLOAD = 85
export const OVERLOAD_SPEED = 0.5
export const OVERLOAD_ERRORS = 2

export const MIN_ACCOUNTS = 1
export const MAX_ACCOUNTS = 20
export const ACCOUNT_RENT_PER_WEEK = 3
export const RENT_DAYS = 7

// Items the bots flip on the in-game auction. Tax is taken on both the purchase and the sale.
export const AUCTION_TAX = 0.02
// Neutral item names, so nothing points at a real game. Prices are in units of 1M coins.
// defaultSlots and defaultBudget are a typical bot's settings for the item.
export const ITEMS = [
  { id: "crystal", name: "Crystal", buy: 1.0, sell: 1.2, tradesPerHour: 22, speed: "Fast", defaultSlots: 16, defaultBudget: 70 },
  { id: "gem", name: "Gem", buy: 1.5, sell: 2.0, tradesPerHour: 9, speed: "Medium", defaultSlots: 12, defaultBudget: 80 },
  { id: "ore", name: "Ore", buy: 4.0, sell: 4.7, tradesPerHour: 4.5, speed: "Medium", defaultSlots: 10, defaultBudget: 170 },
  { id: "relic", name: "Relic", buy: 16.1, sell: 17.1, tradesPerHour: 2.2, speed: "Slow", defaultSlots: 6, defaultBudget: 400 },
]

export const COINS_PER_UNIT = 1000000

// Market prices of the items drift around the prices above: checked every SAMPLE_MINUTES, pulled back
// towards the usual price, never more than PRICE_DRIFT_MAX away. A lot always sells above an order.
export const ITEM_PRICE_PULL = 0.15
export const ITEM_PRICE_NOISE = 0.012
export const ITEM_PRICE_DRIFT_MAX = 0.12
export const ITEM_MIN_SPREAD = 1.06
// Trading history kept for the Trading tab: 30 days of hourly snapshots and price samples.
export const TRADING_HOURS = 30 * 24
// A week of 10-minute price samples: the longest range the price charts show.
export const PRICE_SAMPLES = 7 * 144

// Per-bot trading. A buy order is for this many items; budget is the coins a bot may tie up in one item.
export const ORDER_UNITS = 4
export const MAX_ITEM_SLOTS = 50
export const MAX_ITEM_BUDGET = 2000
// "Fixed" price mode sells a little above the market, but more slowly.
export const FIXED_PRICE_MARKUP = 0.03
export const FIXED_PRICE_RATE = 0.6
// Coins each account keeps for trading (its threshold, 150–200M, random per account).
// Free = balance − threshold is what can be sold on the marketplace.
export const THRESHOLD_MIN = 150
export const THRESHOLD_RANGE = 50
export const MAX_BOT_EVENTS = 80
export const ORDER_PAUSE_MINUTES = 60
export const SCRIPT_RESTART_MINUTES = 1

// Game memory per bot: a base between 1 300 and 1 650 MB, growing a little while the game runs.
// It always stays under the 2 GB each bot is given on the server.
export const MEMORY_BASE_MIN_MB = 1300
export const MEMORY_BASE_RANGE_MB = 350
export const MEMORY_GROWTH_MB_PER_HOUR = 12
export const MEMORY_GROWTH_MAX_MB = 250

// Proxies. Each one has a quality that changes its price, the ban risk and how often it goes down.
// The price is per month and paid per minute of use, like the server. The cheapest is €1 a month.
export const PROXY_COUNTRIES = ["DE", "NL", "FR", "PL", "SE", "FI", "CZ", "AT", "DK", "BE", "ES", "IT"]
export const PROXY_QUALITIES = {
  good: { label: "good", ban: 0.7, down: 0.5, costPerMonth: 1.5 },
  average: { label: "average", ban: 1, down: 1, costPerMonth: 1.2 },
  poor: { label: "poor", ban: 1.6, down: 2, costPerMonth: 1 },
}
export const MAX_PROXIES = 30

export const STRATEGIES = [
  {
    id: "safe",
    label: "Safe",
    trades: 0.8,
    profit: 1,
    ban: 0.5,
    errors: 0.5,
    cpu: 0.8,
    description: "Fewer trades, very few bans and errors.",
  },
  {
    id: "balanced",
    label: "Balanced",
    trades: 1,
    profit: 1,
    ban: 1,
    errors: 1,
    cpu: 1,
    description: "The middle ground.",
  },
  {
    id: "aggressive",
    label: "Aggressive",
    trades: 1.35,
    profit: 1,
    ban: 3,
    errors: 3,
    cpu: 1.3,
    description: "Many more trades, but more bans, errors and CPU load.",
  },
]

// Players online on the game server: 12k at night, 17k at the evening peak.
export const ONLINE_MIN = 12000
export const ONLINE_MAX = 17000
export const ONLINE_REFERENCE = 15000
// Share of the night-to-peak range for each hour of the day (0:00 to 23:00).
export const ONLINE_CURVE = [
  0.55, 0.42, 0.3, 0.18, 0.08, 0.02, 0, 0.05, 0.12, 0.2, 0.28, 0.35,
  0.42, 0.48, 0.52, 0.58, 0.65, 0.75, 0.85, 0.95, 1, 0.97, 0.85, 0.7,
]
export const WEEKEND_ONLINE = 1.08
export const SPIKE_ONLINE = 1.4
export const SPIKE_CHANCE_PER_HOUR = 0.02
export const SPIKE_MINUTES = 120

// Risks
export const BAN_CHANCE_PER_DAY = 0.03
export const NO_PROXY_BAN_MULTIPLIER = 5
export const REPLACE_MINUTES = 240
export const REPLACE_COST = 3
export const ERROR_CHANCE_PER_HOUR = 0.01
export const ERROR_RESTART_MINUTES = 10
export const PROXY_DOWN_CHANCE_PER_HOUR = 0.002
export const PROXY_DOWN_MINUTES = 30

// ---------- Marketplace (where coins are sold for euros). Prices are euros per 1M coins. ----------
export const PRICE_MIN = 0.05
export const PRICE_MAX = 20
export const DEFAULT_PRICE = 1.2
// A manual price change bigger than this share asks for confirmation.
export const PRICE_CONFIRM_CHANGE = 0.3
// Other sellers: about 50 of them, priced around €0.95–1.40 per 1M coins.
export const SELLER_COUNT = 50
export const SELLER_PRICE_MIN = 0.95
export const SELLER_PRICE_MAX = 1.4
export const SELLER_PULL = 0.2
export const SELLER_NOISE = 0.025
export const SELLER_ONLINE_CHANCE = 0.7
export const SELLER_FLIP_CHANCE = 0.12
export const SELLER_INSTANT_CHANCE = 0.65
export const SELLER_REPLACE_CHANCE = 0.03
export const SELLER_TITLES = [
  "⚡ Fast delivery, any amount",
  "💰 Cheap coins 24/7",
  "🚀 Instant coins, any amount",
  "✅ Trusted seller, big stock",
  "🔥 Best price today",
  "💎 Bulk deals for big orders",
  "⏱ Delivery in 1 minute",
  "🛡 Safe trade, money back",
  "🎁 Bonus for every review",
  "📦 Huge stock, low price",
  "🌙 Online at night too",
  "⭐ 5-star service",
]
// Auto-price defaults.
export const AUTO_PRICE_MIN = 0.8
export const AUTO_PRICE_MAX = 1.5
export const AUTO_PRICE_STEP = 0.01
export const AUTO_PRICE_REVIEWS = 100
export const AUTO_PRICE_EVERY_MINUTES = 30
// Orders per game hour when you are the cheapest online instant seller. Rank 2, 3… get fewer.
export const ORDER_RATE_TOP = 2.4
export const ORDER_RANK_POWER = 1.1
// Order sizes in M: mostly 5–100, sometimes 200–600.
export const ORDER_MIN = 5
export const ORDER_SMALL_MAX = 100
export const ORDER_BIG_CHANCE = 0.06
export const ORDER_BIG_MIN = 200
export const ORDER_BIG_MAX = 600
export const REFUND_CHANCE = 0.05
export const REVIEW_CHANCE = 0.7
// Buyers who leave a review get this bonus in coins, like the real business.
export const REVIEW_BONUS = 0.07
// A paid order is confirmed this many game minutes later; its money can be withdrawn this many hours after that.
export const CONFIRM_MIN_MINUTES = 5
export const CONFIRM_MAX_MINUTES = 60
export const WITHDRAW_AFTER_HOURS = 6
export const MAX_ORDERS_KEPT = 600
export const DAYS_KEPT = 365
export const BOT_LOG_LINES = 500
export const COMPETITOR_HISTORY_HOURS = 7 * 24

export const GOAL_EUR = 50
export const START_MINUTE = 8 * 60
export const SPEEDS = [0, 1, 10, 100, 1000, 10000]
// Small sales and per-bot messages are only written to the log at this speed or slower.
export const VERBOSE_MAX_SPEED = 100
export const MAX_EVENTS = 300
export const MAX_COMMANDS = 300
export const MAX_HISTORY_HOURS = 4000

export const PRESETS = [
  { id: "starter", label: "Starter", detail: "1 account", accounts: 1, vps: "S" },
  { id: "small", label: "Small farm", detail: "5 accounts", accounts: 5, vps: "L" },
  { id: "big", label: "Big farm", detail: "15 accounts", accounts: 15, vps: "XL" },
]
