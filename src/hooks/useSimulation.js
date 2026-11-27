import { useCallback, useEffect, useRef, useState } from "react"
import { ITEMS, VERBOSE_MAX_SPEED } from "@/lib/simulator/constants"
import {
  allocate,
  assignProxy,
  botName,
  buyProxy,
  cancelOrders,
  changeServer,
  checkAutoPrice,
  checkLotPrice,
  createSimulation,
  defaultSettings,
  extendRent,
  logCommand,
  removeProxy,
  rentAccount,
  restartAccount,
  restartScript,
  setAccountEnabled,
  setBotItems,
  setItemForAll,
  setLabel,
  setPaused,
  setSleeping,
  stepMinute,
  summarize,
  transferToBank,
} from "@/lib/simulator/engine"
import { panelCoins, panelEur } from "@/lib/simulator/format"

// The same seed on every reset, so runs can be compared fairly.
const SEED = 20261123
const DEFAULT_SPEED = 100
const UI_UPDATE_MS = 100
const GAME_MS_PER_MINUTE = 60000
// Time spent stepping the simulation per animation frame. Game time that does not fit is kept as a
// backlog for the next frames, never thrown away, so the clock stays exact even on a slow device.
const STEP_BUDGET_MS = 12
const RATE_CHECK_MS = 1000

// Lot prices are kept per 1 000 coins; the command log shows them per 1M coins like the Marketplace tab.
const perMillion = (price) => panelEur(price * 1000)

function describeRule(itemId, rule) {
  const name = ITEMS.find((item) => item.id === itemId)?.name ?? itemId
  if (rule.enabled !== undefined) return `${name}: ${rule.enabled ? "trade" : "don't trade"}`
  return `${name}: ${rule.maxBudget === null ? "no budget limit" : `budget ≤ ${panelCoins(rule.maxBudget)}`}`
}

// A new game starts empty, with no events in any log.
function startSimulation(settings) {
  return createSimulation(SEED, settings)
}

