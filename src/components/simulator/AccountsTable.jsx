import { Bot } from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Switch } from "@/components/ui/switch"
import InfoTip from "@/components/simulator/InfoTip"
import { formatCoins } from "@/lib/simulator/format"
import { cn } from "@/lib/utils"

const STATUS = {
  trading: { label: "Trading", dot: "bg-success animate-pulse", text: "text-success" },
  idle: { label: "Idle", dot: "bg-muted-foreground", text: "text-muted-foreground" },
  error: { label: "Error", dot: "bg-primary animate-pulse", text: "text-primary" },
  banned: { label: "Banned", dot: "bg-destructive", text: "text-destructive" },
  noram: { label: "No RAM", dot: "bg-muted-foreground/50", text: "text-muted-foreground" },
}

export default function AccountsTable({ view, actions, className }) {
  return (
    <Card className={cn("rounded-2xl", className)}>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-lg">
          <Bot className="h-5 w-5 text-primary" />
          Accounts and bots
          <InfoTip text="Every rented account runs one bot. Names are made up." />
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="max-h-[28rem] overflow-auto rounded-xl border border-border">
          <table className="w-full min-w-[34rem] text-sm">
            <thead className="sticky top-0 z-10 bg-card">
              <tr className="text-left text-xs font-bold tracking-wide text-muted-foreground uppercase">
                <th className="px-3 py-2.5 font-bold">Account</th>
                <th className="px-3 py-2.5 font-bold">Status</th>
                <th className="px-3 py-2.5 text-right font-bold">
                  <span className="inline-flex items-center gap-0.5">
                    Coins
                    <InfoTip text="Coins on the bot that have not been sent to the bank yet. A ban loses them." />
                  </span>
                </th>
                <th className="px-3 py-2.5 text-right font-bold">Earned today</th>
                <th className="px-3 py-2.5 text-center font-bold">
                  <span className="inline-flex items-center gap-0.5">
                    Proxy
                    <InfoTip text="Click to add or remove a proxy for this account." />
                  </span>
                </th>
                <th className="px-3 py-2.5 text-right font-bold">
                  <span className="inline-flex items-center gap-0.5">
                    Rent
                    <InfoTip text="Days left before this week's rent renews." />
                  </span>
                </th>
              </tr>
            </thead>
            <tbody>
              {view.accounts.map((account) => {
                const status = STATUS[account.status] ?? STATUS.idle
                const greyed = account.status === "noram" || account.status === "banned"
                return (
                  <tr
                    key={account.slot}
                    className={cn(
                      "border-t border-border transition-colors",
                      account.status === "banned" && "bg-destructive/10",
                      greyed && "text-muted-foreground"
                    )}
                  >
                    <td className={cn("px-3 py-2 font-mono font-semibold", account.status === "noram" && "opacity-50")}>
                      {account.name}
                    </td>
                    <td className="px-3 py-2">
                      <span className="flex items-center gap-2">
                        <span className={cn("size-2.5 shrink-0 rounded-full", status.dot)} />
                        <span className={cn("font-bold", status.text)}>{status.label}</span>
                        {account.note && (
                          <span className="truncate text-xs text-muted-foreground">{account.note}</span>
                        )}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-right font-semibold tabular-nums">{formatCoins(account.coins)}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{formatCoins(account.earnedToday)}</td>
                    <td className="px-3 py-2 text-center">
                      <Switch
                        checked={account.proxy}
                        onCheckedChange={(checked) => actions.setProxy(account.slot, checked)}
                        aria-label={`Proxy for ${account.name}`}
                        className="align-middle"
                      />
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums">{account.rentDaysLeft}d</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  )
}
