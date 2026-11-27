import { useState } from "react"
import { Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import { AccountCell, Table, Td, Th } from "@/components/panel/DataTable"
import EmptyState from "@/components/panel/EmptyState"
import LineChart from "@/components/panel/LineChart"
import { PanelCard } from "@/components/panel/PanelCard"
import Segmented from "@/components/panel/Segmented"
import { AUCTION_TAX, COINS_PER_UNIT, ITEMS } from "@/lib/simulator/constants"
import { TRADING_PERIODS, dayOf, timeOfDay } from "@/lib/simulator/engine"
import { panelCoins, panelCoinsAxis, panelInt, panelPercent } from "@/lib/simulator/format"
import { cn } from "@/lib/utils"

const PERIOD_OPTIONS = Object.entries(TRADING_PERIODS).map(([value, period]) => ({ value, label: period.label }))
const ITEM_OPTIONS = ITEMS.map((item) => ({ value: item.id, label: item.name }))
const TAX = `${AUCTION_TAX * 100}%`

// About six evenly spaced labels along the bottom of a chart.
function ticksFor(labels, count = 6) {
  if (labels.length < 2) return []
  const step = Math.max(1, Math.round((labels.length - 1) / (count - 1)))
  const ticks = []
  for (let index = 0; index < labels.length; index += step) ticks.push({ index, label: labels[index] })
  const last = labels.length - 1
  if (ticks[ticks.length - 1].index !== last) {
    if (last - ticks[ticks.length - 1].index < step / 2) ticks.pop()
    ticks.push({ index: last, label: labels[last] })
  }
  return ticks
}

function ChartCard({ title, children, note }) {
  return (
    <PanelCard className="flex flex-col gap-3">
      <p className="text-[14px] text-p-muted">{title}</p>
      {children}
      {note && <p className="text-[14px] leading-relaxed text-p-fg/85">{note}</p>}
    </PanelCard>
  )
}

function PeriodChart({ points, field, label }) {
  return (
    <LineChart
      series={[{ label, values: points.map((point) => point[field]), color: "var(--p-c1)" }]}
      height={220}
      yFormat={panelCoinsAxis}
      xTicks={ticksFor(points.map((point) => point.label))}
      dashLast
      ariaLabel={label}
      emptyText="The first point appears when the first period ends."
    />
  )
}

function CountsTable({ title, rows, firstColumn, renderName, emptyText }) {
  return (
    <PanelCard className="overflow-hidden p-0">
      <h2 className="px-5 pt-5 pb-4 text-[17px] font-bold">{title}</h2>
      <div className="relative overflow-x-auto">
        <Table className="min-w-[760px]">
          <thead>
            <tr>
              <Th>{firstColumn}</Th>
              <Th align="right">Sold, pcs</Th>
              <Th align="right">Revenue (coins)</Th>
              <Th align="right">Bought by orders, pcs</Th>
              <Th align="right">Spent (coins)</Th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id ?? row.name}>
                <Td>{renderName(row)}</Td>
                <Td align="right" mono>
                  {panelInt(row.sold)}
                </Td>
                <Td align="right" mono>
                  {panelCoins(row.revenue, { unit: false })}
                </Td>
                <Td align="right" mono>
                  {panelInt(row.bought)}
                </Td>
                <Td align="right" mono>
                  {panelCoins(row.spent, { unit: false })}
                </Td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <Td colSpan={5} className="text-center text-p-muted">
                  {emptyText}
                </Td>
              </tr>
            )}
          </tbody>
        </Table>
      </div>
    </PanelCard>
  )
}

// After-tax margin: what a lot brings in minus what the order cost, as a share of the order cost.
function marginOf(price) {
  const cost = price.buy * (1 + AUCTION_TAX)
  return ((price.sell * (1 - AUCTION_TAX) - cost) / cost) * 100
}

