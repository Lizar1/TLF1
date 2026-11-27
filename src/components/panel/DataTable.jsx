import { Link } from "react-router-dom"
import { cn } from "@/lib/utils"

// Panel table: uppercase mono headers on a grey band, thin row lines, numbers right-aligned in mono.

export function Table({ className, ...props }) {
  return <table className={cn("w-full border-collapse text-[15px]", className)} {...props} />
}

export function Th({ align = "left", className, ...props }) {
  return (
    <th
      scope="col"
      className={cn(
        "bg-p-surface-2 px-4 py-3 font-panel-mono text-[12px] font-medium tracking-[0.06em] whitespace-nowrap text-p-muted uppercase",
        align === "right" ? "text-right" : "text-left",
        className
      )}
      {...props}
    />
  )
}

export function Td({ align = "left", mono = false, className, ...props }) {
  return (
    <td
      className={cn(
        "border-t border-p-line px-4 py-4 align-middle",
        align === "right" && "text-right",
        mono && "font-panel-mono whitespace-nowrap tabular-nums",
        className
      )}
      {...props}
    />
  )
}

// Rounded square with two letters, then the account name in bold and a muted line under it.
// With `to`, the name is a link.
export function AccountCell({ name, subtitle, to }) {
  const initials = (subtitle || name).slice(0, 2).toUpperCase()
  return (
    <div className="flex items-center gap-3">
      <span
        aria-hidden="true"
        className="flex size-9 shrink-0 items-center justify-center rounded-[9px] bg-p-accent-soft text-[12px] font-bold text-p-accent"
      >
        {initials}
      </span>
      <span className="flex min-w-0 flex-col">
        {to ? (
          <Link to={to} className="font-bold whitespace-nowrap hover:text-p-accent hover:underline">
            {name}
          </Link>
        ) : (
          <span className="font-bold whitespace-nowrap">{name}</span>
        )}
        <span className="text-[13px] whitespace-nowrap text-p-muted">{subtitle}</span>
      </span>
    </div>
  )
}
