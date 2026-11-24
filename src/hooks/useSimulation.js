import { useCallback, useEffect, useRef, useState } from "react"
import { VERBOSE_MAX_SPEED } from "@/lib/simulator/constants"
import {
  allocate,
  botName,
  changeServer,
  createSimulation,
  defaultSettings,
  extendRent,
  logEvent,
  rentAccount,
  restartAccount,
  setAccountEnabled,
  stepMinute,
  strategyById,
  summarize,
} from "@/lib/simulator/engine"

// The same seed on every reset, so runs can be compared fairly.
const SEED = 20261123
const DEFAULT_SPEED = 100
const UI_UPDATE_MS = 100
// Upper limit on simulated minutes per animation frame, so a slow device never freezes.
const MAX_STEPS_PER_FRAME = 3000
const MAX_FRAME_MS = 250

function startSimulation(settings) {
  const sim = createSimulation(SEED, settings)
  logEvent(sim, "Simulation started. Every number here is made up.", "info")
  return sim
}

// Runs the business simulator in the browser and gives the dashboard a fresh summary ten times a second.
export function useSimulation() {
  const [initial] = useState(() => {
    const settings = defaultSettings()
    return { settings, sim: startSimulation(settings) }
  })
  const simRef = useRef(initial.sim)
  const settingsRef = useRef(initial.settings)
  const speedRef = useRef(DEFAULT_SPEED)
  const [settings, setSettingsState] = useState(initial.settings)
  const [speed, setSpeedState] = useState(DEFAULT_SPEED)
  const [view, setView] = useState(() => summarize(initial.sim, initial.settings))

  useEffect(() => {
    let frame = 0
    let last = performance.now()
    let carry = 0
    let lastUi = 0

    const tick = (now) => {
      const elapsed = Math.min(now - last, MAX_FRAME_MS)
      last = now
      const currentSpeed = speedRef.current
      if (currentSpeed > 0) {
        carry += (elapsed * currentSpeed) / 60000
        const steps = Math.min(Math.floor(carry), MAX_STEPS_PER_FRAME)
        carry = Math.min(carry - steps, 1)
        if (steps > 0) {
          const stepSettings = { ...settingsRef.current, verbose: currentSpeed <= VERBOSE_MAX_SPEED }
          for (let i = 0; i < steps; i++) stepMinute(simRef.current, stepSettings)
          if (now - lastUi >= UI_UPDATE_MS || currentSpeed <= 10) {
            lastUi = now
            setView(summarize(simRef.current, settingsRef.current))
          }
        }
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

  const update = useCallback(
    (patch) => {
      const prev = settingsRef.current
      if (patch.strategy && patch.strategy !== prev.strategy) {
        logEvent(simRef.current, `Bots now use the ${strategyById(patch.strategy).label} strategy`, "info")
      }
      if (patch.autoPrice !== undefined && patch.autoPrice !== prev.autoPrice) {
        logEvent(simRef.current, patch.autoPrice ? "Auto-price on" : "Auto-price off", "info")
      }
      commit({ ...prev, ...patch })
    },
    [commit]
  )

  const setItem = useCallback(
    (itemId, enabled) => {
      const prev = settingsRef.current
      commit({ ...prev, items: { ...prev.items, [itemId]: enabled } })
    },
    [commit]
  )

  const setProxy = useCallback(
    (slot, enabled) => {
      const prev = settingsRef.current
      const proxies = [...prev.proxies]
      proxies[slot] = enabled
      logEvent(simRef.current, `Proxy ${enabled ? "on" : "off"}`, enabled ? "info" : "warn", botName(slot))
      commit({ ...prev, proxies })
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

  const rent = useCallback((days) => act(rentAccount, days), [act])
  const extend = useCallback((slot, days) => act(extendRent, slot, days), [act])
  const setEnabled = useCallback((slot, enabled) => act(setAccountEnabled, slot, enabled), [act])
  const restart = useCallback((slot) => act(restartAccount, slot), [act])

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
    simRef.current = startSimulation(next)
    settingsRef.current = next
    setSettingsState(next)
    setView(summarize(simRef.current, next))
  }, [])

  return {
    view,
    settings,
    speed,
    actions: { update, setItem, setProxy, rent, extend, setEnabled, restart, setServer, setSpeed, reset },
  }
}
