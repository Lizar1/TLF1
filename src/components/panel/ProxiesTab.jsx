import { useState } from "react"
import { Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogClose, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import { AccountCell, Table, Td, Th } from "@/components/panel/DataTable"
import EmptyState from "@/components/panel/EmptyState"
import { PanelCard, StatBlock } from "@/components/panel/PanelCard"
import PanelDialogContent from "@/components/panel/PanelDialog"
import StatusPill from "@/components/panel/StatusPill"
import { NO_PROXY_BAN_MULTIPLIER, PROXY_QUALITIES } from "@/lib/simulator/constants"
import { clockLabel } from "@/lib/simulator/engine"
import { panelEur } from "@/lib/simulator/format"
import { cn } from "@/lib/utils"

const QUALITY_TONE = { good: "good", average: "accent", poor: "warn" }

function QualityPill({ quality }) {
  return (
    <StatusPill tone={QUALITY_TONE[quality]} dot={false}>
      {PROXY_QUALITIES[quality].label}
    </StatusPill>
  )
}

// Pick the account a proxy should be linked to. Accounts without a proxy come first.
function LinkDialog({ proxy, accounts, onLink, onClose }) {
  const [error, setError] = useState("")
  const choices = [...accounts]
    .filter((account) => account.status !== "banned")
    .sort((a, b) => Number(Boolean(a.proxy)) - Number(Boolean(b.proxy)) || a.slot - b.slot)

  const link = (slot) => {
    const result = onLink(slot, proxy.id)
    if (result.ok) onClose()
    else setError(result.error)
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <PanelDialogContent>
        <div className="flex flex-col gap-1.5">
          <DialogTitle className="text-[19px] font-bold">Link proxy {proxy.id}</DialogTitle>
          <DialogDescription className="text-[14px] text-p-muted">
            {proxy.country} · {proxy.quality}. An account can use one proxy; its old one becomes free.
          </DialogDescription>
        </div>
        <div className="flex max-h-80 flex-col gap-2 overflow-y-auto">
          {choices.map((account) => (
            <button
              key={account.slot}
              type="button"
              onClick={() => link(account.slot)}
              disabled={account.proxy?.id === proxy.id}
              className="flex items-center justify-between gap-3 rounded-xl border border-p-line px-4 py-2.5 text-left transition-colors outline-none hover:bg-p-surface-2 focus-visible:ring-2 focus-visible:ring-p-accent/50 disabled:opacity-50"
            >
              <AccountCell name={account.name} subtitle={account.handle} />
              {account.proxy ? (
                <span className="font-panel-mono text-[13px] text-p-muted">now {account.proxy.id}</span>
              ) : (
                <StatusPill tone="warn">no proxy</StatusPill>
              )}
            </button>
          ))}
          {choices.length === 0 && <p className="text-p-muted">No accounts to link. Rent one on the Accounts tab.</p>}
        </div>
        {error && (
          <p role="alert" className="text-[14px] font-semibold text-p-bad">
            {error}
          </p>
        )}
        <div className="flex justify-end">
          <DialogClose asChild>
            <Button variant="panel-outline" size="lg" className="px-4">
              Close
            </Button>
          </DialogClose>
        </div>
      </PanelDialogContent>
    </Dialog>
  )
}

function SummaryCards({ view }) {
  const linked = view.proxies.filter((proxy) => proxy.bot).length
  const down = view.proxies.filter((proxy) => proxy.down).length
  const without = view.accounts.filter((account) => !account.proxy && account.status !== "banned").length
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <PanelCard>
        <StatBlock
          label="Proxies"
          value={view.proxies.length}
          sub={`${linked} linked · ${view.proxies.length - linked} free`}
        />
      </PanelCard>
      <PanelCard>
        <StatBlock label="Cost per month" value={panelEur(view.proxyCostPerMonth)} sub="paid per minute from cash" />
      </PanelCard>
      <PanelCard>
        <StatBlock
          label="Accounts without proxy"
          value={without}
          valueClassName={cn(without > 0 && "text-p-warn")}
          sub={without > 0 ? `banned ${NO_PROXY_BAN_MULTIPLIER}× more often` : "every account is covered"}
        />
      </PanelCard>
      <PanelCard>
        <StatBlock
          label="Down now"
          value={down}
          valueClassName={cn(down > 0 && "text-p-bad")}
          sub="a bot pauses while its proxy is down"
        />
      </PanelCard>
    </div>
  )
}

