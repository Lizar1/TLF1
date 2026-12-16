import { useState } from "react"
import { useNavigate } from "react-router-dom"
import { Plus, RotateCw } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import BarChart from "@/components/panel/BarChart"
import { AccountCell, Table, Td, Th } from "@/components/panel/DataTable"
import EmptyState, { EmptyNote } from "@/components/panel/EmptyState"
import LineChart from "@/components/panel/LineChart"
import { BOT_STATUS } from "@/components/panel/labels"
import { CardDivider, Coins, PanelCard, StatBlock } from "@/components/panel/PanelCard"
import ProgressBar from "@/components/panel/ProgressBar"
import Segmented from "@/components/panel/Segmented"
import StatusPill from "@/components/panel/StatusPill"
import NextGoal from "@/components/panel/goals/NextGoal"
import {
  LOT_SLOTS,
  NO_PROXY_BAN_MULTIPLIER,
  PROXY_QUALITIES,
  RENT_OPTIONS,
  RENT_WARNING_DAYS,
  SAMPLE_MINUTES,
} from "@/lib/simulator/constants"
import { dayOf, timeOfDay } from "@/lib/simulator/engine"
import { panelAgo, panelCoins, panelDuration, panelEur, panelGb, panelInt, panelRentLeft } from "@/lib/simulator/format"
import { cn } from "@/lib/utils"

const ONLINE_RANGES = [
  { value: 6, label: "6 h" },
  { value: 12, label: "12 h" },
  { value: 24, label: "24 h" },
  { value: 168, label: "Week" },
]

const SAMPLES_PER_DAY = (24 * 60) / SAMPLE_MINUTES

function BalanceCard({ view }) {
  return (
    <PanelCard>
      <StatBlock label="Balance of all accounts" value={panelCoins(view.coinsOnBots)} />
      <CardDivider />
      <StatBlock size="md" label="Total (with the bank, orders and goods at cost)" value={panelCoins(view.totalCoins)} />
    </PanelCard>
  )
}

function SalesCard({ view }) {
  return (
    <PanelCard>
      <StatBlock label="Sales 24 h" value={panelCoins(view.rolling.salesM)} />
      <CardDivider />
      <StatBlock size="md" label="Today" value={panelCoins(view.today.salesM)} />
      <CardDivider />
      <StatBlock
        size="md"
        label="Profit today / yesterday"
        value={
          <>
            <Coins value={view.today.coinsEarned} unit={false} /> /{" "}
            {view.yesterday ? <Coins value={view.yesterday.coinsEarned} unit={false} /> : "—"}
            <span className="font-panel text-[13px] font-normal text-p-muted"> coins</span>
          </>
        }
      />
    </PanelCard>
  )
}

function MarketplaceCard({ view }) {
  const day = (data) => `${panelCoins(data.coinsSold)}, ${data.orders} ${data.orders === 1 ? "order" : "orders"}`
  return (
    <PanelCard>
      <StatBlock label="Marketplace today" value={panelEur(view.today.revenue)} sub={day(view.today)} />
      <CardDivider />
      <StatBlock
        size="md"
        label="Yesterday"
        value={view.yesterday ? panelEur(view.yesterday.revenue) : "—"}
        sub={view.yesterday ? day(view.yesterday) : "The first day is not over yet"}
      />
    </PanelCard>
  )
}

function InGameCard({ view }) {
  const extra = view.waitingForRam > 0 ? ` · ${view.waitingForRam} without RAM` : ""
  return (
    <PanelCard>
      <StatBlock
        label="In game"
        value={`${view.activeBots} / ${view.accounts.length}`}
        sub={`enabled ${view.enabledBots}${extra}`}
      />
      <CardDivider />
      <StatBlock size="md" label="Errors" value={view.errorBots} valueClassName={cn(view.errorBots > 0 && "text-p-bad")} />
    </PanelCard>
  )
}

