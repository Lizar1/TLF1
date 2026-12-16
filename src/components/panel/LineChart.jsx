import { useElementWidth } from "@/hooks/useElementWidth"
import { cn } from "@/lib/utils"

// Rounds a maximum up to 1, 2, 2.5 or 5 times a power of ten, so axis labels look tidy.
function niceCeil(value) {
  if (value <= 0) return 0
  const power = 10 ** Math.floor(Math.log10(value))
  const step = [1, 2, 2.5, 5, 10].find((factor) => factor * power >= value)
  return step * power
}

const MAX_DOTS = 60

// Thin line chart in the panel style: light gridlines, mono axis labels, small dots, and an optional
// dashed last segment for a period that has not finished yet.
// series: [{ label, values, color }]. xTicks: [{ index, label }].
export default function LineChart({
  series,
  height = 180,
  yLabels = true,
  yFormat = (value) => String(Math.round(value)),
  xTicks = [],
  gridLines = 3,
  dots = true,
  dashLast = false,
  lastDot = false,
  min,
  max,
  ariaLabel,
  emptyText = "Collecting data…",
  className,
}) {
  const [ref, width] = useElementWidth()
  const longest = Math.max(0, ...series.map((s) => s.values.length))

  if (longest < 2) {
    return (
      <div
        ref={ref}
        className={cn("flex items-center justify-center text-[13px] text-p-muted", className)}
        style={{ height }}
      >
        {emptyText}
      </div>
    )
  }

  const all = series.flatMap((s) => s.values)
  let low = min ?? Math.min(...all)
  let high = max ?? Math.max(...all)
  if (high - low < 1e-9) high = low + (Math.abs(low) * 0.1 || 1)
  if (yLabels) {
    if (min === undefined && low >= 0) low = 0
    if (max === undefined) high = niceCeil(high)
  } else {
    const pad = (high - low) * 0.12
    if (min === undefined) low -= pad
    if (max === undefined) high += pad
  }

  const left = yLabels ? 60 : 2
  const right = lastDot ? 7 : 4
  const top = 7
  const bottom = xTicks.length > 0 ? 26 : 7
  const fullWidth = Math.max(width, 40)
  const plotWidth = fullWidth - left - right
  const plotHeight = height - top - bottom
  const x = (index, count) => left + (count === 1 ? 0 : (index / (count - 1)) * plotWidth)
  const y = (value) => top + (1 - (value - low) / (high - low)) * plotHeight
  const ticks = Array.from({ length: gridLines }, (_, k) => low + ((high - low) * k) / Math.max(1, gridLines - 1))

  return (
    // The SVG is absolutely positioned so its pixel width never stops the card from shrinking.
    <div ref={ref} className={cn("relative w-full min-w-0", className)} style={{ height }}>
      <svg
        width={fullWidth}
        height={height}
        role="img"
        aria-label={ariaLabel}
        className="absolute top-0 left-0 block overflow-visible"
      >
        {ticks.map((value) => (
          <g key={value}>
            <line x1={left} x2={fullWidth - right} y1={y(value)} y2={y(value)} stroke="var(--p-line)" strokeWidth="1" />
            {yLabels && (
              <text
                x={left - 10}
                y={y(value)}
                dy="0.35em"
                textAnchor="end"
                className="fill-p-muted font-panel-mono text-[12px]"
              >
                {yFormat(value)}
              </text>
            )}
          </g>
        ))}
        {xTicks.map((tick) => (
          <text
            key={`${tick.index}-${tick.label}`}
            x={x(tick.index, longest)}
            y={height - 6}
            textAnchor="middle"
            className="fill-p-muted font-panel-mono text-[12px]"
          >
            {tick.label}
          </text>
        ))}
        {series.map((s) => {
          const count = s.values.length
          const points = s.values.map((value, index) => [x(index, count), y(value)])
          const solid = dashLast ? points.slice(0, -1) : points
          const path = (list) => list.map(([px, py], i) => `${i === 0 ? "M" : "L"}${px.toFixed(1)},${py.toFixed(1)}`).join(" ")
          const last = points[points.length - 1]
          return (
            <g key={s.label}>
              <path d={path(solid)} fill="none" stroke={s.color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
              {dashLast && (
                <path d={path(points.slice(-2))} fill="none" stroke={s.color} strokeWidth="2" strokeDasharray="4 4" strokeLinecap="round" />
              )}
              {dots && count <= MAX_DOTS && points.map(([px, py], i) => <circle key={i} cx={px} cy={py} r="3.5" fill={s.color} />)}
              {lastDot && <circle cx={last[0]} cy={last[1]} r="4.5" fill={s.color} />}
            </g>
          )
        })}
      </svg>
    </div>
  )
}
