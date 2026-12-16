import BarChart from "@/components/panel/BarChart"
import { statusLine } from "@/components/panel/labels"
import { Coins, PanelCard, StatBlock } from "@/components/panel/PanelCard"
import StatusPill from "@/components/panel/StatusPill"
import { LOT_SLOTS } from "@/lib/simulator/constants"
import { panelCoins, panelInt } from "@/lib/simulator/format"

function ProfitCard({ account }) {
  const rows = [
    { label: "Today", value: account.earnedToday },
    { label: "Yesterday", value: account.earnedYesterday },
    { label: "This week", value: account.earnedWeek },
  ]
  return (
    <PanelCard>
      <p className="text-[13px] text-p-muted">Profit</p>
      <dl className="mt-2 grid grid-cols-[1fr_auto] gap-x-4 gap-y-2.5">
        {rows.map((row) => (
          <div key={row.label} className="contents">
            <dt className="text-[14px]">{row.label}</dt>
            <dd className="text-right font-panel-mono text-[16px] font-bold tabular-nums">
              <Coins value={row.value} />
            </dd>
          </div>
        ))}
      </dl>
    </PanelCard>
  )
}

function ItemBlock({ item }) {
  const rows = [
    { label: "Sold 24 h", value: panelInt(item.sold24) },
    { label: "Revenue 24 h", value: panelCoins(item.revenue24) },
    { label: "On market", value: item.onMarket },
    { label: "Orders", value: item.orders },
    { label: "In inventory", value: item.inventory },
  ]
  return (
    <div className="flex flex-col gap-2 rounded-xl border border-p-line p-4">
      <div className="flex items-baseline justify-between gap-3">
        <span className="font-panel-mono text-[13px] text-p-muted">Item</span>
        <span className="text-[17px]">{item.name}</span>
      </div>
      <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1.5">
        {rows.map((row) => (
          <div key={row.label} className="contents">
            <dt className="font-panel-mono text-[13px] text-p-muted">{row.label}</dt>
            <dd className="text-right font-panel-mono text-[15px] tabular-nums">{row.value}</dd>
          </div>
        ))}
      </dl>
      <div className="flex min-h-6 flex-wrap gap-1.5">
        {item.sellOnly && (
          <StatusPill tone="muted" dot={false}>
            sell-off only
          </StatusPill>
        )}
        {!item.enabled && (
          <StatusPill tone="muted" dot={false}>
            not traded
          </StatusPill>
        )}
      </div>
    </div>
  )
}

// Top of the account page: the cards from the real panel, hourly revenue and one block per item.
export default function AccountOverview({ account, clock }) {
  const items = account.items.filter((item) => item.enabled || item.onMarket + item.inventory > 0)
  const pieces = account.stockUnits
  const breakdown = `balance ${panelCoins(account.coins)} + in buy orders ${panelCoins(account.ordersValue)} + goods at purchase price ${panelCoins(account.stockCost)} (${pieces} pcs: inventory, market) · as of ${clock}`

  return (
    <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3">
      <PanelCard>
        <StatBlock label="Balance" value={panelCoins(account.coins)} sub={statusLine(account)} />
      </PanelCard>
      <PanelCard className="sm:col-span-1 md:col-span-2">
        <StatBlock label="Total balance (at cost)" value={panelCoins(account.totalBalance)} sub={breakdown} />
      </PanelCard>

      <PanelCard>
        <StatBlock
          label="Game memory"
          value={`${panelInt(account.memoryMb)} MB`}
          sub={account.holdsRam ? "used by the game, counts toward server RAM" : "the game is not running"}
        />
      </PanelCard>
      <PanelCard>
        <StatBlock label="Revenue 24 h" value={panelCoins(account.revenue24)} />
      </PanelCard>
      <ProfitCard account={account} />

      <PanelCard>
        <StatBlock
          label="Lots on market"
          value={`${account.lots} / ${LOT_SLOTS}`}
          sub={`${panelCoins(account.lotsValue)} at market price`}
        />
      </PanelCard>
      <PanelCard>
        <StatBlock
          label="Free for marketplace"
          value={panelCoins(account.freeForMarket)}
          sub={`threshold ${panelCoins(account.threshold)} kept for trading${account.marketOn ? "" : " · marketplace off"}`}
        />
      </PanelCard>

      <PanelCard className="col-span-full">
        <p className="text-[15px] text-p-muted">Revenue per hour (game time), coins</p>
        <BarChart
          values={account.revenueHours}
          max={Math.max(...account.revenueHours, 1)}
          slots={25}
          height={110}
          barRatio={0.8}
          opacity={0.85}
          ariaLabel={`Revenue per hour of ${account.name} over the last 24 hours`}
          className="mt-3"
        />
        {account.revenueHours.length < 2 && (
          <p className="mt-2 text-[13px] text-p-muted">One bar per game hour. The first full hour appears soon.</p>
        )}
      </PanelCard>

      <PanelCard className="col-span-full">
        <p className="text-[15px] text-p-muted">Items</p>
        {items.length > 0 ? (
          <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {items.map((item) => (
              <ItemBlock key={item.id} item={item} />
            ))}
          </div>
        ) : (
          <p className="mt-2 text-p-muted">This bot trades no items. Turn some on in the trading settings below.</p>
        )}
      </PanelCard>
    </div>
  )
}
