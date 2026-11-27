import { useCallback, useEffect, useRef, useState } from "react"
import { VERBOSE_MAX_SPEED } from "@/lib/simulator/constants"
import {
  allocate,
  assignProxy,
  buyProxy,
  cancelOrders,
  changeServer,
  checkAutoPrice,
  checkLotPrice,
  createSimulation,
  defaultSettings,
  extendRent,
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

// The same seed on every reset, so runs can be compared fairly.
const SEED = 20261123
const DEFAULT_SPEED = 100
const UI_UPDATE_MS = 100
const GAME_MS_PER_MINUTE = 60000
// Time spent stepping the simulation per animation frame. Game time that does not fit is kept as a
// backlog for the next frames, never thrown away, so the clock stays exact even on a slow device.
const STEP_BUDGET_MS = 12
const RATE_CHECK_MS = 1000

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

  // Marketplace: a new lot price per unit (1 000 coins). Big changes need confirm: true.
  const changePrice = useCallback(
    (price, confirm) => {
      const result = checkLotPrice(simRef.current, settingsRef.current, price, confirm)
      if (result.ok) commit({ ...settingsRef.current, price })
      return result
    },
    [commit]
  )

  const setAutoPrice = useCallback(
    ({ enabled, min, max }) => {
      const result = checkAutoPrice(simRef.current, settingsRef.current, { enabled, min, max })
      if (result.ok) commit({ ...settingsRef.current, autoPrice: enabled, autoMin: min, autoMax: max })
      return result
    },
    [commit]
  )

  // Runs an engine action, then shows the result at once, even while the clock is paused.
  const act = useCallback(
    (action, ...args) => {
      const result = action(simRef.current, settingsRef.current, ...args)
      refresh()
      return result
    },
    [refresh]
  )

  const setServer = useCallback(
    (vpsId) => {
      const result = changeServer(simRef.current, settingsRef.current, vpsId)
      if (result.ok) commit({ ...settingsRef.current, vps: vpsId })
      return result
    },
    [commit]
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
    rent: (days) => act(rentAccount, days),
    extend: (slot, days) => act(extendRent, slot, days),
    setEnabled: (slot, enabled) => act(setAccountEnabled, slot, enabled),
    restart: (slot) => act(restartAccount, slot),
    restartScript: (slot) => act(restartScript, slot),
    setPaused: (slot, paused) => act(setPaused, slot, paused),
    setSleeping: (slot, sleeping) => act(setSleeping, slot, sleeping),
    cancelOrders: (slot) => act(cancelOrders, slot),
    transfer: (slot, units) => act(transferToBank, slot, units),
    setLabel: (slot, label) => act(setLabel, slot, label),
    assignProxy: (slot, proxyId) => act(assignProxy, slot, proxyId),
    buyProxy: (quality) => act(buyProxy, quality),
    removeProxy: (proxyId) => act(removeProxy, proxyId),
    setBotItems: (slot, items) => act(setBotItems, slot, items),
    setItemForAll: (itemId, rule) => act(setItemForAll, itemId, rule),
  }

  return { view, settings, speed, actions }
}
