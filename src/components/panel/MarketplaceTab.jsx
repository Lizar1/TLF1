import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import { Table, Td, Th } from "@/components/panel/DataTable"
import EmptyState from "@/components/panel/EmptyState"
import { CardDivider, PanelCard, StatBlock } from "@/components/panel/PanelCard"
import Segmented from "@/components/panel/Segmented"
import StatusPill from "@/components/panel/StatusPill"
import {
  AUTO_PRICE_EVERY_MINUTES,
  COMPETITOR_MIN_REVIEWS,
  ORDER_MIN,
  PRICE_CONFIRM_CHANGE,
  PRICE_MAX,
  PRICE_MIN,
  TRANSFER_EVERY_HOURS,
} from "@/lib/simulator/constants"
import { clockLabel, timeOfDay } from "@/lib/simulator/engine"
import { panelCoins, panelEur, panelInt } from "@/lib/simulator/format"
import { cn } from "@/lib/utils"

const SECTIONS = [
  { value: "overview", label: "Overview" },
  { value: "competitors", label: "Competitors" },
  { value: "sales", label: "Sales" },
]

// Prices are kept per 1 000 coins and shown per 1M coins, like the real panel's "price per 1M".
const PER_MILLION = 1000
const perMillion = (price) => panelEur(price * PER_MILLION)
const inputClass = "h-10 rounded-[10px] border-p-line bg-p-surface px-3.5 font-panel-mono text-[15px] md:text-[15px]"

function parseEuros(text) {
  const value = Number(String(text).replace(",", ".").replace(/[€\s]/g, ""))
  return Number.isFinite(value) ? value : NaN
}

function demandLine(factor) {
  if (factor >= 1.3) return { text: "you are cheaper: lots of orders", tone: "text-p-good" }
  if (factor >= 0.8) return { text: "about the same price: normal orders", tone: "text-p-fg" }
  return { text: "you are more expensive: few orders", tone: "text-p-bad" }
}

function sumDays(view, count) {
  const days = [view.today, ...view.days.slice(-(count - 1)).reverse()]
  return days.reduce(
    (total, day) => ({
      revenue: total.revenue + day.revenue,
      coinsSold: total.coinsSold + day.coinsSold,
      orders: total.orders + day.orders,
    }),
    { revenue: 0, coinsSold: 0, orders: 0 }
  )
}

const ordersText = (data) => `${panelCoins(data.coinsSold)}, ${data.orders} ${data.orders === 1 ? "order" : "orders"}`

function SummaryCards({ view }) {
  const week = sumDays(view, 7)
  const month = sumDays(view, 30)
  return (
    <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3">
      <PanelCard>
        <StatBlock
          label="Cash"
          value={panelEur(view.cash)}
          valueClassName={cn(view.cash < 0 && "text-p-bad")}
          sub={`earned on the marketplace ${panelEur(view.totals.revenue)} · pays rent, the server and proxies`}
        />
      </PanelCard>
      <PanelCard>
        <StatBlock
          label="Lot price per 1M coins"
          value={perMillion(view.price)}
          sub={view.bank >= ORDER_MIN ? `on the lot now ${panelCoins(view.bank)} (the bank)` : "the bank has too few coins, the lot is hidden"}
        />
      </PanelCard>
      <PanelCard>
        <StatBlock
          label="Free on accounts"
          value={panelCoins(view.freeOnAccounts)}
          sub={`largest on one account ${panelCoins(view.largestFree)} · sent to the bank every ${TRANSFER_EVERY_HOURS} h`}
        />
      </PanelCard>
      <PanelCard>
        <StatBlock label="Today" value={panelEur(view.today.revenue)} sub={ordersText(view.today)} />
        <CardDivider />
        <StatBlock
          size="md"
          label="Yesterday"
          value={view.yesterday ? panelEur(view.yesterday.revenue) : "—"}
          sub={view.yesterday ? ordersText(view.yesterday) : "The first day is not over yet"}
        />
      </PanelCard>
      <PanelCard>
        <StatBlock label="7 days" value={panelEur(week.revenue)} sub={ordersText(week)} />
      </PanelCard>
      <PanelCard>
        <StatBlock label="30 days" value={panelEur(month.revenue)} sub={ordersText(month)} />
      </PanelCard>
    </div>
  )
}

