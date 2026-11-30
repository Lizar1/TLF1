// Seeded random numbers for the simulator. The seed lives in the game state, so a saved game continues
// the same sequence after a reload.

// mulberry32: a small seeded random generator.
export function random(state) {
  state.seed = (state.seed + 0x6d2b79f5) | 0
  let t = state.seed
  t = Math.imul(t ^ (t >>> 15), t | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

// Roughly bell-shaped noise between -1 and 1.
export function noise(state) {
  return (random(state) + random(state) + random(state) - 1.5) / 1.5
}

// A whole number of events from an expected rate, for example 2.3 gives 2 or sometimes 3.
export function draw(state, expected) {
  return Math.floor(expected) + (random(state) < expected % 1 ? 1 : 0)
}

export function pickOne(state, list) {
  return list[Math.floor(random(state) * list.length)]
}

const ID_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"

// An order number like "UDGEL4NF".
export function randomId(state, length = 8) {
  let id = ""
  for (let i = 0; i < length; i++) id += ID_CHARS[Math.floor(random(state) * ID_CHARS.length)]
  return id
}

const SYLLABLES = ["ko", "di", "ne", "va", "rex", "lu", "mi", "zor", "ta", "ki", "bel", "fen", "dra", "sy", "no", "qua", "pi", "ver", "lo", "ga", "tro", "mel", "zu", "ka", "vin", "sha", "pol", "ri"]

// An invented nickname, for buyers and other sellers. Never a real person.
export function randomNick(state) {
  const parts = 2 + Math.floor(random(state) * 2)
  let nick = ""
  for (let i = 0; i < parts; i++) nick += pickOne(state, SYLLABLES)
  const style = random(state)
  if (style < 0.3) nick = nick[0].toUpperCase() + nick.slice(1)
  if (style > 0.55) nick += String(Math.floor(random(state) * 900) + 10)
  else if (style > 0.45) nick += "_" + pickOne(state, SYLLABLES)
  return nick
}
