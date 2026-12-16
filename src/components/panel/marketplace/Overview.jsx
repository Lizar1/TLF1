import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogClose, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import { Table, Td, Th } from "@/components/panel/DataTable"
import PanelDialogContent from "@/components/panel/PanelDialog"
import { CardDivider, PanelCard, StatBlock } from "@/components/panel/PanelCard"
import StatusPill from "@/components/panel/StatusPill"
import { ORDER_MIN, PRICE_MAX, PRICE_MIN, WITHDRAW_AFTER_HOURS } from "@/lib/simulator/constants"
import { clockLabel } from "@/lib/simulator/engine"
import { panelCoins, panelEur, panelInt } from "@/lib/simulator/format"
import { cn } from "@/lib/utils"
import { daySummary, inputClass, parseNumber, perMillion } from "./shared"

function Field({ label, children, suffix }) {
  return (
    <label className="flex items-center gap-2 text-[14px] text-p-muted">
      <span className="whitespace-nowrap">{label}</span>
      {children}
      {suffix && <span>{suffix}</span>}
    </label>
  )
}

function Message({ message }) {
  if (!message) return null
  return (
    <p role={message.bad ? "alert" : "status"} className={cn("text-[14px] font-semibold", message.bad ? "text-p-bad" : "text-p-good")}>
      {message.text}
    </p>
  )
}

function Cards({ market, actions }) {
  const [message, setMessage] = useState(null)
  const withdraw = () => {
    const result = actions.withdraw()
    setMessage(result.ok ? { text: `${panelEur(result.amount)} moved to cash.` } : { text: result.error, bad: true })
  }
  const nextRelease = Number.isFinite(market.nextRelease) ? clockLabel(market.nextRelease) : null

  return (
    <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3">
      <PanelCard className="flex flex-col gap-3">
        <StatBlock
          label="Marketplace balance"
          value={panelEur(market.balance)}
          sub={`withdrawable ${panelEur(market.available)}${nextRelease ? ` · next payout ${nextRelease}` : ""}`}
        />
        <div className="flex flex-wrap items-center gap-3">
          <Button variant="panel" size="sm" disabled={market.available <= 0} onClick={withdraw}>
            Withdraw to cash
          </Button>
          <Message message={message} />
        </div>
      </PanelCard>
      <PanelCard>
        <StatBlock
          label="Lot price per 1M coins"
          value={perMillion(market.price)}
          sub={market.listed >= ORDER_MIN ? `on the lot now: ${panelCoins(market.listed)}` : "lot hidden: no free coins to sell yet"}
        />
      </PanelCard>
      <PanelCard>
        <StatBlock
          label="“In stock” across accounts"
          value={panelCoins(market.inStock)}
          sub={`largest free on one account ${panelCoins(market.largestFree)}`}
        />
      </PanelCard>

      <PanelCard>
        <StatBlock label="Today" value={panelEur(market.today.revenue)} sub={daySummary(market.today)} />
        <CardDivider />
        <StatBlock
          size="md"
          label="Yesterday"
          value={market.yesterday ? panelEur(market.yesterday.revenue) : "—"}
          sub={market.yesterday ? daySummary(market.yesterday) : "the first day is not over yet"}
        />
      </PanelCard>
      <PanelCard>
        <StatBlock label="7 days" value={panelEur(market.week.revenue)} sub={daySummary(market.week)} />
      </PanelCard>
      <PanelCard>
        <StatBlock label="30 days" value={panelEur(market.month.revenue)} sub={daySummary(market.month)} />
      </PanelCard>
    </div>
  )
}

