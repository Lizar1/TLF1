import { useState } from "react"
import { RotateCw } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import { EmptyNote } from "@/components/panel/EmptyState"
import { PanelCard } from "@/components/panel/PanelCard"
import Segmented from "@/components/panel/Segmented"
import { cn } from "@/lib/utils"
import { inputClass, logTime } from "./shared"

const FILTERS = [
  { value: "all", label: "All" },
  { value: "nodebug", label: "No debug" },
  { value: "warn", label: "Warnings" },
  { value: "error", label: "Errors" },
]

const LEVEL_CLASS = { D: "text-p-muted", I: "", W: "text-p-warn", E: "text-p-bad" }

function matches(filter, line) {
  if (filter === "nodebug") return line.level !== "D"
  if (filter === "warn") return line.level === "W" || line.level === "E"
  if (filter === "error") return line.level === "E"
  return true
}

// Marketplace › Bot log: the delivery bot's log, like a terminal. The last 500 lines are kept and saved.
export default function BotLog({ market }) {
  const [filter, setFilter] = useState("nodebug")
  const [query, setQuery] = useState("")
  const [live, setLive] = useState(true)
  // With auto-refresh off the log stays as it was, until ↻ is pressed.
  const [frozen, setFrozen] = useState(null)
  const source = live || !frozen ? market.log : frozen
  const text = query.trim().toLowerCase()
  const lines = source.filter((line) => matches(filter, line) && (!text || `${line.source} ${line.text}`.toLowerCase().includes(text)))

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <Segmented value={filter} onChange={setFilter} options={FILTERS} label="Log level" size="sm" />
        <Input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="search: buyer, order, account"
          aria-label="Search the log"
          className={cn(inputClass, "w-64 font-panel")}
        />
        <label className="flex items-center gap-2 text-[14px]">
          <Switch
            checked={live}
            onCheckedChange={(checked) => {
              setLive(checked)
              setFrozen(checked ? null : market.log)
            }}
            aria-label="Auto-refresh"
          />
          Auto-refresh
        </label>
        <Button variant="panel-outline" size="icon-sm" aria-label="Refresh now" title="Refresh now" onClick={() => setFrozen(market.log)}>
          <RotateCw aria-hidden="true" />
        </Button>
        <span className="ml-auto text-[13px] text-p-muted">
          {lines.length} of {source.length} lines
        </span>
      </div>
      <PanelCard className="p-0">
        {lines.length === 0 ? (
          <EmptyNote height={160}>
            {source.length === 0 ? "The log starts when the marketplace bot has something to do." : "No lines match."}
          </EmptyNote>
        ) : (
          <pre className="max-h-[38rem] overflow-auto px-5 py-4 font-panel-mono text-[13px] leading-relaxed" aria-label="Bot log" tabIndex={0}>
            {lines.map((line) => (
              <div key={line.id} className={LEVEL_CLASS[line.level]}>
                <span className="text-p-muted">
                  [{logTime(line.minute, line.second)}][{line.source}]&gt;{" "}
                </span>
                {line.level}: {line.text}
              </div>
            ))}
          </pre>
        )}
      </PanelCard>
    </div>
  )
}