function OnlineCard({ view }) {
  const [hours, setHours] = useState(6)
  const samples = view.samples.slice(-Math.round((hours * 60) / SAMPLE_MINUTES))
  const values = samples.map((sample) => sample.online)
  const first = samples[0]
  const startLabel = first ? (hours > 24 ? `Day ${dayOf(first.minute)}` : timeOfDay(first.minute)) : ""

  return (
    <PanelCard className="flex flex-col">
      <StatBlock label="Players online" value={panelInt(view.online)} />
      <LineChart
        series={[{ label: "Players online", values, color: "var(--p-c1)" }]}
        height={86}
        yLabels={false}
        dots={false}
        lastDot
        emptyText="The chart fills in as time passes."
        ariaLabel={`Players online over the last ${hours} hours`}
        className="mt-3"
      />
      <div className="mt-1 flex justify-between text-[13px] text-p-muted">
        <span className="font-panel-mono">{startLabel}</span>
        <span>now</span>
      </div>
      <p className="mt-1 text-[13px] text-p-muted">
        {values.length > 0
          ? `min ${panelInt(Math.min(...values))} · max ${panelInt(Math.max(...values))}`
          : "A point every 10 game minutes"}
      </p>
      <Segmented
        value={hours}
        onChange={setHours}
        options={ONLINE_RANGES}
        label="Online chart range"
        size="sm"
        className="mt-3"
      />
    </PanelCard>
  )
}

function RentCard({ view }) {
  const soon = view.accounts
    .filter((account) => account.rentDaysLeft <= RENT_WARNING_DAYS)
    .sort((a, b) => a.rentDaysLeft - b.rentDaysLeft)
  return (
    <PanelCard>
      <StatBlock
        label={`Rent ending ≤ ${RENT_WARNING_DAYS} days`}
        value={soon.length}
        sub={
          soon.length > 0
            ? soon
                .slice(0, 4)
                .map((account) => `${account.name} in ${panelRentLeft(account.rentDaysLeft)}`)
                .join(" · ")
            : null
        }
      />
    </PanelCard>
  )
}

function ServerCard({ view, onUpgrade }) {
  const { vps } = view
  const gauges = [
    {
      label: "Processor",
      value: `${Math.round(view.cpu)}%`,
      share: view.cpu,
      sub: `load ${view.cpuLoad.toFixed(2)} on ${vps.cores} ${vps.cores === 1 ? "core" : "cores"}`,
    },
    { label: "Memory", value: panelGb(view.ramUsed), share: (view.ramUsed / vps.ramGb) * 100, sub: `of ${vps.ramGb} GB` },
    { label: "Disk", value: panelGb(view.diskUsed), share: (view.diskUsed / vps.diskGb) * 100, sub: `of ${vps.diskGb} GB` },
  ]

  return (
    <PanelCard className="sm:col-span-2 md:col-span-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[13px] text-p-muted">
          Server · up {panelDuration(view.uptimeMinutes)} · plan {vps.id}, {view.ramSlotsUsed} of {view.capacity} bot
          slots used
        </p>
        <Button variant="panel-outline" size="sm" onClick={onUpgrade}>
          Upgrade server
        </Button>
      </div>
      <div className="mt-3 grid gap-5 sm:grid-cols-3">
        {gauges.map((gauge) => (
          <div key={gauge.label} className="flex flex-col gap-1.5">
            <p className="text-[15px]">{gauge.label}</p>
            <p className="font-panel-mono text-[22px] leading-tight font-bold tabular-nums">{gauge.value}</p>
            <ProgressBar value={gauge.share} label={`${gauge.label} used`} />
            <p className="text-[13px] text-p-muted">{gauge.sub}</p>
          </div>
        ))}
      </div>
    </PanelCard>
  )
}

function LoadChartsCard({ view }) {
  const day = view.samples.slice(-SAMPLES_PER_DAY)
  if (day.length < 2) {
    return (
      <PanelCard className="col-span-full">
        <p className="text-[15px]">Server CPU and memory, % (24 h, by 10 minutes)</p>
        <EmptyNote height={96}>
          {view.accounts.length === 0
            ? "Nothing runs on the server yet. Rent an account and its bot will start here."
            : "The charts fill in as time passes."}
        </EmptyNote>
      </PanelCard>
    )
  }
  return (
    <PanelCard className="col-span-full grid gap-6 md:grid-cols-2">
      <div className="flex min-w-0 flex-col gap-3">
        <p className="text-[15px]">Server CPU, % (24 h, by 10 minutes)</p>
        <BarChart values={day.map((sample) => sample.cpu)} ariaLabel="Server CPU over the last 24 hours" />
      </div>
      <div className="flex min-w-0 flex-col gap-3">
        <p className="text-[15px]">Server memory, % (24 h)</p>
        <BarChart values={day.map((sample) => sample.ram)} ariaLabel="Server memory over the last 24 hours" />
      </div>
    </PanelCard>
  )
}