function LotPriceCard({ market, actions }) {
  const [text, setText] = useState(market.price.toFixed(2))
  const [message, setMessage] = useState(null)
  const [confirm, setConfirm] = useState(null)
  const auto = market.auto.enabled

  const apply = (price, confirmed) => {
    const result = actions.changePrice(price, confirmed)
    if (result.needsConfirm) {
      setConfirm({ price, change: result.change })
      return
    }
    setConfirm(null)
    setMessage(result.ok ? { text: `New lot price: ${perMillion(price)} per 1M coins.` } : { text: result.error, bad: true })
  }

  const submit = (event) => {
    event.preventDefault()
    const price = parseNumber(text)
    if (!Number.isFinite(price)) {
      setMessage({ text: "Enter a price in euros, for example 1.10.", bad: true })
      return
    }
    apply(price, false)
  }

  return (
    <PanelCard className="flex flex-col gap-3 p-6">
      <h3 className="text-[17px] font-bold">Own lot price</h3>
      <form onSubmit={submit} className="flex flex-wrap items-center gap-3">
        <Input
          aria-label="Lot price in euros per 1M coins"
          inputMode="decimal"
          value={auto ? market.price.toFixed(2) : text}
          disabled={auto}
          onChange={(event) => setText(event.target.value)}
          className={cn(inputClass, "w-32")}
        />
        <span className="text-p-muted">€ per 1M coins</span>
        <Button type="submit" variant="panel" size="lg" className="px-4" disabled={auto}>
          Change price
        </Button>
      </form>
      <p className="text-[14px] text-p-muted">
        {market.lastChange
          ? `Last change: ${perMillion(market.lastChange.to)} at ${clockLabel(market.lastChange.minute)}`
          : "The price has not been changed by hand yet."}
        {auto && " · Auto-price is on and sets the price for you."}
      </p>
      <Message message={message} />
      <p className="text-[14px] text-p-muted">
        Only the price changes. It is applied at most once per game minute. A price outside {perMillion(PRICE_MIN)}–
        {perMillion(PRICE_MAX)} is not accepted, and a change of more than 30% asks for confirmation.
      </p>

      <Dialog open={confirm !== null} onOpenChange={(open) => !open && setConfirm(null)}>
        {confirm && (
          <PanelDialogContent>
            <DialogTitle className="text-[19px] font-bold">Change the price by {Math.round(confirm.change * 100)}%?</DialogTitle>
            <DialogDescription className="text-[14px] text-p-muted">
              From {perMillion(market.price)} to {perMillion(confirm.price)} per 1M coins. A big jump changes your place among the
              sellers at once.
            </DialogDescription>
            <div className="flex justify-end gap-2">
              <DialogClose asChild>
                <Button variant="panel-outline" size="lg" className="px-4">
                  Cancel
                </Button>
              </DialogClose>
              <Button variant="panel" size="lg" className="px-4" onClick={() => apply(confirm.price, true)}>
                Change to {perMillion(confirm.price)}
              </Button>
            </div>
          </PanelDialogContent>
        )}
      </Dialog>
    </PanelCard>
  )
}

function StockLimitCard({ market, actions }) {
  const [text, setText] = useState(String(Math.round(market.stockLimit)))
  const [message, setMessage] = useState(null)
  const save = (event) => {
    event.preventDefault()
    const value = parseNumber(text)
    const result = actions.setStockLimit(value)
    setMessage(result.ok ? { text: value > 0 ? `At most ${panelCoins(value)} on the lot.` : "No limit." } : { text: result.error, bad: true })
  }
  return (
    <PanelCard className="flex flex-col gap-3 p-6">
      <h3 className="text-[17px] font-bold">Stock limit</h3>
      <form onSubmit={save} className="flex flex-wrap items-center gap-3">
        <Field label="Show at most" suffix="million coins on the lot (0 = no limit)">
          <Input
            aria-label="Stock limit in million coins"
            inputMode="numeric"
            value={text}
            onChange={(event) => setText(event.target.value)}
            className={cn(inputClass, "w-28")}
          />
        </Field>
        <Button type="submit" variant="panel" size="lg" className="px-4">
          Save
        </Button>
      </form>
      <Message message={message} />
      <p className="text-[14px] text-p-muted">
        All free coins of your selling accounts are offered on the lot, but never more than this value. Now on the lot:{" "}
        {panelCoins(market.listed)}.
      </p>
    </PanelCard>
  )
}

