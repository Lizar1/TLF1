import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { cn } from "@/lib/utils"

// Grey pill group where the active item is white with a shadow ("6 h / 12 h / 24 h / Week").
// options: [{ value, label, ariaLabel? }]. Values can be strings or numbers.
export default function Segmented({ value, onChange, options, label, size = "md", className }) {
  const handleChange = (next) => {
    const option = options.find((item) => String(item.value) === next)
    if (option) onChange(option.value)
  }

  return (
    <ToggleGroup
      type="single"
      value={String(value)}
      onValueChange={handleChange}
      aria-label={label}
      className={cn("gap-0.5 rounded-[12px] bg-p-surface-2 p-1", className)}
    >
      {options.map((option) => (
        <ToggleGroupItem
          key={option.value}
          value={String(option.value)}
          aria-label={option.ariaLabel}
          className={cn(
            "h-8 min-w-0 flex-none rounded-[9px] px-3 text-[14px] font-medium text-p-muted",
            "hover:bg-transparent hover:text-p-fg",
            "data-[state=on]:bg-p-surface data-[state=on]:font-semibold data-[state=on]:text-p-fg",
            "data-[state=on]:shadow-[0_1px_2px_#12201f1f,0_2px_6px_#12201f12]",
            size === "sm" && "h-7 px-2.5 text-[13px]"
          )}
        >
          {option.label}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  )
}