function PriceChart({ prices }) {
  const [itemId, setItemId] = useState(ITEMS[0].id)
  const item = ITEMS.find((entry) => entry.id === itemId)
  const last = prices[prices.length - 1]?.[itemId]
  const labels = prices.map((sample) => sample.label)
  // Zoom the axis to the prices, like the real panel, so the gap between lot and order is visible.
  const values = prices.flatMap((sample) => [sample[itemId].sell, sample[itemId].buy])
  const low = values.length ? Math.min(...values) : 0
  const high = values.length ? Math.max(...values) : 1
  const pad = Math.max((high - low) * 0.15, high * 0.02)

  return (
    <PanelCard className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-[14px] text-p-muted">Auction price and buy orders: {item.name}, coins (one sample per 10 minutes)</p>
        <Segmented value={itemId} onChange={setItemId} options={ITEM_OPTIONS} label="Item" size="sm" />
      </div>
      {last && (
        <p className="text-[14px] text-p-muted">
          Last sample: lot <b className="text-p-fg">{panelCoins(last.sell)}</b> (you get{" "}
          {panelCoins(last.sell * (1 - AUCTION_TAX))}) · order <b className="text-p-fg">{panelCoins(last.buy)}</b> (with
          tax {panelCoins(last.buy * (1 + AUCTION_TAX))}) · margin after taxes{" "}
          <b className={cn(marginOf(last) >= 0 ? "text-p-good" : "text-p-bad")}>{panelPercent(marginOf(last))}</b>
        </p>
      )}
      <div className="flex flex-wrap gap-x-5 gap-y-1 text-[13px] text-p-muted">
        <span className="inline-flex items-center gap-2">
          <span className="h-0.5 w-5 rounded-full bg-p-c1" />
          Sell: best lot on the auction
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="h-0.5 w-5 rounded-full bg-p-c2" />
          Buy: best buy order
        </span>
      </div>
      <LineChart
        series={[
          { label: "Best lot", values: prices.map((sample) => sample[itemId].sell), color: "var(--p-c1)" },
          { label: "Best buy order", values: prices.map((sample) => sample[itemId].buy), color: "var(--p-c2)" },
        ]}
        height={220}
        yFormat={(value) => panelCoins(value, { unit: false })}
        min={Math.max(0, low - pad)}
        max={high + pad}
        xTicks={ticksFor(labels)}
        dots={false}
        lastDot
        gridLines={3}
        ariaLabel={`Price of ${item.name}: best lot and best buy order`}
        emptyText="The first price sample appears in a few game minutes."
      />
      <p className="text-[13px] text-p-muted">
        Lot is the price on the auction page; the {TAX} tax is taken from the seller. A buy order costs {TAX} on top.
      </p>
    </PanelCard>
  )
}

// One row per item: switch it on or off for every bot and cap the budget per bot. New accounts follow too.
function ItemRules({ view, actions }) {
  const [drafts, setDrafts] = useState({})
  const [message, setMessage] = useState("")
  const bots = view.accounts.length

  const draftOf = (id) => {
    if (drafts[id] !== undefined) return drafts[id]
    const cap = view.itemRules[id].maxBudget
    return cap === null ? "" : String(Math.round(cap * COINS_PER_UNIT))
  }

  const applyBudget = (item) => {
    const text = draftOf(item.id).replace(/[\s,]/g, "")
    const result = actions.setItemForAll(item.id, { maxBudget: text === "" ? null : Number(text) / COINS_PER_UNIT })
    if (result.ok) {
      setDrafts({ ...drafts, [item.id]: undefined })
      setMessage(text === "" ? `${item.name}: no budget limit.` : `${item.name}: budget limited to ${panelCoins(Number(text) / COINS_PER_UNIT)} per bot.`)
    } else {
      setMessage(result.error)
    }
  }

  return (
    <PanelCard className="overflow-hidden p-0">
      <div className="flex flex-wrap items-baseline justify-between gap-2 px-5 pt-5 pb-4">
        <h2 className="text-[17px] font-bold">Items for all bots</h2>
        <p className="text-[13px] text-p-muted">Per-bot settings are on each account page.</p>
      </div>
      <div className="relative overflow-x-auto">
        <Table className="min-w-[880px]">
          <thead>
            <tr>
              <Th>Item</Th>
              <Th align="right">Lot / order now</Th>
              <Th align="right">Margin after tax</Th>
              <Th align="right">Traded by</Th>
              <Th>Trade</Th>
              <Th>Max budget per bot (coins)</Th>
            </tr>
          </thead>
          <tbody>
            {ITEMS.map((item) => {
              const price = view.itemPrices[item.id]
              const rule = view.itemRules[item.id]
              const margin = marginOf(price)
              return (
                <tr key={item.id} className={cn(!rule.enabled && "text-p-muted")}>
                  <Td className="font-semibold">
                    {item.name}
                    <span className="ml-2 text-[13px] font-normal text-p-muted">{item.speed.toLowerCase()} seller</span>
                  </Td>
                  <Td align="right" mono>
                    {panelCoins(price.sell, { unit: false })} / {panelCoins(price.buy, { unit: false })}
                  </Td>
                  <Td align="right" mono className={cn(margin >= 0 ? "text-p-good" : "text-p-bad")}>
                    {panelPercent(margin)}
                  </Td>
                  <Td align="right" mono>
                    {view.itemUse[item.id]} / {bots}
                  </Td>
                  <Td>
                    <Switch
                      checked={rule.enabled}
                      onCheckedChange={(checked) => {
                        actions.setItemForAll(item.id, { enabled: checked })
                        setMessage(`${item.name} is ${checked ? "now traded by every bot" : "no longer traded by any bot"}.`)
                      }}
                      aria-label={`Trade ${item.name} on all bots`}
                    />
                  </Td>
                  <Td>
                    <form
                      className="flex gap-2"
                      onSubmit={(event) => {
                        event.preventDefault()
                        applyBudget(item)
                      }}
                    >
                      <Input
                        inputMode="numeric"
                        value={draftOf(item.id)}
                        placeholder="no limit"
                        onChange={(event) => setDrafts({ ...drafts, [item.id]: event.target.value })}
                        aria-label={`Max budget per bot for ${item.name}, coins`}
                        className="h-9 w-32 rounded-[10px] border-p-line bg-p-surface px-3 text-right font-panel-mono text-[14px] md:text-[14px]"
                      />
                      <Button type="submit" variant="panel-outline" size="sm" className="h-9">
                        Apply
                      </Button>
                    </form>
                  </Td>
                </tr>
              )
            })}
          </tbody>
        </Table>
      </div>
      <p className="border-t border-p-line px-5 py-4 text-[13px] text-p-muted">
        {message || "Switching an item off stops buying and selling it on every bot. A budget limit lowers each bot's budget for that item; leave it empty for no limit."}
      </p>
    </PanelCard>
  )
}