function autoStatus(market) {
  const { auto, rank, best } = market
  if (!auto.enabled) return { tone: "muted", text: "Auto-price is off." }
  const target = best ? Math.min(auto.max, Math.max(auto.min, best.price - auto.step)) : auto.max
  const parts = []
  parts.push(rank ? `you are #${rank} among online instant sellers` : "your lot is hidden: no free coins")
  parts.push(
    best
      ? `best competitor (${auto.reviews}+ reviews): ${best.name}, ${perMillion(best.price)}, stock ${panelCoins(best.stock)}`
      : "no competitor matches the filters"
  )
  parts.push(`target ${perMillion(target)}`)
  if (auto.lastChange) parts.push(`last change ${clockLabel(auto.lastChange.minute)}`)
  return { tone: rank === 1 ? "good" : "warn", text: `${rank === 1 ? "OK" : "Watching"}: ${parts.join(" · ")}` }
}

function AutoPriceCard({ market, actions }) {
  const auto = market.auto
  const [form, setForm] = useState({
    enabled: auto.enabled,
    min: auto.min.toFixed(2),
    max: auto.max.toFixed(2),
    step: auto.step.toFixed(2),
    stockMin: String(auto.stockMin),
    stockMax: String(auto.stockMax),
    reviews: String(auto.reviews),
    every: String(auto.every),
  })
  const [message, setMessage] = useState(null)
  const set = (key) => (event) => setForm({ ...form, [key]: event.target.value })
  const status = autoStatus(market)

  const save = (event) => {
    event.preventDefault()
    const rules = {
      enabled: form.enabled,
      min: parseNumber(form.min),
      max: parseNumber(form.max),
      step: parseNumber(form.step),
      stockMin: parseNumber(form.stockMin),
      stockMax: parseNumber(form.stockMax),
      reviews: parseNumber(form.reviews),
      every: parseNumber(form.every),
    }
    const result = actions.setAutoPrice(rules)
    setMessage(result.ok ? { text: rules.enabled ? "Auto-price saved and on." : "Auto-price saved and off." } : { text: result.error, bad: true })
  }

  const small = cn(inputClass, "w-24")
  return (
    <PanelCard className="flex flex-col gap-4 p-6" id="auto-price">
      <h3 className="text-[17px] font-bold">Auto-price</h3>
      <p className="text-[15px] leading-relaxed">
        The lot price is set just below the cheapest competitor who is <b>online right now and delivers instantly</b> (offline
        sellers do not count, even with instant delivery), keeping within the limits below. Only sellers whose stock is within
        the given range count (unrealistic stocks are skipped), and only sellers with <b>more reviews than the given number</b>{" "}
        (100 by default). The price changes no more often than the given time (at least 30 minutes) and never leaves the
        minimum and maximum.
      </p>
      <form onSubmit={save} className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <label className="flex items-center gap-2.5 font-semibold">
            <Switch checked={form.enabled} onCheckedChange={(checked) => setForm({ ...form, enabled: checked })} aria-label="Auto-price on" />
            Auto-price on
          </label>
          <Field label="Min price" suffix="€">
            <Input aria-label="Minimum price" inputMode="decimal" value={form.min} onChange={set("min")} className={small} />
          </Field>
          <Field label="Max price" suffix="€">
            <Input aria-label="Maximum price" inputMode="decimal" value={form.max} onChange={set("max")} className={small} />
          </Field>
          <Field label="Step below" suffix="€">
            <Input aria-label="Step below the competitor" inputMode="decimal" value={form.step} onChange={set("step")} className={small} />
          </Field>
        </div>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <Field label="Competitor stock from">
            <Input aria-label="Competitor stock from, million coins" inputMode="numeric" value={form.stockMin} onChange={set("stockMin")} className={small} />
          </Field>
          <Field label="to" suffix="million coins (0 = any)">
            <Input aria-label="Competitor stock to, million coins" inputMode="numeric" value={form.stockMax} onChange={set("stockMax")} className={small} />
          </Field>
          <Field label="Competitor reviews more than">
            <Input aria-label="Competitor reviews more than" inputMode="numeric" value={form.reviews} onChange={set("reviews")} className={small} />
          </Field>
          <Field label="Change no more often than every" suffix="min">
            <Input aria-label="Minutes between changes" inputMode="numeric" value={form.every} onChange={set("every")} className={small} />
          </Field>
          <Button type="submit" variant="panel" size="lg" className="px-4">
            Save
          </Button>
        </div>
      </form>
      <Message message={message} />
      <p className={cn("rounded-xl px-4 py-3 text-[14px]", status.tone === "good" ? "bg-p-good-soft text-p-good" : status.tone === "warn" ? "bg-p-warn-soft text-p-warn" : "bg-p-surface-2 text-p-muted")}>
        {status.text}
      </p>
    </PanelCard>
  )
}

