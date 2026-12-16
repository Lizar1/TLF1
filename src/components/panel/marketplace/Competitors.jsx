import { useState } from "react"
import { Table, Td, Th } from "@/components/panel/DataTable"
import LineChart from "@/components/panel/LineChart"
import { PanelCard, StatBlock } from "@/components/panel/PanelCard"
import Segmented from "@/components/panel/Segmented"
import StatusPill from "@/components/panel/StatusPill"
import { ORDER_MIN } from "@/lib/simulator/constants"
import { clockLabel, timeOfDay, dayOf } from "@/lib/simulator/engine"
import { panelCoins, panelInt } from "@/lib/simulator/format"
import { cn } from "@/lib/utils"
import { perMillion, ticksFor } from "./shared"

const RANGES = [
  { value: 24, label: "24 h" },
  { value: 48, label: "48 h" },
  { value: 168, label: "7 days" },
]

const FILTERS = [
  { value: "all", label: "All" },
  { value: "online", label: "Online" },
  { value: "instant", label: "Instant delivery" },
]

function sellerState(seller) {
  const label = `${seller.online ? "online" : "offline"}${seller.instant ? " instant" : ""}`
  return { label, tone: seller.online ? (seller.instant ? "good" : "accent") : "muted" }
}

// Marketplace › Competitors: my place, the cheapest sellers, the best price over time and the seller list.
export default function Competitors({ market, minute }) {
  const [hours, setHours] = useState(24)
  const [filter, setFilter] = useState("all")
  const history = market.history.slice(-hours).filter((point) => point.price !== null)
  // The week before the game started has no day number, so those points get no label.
  const labels = history.map((point) => (point.minute < 0 ? "" : hours > 48 ? `Day ${dayOf(point.minute)}` : timeOfDay(point.minute)))
  const onlineInstant = market.sellers.filter((seller) => seller.online && seller.instant)

  const shown = market.sellers
    .filter((seller) => filter === "all" || (filter === "online" ? seller.online : seller.instant))
    .sort((a, b) => a.price - b.price)
  // My own row goes where my price puts me.
  const me = { id: "me", name: "You", price: market.price, stock: market.listed, online: market.listed >= ORDER_MIN, instant: true, reviews: market.reviews, title: "Instant delivery by bot · +7% bonus for a review" }
  const myIndex = shown.findIndex((seller) => seller.price > me.price)
  const rows = [...shown]
  rows.splice(myIndex === -1 ? rows.length : myIndex, 0, me)
  const updated = minute - (minute % 60)

  return (
    <div className="flex flex-col gap-5">
      <div className="grid gap-4 sm:grid-cols-3">
        <PanelCard>
          <StatBlock
            label="My place by price"
            value={market.rank ? `${market.rank} of ${onlineInstant.length + 1}` : "hidden"}
            sub={`my price ${perMillion(market.price)} per 1M · among online sellers with instant delivery`}
          />
        </PanelCard>
        <PanelCard>
          <StatBlock
            label="Cheapest online"
            value={market.cheapestOnline ? perMillion(market.cheapestOnline.price) : "—"}
            sub={market.cheapestOnline ? `${market.cheapestOnline.name} · stock ${panelCoins(market.cheapestOnline.stock)}` : "nobody online"}
          />
        </PanelCard>
        <PanelCard>
          <StatBlock label="Offers" value={panelInt(market.offers)} sub={`sellers online · updated ${clockLabel(updated)}`} />
        </PanelCard>
      </div>

      <PanelCard>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-[15px] text-p-muted">Best competitor price per 1M coins (online, instant delivery)</p>
          <Segmented value={hours} onChange={setHours} options={RANGES} label="Chart range" size="sm" />
        </div>
        <LineChart
          series={[{ label: "Best price", values: history.map((point) => point.price), color: "var(--p-c1)" }]}
          height={200}
          yFormat={(value) => `€${value.toFixed(2)}`}
          xTicks={ticksFor(labels)}
          dots={false}
          lastDot
          ariaLabel="Best competitor price over time"
          className="mt-3"
        />
      </PanelCard>

      <PanelCard className="overflow-hidden p-0">
        <div className="flex flex-wrap items-center justify-between gap-3 px-6 pt-5 pb-4">
          <Segmented value={filter} onChange={setFilter} options={FILTERS} label="Filter sellers" size="sm" />
          <span className="text-[13px] text-p-muted">shown {rows.length}</span>
        </div>
        <div className="relative max-h-[40rem] overflow-auto">
          <Table className="min-w-[980px]">
            <thead className="sticky top-0 z-10">
              <tr>
                <Th align="right" className="w-14">
                  #
                </Th>
                <Th>Seller</Th>
                <Th align="right">Price per 1M</Th>
                <Th align="right">In stock (coins)</Th>
                <Th>Status</Th>
                <Th align="right">Reviews</Th>
                <Th>Listing title</Th>
              </tr>
            </thead>
            <tbody>
              {rows.map((seller, index) => {
                const state = sellerState(seller)
                const mine = seller.id === "me"
                return (
                  <tr key={seller.id} className={cn(mine && "bg-p-accent-soft font-semibold")}>
                    <Td align="right" mono className="py-3 text-p-muted">
                      {index + 1}
                    </Td>
                    <Td className="py-3 font-semibold">{seller.name}</Td>
                    <Td align="right" mono className="py-3">
                      {perMillion(seller.price)}
                    </Td>
                    <Td align="right" mono className="py-3">
                      {panelCoins(seller.stock, { unit: false })}
                    </Td>
                    <Td className="py-3">
                      <StatusPill tone={mine ? "accent" : state.tone}>{mine ? (seller.online ? "you, listed" : "you, hidden") : state.label}</StatusPill>
                    </Td>
                    <Td align="right" mono className="py-3">
                      {panelInt(seller.reviews)}
                    </Td>
                    <Td className="py-3 text-[14px]">{seller.title}</Td>
                  </tr>
                )
              })}
            </tbody>
          </Table>
        </div>
      </PanelCard>
      <p className="text-[13px] text-p-muted">
        Sellers change prices, stock and online status every game hour, and some come and go. Names and listings are invented.
      </p>
    </div>
  )
}