// The "Trading" tab: profit and sales per period, tables by account and by item, item prices and item rules.
export default function TradingTab({ view, actions, onRent }) {
  const [period, setPeriod] = useState("day")
  const data = view.trading[period]
  const label = TRADING_PERIODS[period].label
  const bucket = TRADING_PERIODS[period].bucketHours
  const by = bucket === 1 ? "by hour" : bucket === 24 ? "by day" : `by ${bucket} hours`
  const prices = data.prices.map((sample) => ({
    ...sample,
    label: period === "day" ? timeOfDay(sample.minute) : `Day ${dayOf(sample.minute)}`,
  }))
  const noSales = view.totals.salesM === 0

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[22px] font-bold tracking-tight">Trading</h1>
        <Segmented value={period} onChange={setPeriod} options={PERIOD_OPTIONS} label="Period" />
      </div>

      {noSales ? (
        <EmptyState
          title="No sales yet"
          action={
            view.accounts.length === 0 && (
              <Button variant="panel" size="lg" onClick={onRent} className="px-4">
                <Plus aria-hidden="true" />
                Rent account
              </Button>
            )
          }
        >
          {view.accounts.length === 0
            ? "Rent an account and let it trade. Profit, sales and the tables by account and item appear here."
            : "Your bots are getting ready. The first sale usually comes within a few game minutes."}
        </EmptyState>
      ) : (
        <>
          <ChartCard
            title={`Profit of all accounts, coins (${by}) · for the period ${panelCoins(data.profitTotal)} · dashed: period not finished`}
            note={`Profit is what the bots earn by reselling: the lot price minus the ${TAX} tax, minus what the item cost with the ${TAX} tax on the buy order. Coins sent to the bank and sold on the marketplace are not counted again.`}
          >
            <PeriodChart points={data.points} field="profit" label="Profit of all accounts" />
          </ChartCard>
          <ChartCard
            title={`Sales of all accounts, coins (${by}) · for the period ${panelCoins(data.salesTotal)} · dashed: period not finished`}
          >
            <PeriodChart points={data.points} field="sales" label="Sales of all accounts" />
          </ChartCard>

          <CountsTable
            title="By account"
            firstColumn="Account"
            rows={data.bots}
            emptyText={`No trades in the last ${label}.`}
            renderName={(row) =>
              row.rented ? (
                <AccountCell name={row.name} subtitle={row.handle} to={`/app/accounts/${row.name}`} />
              ) : (
                <AccountCell name={row.name} subtitle={`${row.handle} · returned`} />
              )
            }
          />
          <CountsTable
            title="By item"
            firstColumn="Item"
            rows={data.items}
            emptyText="No items."
            renderName={(row) => <span className="font-semibold">{row.name}</span>}
          />
        </>
      )}

      <PriceChart prices={prices} />
      <ItemRules view={view} actions={actions} />
    </div>
  )
}