const STATE = {
  selling: { tone: "good", label: "selling" },
  offline: { tone: "muted", label: "offline" },
  off: { tone: "warn", label: "marketplace off" },
}

function AccountsCard({ market, actions }) {
  const rows = market.accounts
  return (
    <PanelCard className="overflow-hidden p-0">
      <h3 className="px-6 pt-5 pb-4 text-[17px] font-bold">Accounts on the marketplace</h3>
      <div className="relative overflow-x-auto">
        <Table className="min-w-[900px]">
          <thead>
            <tr>
              <Th>Account</Th>
              <Th align="right">Free (coins)</Th>
              <Th align="right">Balance (coins)</Th>
              <Th align="right">Threshold (coins)</Th>
              <Th align="right">On auction</Th>
              <Th>State</Th>
              <Th>Updated</Th>
              <Th>Sell on marketplace</Th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.slot}>
                <Td className="font-semibold">
                  {row.name} <span className="font-normal text-p-muted">{row.handle}</span>
                </Td>
                <Td align="right" mono className={cn(row.free > 0 && "text-p-good")}>
                  {panelCoins(row.free, { unit: false })}
                </Td>
                <Td align="right" mono>
                  {panelCoins(row.balance, { unit: false })}
                </Td>
                <Td align="right" mono>
                  {panelCoins(row.threshold, { unit: false })}
                </Td>
                <Td align="right" mono>
                  {panelInt(row.onAuction)}
                </Td>
                <Td>
                  <StatusPill tone={STATE[row.status].tone}>{STATE[row.status].label}</StatusPill>
                </Td>
                <Td mono className="text-[13px] text-p-muted">
                  {clockLabel(row.updated)}
                </Td>
                <Td>
                  <Switch
                    checked={row.marketOn}
                    onCheckedChange={(checked) => actions.setAccountMarket(row.slot, checked)}
                    aria-label={`Sell coins of ${row.name} on the marketplace`}
                  />
                </Td>
              </tr>
            ))}
            {market.bank > 0 && (
              <tr>
                <Td className="font-semibold">
                  bank <span className="font-normal text-p-muted">no threshold</span>
                </Td>
                <Td align="right" mono className="text-p-good">
                  {panelCoins(market.bank, { unit: false })}
                </Td>
                <Td align="right" mono>
                  {panelCoins(market.bank, { unit: false })}
                </Td>
                <Td align="right" mono>
                  0
                </Td>
                <Td align="right" mono>
                  0
                </Td>
                <Td>
                  <StatusPill tone="good">selling</StatusPill>
                </Td>
                <Td />
                <Td />
              </tr>
            )}
            {rows.length === 0 && market.bank <= 0 && (
              <tr>
                <Td colSpan={8} className="text-center text-p-muted">
                  No accounts yet. Rent one on the Accounts tab; its coins above the threshold appear here.
                </Td>
              </tr>
            )}
          </tbody>
        </Table>
      </div>
      <p className="px-6 py-4 text-[14px] text-p-muted">
        {market.smallOrderBy
          ? `A small order will be served by: ${market.smallOrderBy} (the one with the least free coins that can cover it).`
          : `No account has ${panelCoins(ORDER_MIN)} free yet, so the lot is hidden.`}{" "}
        Money from an order can be withdrawn {WITHDRAW_AFTER_HOURS} game hours after the buyer confirms it.
      </p>
    </PanelCard>
  )
}

// Marketplace › Overview: balances, the lot, auto-price and which accounts sell.
export default function Overview({ market, actions }) {
  return (
    <div className="flex flex-col gap-5">
      <Cards market={market} actions={actions} />
      <LotPriceCard key={market.auto.enabled ? "auto" : "manual"} market={market} actions={actions} />
      <StockLimitCard market={market} actions={actions} />
      <AutoPriceCard market={market} actions={actions} />
      <AccountsCard market={market} actions={actions} />
    </div>
  )
}
