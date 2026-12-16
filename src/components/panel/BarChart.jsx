import { useElementWidth } from "@/hooks/useElementWidth"
import { cn } from "@/lib/utils"

// Vertical bars, one per value: thin ones for CPU and RAM samples, wide ones for hourly revenue.
// `slots` keeps room for that many bars, so a few values do not stretch across the whole width.
export default function BarChart({
  values,
  max = 100,
  height = 96,
  barRatio = 0.45,
  opacity = 0.55,
  slots,
  ariaLabel,
  className,
}) {
  const [ref, width] = useElementWidth()
  const fullWidth = Math.max(width, 40)
  const step = fullWidth / Math.max(1, slots ?? values.length)
  const barWidth = Math.max(1, step * barRatio)
  const top = Math.max(max, 1e-9)

  return (
    // The SVG is absolutely positioned so its pixel width never stops the card from shrinking.
    <div ref={ref} className={cn("relative w-full min-w-0", className)} style={{ height }}>
      <svg width={fullWidth} height={height} role="img" aria-label={ariaLabel} className="absolute top-0 left-0 block">
        {values.map((value, index) => {
          const barHeight = Math.max(1, (Math.min(top, Math.max(0, value)) / top) * height)
          return (
            <rect
              key={index}
              x={index * step + (step - barWidth) / 2}
              y={height - barHeight}
              width={barWidth}
              height={barHeight}
              fill="var(--p-bar)"
              opacity={opacity}
            />
          )
        })}
      </svg>
    </div>
  )
}
