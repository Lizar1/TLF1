import { useEffect, useRef, useState } from "react"

const DURATION_MS = 450

// Shows a number that glides to each new value instead of jumping.
export default function AnimatedNumber({ value, format }) {
  const [display, setDisplay] = useState(value)
  const shownRef = useRef(value)

  useEffect(() => {
    if (value === null || value === undefined) return undefined
    const from = shownRef.current ?? value
    const start = performance.now()
    let frame = 0
    const tick = (now) => {
      const t = Math.min(1, (now - start) / DURATION_MS)
      const eased = 1 - (1 - t) ** 3
      const next = from + (value - from) * eased
      shownRef.current = next
      setDisplay(next)
      if (t < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [value])

  return <span className="tabular-nums">{format(value === null || value === undefined ? null : display)}</span>
}
