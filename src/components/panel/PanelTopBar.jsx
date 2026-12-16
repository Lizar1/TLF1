import { CircleHelp, Pause, RotateCcw, Target } from "lucide-react"
import { Button } from "@/components/ui/button"
import Segmented from "@/components/panel/Segmented"
import StatusPill from "@/components/panel/StatusPill"
import { PANEL_TABS } from "@/components/panel/tabs"
import { SPEEDS } from "@/lib/simulator/constants"
import { panelEur } from "@/lib/simulator/format"
import { cn } from "@/lib/utils"

const THEME_OPTIONS = [
  { value: "system", label: "System" },
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
]

// The speeds from the brief. The engine also supports 10000×, which is left out of the panel.
const SPEED_OPTIONS = SPEEDS.filter((speed) => speed <= 1000).map((speed) =>
  speed === 0
    ? { value: 0, label: <Pause aria-hidden="true" className="size-3.5" />, ariaLabel: "Pause" }
    : { value: speed, label: `${speed}×`, ariaLabel: `Speed ${speed} times` }
)

function Logo() {
  return (
    <span aria-hidden="true" className="flex size-9 shrink-0 items-center justify-center rounded-[10px] bg-p-accent">
      <svg viewBox="0 0 20 20" className="size-5" fill="var(--p-accent-fg)">
        <rect x="2" y="2" width="10" height="10" rx="2.5" />
        <rect x="8" y="8" width="10" height="10" rx="2.5" opacity="0.75" />
      </svg>
    </span>
  )
}

// Top bar of the accounts panel: title, simulation controls, user, theme switch, Log out, and the tabs.
export default function PanelTopBar({ view, speed, onSpeed, onReset, theme, onTheme, username, onLogout, tab, onTab, onGoals, onHelp }) {
  const goalsReady = view.goals.filter((goal) => goal.status === "done").length
  return (
    <header className="sticky top-0 z-30 border-b border-p-line bg-p-bg">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center gap-x-4 gap-y-3 px-4 pt-3 pb-1 sm:px-5">
        <div className="flex items-center gap-3">
          <Logo />
          <span className="text-[21px] font-bold tracking-tight whitespace-nowrap">Accounts panel</span>
        </div>

        <div
          className="flex flex-wrap items-center gap-x-3 gap-y-2"
          aria-label="Simulation controls"
          role="group"
          data-tour="controls"
        >
          <span className="font-panel-mono text-[15px] font-semibold whitespace-nowrap tabular-nums">{view.clock}</span>
          <Segmented value={speed} onChange={onSpeed} options={SPEED_OPTIONS} label="Simulation speed" size="sm" />
          <span className="flex items-baseline gap-1.5 whitespace-nowrap">
            <span className="text-[13px] text-p-muted">Cash</span>
            <span className={cn("font-panel-mono text-[15px] font-bold tabular-nums", view.cash < 0 && "text-p-bad")}>
              {panelEur(view.cash)}
            </span>
          </span>
          <Button variant="panel-outline" size="sm" onClick={onReset} className="gap-1.5">
            <RotateCcw aria-hidden="true" />
            Reset
          </Button>
          <StatusPill tone="warn" dot={false}>
            Simulation · fake data
          </StatusPill>
        </div>

        <div className="ml-auto flex flex-wrap items-center gap-3">
          <span className="text-[15px] whitespace-nowrap">
            <span className="font-semibold">{username}</span>
            <span className="text-p-muted"> · demo</span>
          </span>
          <Button variant="panel-outline" size="lg" onClick={onGoals} className="relative gap-1.5 px-3.5" data-tour="goals">
            <Target aria-hidden="true" />
            Goals
            {goalsReady > 0 && (
              <span
                aria-label={`${goalsReady} rewards to claim`}
                className="absolute -top-1.5 -right-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-p-good px-1 font-panel-mono text-[12px] font-bold text-white"
              >
                {goalsReady}
              </span>
            )}
          </Button>
          <Button variant="panel-outline" size="icon-lg" onClick={onHelp} aria-label="Open the ops assistant tour" title="Ops assistant">
            <CircleHelp aria-hidden="true" />
          </Button>
          <Segmented value={theme} onChange={onTheme} options={THEME_OPTIONS} label="Colour theme" />
          <Button variant="panel-outline" size="lg" onClick={onLogout} className="px-4">
            Log out
          </Button>
        </div>
      </div>

      <nav
        role="tablist"
        aria-label="Panel sections"
        className="mx-auto flex max-w-[1440px] overflow-x-auto px-2 [scrollbar-width:none] sm:px-3"
      >
        {PANEL_TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={tab === item.id}
            data-tour={`tab-${item.id}`}
            onClick={() => onTab(item.id)}
            className={cn(
              "relative h-12 shrink-0 rounded-t-md px-4 text-[16px] font-medium whitespace-nowrap text-p-muted transition-colors outline-none hover:text-p-fg focus-visible:ring-2 focus-visible:ring-p-accent/50",
              "after:absolute after:inset-x-1 after:bottom-0 after:h-0.5 after:rounded-full",
              tab === item.id && "font-semibold text-p-fg after:bg-p-accent"
            )}
          >
            {item.label}
          </button>
        ))}
      </nav>
    </header>
  )
}