function LotPriceCard({ view, settings, actions }) {
  const current = (view.price * PER_MILLION).toFixed(2)
  const [text, setText] = useState(current)
  const [confirming, setConfirming] = useState(false)
  const [message, setMessage] = useState({ text: "", bad: false })
  const value = parseEuros(text) / PER_MILLION
  const unchanged = Math.abs(value - view.price) < 1e-9
  const demand = demandLine(view.demandFactor)

  const submit = (event) => {
    event.preventDefault()
    const result = actions.changePrice(value, confirming)
    if (result.ok) {
      setConfirming(false)
      setMessage({ text: `New lot price: ${perMillion(value)} per 1M coins.`, bad: false })
    } else {
      setConfirming(Boolean(result.needsConfirm))
      setMessage({ text: result.error, bad: !result.needsConfirm })
    }
  }

  return (
    <PanelCard className="flex flex-col gap-3 p-6">
      <h2 className="text-[17px] font-bold">Own lot price</h2>
      <form onSubmit={submit} className="flex flex-wrap items-center gap-3">
        <label htmlFor="lot-price" className="sr-only">
          Lot price in euros per 1M coins
        </label>
        <Input
          id="lot-price"
          inputMode="decimal"
          value={settings.autoPrice ? current : text}
          disabled={settings.autoPrice}
          onChange={(event) => {
            setText(event.target.value)
            setConfirming(false)
            setMessage({ text: "", bad: false })
          }}
          className={cn(inputClass, "w-36")}
        />
        <span className="text-p-muted">€ per 1M coins</span>
        <Button type="submit" variant="panel" size="lg" className="px-4" disabled={settings.autoPrice || unchanged || !(value > 0)}>
          {confirming ? "Confirm change" : "Change price"}
        </Button>
      </form>
      {message.text && (
        <p role={message.bad ? "alert" : "status"} className={cn("text-[14px] font-semibold", message.bad ? "text-p-bad" : confirming ? "text-p-warn" : "text-p-good")}>
          {message.text}
        </p>
      )}
      <p className="text-[14px] text-p-muted">
        {view.priceChange
          ? `Last change: ${perMillion(view.priceChange.from)} → ${perMillion(view.priceChange.to)} at ${clockLabel(view.priceChange.minute)}`
          : "The price has not been changed yet."}
      </p>
      <p className="text-[14px]">
        Competitor: <b>{view.competitorName}</b> at <span className="font-panel-mono font-semibold">{perMillion(view.competitor)}</span>{" "}
        · <span className={cn("font-semibold", demand.tone)}>{demand.text}</span>
      </p>
      <p className="text-[14px] text-p-muted">
        {settings.autoPrice
          ? "Auto-price is on, so it sets the price. Turn it off below to set the price by hand."
          : `Only the price changes. A price outside ${perMillion(PRICE_MIN)}–${perMillion(PRICE_MAX)} is not accepted; a change of more than ${PRICE_CONFIRM_CHANGE * 100}% asks for confirmation.`}
      </p>
    </PanelCard>
  )
}

function AutoPriceCard({ view, settings, actions }) {
  const [enabled, setEnabled] = useState(settings.autoPrice)
  const [min, setMin] = useState((settings.autoMin * PER_MILLION).toFixed(2))
  const [max, setMax] = useState((settings.autoMax * PER_MILLION).toFixed(2))
  const [message, setMessage] = useState({ text: "", bad: false })
  const dirty =
    enabled !== settings.autoPrice ||
    Math.abs(parseEuros(min) / PER_MILLION - settings.autoMin) > 1e-9 ||
    Math.abs(parseEuros(max) / PER_MILLION - settings.autoMax) > 1e-9

  const save = (event) => {
    event.preventDefault()
    const result = actions.setAutoPrice({
      enabled,
      min: parseEuros(min) / PER_MILLION,
      max: parseEuros(max) / PER_MILLION,
    })
    setMessage(result.ok ? { text: enabled ? "Auto-price is on." : "Auto-price is off.", bad: false } : { text: result.error, bad: true })
  }

  return (
    <PanelCard className="flex flex-col gap-3 p-6">
      <h2 className="text-[17px] font-bold">Auto-price</h2>
      <p className="text-[14px] leading-relaxed">
        The lot price is set just below the cheapest competitor who is <b>online and delivers at once</b>, within the
        limits below. Only sellers with <b>at least {COMPETITOR_MIN_REVIEWS} reviews</b> count. It changes at most once every{" "}
        {AUTO_PRICE_EVERY_MINUTES} minutes and never goes below the minimum.
      </p>
      <form onSubmit={save} className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <label className="flex items-center gap-2.5">
          <Switch checked={enabled} onCheckedChange={setEnabled} aria-label="Auto-price on" />
          <span className="font-semibold">Auto-price on</span>
        </label>
        <label className="flex items-center gap-2">
          <span className="text-p-muted">Min price</span>
          <Input inputMode="decimal" value={min} onChange={(event) => setMin(event.target.value)} className={cn(inputClass, "w-24")} />
          <span className="text-p-muted">€</span>
        </label>
        <label className="flex items-center gap-2">
          <span className="text-p-muted">Max price</span>
          <Input inputMode="decimal" value={max} onChange={(event) => setMax(event.target.value)} className={cn(inputClass, "w-24")} />
          <span className="text-p-muted">€</span>
        </label>
        <Button type="submit" variant="panel" size="lg" className="px-4" disabled={!dirty}>
          Save
        </Button>
      </form>
      {message.text && (
        <p role={message.bad ? "alert" : "status"} className={cn("text-[14px] font-semibold", message.bad ? "text-p-bad" : "text-p-good")}>
          {message.text}
        </p>
      )}
      {settings.autoPrice && view.autoNextAt !== null && (
        <p className="text-[14px] text-p-muted">
          Now {perMillion(view.price)} per 1M coins · next check at {timeOfDay(view.autoNextAt)}
        </p>
      )}
    </PanelCard>
  )
}

