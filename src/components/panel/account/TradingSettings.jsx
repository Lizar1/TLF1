import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import { Table, Td, Th } from "@/components/panel/DataTable"
import { PanelCard } from "@/components/panel/PanelCard"
import Segmented from "@/components/panel/Segmented"
import { COINS_PER_UNIT, LOT_SLOTS, MAX_ITEM_SLOTS } from "@/lib/simulator/constants"
import { panelCoins } from "@/lib/simulator/format"
import { cn } from "@/lib/utils"

const PRICE_MODES = [
  { value: "market", label: "market" },
  { value: "fixed", label: "fixed" },
]

// The editable part of each item's settings. Budget is kept as text in coins while editing.
function toDraft(items) {
  return Object.fromEntries(
    items.map((item) => [
      item.id,
      {
        enabled: item.enabled,
        sellOnly: item.sellOnly,
        budget: String(Math.round(item.budget * COINS_PER_UNIT)),
        slots: String(item.slots),
        priceMode: item.priceMode,
      },
    ])
  )
}

const sameDraft = (a, b) => JSON.stringify(a) === JSON.stringify(b)

// Per-item trading settings of one bot. Saving changes how this bot trades in the simulation.
export default function TradingSettings({ account, actions }) {
  const saved = toDraft(account.items)
  const [draft, setDraft] = useState(saved)
  const [message, setMessage] = useState("")
  const dirty = !sameDraft(draft, saved)
  const slotsInUse = account.items.reduce(
    (total, item) => total + (draft[item.id].enabled ? Number(draft[item.id].slots) || 0 : 0),
    0
  )

  const change = (id, patch) => {
    setDraft({ ...draft, [id]: { ...draft[id], ...patch } })
    setMessage("")
  }

  const save = () => {
    const items = Object.fromEntries(
      Object.entries(draft).map(([id, item]) => [
        id,
        { ...item, budget: Number(item.budget.replace(/[\s,]/g, "")) / COINS_PER_UNIT, slots: Number(item.slots) },
      ])
    )
    const result = actions.setBotItems(account.slot, items)
    if (result.ok) {
      setDraft(toDraft(account.items.map((item) => ({ ...item, ...items[item.id] }))))
      setMessage("Saved. The bot trades with the new settings from the next minute.")
    } else {
      setMessage(result.error)
    }
  }

  const fieldClass = "h-9 rounded-[10px] border-p-line bg-p-surface px-3 text-right font-panel-mono text-[14px] md:text-[14px]"

  return (
    <PanelCard className="overflow-hidden p-0">
      <div className="flex flex-wrap items-baseline justify-between gap-2 px-6 pt-5 pb-4">
        <h3 className="text-[17px] font-bold">Trading settings</h3>
        <p className={cn("text-[13px] text-p-muted", slotsInUse > LOT_SLOTS && "text-p-warn")}>
          Slots in use: <span className="font-panel-mono">{slotsInUse} / {LOT_SLOTS}</span>
          {slotsInUse > LOT_SLOTS && " · items will share the slots and sell more slowly"}
        </p>
      </div>
      <div className="relative overflow-x-auto">
        <Table className="min-w-[700px] table-fixed">
          <thead>
            <tr>
              <Th className="w-[18%]">Item</Th>
              <Th className="w-[11%]">Trade</Th>
              <Th className="w-[19%] whitespace-normal">Don&apos;t buy (sell-off only)</Th>
              <Th align="right" className="w-[19%]">Budget (coins)</Th>
              <Th align="right" className="w-[12%]">Slots</Th>
              <Th className="pl-8">Price</Th>
            </tr>
          </thead>
          <tbody>
            {account.items.map((item) => {
              const row = draft[item.id]
              return (
                <tr key={item.id} className={cn(!row.enabled && "text-p-muted")}>
                  <Td className="font-semibold">{item.name}</Td>
                  <Td>
                    <Switch
                      checked={row.enabled}
                      onCheckedChange={(checked) => change(item.id, { enabled: checked })}
                      aria-label={`Trade ${item.name}`}
                    />
                  </Td>
                  <Td>
                    <Switch
                      checked={row.sellOnly}
                      disabled={!row.enabled}
                      onCheckedChange={(checked) => change(item.id, { sellOnly: checked })}
                      aria-label={`Sell off ${item.name} only, no new buying`}
                    />
                  </Td>
                  <Td align="right">
                    <Input
                      inputMode="numeric"
                      value={row.budget}
                      disabled={!row.enabled}
                      onChange={(event) => change(item.id, { budget: event.target.value })}
                      aria-label={`Budget for ${item.name} in coins`}
                      className={cn(fieldClass, "ml-auto w-32")}
                    />
                  </Td>
                  <Td align="right">
                    <Input
                      type="number"
                      min={1}
                      max={MAX_ITEM_SLOTS}
                      value={row.slots}
                      disabled={!row.enabled}
                      onChange={(event) => change(item.id, { slots: event.target.value })}
                      aria-label={`Market slots for ${item.name}`}
                      className={cn(fieldClass, "ml-auto w-20")}
                    />
                  </Td>
                  <Td className="pl-8">
                    <Segmented
                      value={row.priceMode}
                      onChange={(mode) => change(item.id, { priceMode: mode })}
                      options={PRICE_MODES}
                      label={`Price mode for ${item.name}`}
                      size="sm"
                    />
                  </Td>
                </tr>
              )
            })}
          </tbody>
        </Table>
      </div>
      <div className="flex flex-wrap items-center gap-3 border-t border-p-line px-6 py-4">
        <Button variant="panel" size="lg" className="px-4" disabled={!dirty} onClick={save}>
          Save
        </Button>
        <Button
          variant="panel-outline"
          size="lg"
          className="px-4"
          disabled={!dirty}
          onClick={() => {
            setDraft(saved)
            setMessage("")
          }}
        >
          Cancel
        </Button>
        <p className="text-[13px] text-p-muted">
          {message ||
            `More slots and budget mean more trades. Fixed price sells about 3% higher but slower. A full ${panelCoins(1)} budget fills about one order.`}
        </p>
      </div>
    </PanelCard>
  )
}
