import { useCallback, useEffect, useRef, useState } from "react"
import { VERBOSE_MAX_SPEED } from "@/lib/simulator/constants"
import {
  allocate,
  assignProxy,
  buyProxy,
  cancelOrders,
  changeServer,
  createSimulation,
  defaultSettings,
  extendRent,
  logEvent,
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
// Upper limit on simulated minutes per animation frame, so a slow device never freezes.
const MAX_STEPS_PER_FRAME = 3000
const MAX_FRAME_MS = 250

// A new game starts empty, with no events in any log.
function startSimulation(settings) {
  return createSimulation(SEED, settings)
}

// Runs the business simulator in the browser and gives the panel a fresh summary ten times a second.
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
      if (patch.autoPrice !== undefined && patch.autoPrice !== prev.autoPrice) {
        logEvent(simRef.current, patch.autoPrice ? "Auto-price on" : "Auto-price off", "info", "", "settings")
      }
      commit({ ...prev, ...patch })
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
    simRef.current = startSimulation(next)
    settingsRef.current = next
    setSettingsState(next)
    setView(summarize(simRef.current, next))
  }, [])

  const actions = {
    update,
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
