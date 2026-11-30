import { useState } from "react"
import Segmented from "@/components/panel/Segmented"
import BotLog from "@/components/panel/marketplace/BotLog"
import Competitors from "@/components/panel/marketplace/Competitors"
import Overview from "@/components/panel/marketplace/Overview"
import Sales from "@/components/panel/marketplace/Sales"

const SECTIONS = [
  { value: "overview", label: "Overview" },
  { value: "competitors", label: "Competitors" },
  { value: "sales", label: "Sales" },
  { value: "log", label: "Bot log" },
]

// The "Marketplace" tab, like the real one: Overview · Competitors · Sales · Bot log.
// Money is in euros, coins are shown as coins, every number comes from the simulation.
export default function MarketplaceTab({ view, actions }) {
  const [section, setSection] = useState("overview")
  const market = view.market

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center gap-4">
        <h2 className="text-[22px] font-bold tracking-tight">Marketplace</h2>
        <Segmented value={section} onChange={setSection} options={SECTIONS} label="Marketplace section" />
      </div>
      {section === "overview" && <Overview market={market} actions={actions} />}
      {section === "competitors" && <Competitors market={market} minute={view.minute} />}
      {section === "sales" && <Sales market={market} />}
      {section === "log" && <BotLog market={market} />}
    </div>
  )
}
