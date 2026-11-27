// Saving and loading the simulator game.
// The backend keeps one save per user (PUT/GET/DELETE /api/sim/<username>). A copy also goes to this
// browser's localStorage, written synchronously when the page closes, because a request sent while the
// page unloads may not arrive. On load the newer of the two wins.

import { API_BASE } from "@/lib/config"

export const SAVE_VERSION = 4

const localKey = (username) => `sim-save:${username}`
const url = (username) => `${API_BASE}/api/sim/${encodeURIComponent(username)}`

// Numbers are rounded to 6 significant digits, which keeps the save about half the size.
function compact(key, value) {
  if (typeof value === "number" && !Number.isInteger(value)) return Number(value.toPrecision(6))
  return value
}

export function serialize(payload) {
  return JSON.stringify({ ...payload, version: SAVE_VERSION, savedAt: Date.now() }, compact)
}

function usable(save) {
  return save && save.version === SAVE_VERSION && save.sim ? save : null
}

function readLocal(username) {
  try {
    return usable(JSON.parse(localStorage.getItem(localKey(username)) ?? "null"))
  } catch {
    return null
  }
}

export function writeLocal(username, body) {
  try {
    localStorage.setItem(localKey(username), body)
  } catch {
    // Storage is full or blocked. The backend save still works.
  }
}

// Returns the newest usable save, or null for a new game.
export async function loadGame(username) {
  const local = readLocal(username)
  let remote = null
  try {
    const response = await fetch(url(username))
    if (response.ok) remote = usable((await response.json()).state)
  } catch {
    // The backend is down: fall back to the copy in this browser.
  }
  if (!remote) return local
  if (!local) return remote
  return (local.savedAt ?? 0) > (remote.savedAt ?? 0) ? local : remote
}

// Sends a save to the backend. Returns true when the backend stored it.
export async function saveGame(username, body, { keepalive = false } = {}) {
  writeLocal(username, body)
  try {
    const response = await fetch(url(username), {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body,
      // keepalive lets the request finish after the page closes, but only for small bodies (64 KB).
      keepalive: keepalive && body.length < 60000,
    })
    return response.ok
  } catch {
    return false
  }
}

export async function deleteGame(username) {
  try {
    localStorage.removeItem(localKey(username))
  } catch {
    // Nothing to remove.
  }
  try {
    await fetch(url(username), { method: "DELETE" })
  } catch {
    // The backend is down; the next save replaces the old one anyway.
  }
}