function StatusCell({ account, onUpgrade }) {
  const status = BOT_STATUS[account.status] ?? BOT_STATUS.idle
  let detail
  if (account.status === "noram") {
    detail = (
      <button type="button" onClick={onUpgrade} className="text-[13px] font-semibold text-p-accent hover:underline">
        Upgrade server
      </button>
    )
  } else if (account.status === "trading") {
    // Seconds since the bot last sold something, in simulated time.
    const seconds = account.idleMinutes > 0 ? account.idleMinutes * 60 : 3 + ((account.slot * 17) % 50)
    detail = (
      <span className="text-[13px] text-p-muted">
        {panelAgo(seconds)}
        {!account.proxy && <span className="text-p-warn"> · no proxy</span>}
      </span>
    )
  } else if (account.status !== "off") {
    detail = <span className="text-[13px] text-p-muted">{account.note}</span>
  }
  return (
    <div className="flex flex-col items-start gap-1">
      <StatusPill tone={status.tone}>{status.label}</StatusPill>
      {detail}
    </div>
  )
}

// First screen of a new game: no accounts yet, so explain the three steps and offer the first rental.
function FirstSteps({ cash, rentFactor, onRent }) {
  const cheapestRent = RENT_OPTIONS[0]
  const cheapestProxy = Math.min(...Object.values(PROXY_QUALITIES).map((plan) => plan.costPerMonth))
  const steps = [
    `Rent an account: from ${panelEur(cheapestRent.price * rentFactor)} for ${cheapestRent.days} days. Its bot starts trading on the server.`,
    `Buy a proxy: from ${panelEur(cheapestProxy)} a month. Without one the bot is banned ${NO_PROXY_BAN_MULTIPLIER} times more often.`,
    "Let the bot earn coins, then sell them for euros on the Marketplace tab and grow from there.",
  ]
  return (
    <EmptyState
      title="No accounts yet — rent your first account to start trading"
      action={
        <Button variant="panel" size="lg" onClick={onRent} className="px-4" data-tour="rent">
          <Plus aria-hidden="true" />
          Rent account
        </Button>
      }
    >
      <p>You start with {panelEur(cash)} of cash and the smallest server, with nothing running on it.</p>
      <ol className="mx-auto mt-4 flex max-w-lg flex-col gap-2 text-left">
        {steps.map((step, index) => (
          <li key={step} className="flex gap-3">
            <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-p-accent-soft font-panel-mono text-[13px] font-bold text-p-accent">
              {index + 1}
            </span>
            <span>{step}</span>
          </li>
        ))}
      </ol>
    </EmptyState>
  )
}

// Hint above the table while some accounts trade without a proxy.
function ProxyHint({ view, onBuyProxy }) {
  const without = view.accounts.filter((account) => !account.proxy && account.status !== "banned")
  if (without.length === 0) return null
  const names = without.slice(0, 3).map((account) => account.name).join(", ")
  const freeProxy = view.proxies.some((proxy) => proxy.bot === null)
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-[14px] bg-p-warn-soft px-4 py-3 text-[14px] text-p-warn">
      <span className="min-w-0 flex-1">
        <span className="font-semibold">
          {without.length === 1 ? `${names} has no proxy` : `${without.length} accounts have no proxy (${names}${without.length > 3 ? "…" : ""})`}
        </span>{" "}
        and {without.length === 1 ? "is" : "are"} banned {NO_PROXY_BAN_MULTIPLIER} times more often.
        {freeProxy && " A free proxy is waiting on the Proxies tab."}
      </span>
      <Button variant="panel" size="sm" onClick={onBuyProxy}>
        <Plus aria-hidden="true" />
        Buy proxy
      </Button>
    </div>
  )
}

