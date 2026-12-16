import { useEffect, useEffectEvent, useRef, useState } from "react"
import { Bot, Check, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { PANEL_TABS } from "@/components/panel/tabs"
import { NO_PROXY_BAN_MULTIPLIER, PROXY_QUALITIES, RENT_OPTIONS, REPLACE_COST } from "@/lib/simulator/constants"
import { panelEur } from "@/lib/simulator/format"
import { cn } from "@/lib/utils"

// "Ops assistant": a 7-step tour that points at the real buttons and waits for the player to use them,
// then short hints when something needs attention (low cash, rent ending, a ban, a busy server).
// Tour progress and dismissed hints are saved with the game.

const byQuery = (selector) => () => document.querySelector(selector)
const marketSection = (label) => () =>
  [...document.querySelectorAll('[aria-label="Marketplace section"] button')].find((button) => button.textContent.trim() === label)

const cheapestRent = RENT_OPTIONS[0]
const cheapestProxy = Math.min(...Object.values(PROXY_QUALITIES).map((plan) => plan.costPerMonth))

const STEPS = [
  {
    title: "Cash, clock and speed",
    text: `This is the game clock and your cash: you start with €25. Pick 100× so one game hour passes in 36 seconds.`,
    target: [byQuery("[data-tour=controls]")],
    done: ({ speed }) => speed === 100,
    doneText: "The game runs at 100×.",
  },
  {
    tab: "accounts",
    title: "Rent an account",
    text: `Every bot trades on a rented account, from ${panelEur(cheapestRent.price)} for ${cheapestRent.days} days. Click Rent account and confirm.`,
    target: [byQuery("[data-tour=rent]")],
    done: ({ view }) => view.accounts.length > 0,
    doneText: "Your first bot is trading.",
  },
  {
    tab: "proxies",
    title: "Buy a proxy",
    text: `Without a proxy a bot is banned ${NO_PROXY_BAN_MULTIPLIER} times more often. A proxy costs from ${panelEur(cheapestProxy)} a month and goes to a bot without one right away.`,
    target: [byQuery("[data-tour=buy-proxy]")],
    done: ({ view }) => view.proxies.some((proxy) => proxy.bot !== null),
    doneText: "The proxy is assigned to your bot.",
  },
  {
    tab: "live",
    title: "Watch it live",
    text: "The Live tab shows every trade, order and ban as it happens.",
    target: [],
    done: ({ onTab }) => onTab("live"),
    doneText: "This is the live feed.",
  },
  {
    tab: "marketplace",
    title: "Lot price and auto-price",
    text: "Here coins are sold for euros. Buyers pick the cheapest online seller first. Turn on auto-price and save: it keeps your lot just below the best competitor.",
    target: [byQuery("#auto-price"), marketSection("Overview")],
    done: ({ view }) => view.market.auto.enabled,
    doneText: "Auto-price is on.",
  },
  {
    tab: "marketplace",
    title: "Your first sale",
    text: "Coins above an account's threshold (150–200M) go on sale. Let the clock run, 1000× is faster. Each order shows up under Sales.",
    target: [marketSection("Sales")],
    done: ({ view }) => view.market.totals.orders > 0,
    doneText: "First sale done. You can see it under Sales.",
  },
  {
    title: "Goals",
    text: "Goals pay cash rewards. Open Goals and claim what you have earned.",
    target: [byQuery("[data-tour=goals]")],
    done: ({ dialog }) => dialog?.type === "goals",
    doneText: "That is the tour. Press ? at the top to see it again.",
  },
]

const tabLabel = (id) => PANEL_TABS.find((tab) => tab.id === id)?.label ?? id

// Hints for things that need attention. Each has a key, so a dismissed hint stays hidden until the
// same problem comes back on another day or on another account.
function currentHints(view, actions) {
  const day = view.day
  const hints = []
  const rentPrice = cheapestRent.price * (view.rentFactor ?? 1)
  if (view.cash < rentPrice) {
    hints.push({
      key: `cash:${day}`,
      title: "Cash is low",
      text: `You have ${panelEur(view.cash)}, less than a ${cheapestRent.days}-day rent. Withdraw the marketplace balance (${panelEur(view.market.balance)}) to cash.`,
      action: { label: "Open Marketplace", run: () => actions.selectTab("marketplace") },
    })
  }
  const ending = view.accounts.find((account) => account.rentDaysLeft <= 1 && account.status !== "banned")
  if (ending) {
    hints.push({
      key: `rent:${ending.slot}:${day}`,
      title: "Rent is ending",
      text: `${ending.name} goes back in ${Math.max(1, Math.round(ending.rentDaysLeft * 24))} game hours. Its coins move to the bank, but the bot stops trading.`,
      action: { label: "Extend rent", run: () => actions.openDialog("extend", ending.slot) },
    })
  }
  const banned = view.accounts.find((account) => account.status === "banned")
  if (banned) {
    const unprotected = view.accounts.some((account) => !account.proxy && account.status !== "banned")
    hints.push({
      key: `ban:${banned.slot}:${day}`,
      title: `${banned.name} was banned`,
      text: `Its coins are lost. A new account replaces it soon for ${panelEur(REPLACE_COST)}.${unprotected ? ` Bots without a proxy are banned ${NO_PROXY_BAN_MULTIPLIER} times more often.` : ""}`,
      action: unprotected ? { label: "Buy proxy", run: () => actions.openDialog("proxy") } : null,
    })
  }
  if (view.cpu > 85) {
    hints.push({
      key: `cpu:${day}`,
      title: `Server CPU at ${Math.round(view.cpu)}%`,
      text: "Bots slow down and crash more on a busy server. A bigger plan gives more cores and RAM.",
      action: { label: "Upgrade server", run: () => actions.openDialog("upgrade") },
    })
  }
  return hints
}

// A ring around the element the current step points at, with the rest of the page dimmed.
// It never catches clicks, so the player uses the real button underneath.
// The parent gives it a new key for each step, so `find` is read once.
function Spotlight({ find }) {
  const [rect, setRect] = useState(null)
  const [findTarget] = useState(() => find)
  const scrolled = useRef(false)

  useEffect(() => {
    const measure = () => {
      const element = findTarget()
      if (!element) return setRect(null)
      const box = element.getBoundingClientRect()
      if (box.width === 0 && box.height === 0) return setRect(null)
      if (!scrolled.current && (box.top < 0 || box.bottom > window.innerHeight)) {
        element.scrollIntoView({ block: "center", behavior: "smooth" })
      }
      scrolled.current = true
      setRect((old) =>
        old && old.top === box.top && old.left === box.left && old.width === box.width && old.height === box.height
          ? old
          : { top: box.top, left: box.left, width: box.width, height: box.height }
      )
    }
    measure()
    const timer = setInterval(measure, 150)
    return () => clearInterval(timer)
  }, [findTarget])

  if (!rect) return null
  const pad = 6
  return (
    <div
      aria-hidden="true"
      data-tour-spotlight
      className="pointer-events-none fixed z-[45] rounded-[14px] ring-2 ring-p-accent transition-all duration-200 motion-reduce:transition-none"
      style={{
        top: rect.top - pad,
        left: rect.left - pad,
        width: rect.width + pad * 2,
        height: rect.height + pad * 2,
        boxShadow: "0 0 0 9999px rgb(0 0 0 / 0.28)",
      }}
    />
  )
}

function Card({ children, className, ...props }) {
  return (
    <aside
      aria-label="Ops assistant"
      className={cn(
        "fixed right-4 bottom-4 z-[46] flex w-[min(23rem,calc(100%-2rem))] flex-col gap-3 rounded-[16px] border border-p-line bg-p-surface p-4 shadow-panel sm:right-5 sm:bottom-5",
        className
      )}
      {...props}
    >
      {children}
    </aside>
  )
}

function Header({ sub, onClose, closeLabel }) {
  return (
    <div className="flex items-center gap-2.5">
      <span className="flex size-8 items-center justify-center rounded-[10px] bg-p-accent-soft text-p-accent">
        <Bot aria-hidden="true" className="size-4.5" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[14px] font-semibold">Ops assistant</p>
        <p className="text-[12px] text-p-muted">{sub}</p>
      </div>
      <button
        type="button"
        onClick={onClose}
        aria-label={closeLabel}
        title={closeLabel}
        className="rounded-md p-1 text-p-muted outline-none hover:text-p-fg focus-visible:ring-2 focus-visible:ring-p-accent/50"
      >
        <X aria-hidden="true" className="size-4" />
      </button>
    </div>
  )
}

export default function OpsAssistant({ view, speed, tab, onDashboard, dialog, actions }) {
  const tour = view.tour
  const touring = tour.open && !tour.done
  const index = Math.min(tour.step, STEPS.length - 1)
  const step = STEPS[index]
  const ctx = { view, speed, dialog, onTab: (id) => onDashboard && tab === id }
  const done = touring && step.done(ctx)
  const needTab = step.tab && !ctx.onTab(step.tab)

  const go = (next) => {
    if (next >= STEPS.length) actions.setTour({ step: STEPS.length - 1, done: true, open: false })
    else actions.setTour({ step: Math.max(0, next) })
  }

  // A step whose action happens while it is shown moves on by itself after a moment.
  // One that was already done when it opened waits for Next, so Back still works.
  const entryKey = `${touring}-${index}`
  const [entry, setEntry] = useState({ key: entryKey, done })
  if (entry.key !== entryKey) setEntry({ key: entryKey, done })
  const advance = useEffectEvent(() => go(index + 1))
  const waiting = touring && done && entry.key === entryKey && !entry.done
  useEffect(() => {
    if (!waiting) return
    const timer = setTimeout(advance, 1200)
    return () => clearTimeout(timer)
  }, [waiting, index])

  if (touring) {
    const find = needTab ? byQuery(`[data-tour=tab-${step.tab}]`) : step.target.length ? () => step.target.map((get) => get()).find(Boolean) : null
    const last = index === STEPS.length - 1
    return (
      <>
        {find && !dialog && !done && <Spotlight key={`${index}-${needTab}`} find={find} />}
        <Card data-tour-step={index + 1}>
          <Header sub={`Step ${index + 1} of ${STEPS.length}`} onClose={() => actions.setTour({ done: true, open: false })} closeLabel="Skip the tour" />
          <div className="flex gap-1" aria-hidden="true">
            {STEPS.map((_, dot) => (
              <span key={dot} className={cn("h-1 flex-1 rounded-full", dot <= index ? "bg-p-accent" : "bg-p-surface-2")} />
            ))}
          </div>
          <div className="flex flex-col gap-1" aria-live="polite">
            <p className="font-semibold">{step.title}</p>
            <p className="text-[14px] text-p-muted">{step.text}</p>
            {needTab && !done && (
              <p className="text-[14px] font-medium text-p-accent">First open the {tabLabel(step.tab)} tab.</p>
            )}
            {done && (
              <p className="flex items-center gap-1.5 text-[14px] font-medium text-p-good">
                <Check aria-hidden="true" className="size-4" />
                {step.doneText}
              </p>
            )}
          </div>
          <div className="flex items-center gap-2">
            <Button variant="panel-outline" size="sm" onClick={() => actions.setTour({ done: true, open: false })}>
              Skip
            </Button>
            <Button variant="panel-outline" size="sm" className="ml-auto" disabled={index === 0} onClick={() => go(index - 1)}>
              Back
            </Button>
            <Button variant={done ? "panel" : "panel-outline"} size="sm" onClick={() => go(index + 1)}>
              {last ? "Finish" : "Next"}
            </Button>
          </div>
        </Card>
      </>
    )
  }

  const dismissed = tour.dismissed ?? {}
  const hint = currentHints(view, actions).find((item) => !dismissed[item.key])
  if (!hint) return null
  const dismiss = () => actions.setTour({ dismissed: { ...dismissed, [hint.key]: true } })
  return (
    <Card role="status" className="border-p-warn">
      <Header sub="Needs your attention" onClose={dismiss} closeLabel="Dismiss hint" />
      <div className="flex flex-col gap-1">
        <p className="font-semibold">{hint.title}</p>
        <p className="text-[14px] text-p-muted">{hint.text}</p>
      </div>
      <div className="flex items-center justify-end gap-2">
        <Button variant="panel-outline" size="sm" onClick={dismiss}>
          Dismiss
        </Button>
        {hint.action && (
          <Button
            variant="panel"
            size="sm"
            onClick={() => {
              hint.action.run()
              dismiss()
            }}
          >
            {hint.action.label}
          </Button>
        )}
      </div>
    </Card>
  )
}
