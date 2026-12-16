import { useCallback, useEffect, useRef, useState } from "react"
import { ITEMS, VERBOSE_MAX_SPEED } from "@/lib/simulator/constants"
import {
  allocate,
  assignProxy,
  botName,
  buyProxy,
  cancelOrders,
  changeServer,
  changeLotPrice,
  claimGoalReward,
  createSimulation,
  defaultSettings,
  extendRent,
  logCommand,
  removeProxy,
  rentAccount,
  restartAccount,
  restartScript,
  setAccountEnabled,
  setAccountMarket,
  setAutoPrice as setAutoPriceRules,
  setBotItems,
  setItemForAll,
  setLabel,
  setPaused,
  setSleeping,
  setStockLimit,
  setTour as setTourState,
  stepMinute,
  summarize,
  transferToBank,
  updateGoals,
  withdrawMarket,
} from "@/lib/simulator/engine"
import { panelCoins, panelEur } from "@/lib/simulator/format"
import { deleteGame, loadGame, saveGame, serialize, writeLocal } from "@/lib/simulator/persistence"
import { getUsername } from "@/lib/auth"

// The same seed on every reset, so runs can be compared fairly.
const SEED = 20261123
// A new game starts paused: the first step of the ops assistant tour asks the player to pick 100×.
const DEFAULT_SPEED = 0
const UI_UPDATE_MS = 100
const GAME_MS_PER_MINUTE = 60000
// Time spent stepping the simulation per animation frame. Game time that does not fit is kept as a
// backlog for the next frames, never thrown away, so the clock stays exact even on a slow device.
const STEP_BUDGET_MS = 12
const RATE_CHECK_MS = 1000
// The game is saved to the backend this often (real time) while anything changes.
const SAVE_EVERY_MS = 5000

