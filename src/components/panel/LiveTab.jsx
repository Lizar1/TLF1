import { useState } from "react"
import { Link } from "react-router-dom"
import { Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Table, Td, Th } from "@/components/panel/DataTable"
import EmptyState from "@/components/panel/EmptyState"
import { EVENT_KINDS, LIVE_GROUPS } from "@/components/panel/labels"
import { PanelCard } from "@/components/panel/PanelCard"
import Segmented from "@/components/panel/Segmented"
import StatusPill from "@/components/panel/StatusPill"
import { clockLabel } from "@/lib/simulator/engine"

const GROUP_OPTIONS = [
  { value: "all", label: "All" },
  { value: "sales", label: "Sales" },
  { value: "game", label: "Game events" },
]

const kindOf = (event) => EVENT_KINDS[event.kind] ?? { tone: "muted", label: "event" }

// The "Live" tab: every sale and game event as it happens, newest first.
export default function LiveTab({ view, onRent }) {
  const [filter, setFilter] = useState("")
  const [group, setGroup] = useState("all")
  const query = filter.trim().toLowerCase()

  const rows = view.events.filter((event) => {
    if (group !== "all" && !LIVE_GROUPS[group].includes(event.kind)) return false
    if (!query) return true
    return `${event.bot} ${event.text} ${kindOf(event).label}`.toLowerCase().includes(query)
  })

  if (view.events.length === 0) {
    return (
      <div className="flex flex-col gap-5">
        <h1 className="text-[22px] font-bold tracking-tight">Live: sales and auction income</h1>
        <EmptyState
          title="Nothing has happened yet"
          action={
            view.accounts.length === 0 && (
              <Button variant="panel" size="lg" onClick={onRent} className="px-4">
                <Plus aria-hidden="true" />
                Rent account
              </Button>
            )
          }
        >
          No sales yet. Rent an account and let it trade: every sale, rental, ban and restart shows up here as it
          happens.
        </EmptyState>
      </div>
    )
  }

  return (
    <PanelCard className="overflow-hidden p-0">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3 px-5 py-4">
        <h1 className="text-[19px] font-bold tracking-tight">Live: sales and auction income</h1>
        <Segmented value={group} onChange={setGroup} options={GROUP_OPTIONS} label="Show" size="sm" />
        <span className="ml-auto font-panel-mono text-[13px] text-p-muted">updated {view.clock}</span>
        <Input
          value={filter}
          onChange={(event) => setFilter(event.target.value)}
          placeholder="filter: account, item"
          aria-label="Filter events by account or item"
          className="h-10 w-full max-w-60 rounded-[10px] border-p-line bg-p-surface px-3.5 text-[15px] md:text-[15px]"
        />
      </div>
      <div className="relative overflow-x-auto">
        <Table className="min-w-[760px]">
          <thead>
            <tr>
              <Th className="w-44">Time</Th>
              <Th className="w-40">Account</Th>
              <Th>Event</Th>
            </tr>
          </thead>
          <tbody>
            {rows.slice(0, 150).map((event) => {
              const kind = kindOf(event)
              const rented = event.bot && view.accounts.some((account) => account.name === event.bot)
              return (
                <tr key={event.id}>
                  <Td mono className="py-3 text-[14px] text-p-muted">
                    {clockLabel(event.minute)}
                  </Td>
                  <Td className="py-3 font-bold">
                    {rented ? (
                      <Link to={`/app/accounts/${event.bot}`} className="hover:text-p-accent hover:underline">
                        {event.bot}
                      </Link>
                    ) : (
                      event.bot || <span className="font-normal text-p-muted">—</span>
                    )}
                  </Td>
                  <Td className="py-3">
                    <span className="flex flex-wrap items-center gap-2">
                      <StatusPill tone={kind.tone} dot={false}>
                        {kind.label}
                      </StatusPill>
                      <span>{event.text}</span>
                    </span>
                  </Td>
                </tr>
              )
            })}
            {rows.length === 0 && (
              <tr>
                <Td colSpan={3} className="text-center text-p-muted">
                  No events match the filter.
                </Td>
              </tr>
            )}
          </tbody>
        </Table>
      </div>
      <p className="border-t border-p-line px-5 py-3 text-[13px] text-p-muted">
        Newest first. Above 100× speed only one sale in ten is listed, so the feed stays readable.
      </p>
    </PanelCard>
  )
}
