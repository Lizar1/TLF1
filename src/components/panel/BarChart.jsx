import { useElementWidth } from "@/hooks/useElementWidth"
import { cn } from "@/lib/utils"

// Thin vertical bars, one per sample, for CPU and RAM load over time.
export default function BarChart({ values, max = 100, height = 96, ariaLabel, className }) {
  const [ref, width] = useElementWidth()
  const fullWidth = Math.max(width, 40)
  const step = fullWidth / Math.max(1, values.length)
  const barWidth = Math.max(1, step * 0.45)

  return (
    // The SVG is absolutely positioned so its pixel width never stops the card from shrinking.
    <div ref={ref} className={cn("relative w-full min-w-0", className)} style={{ height }}>
      <svg width={fullWidth} height={height} role="img" aria-label={ariaLabel} className="absolute top-0 left-0 block">
        {values.map((value, index) => {
          const barHeight = Math.max(1, (Math.min(max, Math.max(0, value)) / max) * height)
          return (
            <rect
              key={index}
              x={index * step + (step - barWidth) / 2}
              y={height - barHeight}
              width={barWidth}
              height={barHeight}
              fill="var(--p-bar)"
              opacity="0.55"
            />
          )
        })}
      </svg>
    </div>
  )
}