// Lot prices are euros per 1M coins.
const perMillion = (price) => panelEur(price)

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
// For a logged-in user the game is loaded from the backend first and saved back every few seconds.
export function useSimulation() {
  const [username] = useState(() => getUsername())
  // Until the saved game is loaded the clock stands still, so a fresh game never overwrites it.
  const [ready, setReady] = useState(!username)
  const readyRef = useRef(!username)
  // Bumped by every player action, so a paused game is still saved after a change.
  const changesRef = useRef(0)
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
      const currentSpeed = readyRef.current ? speedRef.current : 0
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

  // ---------- Saving ----------

  const snapshot = useCallback(
    () =>
      serialize({
        sim: simRef.current,
        settings: settingsRef.current,
        speed: speedRef.current,
        pendingMs: pendingRef.current,
      }),
    []
  )

  const lastSavedRef = useRef({ minute: -1, changes: -1 })
  const saveNow = useCallback(
    async ({ keepalive = false } = {}) => {
      if (!username || !readyRef.current) return false
      lastSavedRef.current = { minute: simRef.current.minute, changes: changesRef.current }
      return saveGame(username, snapshot(), { keepalive })
    },
    [snapshot, username]
  )

  // Load the saved game once, then keep saving while anything changes.
  useEffect(() => {
    if (!username) return undefined
    let cancelled = false
    loadGame(username).then((saved) => {
      if (cancelled) return
      if (saved) {
        const nextSettings = { ...defaultSettings(), ...saved.settings }
        simRef.current = saved.sim
        settingsRef.current = nextSettings
        pendingRef.current = Math.min(saved.pendingMs ?? 0, GAME_MS_PER_MINUTE)
        speedRef.current = saved.speed ?? DEFAULT_SPEED
        allocate(simRef.current, nextSettings)
        setSettingsState(nextSettings)
        setSpeedState(speedRef.current)
        setView(summarize(simRef.current, nextSettings))
      }
      readyRef.current = true
      setReady(true)
    })
    return () => {
      cancelled = true
    }
  }, [username])

  useEffect(() => {
    if (!username) return undefined
    const timer = setInterval(() => {
      const last = lastSavedRef.current
      if (simRef.current.minute !== last.minute || changesRef.current !== last.changes) saveNow()
    }, SAVE_EVERY_MS)
    const onHide = () => {
      if (document.visibilityState === "hidden") saveNow({ keepalive: true })
    }
    // When the page closes, a request may not arrive, so the copy in this browser is written right away.
    const onUnload = () => {
      if (!readyRef.current) return
      writeLocal(username, snapshot())
      saveNow({ keepalive: true })
    }
    document.addEventListener("visibilitychange", onHide)
    window.addEventListener("pagehide", onUnload)
    window.addEventListener("beforeunload", onUnload)
    return () => {
      clearInterval(timer)
      document.removeEventListener("visibilitychange", onHide)
      window.removeEventListener("pagehide", onUnload)
      window.removeEventListener("beforeunload", onUnload)
      // Leaving the panel (for example Log out) saves one last time.
      onUnload()
    }
  }, [saveNow, snapshot, username])

  // Development and test check: measures game seconds over a stretch of real time.
  // At 1000× over 10 real seconds the clock must move 10 000 ± 200 game seconds.
  const measureClock = useCallback((realSeconds = 10) => {
    const gameMs = () => simRef.current.minute * GAME_MS_PER_MINUTE + pendingRef.current
    const startGame = gameMs()
    const startReal = performance.now()
    return new Promise((resolve) => {
      setTimeout(() => {
        const real = (performance.now() - startReal) / 1000
        const game = (gameMs() - startGame) / 1000
        const expected = real * speedRef.current
        const tolerance = Math.max(200 * (real / 10), expected * 0.02)
        resolve({ realSeconds: real, gameSeconds: game, expected, tolerance, pass: Math.abs(game - expected) <= tolerance })
      }, realSeconds * 1000)
    })
  }, [])

  useEffect(() => {
    window.__simClockTest = measureClock
  }, [measureClock])

  const refresh = useCallback(() => {
    changesRef.current += 1
    setView(summarize(simRef.current, settingsRef.current))
  }, [])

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

  // Marketplace: a new lot price (euros per 1M coins). A change over 30% needs confirm: true.
  const changePrice = useCallback(
    (price, confirm) => {
      const result = changeLotPrice(simRef.current, settingsRef.current, price, confirm)
      // A change waiting for confirmation is not a command yet.
      if (!result.needsConfirm) {
        record({ target: "marketplace", command: "Change lot price", detail: `${perMillion(price)} per 1M coins` }, result)
      }
      refresh()
      return result
    },
    [record, refresh]
  )

  // Runs an engine action, writes it to the command log, then shows the result at once, even while
  // the clock is paused. `entry` is { target, command, detail }, or a function of the result.
  const act = useCallback(
    (entry, action, ...args) => {
      const result = action(simRef.current, settingsRef.current, ...args)
      record(typeof entry === "function" ? entry(result) : entry, result)
      updateGoals(simRef.current)
      refresh()
      return result
    },
    [record, refresh]
  )

  const setServer = useCallback(
    (vpsId) => {
      const result = changeServer(simRef.current, settingsRef.current, vpsId)
      record({ target: "server", command: "Change server", detail: `plan ${vpsId}` }, result)
      updateGoals(simRef.current)
      if (result.ok) commit({ ...settingsRef.current, vps: vpsId })
      else refresh()
      return result
    },
    [commit, record, refresh]
  )

  const setSpeed = useCallback((next) => {
    speedRef.current = next
    changesRef.current += 1
    setSpeedState(next)
  }, [])

  // Reset starts a new game and deletes the saved one, then saves the new game.
  const reset = useCallback(async () => {
    const next = defaultSettings()
    pendingRef.current = 0
    speedRef.current = DEFAULT_SPEED
    setSpeedState(DEFAULT_SPEED)
    simRef.current = startSimulation(next)
    settingsRef.current = next
    setSettingsState(next)
    setView(summarize(simRef.current, next))
    if (username) {
      await deleteGame(username)
      saveNow()
    }
  }, [saveNow, username])

  const actions = {
    update,
    changePrice,
    setServer,
    setSpeed,
    reset,
    setAutoPrice: (rules) =>
      act(
        {
          target: "marketplace",
          command: "Auto-price",
          detail: rules.enabled ? `on, ${perMillion(rules.min)}–${perMillion(rules.max)} per 1M coins, step ${perMillion(rules.step)}` : "off",
        },
        setAutoPriceRules,
        rules
      ),
    setStockLimit: (units) =>
      act({ target: "marketplace", command: "Stock limit", detail: units > 0 ? panelCoins(units) : "no limit" }, setStockLimit, units),
    withdraw: () =>
      act((result) => ({ target: "marketplace", command: "Withdraw to cash", detail: result.ok ? perMillion(result.amount) : "" }), withdrawMarket),
    setAccountMarket: (slot, on) =>
      act({ target: botName(slot), command: on ? "Marketplace on" : "Marketplace off" }, setAccountMarket, slot, on),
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
    claimGoal: (id) =>
      act((result) => ({ target: "goals", command: "Claim reward", detail: result.ok ? result.goal.title : id }), claimGoalReward, id),
    // The tour is not a game command, so it skips the command log.
    setTour: (tour) => {
      setTourState(simRef.current, settingsRef.current, tour)
      refresh()
    },
  }

  return { view, settings, speed, actions, ready, saveNow, measureClock }
}
