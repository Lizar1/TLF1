import { useState } from "react"
import { Link } from "react-router-dom"
import { Input } from "@/components/ui/input"
import { Table, Td, Th } from "@/components/panel/DataTable"
import EmptyState from "@/components/panel/EmptyState"
import { PanelCard } from "@/components/panel/PanelCard"
import Segmented from "@/components/panel/Segmented"
import StatusPill from "@/components/panel/StatusPill"
import { clockLabel } from "@/lib/simulator/engine"

const SOURCE_OPTIONS = [
  { value: "all", label: "All" },
  { value: "you", label: "By you" },
  { value: "auto", label: "Automatic" },
]

const SOURCE_LABEL = { you: "you", script: "script", panel: "panel", "auto-price": "auto-price" }

// The "Command log" tab: every command sent to the bots, the server and the marketplace, newest first.
export default function CommandLogTab({ view }) {
  const [source, setSource] = useState("all")
  const [filter, setFilter] = useState("")
  const query = filter.trim().toLowerCase()
  const rented = new Set(view.accounts.map((account) => account.name))

  const rows = view.commands.filter((entry) => {
    if (source === "you" && entry.source !== "you") return false
    if (source === "auto" && entry.source === "you") return false
    if (!query) return true
    return `${entry.target} ${entry.command} ${entry.detail}`.toLowerCase().includes(query)
  })

  if (view.commands.length === 0) {
    return (
      <div className="flex flex-col gap-5">
        <h1 className="text-[22px] font-bold tracking-tight">Command log</h1>
        <EmptyState title="No commands yet">
          Everything you do in the panel is listed here: renting accounts, buying proxies, restarts, price changes and
          server upgrades, together with what the scripts do on their own.
        </EmptyState>
      </div>
    )
  }

  const rejected = view.commands.filter((entry) => !entry.ok).length

  return (
    <PanelCard className="overflow-hidden p-0">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3 px-5 py-4">
        <h1 className="text-[19px] font-bold tracking-tight">Command log</h1>
        <Segmented value={source} onChange={setSource} options={SOURCE_OPTIONS} label="Who sent the command" size="sm" />
        <span className="ml-auto text-[13px] text-p-muted">
          {view.commands.length} commands{rejected > 0 && ` · ${rejected} rejected`}
        </span>
        <Input
          value={filter}
          onChange={(event) => setFilter(event.target.value)}
          placeholder="filter: account, command"
          aria-label="Filter commands by account or command"
          className="h-10 w-full max-w-60 rounded-[10px] border-p-line bg-p-surface px-3.5 text-[15px] md:text-[15px]"
        />
      </div>
      <div className="relative overflow-x-auto">
        <Table className="min-w-[900px]">
          <thead>
            <tr>
              <Th className="w-44">Time</Th>
              <Th className="w-36">Target</Th>
              <Th className="w-52">Command</Th>
              <Th>Details</Th>
              <Th className="w-28">Source</Th>
              <Th className="w-28">Status</Th>
            </tr>
          </thead>
          <tbody>
            {rows.slice(0, 150).map((entry) => (
              <tr key={entry.id}>
                <Td mono className="py-3 text-[14px] text-p-muted">
                  {clockLabel(entry.minute)}
                </Td>
                <Td className="py-3 font-bold">
                  {rented.has(entry.target) ? (
                    <Link to={`/app/accounts/${entry.target}`} className="hover:text-p-accent hover:underline">
                      {entry.target}
                    </Link>
                  ) : (
                    entry.target || <span className="font-normal text-p-muted">—</span>
                  )}
                </Td>
                <Td className="py-3 font-semibold">{entry.command}</Td>
                <Td className={entry.ok ? "py-3" : "py-3 text-p-bad"}>{entry.detail}</Td>
                <Td className="py-3 text-[14px] text-p-muted">{SOURCE_LABEL[entry.source] ?? entry.source}</Td>
                <Td className="py-3">
                  <StatusPill tone={entry.ok ? "good" : "bad"}>{entry.ok ? "done" : "rejected"}</StatusPill>
                </Td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <Td colSpan={6} className="text-center text-p-muted">
                  No commands match the filter.
                </Td>
              </tr>
            )}
          </tbody>
        </Table>
      </div>
      <p className="border-t border-p-line px-5 py-3 text-[13px] text-p-muted">
        “you” is a button pressed in this panel. “script”, “panel” and “auto-price” are commands the system sends on its
        own: transfers to the bank, replacing banned accounts, returning accounts when the rent ends, and price changes.
      </p>
    </PanelCard>
  )
}