function UncoveredAccounts({ view, onLink, onBuy }) {
  const without = view.accounts.filter((account) => !account.proxy && account.status !== "banned")
  if (without.length === 0) return null
  const free = view.proxies.filter((proxy) => !proxy.bot)

  return (
    <PanelCard className="overflow-hidden p-0">
      <div className="flex flex-wrap items-baseline justify-between gap-2 px-5 pt-5 pb-4">
        <h2 className="text-[17px] font-bold">Accounts without a proxy</h2>
        <p className="text-[13px] text-p-muted">
          {free.length > 0 ? `${free.length} free ${free.length === 1 ? "proxy" : "proxies"} to link` : "No free proxies"}
        </p>
      </div>
      <div className="relative overflow-x-auto">
        <Table className="min-w-[560px]">
          <thead>
            <tr>
              <Th>Account</Th>
              <Th>Risk</Th>
              <Th>
                <span className="sr-only">Actions</span>
              </Th>
            </tr>
          </thead>
          <tbody>
            {without.map((account) => (
              <tr key={account.slot}>
                <Td>
                  <AccountCell name={account.name} subtitle={account.handle} to={`/app/accounts/${account.name}`} />
                </Td>
                <Td>
                  <StatusPill tone="warn">no proxy · ban risk ×{NO_PROXY_BAN_MULTIPLIER}</StatusPill>
                </Td>
                <Td align="right">
                  {free.length > 0 ? (
                    <Button variant="panel" size="sm" onClick={() => onLink(account.slot, free[0].id)}>
                      Link {free[0].id}
                    </Button>
                  ) : (
                    <Button variant="panel" size="sm" onClick={onBuy}>
                      <Plus aria-hidden="true" />
                      Buy proxy
                    </Button>
                  )}
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
      </div>
    </PanelCard>
  )
}

function ProxyStatus({ proxy }) {
  if (!proxy.bot) return <StatusPill tone="muted">free</StatusPill>
  if (proxy.down) return <StatusPill tone="bad">down</StatusPill>
  return <StatusPill tone="good">working</StatusPill>
}

// The "Proxies" tab: buy proxies, link them to accounts, cancel the ones you do not need.
export default function ProxiesTab({ view, actions, onBuy }) {
  const [linking, setLinking] = useState(null)
  const [error, setError] = useState("")

  const run = (result) => {
    setError(result.ok ? "" : result.error)
    return result
  }
  const link = (slot, proxyId) => run(actions.assignProxy(slot, proxyId))
  const accountOf = (proxy) => view.accounts.find((account) => account.name === proxy.bot)

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-[22px] font-bold tracking-tight">Proxies</h1>
        <Button variant="panel" size="lg" onClick={onBuy} className="ml-auto px-4" data-tour="buy-proxy">
          <Plus aria-hidden="true" />
          Buy proxy
        </Button>
      </div>

      {view.proxies.length === 0 ? (
        <EmptyState
          title="No proxies yet"
          action={
            <Button variant="panel" size="lg" onClick={onBuy} className="px-4" data-tour="buy-proxy">
              <Plus aria-hidden="true" />
              Buy proxy
            </Button>
          }
        >
          A proxy hides that all bots share one server. Without one an account is banned {NO_PROXY_BAN_MULTIPLIER} times
          more often. {view.accounts.length === 0 && "Rent an account first, then buy a proxy for it."}
        </EmptyState>
      ) : (
        <>
          <SummaryCards view={view} />
          <UncoveredAccounts view={view} onLink={link} onBuy={onBuy} />

          <PanelCard className="overflow-hidden p-0">
            <div className="relative overflow-x-auto">
              <Table className="min-w-[960px]">
                <thead>
                  <tr>
                    <Th>Proxy</Th>
                    <Th>Quality</Th>
                    <Th>Account</Th>
                    <Th>Status</Th>
                    <Th>Bought</Th>
                    <Th align="right">Cost / month</Th>
                    <Th>
                      <span className="sr-only">Actions</span>
                    </Th>
                  </tr>
                </thead>
                <tbody>
                  {view.proxies.map((proxy) => {
                    const account = accountOf(proxy)
                    return (
                      <tr key={proxy.id}>
                        <Td>
                          <span className="font-panel-mono font-semibold">{proxy.id}</span>
                          <span className="ml-2 text-[13px] text-p-muted">{proxy.country}</span>
                        </Td>
                        <Td>
                          <QualityPill quality={proxy.quality} />
                        </Td>
                        <Td>
                          {account ? (
                            <AccountCell name={account.name} subtitle={account.handle} to={`/app/accounts/${account.name}`} />
                          ) : (
                            <span className="text-p-muted">—</span>
                          )}
                        </Td>
                        <Td>
                          <ProxyStatus proxy={proxy} />
                        </Td>
                        <Td mono className="text-[13px] text-p-muted">
                          {clockLabel(proxy.boughtAt)}
                        </Td>
                        <Td align="right" mono>
                          {panelEur(proxy.costPerMonth)}
                        </Td>
                        <Td>
                          <div className="flex justify-end gap-2">
                            <Button variant="panel-outline" size="sm" onClick={() => setLinking(proxy)}>
                              {account ? "Move" : "Link"}
                            </Button>
                            {account && (
                              <Button variant="panel-outline" size="sm" onClick={() => link(account.slot, null)}>
                                Unlink
                              </Button>
                            )}
                            <Button
                              variant="panel-outline"
                              size="sm"
                              className="text-p-bad"
                              onClick={() => run(actions.removeProxy(proxy.id))}
                            >
                              Cancel
                            </Button>
                          </div>
                        </Td>
                      </tr>
                    )
                  })}
                </tbody>
              </Table>
            </div>
          </PanelCard>
          <p className="text-[13px] text-p-muted">
            Good proxies go down rarely and lower the ban risk the most. Poor ones are cheap but riskier. “Cancel” stops
            paying for a proxy; its account then runs without one.
          </p>
        </>
      )}

      {error && (
        <p role="alert" className="text-[14px] font-semibold text-p-bad">
          {error}
        </p>
      )}
      {linking && (
        <LinkDialog proxy={linking} accounts={view.accounts} onLink={link} onClose={() => setLinking(null)} />
      )}
    </div>
  )
}
