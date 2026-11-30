import { useState } from "react"
import { Table, Td, Th } from "@/components/panel/DataTable"
import { EmptyNote } from "@/components/panel/EmptyState"
import { PanelCard } from "@/components/panel/PanelCard"
import Segmented from "@/components/panel/Segmented"
import StatusPill from "@/components/panel/StatusPill"
import { clockLabel } from "@/lib/simulator/engine"
import { panelCoins, panelEur, panelInt } from "@/lib/simulator/format"
import { cn } from "@/lib/utils"

const RANGES = [
  { value: 7, label: "7 days" },
  { value: 14, label: "14" },
  { value: 30, label: "30" },
  { value: 90, label: "90" },
  { value: 365, label: "Year" },
]

const ORDER_STATUS = {
  delivered: { tone: "accent", label: "delivered" },
  closed: { tone: "good", label: "closed" },
  refund: { tone: "bad", label: "refund" },
}

// Marketplace › Sales: revenue by day and every order.
export default function Sales({ market }) {
  const [range, setRange] = useState(7)
  const [day, setDay] = useState(null)
  const days = market.days.slice(-range).reverse()
  const total = days.reduce(
    (sum, row) => ({
      revenue: sum.revenue + row.revenue,
      coins: sum.coins + row.coins,
      orders: sum.orders + row.orders,
      refunds: sum.refunds + row.refunds,
    }),
    { revenue: 0, coins: 0, orders: 0, refunds: 0 }
  )
  const orders = day === null ? market.orders : market.orders.filter((order) => Math.floor(order.minute / 1440) + 1 === day)

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-[15px]">
          Revenue by day: <b className="font-panel-mono">{panelEur(total.revenue)}</b>, {panelCoins(total.coins)}, {total.orders}{" "}
          {total.orders === 1 ? "order" : "orders"}, refunds {total.refunds}
        </p>
        <Segmented value={range} onChange={setRange} options={RANGES} label="Days shown" size="sm" />
      </div>

      <PanelCard className="overflow-hidden p-0">
        <div className="relative max-h-[24rem] overflow-auto">
          <Table className="min-w-[760px]">
            <thead className="sticky top-0 z-10">
              <tr>
                <Th>Day</Th>
                <Th align="right">Orders</Th>
                <Th align="right">Coins</Th>
                <Th align="right">Revenue</Th>
                <Th align="right">Buyers</Th>
                <Th align="right">Refunds</Th>
              </tr>
            </thead>
            <tbody>
              {days.map((row) => (
                <tr
                  key={row.day}
                  onClick={() => setDay(day === row.day ? null : row.day)}
                  className={cn("cursor-pointer transition-colors hover:bg-p-surface-2/60", day === row.day && "bg-p-accent-soft")}
                  aria-selected={day === row.day}
                >
                  <Td className="py-3 font-semibold">
                    {row.weekday}, Day {row.day}
                  </Td>
                  <Td align="right" mono className="py-3">
                    {row.orders}
                  </Td>
                  <Td align="right" mono className="py-3">
                    {panelCoins(row.coins, { unit: false })}
                  </Td>
                  <Td align="right" mono className="py-3">
                    {panelEur(row.revenue)}
                  </Td>
                  <Td align="right" mono className="py-3">
                    {row.buyers}
                  </Td>
                  <Td align="right" mono className={cn("py-3", row.refunds > 0 && "text-p-bad")}>
                    {row.refunds > 0 ? `${row.refunds} (${panelEur(row.refundEuros)})` : "0"}
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
        </div>
        <p className="px-6 py-3 text-[13px] text-p-muted">Click a day to see only its orders. Click it again to show all.</p>
      </PanelCard>

      <PanelCard className="overflow-hidden p-0">
        <h3 className="px-6 pt-5 pb-4 text-[17px] font-bold">
          Orders{day !== null && <span className="font-normal text-p-muted"> · Day {day}</span>}
        </h3>
        {orders.length === 0 ? (
          <EmptyNote height={120}>
            {market.orders.length === 0
              ? "No orders yet. Once an account has free coins above its threshold, the lot appears and buyers come."
              : "No orders on this day."}
          </EmptyNote>
        ) : (
          <div className="relative max-h-[36rem] overflow-auto">
            <Table className="min-w-[980px]">
              <thead className="sticky top-0 z-10">
                <tr>
                  <Th>Order</Th>
                  <Th>Time</Th>
                  <Th>Buyer</Th>
                  <Th align="right">Coins</Th>
                  <Th align="right">€</Th>
                  <Th>Delivered by</Th>
                  <Th>Status</Th>
                  <Th align="right">Bonus (coins)</Th>
                </tr>
              </thead>
              <tbody>
                {orders.slice(0, 150).map((order) => (
                  <tr key={order.id}>
                    <Td mono className="py-3 font-semibold">
                      {order.id}
                    </Td>
                    <Td mono className="py-3 text-[13px] text-p-muted">
                      {clockLabel(order.minute)}
                    </Td>
                    <Td className="py-3">{order.buyer}</Td>
                    <Td align="right" mono className="py-3">
                      {panelCoins(order.coins, { unit: false })}
                    </Td>
                    <Td align="right" mono className={cn("py-3", order.status === "refund" ? "text-p-bad line-through" : "text-p-good")}>
                      {panelEur(order.euros)}
                    </Td>
                    <Td className="py-3">{order.account}</Td>
                    <Td className="py-3">
                      <StatusPill tone={ORDER_STATUS[order.status].tone}>{ORDER_STATUS[order.status].label}</StatusPill>
                    </Td>
                    <Td align="right" mono className="py-3">
                      {order.bonus > 0 ? panelCoins(order.bonus, { unit: false }) : "—"}
                    </Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </div>
        )}
        <p className="px-6 py-3 text-[13px] text-p-muted">
          Buyers are invented names. Newest first, up to 150 shown. {panelInt(market.totals.orders)} orders in total.
        </p>
      </PanelCard>
    </div>
  )
}