function AccountsTable({ view, onRent, onExtend, onUpgrade, onSetEnabled, onRestart }) {
  const navigate = useNavigate()
  const [filter, setFilter] = useState("")
  const query = filter.trim().toLowerCase()
  const rows = query
    ? view.accounts.filter((account) => `${account.name} ${account.handle}`.toLowerCase().includes(query))
    : view.accounts

  return (
    <section className="flex flex-col gap-3" aria-label="Accounts">
      <div className="flex flex-wrap items-center gap-3">
        <Input
          value={filter}
          onChange={(event) => setFilter(event.target.value)}
          placeholder="filter: account, name"
          aria-label="Filter accounts"
          className="h-10 w-full max-w-72 rounded-[10px] border-p-line bg-p-surface px-3.5 text-[15px] md:text-[15px]"
        />
        <Button variant="panel" size="lg" onClick={onRent} className="ml-auto px-4" data-tour="rent">
          <Plus aria-hidden="true" />
          Rent account
        </Button>
      </div>

      <PanelCard className="overflow-hidden p-0">
        <div className="relative overflow-x-auto">
          <Table className="min-w-[1080px]">
            <thead>
              <tr>
                <Th>Account</Th>
                <Th>Status</Th>
                <Th align="right">Balance (coins)</Th>
                <Th align="right">Total balance (coins)</Th>
                <Th align="right">Profit today / yesterday (coins)</Th>
                <Th align="right">Lots</Th>
                <Th align="right">Rent</Th>
                <Th>
                  <span className="sr-only">Actions</span>
                </Th>
              </tr>
            </thead>
            <tbody>
              {rows.map((account) => {
                const banned = account.status === "banned"
                return (
                  <tr
                    key={account.slot}
                    onClick={(event) => {
                      // The whole row opens the account page, except clicks on its buttons and links.
                      if (!event.target.closest("button, a")) navigate(`/app/accounts/${account.name}`)
                    }}
                    className={cn("cursor-pointer transition-colors hover:bg-p-surface-2/50", account.disabled && "text-p-muted")}
                  >
                    <Td>
                      <AccountCell name={account.name} subtitle={account.handle} to={`/app/accounts/${account.name}`} />
                    </Td>
                    <Td>
                      <StatusCell account={account} onUpgrade={onUpgrade} />
                    </Td>
                    <Td align="right" mono>
                      {panelCoins(account.coins, { unit: false })}
                    </Td>
                    <Td align="right" mono>
                      {panelCoins(account.totalBalance, { unit: false })}
                    </Td>
                    <Td align="right" mono>
                      <Coins value={account.earnedToday} unit={false} /> / <Coins value={account.earnedYesterday} unit={false} />
                    </Td>
                    <Td align="right" mono>
                      {account.lots} / {LOT_SLOTS}
                    </Td>
                    <Td align="right" mono className={cn(account.rentDaysLeft <= RENT_WARNING_DAYS && "text-p-warn")}>
                      {panelRentLeft(account.rentDaysLeft)}
                    </Td>
                    <Td>
                      <div className="flex justify-end gap-2">
                        <Button
                          variant="panel-outline"
                          size="sm"
                          className="w-[4.75rem]"
                          onClick={() => onSetEnabled(account.slot, account.disabled)}
                        >
                          {account.disabled ? "Enable" : "Disable"}
                        </Button>
                        <Button
                          variant="panel-outline"
                          size="icon-sm"
                          disabled={banned || account.disabled}
                          onClick={() => onRestart(account.slot)}
                          aria-label={`Restart ${account.name}`}
                          title="Restart"
                        >
                          <RotateCw aria-hidden="true" />
                        </Button>
                        <Button variant="panel-outline" size="sm" onClick={() => onExtend(account.slot)}>
                          Extend rent
                        </Button>
                      </div>
                    </Td>
                  </tr>
                )
              })}
              {rows.length === 0 && (
                <tr>
                  <Td colSpan={8} className="text-center text-p-muted">
                    {view.accounts.length === 0 ? "No rented accounts. Rent one to start trading." : "No accounts match the filter."}
                  </Td>
                </tr>
              )}
            </tbody>
          </Table>
        </div>
      </PanelCard>
    </section>
  )
}

// The "Accounts" tab: summary cards, server load and the accounts table.
export default function AccountsTab({ view, onRent, onExtend, onUpgrade, onSetEnabled, onRestart, onBuyProxy, onGoals, onClaim }) {
  const empty = view.accounts.length === 0
  return (
    <div className="flex flex-col gap-6">
      {/* A new game has nothing to show yet, so the first steps come first. */}
      {empty && <FirstSteps cash={view.cash} rentFactor={view.rentFactor} onRent={onRent} />}
      <NextGoal goals={view.goals} onOpen={onGoals} onClaim={onClaim} />
      <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3">
        <BalanceCard view={view} />
        <SalesCard view={view} />
        <MarketplaceCard view={view} />
        <InGameCard view={view} />
        <OnlineCard view={view} />
        <RentCard view={view} />
        <ServerCard view={view} onUpgrade={onUpgrade} />
        <LoadChartsCard view={view} />
      </div>
      {!empty && (
        <>
          <ProxyHint view={view} onBuyProxy={onBuyProxy} />
          <AccountsTable
            view={view}
            onRent={onRent}
            onExtend={onExtend}
            onUpgrade={onUpgrade}
            onSetEnabled={onSetEnabled}
            onRestart={onRestart}
          />
        </>
      )}
    </div>
  )
}