function Competitors({ view }) {
  const sellers = [...view.sellers].sort((a, b) => a.price - b.price)
  return (
    <div className="flex flex-col gap-4">
      <PanelCard className="overflow-hidden p-0">
        <div className="relative overflow-x-auto">
          <Table className="min-w-[760px]">
            <thead>
              <tr>
                <Th>Seller</Th>
                <Th align="right">Price per 1M</Th>
                <Th>Online</Th>
                <Th>Instant delivery</Th>
                <Th align="right">Reviews</Th>
                <Th>Counts for auto-price</Th>
              </tr>
            </thead>
            <tbody>
              <tr className="bg-p-accent-soft/50">
                <Td className="font-bold">You</Td>
                <Td align="right" mono className="font-bold">
                  {perMillion(view.price)}
                </Td>
                <Td>
                  <StatusPill tone={view.bank >= ORDER_MIN ? "good" : "muted"}>{view.bank >= ORDER_MIN ? "listed" : "hidden"}</StatusPill>
                </Td>
                <Td>yes</Td>
                <Td align="right" mono>
                  —
                </Td>
                <Td className="text-p-muted">—</Td>
              </tr>
              {sellers.map((seller) => (
                <tr key={seller.name} className={cn(!seller.online && "text-p-muted")}>
                  <Td className="font-semibold">
                    {seller.name}
                    {seller.name === view.competitorName && (
                      <StatusPill tone="accent" dot={false} className="ml-2 h-5 px-2 text-[12px]">
                        competitor
                      </StatusPill>
                    )}
                  </Td>
                  <Td align="right" mono>
                    {perMillion(seller.price)}
                  </Td>
                  <Td>
                    <StatusPill tone={seller.online ? "good" : "muted"}>{seller.online ? "online" : "offline"}</StatusPill>
                  </Td>
                  <Td>{seller.instant ? "yes" : "no"}</Td>
                  <Td align="right" mono>
                    {panelInt(seller.reviews)}
                  </Td>
                  <Td>{seller.counted ? "yes" : <span className="text-p-muted">no</span>}</Td>
                </tr>
              ))}
            </tbody>
          </Table>
        </div>
      </PanelCard>
      <p className="text-[13px] text-p-muted">
        Prices change every game hour and sellers come and go. The competitor is the cheapest seller who is online,
        delivers at once and has at least {COMPETITOR_MIN_REVIEWS} reviews. Seller names are made up.
      </p>
    </div>
  )
}

function Sales({ view }) {
  if (view.orders.length === 0) {
    return (
      <EmptyState title="No sales yet">
        Rent an account and let it trade. Its coins go to the bank every {TRANSFER_EVERY_HOURS} game hours, and buyers
        start ordering here once the bank has enough to list a lot.
      </EmptyState>
    )
  }
  return (
    <PanelCard className="overflow-hidden p-0">
      <div className="relative overflow-x-auto">
        <Table className="min-w-[680px]">
          <thead>
            <tr>
              <Th>Order</Th>
              <Th>Time</Th>
              <Th align="right">Coins</Th>
              <Th align="right">Price per 1M</Th>
              <Th align="right">Paid</Th>
            </tr>
          </thead>
          <tbody>
            {view.orders.map((order) => (
              <tr key={order.id}>
                <Td mono className="font-semibold">
                  #{order.id}
                </Td>
                <Td mono className="text-[14px] text-p-muted">
                  {clockLabel(order.minute)}
                </Td>
                <Td align="right" mono>
                  {panelCoins(order.coins, { unit: false })}
                </Td>
                <Td align="right" mono>
                  {perMillion(order.price)}
                </Td>
                <Td align="right" mono className="font-semibold text-p-good">
                  {panelEur(order.euros)}
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
      </div>
      <p className="border-t border-p-line px-5 py-3 text-[13px] text-p-muted">
        Buyers are not named. Newest first, the last {view.orders.length} orders.
      </p>
    </PanelCard>
  )
}

// The "Marketplace" tab: where the bank sells coins for euros. Overview, competitors and the list of sales.
export default function MarketplaceTab({ view, settings, actions }) {
  const [section, setSection] = useState("overview")

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center gap-4">
        <h1 className="text-[22px] font-bold tracking-tight">Marketplace</h1>
        <Segmented value={section} onChange={setSection} options={SECTIONS} label="Marketplace section" />
      </div>
      {section === "overview" && (
        <>
          <SummaryCards view={view} />
          <LotPriceCard view={view} settings={settings} actions={actions} />
          <AutoPriceCard key={`${settings.autoPrice}-${settings.autoMin}-${settings.autoMax}`} view={view} settings={settings} actions={actions} />
        </>
      )}
      {section === "competitors" && <Competitors view={view} />}
      {section === "sales" && <Sales view={view} />}
    </div>
  )
}
