import { useId } from "react"
import { cn } from "@/lib/utils"

const WIDTH = 600

// Lightweight SVG line chart. `series` is a list of { label, values, color, format }.
// The first series can be drawn with a soft area fill underneath.
export default function LineChart({
  series,
  height = 150,
  min,
  max,
  area = true,
  zeroLine = false,
  startLabel,
  endLabel,
  emptyText = "Collecting data. The first point appears after one in-game hour.",
  className,
}) {
  const gradientId = useId()
  const longest = Math.max(...series.map((s) => s.values.length))

  if (longest < 2) {
    return (
      <div
        className={cn("flex items-center justify-center rounded-xl bg-muted/40 px-4 text-center text-sm text-muted-foreground", className)}
        style={{ height }}
      >
        {emptyText}
      </div>
    )
  }

  const all = series.flatMap((s) => s.values)
  let low = min ?? Math.min(...all)
  let high = max ?? Math.max(...all)
  if (zeroLine) {
    low = Math.min(low, 0)
    high = Math.max(high, 0)
  }
  if (high - low < 1e-9) {
    // A flat line: give it some room so it sits in the middle instead of on an edge.
    const room = Math.abs(high) * 0.1 || 1
    if (max === undefined) high += room
    if (min === undefined) low -= room
  }
  const pad = (high - low) * 0.08
  if (min === undefined) low -= pad
  if (max === undefined) high += pad

  const y = (value) => height - ((value - low) / (high - low)) * height
  const pathFor = (values) =>
    values
      .map((value, index) => `${index === 0 ? "M" : "L"}${((index / (values.length - 1)) * WIDTH).toFixed(1)},${y(value).toFixed(1)}`)
      .join(" ")

  const first = series[0]
  const baseline = zeroLine ? y(0) : height
  const areaPath = `${pathFor(first.values)} L${WIDTH},${baseline} L0,${baseline} Z`
  const format = first.format ?? ((value) => value.toFixed(0))

  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <div className="relative" style={{ height }}>
        <svg
          viewBox={`0 0 ${WIDTH} ${height}`}
          preserveAspectRatio="none"
          className="absolute inset-0 h-full w-full overflow-visible"
          role="img"
          aria-label={series.map((s) => s.label).join(", ")}
        >
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={first.color} stopOpacity="0.35" />
              <stop offset="100%" stopColor={first.color} stopOpacity="0" />
            </linearGradient>
          </defs>
          {[0.25, 0.5, 0.75].map((share) => (
            <line
              key={share}
              x1="0"
              x2={WIDTH}
              y1={height * share}
              y2={height * share}
              stroke="var(--color-border)"
              strokeWidth="1"
              vectorEffect="non-scaling-stroke"
            />
          ))}
          {zeroLine && (
            <line
              x1="0"
              x2={WIDTH}
              y1={baseline}
              y2={baseline}
              stroke="var(--color-muted-foreground)"
              strokeDasharray="4 4"
              strokeWidth="1"
              vectorEffect="non-scaling-stroke"
            />
          )}
          {area && <path d={areaPath} fill={`url(#${gradientId})`} />}
          {series.map((s) => (
            <path
              key={s.label}
              d={pathFor(s.values)}
              fill="none"
              stroke={s.color}
              strokeWidth={s.width ?? 2.5}
              strokeDasharray={s.dashed ? "6 5" : undefined}
              strokeLinejoin="round"
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
            />
          ))}
        </svg>
        <span className="pointer-events-none absolute top-0 left-1 rounded bg-card/85 px-1 text-xs font-semibold text-muted-foreground tabular-nums">
          {format(high)}
        </span>
        <span className="pointer-events-none absolute bottom-0 left-1 rounded bg-card/85 px-1 text-xs font-semibold text-muted-foreground tabular-nums">
          {format(low)}
        </span>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-xs font-semibold text-muted-foreground">
        <span>{startLabel}</span>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          {series.length > 1 &&
            series.map((s) => (
              <span key={s.label} className="inline-flex items-center gap-1.5">
                <span className="h-2 w-3 rounded-full" style={{ background: s.color }} />
                {s.label}
              </span>
            ))}
        </div>
        <span>{endLabel}</span>
      </div>
    </div>
  )
}