// Runs the business simulator in the browser and gives the panel a fresh summary ten times a second.
// The clock is exact: at speed N, every real millisecond adds N game milliseconds.
export function useSimulation() {
  const [initial] = useState(() => {
    const settings = defaultSettings()
    return { settings, sim: startSimulation(settings) }
  })
  const simRef = useRef(initial.sim)
  const settingsRef = useRef(initial.settings)
  const speedRef = useRef(DEFAULT_SPEED)
  // Game milliseconds that have passed but are not yet simulated as whole minutes.
  const pendingRef = useRef(0)
  const [settings, setSettingsState] = useState(initial.settings)
  const [speed, setSpeedState] = useState(DEFAULT_SPEED)
  const [view, setView] = useState(() => summarize(initial.sim, initial.settings))

  useEffect(() => {
    let frame = 0
    let last = performance.now()
    let lastUi = 0
    // Development check: game seconds per real second, measured once a second.
    let rateSince = last
    let rateGameMs = gameMs()

    function gameMs() {
      return simRef.current.minute * GAME_MS_PER_MINUTE + pendingRef.current
    }

    const tick = (now) => {
      const realMs = now - last
      last = now
      const currentSpeed = speedRef.current
      if (currentSpeed > 0) {
        pendingRef.current += realMs * currentSpeed
        const stepSettings = { ...settingsRef.current, verbose: currentSpeed <= VERBOSE_MAX_SPEED }
        const started = performance.now()
        let steps = 0
        while (pendingRef.current >= GAME_MS_PER_MINUTE) {
          stepMinute(simRef.current, stepSettings)
          pendingRef.current -= GAME_MS_PER_MINUTE
          steps += 1
          if (steps % 32 === 0 && performance.now() - started > STEP_BUDGET_MS) break
        }
        if (steps > 0 && now - lastUi >= UI_UPDATE_MS) {
          lastUi = now
          setView(summarize(simRef.current, settingsRef.current))
        }
      }

      if (now - rateSince >= RATE_CHECK_MS) {
        const rate = (gameMs() - rateGameMs) / (now - rateSince)
        const backlogSeconds = Math.max(0, pendingRef.current - GAME_MS_PER_MINUTE) / 1000
        window.__simClock = { speed: currentSpeed, rate, backlogSeconds }
        if (import.meta.env.DEV && currentSpeed > 0) {
          console.debug(`[sim clock] ${rate.toFixed(1)} game s per real s at ${currentSpeed}×, backlog ${backlogSeconds.toFixed(0)} game s`)
        }
        rateSince = now
        rateGameMs = gameMs()
      }
      frame = requestAnimationFrame(tick)
    }

    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [])

  const refresh = useCallback(() => setView(summarize(simRef.current, settingsRef.current)), [])

  const commit = useCallback(
    (next) => {
      settingsRef.current = next
      setSettingsState(next)
      allocate(simRef.current, next)
      refresh()
    },
    [refresh]
  )

  const update = useCallback((patch) => commit({ ...settingsRef.current, ...patch }), [commit])

  // Writes a player action to the command log: done, or rejected with the reason.
  const record = useCallback((entry, result) => {
    logCommand(simRef.current, {
      ...entry,
      ok: result.ok !== false,
      detail: result.ok === false ? result.error : entry.detail ?? "",
    })
  }, [])

  // Marketplace: a new lot price per unit (1 000 coins). Big changes need confirm: true.
  const changePrice = useCallback(
    (price, confirm) => {
      const result = checkLotPrice(simRef.current, settingsRef.current, price, confirm)
      // A change waiting for confirmation is not a command yet.
      if (!result.needsConfirm) {
        record({ target: "marketplace", command: "Change lot price", detail: `${perMillion(price)} per 1M coins` }, result)
      }
      if (result.ok) commit({ ...settingsRef.current, price })
      else refresh()
      return result
    },
    [commit, record, refresh]
  )

  const setAutoPrice = useCallback(
    ({ enabled, min, max }) => {
      const result = checkAutoPrice(simRef.current, settingsRef.current, { enabled, min, max })
      const detail = enabled ? `on, ${perMillion(min)}–${perMillion(max)} per 1M coins` : "off"
      record({ target: "marketplace", command: "Auto-price", detail }, result)
      if (result.ok) commit({ ...settingsRef.current, autoPrice: enabled, autoMin: min, autoMax: max })
      else refresh()
      return result
    },
    [commit, record, refresh]
  )

  // Runs an engine action, writes it to the command log, then shows the result at once, even while
  // the clock is paused. `entry` is { target, command, detail }, or a function of the result.
  const act = useCallback(
    (entry, action, ...args) => {
      const result = action(simRef.current, settingsRef.current, ...args)
      record(typeof entry === "function" ? entry(result) : entry, result)
      refresh()
      return result
    },
    [record, refresh]
  )

  const setServer = useCallback(
    (vpsId) => {
      const result = changeServer(simRef.current, settingsRef.current, vpsId)
      record({ target: "server", command: "Change server", detail: `plan ${vpsId}` }, result)
      if (result.ok) commit({ ...settingsRef.current, vps: vpsId })
      else refresh()
      return result
    },
    [commit, record, refresh]
  )

  const setSpeed = useCallback((next) => {
    speedRef.current = next
    setSpeedState(next)
  }, [])

  const reset = useCallback(() => {
    const next = defaultSettings()
    pendingRef.current = 0
    simRef.current = startSimulation(next)
    settingsRef.current = next
    setSettingsState(next)
    setView(summarize(simRef.current, next))
  }, [])

  const actions = {
    update,
    changePrice,
    setAutoPrice,
    setServer,
    setSpeed,
    reset,
    rent: (days) =>
      act((result) => ({ target: result.name ?? "", command: "Rent account", detail: `${days} days` }), rentAccount, days),
    extend: (slot, days) =>
      act({ target: botName(slot), command: "Extend rent", detail: `${days} days` }, extendRent, slot, days),
    setEnabled: (slot, enabled) =>
      act({ target: botName(slot), command: enabled ? "Enable" : "Disable" }, setAccountEnabled, slot, enabled),
    restart: (slot) => act({ target: botName(slot), command: "Restart game" }, restartAccount, slot),
    restartScript: (slot) => act({ target: botName(slot), command: "Restart script" }, restartScript, slot),
    setPaused: (slot, paused) =>
      act({ target: botName(slot), command: paused ? "Pause" : "Resume" }, setPaused, slot, paused),
    setSleeping: (slot, sleeping) =>
      act({ target: botName(slot), command: sleeping ? "Sleep (log out)" : "Wake up" }, setSleeping, slot, sleeping),
    cancelOrders: (slot) =>
      act({ target: botName(slot), command: "Cancel all orders", detail: "no new orders for 1 hour" }, cancelOrders, slot),
    transfer: (slot, units) =>
      act({ target: botName(slot), command: "Transfer to bank", detail: panelCoins(units) }, transferToBank, slot, units),
    setLabel: (slot, label) =>
      act({ target: botName(slot), command: "Rename", detail: label ? `“${label}”` : "name cleared" }, setLabel, slot, label),
    assignProxy: (slot, proxyId) =>
      act(
        { target: botName(slot), command: proxyId ? "Link proxy" : "Unlink proxy", detail: proxyId ?? "" },
        assignProxy,
        slot,
        proxyId
      ),
    buyProxy: (quality) =>
      act(
        (result) => ({ target: result.bot ?? "", command: "Buy proxy", detail: result.id ? `${result.id}, ${quality}` : quality }),
        buyProxy,
        quality
      ),
    removeProxy: (proxyId) => act({ target: "", command: "Cancel proxy", detail: proxyId }, removeProxy, proxyId),
    setBotItems: (slot, items) => act({ target: botName(slot), command: "Save trading settings" }, setBotItems, slot, items),
    setItemForAll: (itemId, rule) =>
      act({ target: "all bots", command: "Items for all bots", detail: describeRule(itemId, rule) }, setItemForAll, itemId, rule),
  }

  return { view, settings, speed, actions }
}
