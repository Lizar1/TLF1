// Every number the business simulator uses lives here, so the model can be tuned in one place.
// All prices are made up for the demo. The engine counts coins in units of 1 000 coins;
// the panel always shows them as coins (see COINS_PER_UNIT).

export const VPS_SIZES = [
  { id: "S", ramGb: 4, cores: 1, diskGb: 10, costPerMonth: 5 },
  { id: "M", ramGb: 8, cores: 2, diskGb: 20, costPerMonth: 10 },
  { id: "L", ramGb: 16, cores: 4, diskGb: 32, costPerMonth: 20 },
  { id: "XL", ramGb: 32, cores: 8, diskGb: 64, costPerMonth: 40 },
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
// Neutral item names, so nothing points at a real game. Prices are in units of 1 000 coins.
// defaultSlots and defaultBudget are a typical bot's settings for the item.
export const ITEMS = [
  { id: "crystal", name: "Crystal", buy: 1.0, sell: 1.2, tradesPerHour: 15, speed: "Fast", defaultSlots: 16, defaultBudget: 70 },
  { id: "gem", name: "Gem", buy: 1.5, sell: 2.0, tradesPerHour: 6, speed: "Medium", defaultSlots: 12, defaultBudget: 80 },
  { id: "ore", name: "Ore", buy: 4.0, sell: 4.7, tradesPerHour: 3, speed: "Medium", defaultSlots: 10, defaultBudget: 170 },
  { id: "relic", name: "Relic", buy: 16.1, sell: 17.1, tradesPerHour: 1.5, speed: "Slow", defaultSlots: 6, defaultBudget: 400 },
]

export const COINS_PER_UNIT = 1000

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
// Coins a bot keeps for itself; anything above this is free to sell on the marketplace.
export const FREE_THRESHOLD = 5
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
// The price is per month and paid per minute of use, like the server.
export const PROXY_COUNTRIES = ["DE", "NL", "FR", "PL", "SE", "FI", "CZ", "AT", "DK", "BE", "ES", "IT"]
export const PROXY_QUALITIES = {
  good: { label: "good", ban: 0.7, down: 0.5, costPerMonth: 2 },
  average: { label: "average", ban: 1, down: 1, costPerMonth: 1.5 },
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

// Bots send their coins to the bank account every few hours.
export const TRANSFER_EVERY_HOURS = 3

// Marketplace where the bank sells coins for euros. Prices are euros per 1M coins.
export const PRICE_MIN = 0.005
export const PRICE_MAX = 0.02
export const PRICE_STEP = 0.0005
export const DEFAULT_PRICE = 0.01
export const COMPETITOR_BASE = 0.01
export const COMPETITOR_MIN = 0.0075
export const COMPETITOR_MAX = 0.0125
export const COMPETITOR_PULL = 0.25
export const COMPETITOR_NOISE = 0.0006
export const AUTO_PRICE_UNDERCUT = 0.0002
export const AUTO_PRICE_FLOOR = 0.008
export const AUTO_PRICE_CEILING = 0.015
// Auto-price looks at the competitors at most this often.
export const AUTO_PRICE_EVERY_MINUTES = 30
// A manual price change bigger than this share asks for confirmation.
export const PRICE_CONFIRM_CHANGE = 0.3
// Other sellers on the marketplace. Only sellers that are online, deliver at once and have at least
// COMPETITOR_MIN_REVIEWS reviews count as the competitor. offset is how far their usual price sits from the base.
export const SELLERS = [
  { name: "Seller A", offset: 0, reviews: 840, instant: true },
  { name: "Seller B", offset: 0.0004, reviews: 2300, instant: true },
  { name: "Seller C", offset: -0.0006, reviews: 60, instant: true },
  { name: "Seller D", offset: 0.0009, reviews: 410, instant: false },
  { name: "Seller E", offset: -0.0002, reviews: 150, instant: true },
]
export const COMPETITOR_MIN_REVIEWS = 100
export const SELLER_ONLINE_CHANCE = 0.8
export const MAX_ORDERS_KEPT = 120
export const DAYS_KEPT = 30
// Coins buyers want per hour when my price equals the competitor's and 15k players are online.
export const BASE_DEMAND_PER_HOUR = 60
// How strongly buyers react to price: demand scales with (competitor / my price) ^ this.
export const DEMAND_ELASTICITY = 4
export const DEMAND_FACTOR_MIN = 0.05
export const DEMAND_FACTOR_MAX = 3
export const ORDER_MIN = 10
export const ORDER_MAX = 60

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
