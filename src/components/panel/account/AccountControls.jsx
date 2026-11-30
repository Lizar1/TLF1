import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { PanelCard } from "@/components/panel/PanelCard"
import StatusPill from "@/components/panel/StatusPill"
import { NO_PROXY_BAN_MULTIPLIER, RENT_WARNING_DAYS } from "@/lib/simulator/constants"
import { clockLabel, timeOfDay } from "@/lib/simulator/engine"
import { panelCoins, panelDuration, panelRentLeft } from "@/lib/simulator/format"
import { cn } from "@/lib/utils"

const inputClass = "h-10 rounded-[10px] border-p-line bg-p-surface px-3.5 text-[15px] md:text-[15px]"

function Section({ title, children }) {
  return (
    <section className="flex flex-col gap-2.5">
      <h3 className="text-[17px] font-bold">{title}</h3>
      {children}
    </section>
  )
}

function Hint({ children, className }) {
  return <p className={cn("text-[13px] text-p-muted", className)}>{children}</p>
}

// Shows the error of the last action, if it failed.
function useActionResult() {
  const [error, setError] = useState("")
  const run = (result) => {
    setError(result?.ok === false ? result.error : "")
    return result
  }
  return [error, run]
}

// Commands card from the real panel: pause, sleep, restart the script, cancel orders, send coins to the bank.
export function CommandsCard({ account, minute, actions }) {
  const [amount, setAmount] = useState("")
  const [sent, setSent] = useState("")
  const [error, run] = useActionResult()
  const blocked = account.status === "banned" || account.disabled
  const scriptStarted = account.scriptSince <= minute

  const transfer = (event) => {
    event.preventDefault()
    const millions = Number(amount.replace(/[\s,]/g, ""))
    const result = run(actions.transfer(account.slot, millions))
    if (result.ok) {
      setSent(`Sent ${panelCoins(millions)} to the bank.`)
      setAmount("")
    } else {
      setSent("")
    }
  }

  return (
    <PanelCard className="flex flex-col gap-6 p-6">
      <Section title="Commands">
        <div className="flex flex-wrap gap-2">
          <Button
            variant="panel-outline"
            size="lg"
            className="px-4"
            disabled={blocked || account.paused}
            onClick={() => run(actions.setPaused(account.slot, true))}
          >
            Pause
          </Button>
          <Button
            variant="panel-outline"
            size="lg"
            className="px-4"
            disabled={blocked || !account.paused}
            onClick={() => run(actions.setPaused(account.slot, false))}
          >
            Resume
          </Button>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="panel-outline"
            size="lg"
            className="px-4"
            disabled={blocked || account.sleeping}
            onClick={() => run(actions.setSleeping(account.slot, true))}
          >
            Sleep (log out)
          </Button>
          <Button
            variant="panel-outline"
            size="lg"
            className="px-4"
            disabled={blocked || !account.sleeping}
            onClick={() => run(actions.setSleeping(account.slot, false))}
          >
            Wake up
          </Button>
        </div>
        <Hint>Pause stops trading but keeps the game open. Sleep logs out and frees the bot&apos;s memory.</Hint>
      </Section>

      <Section title="Script">
        <div>
          <Button
            variant="panel-outline"
            size="lg"
            className="px-4"
            disabled={blocked || account.sleeping}
            onClick={() => run(actions.restartScript(account.slot))}
          >
            Restart script
          </Button>
        </div>
        <Hint>
          {scriptStarted
            ? `running since ${timeOfDay(account.scriptSince)} (${panelDuration(minute - account.scriptSince)} ago)`
            : "starting…"}
        </Hint>
      </Section>

      <Section title="Orders">
        <div>
          <Button
            variant="panel-outline"
            size="lg"
            className="px-4"
            disabled={blocked}
            onClick={() => run(actions.cancelOrders(account.slot))}
          >
            Cancel all orders
          </Button>
        </div>
        <Hint>Collects the goods from orders first, then cancels them. No new orders for 1 hour.</Hint>
        {account.ordersPausedUntil !== null && (
          <Hint className="text-p-warn">New orders resume at {timeOfDay(account.ordersPausedUntil)}.</Hint>
        )}
      </Section>

      <Section title="Bank">
        <form onSubmit={transfer} className="flex flex-wrap gap-2">
          <label htmlFor={`transfer-${account.slot}`} className="sr-only">
            Million coins to send to the bank
          </label>
          <Input
            id={`transfer-${account.slot}`}
            inputMode="numeric"
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
            placeholder={`million coins, up to ${Math.floor(account.coins)}`}
            className={cn(inputClass, "w-56")}
          />
          <Button type="submit" variant="panel" size="lg" className="px-4" disabled={account.status === "banned"}>
            Transfer to bank
          </Button>
        </form>
        <Hint>The bank also sells on the marketplace. It has no threshold, so all its coins can be sold.</Hint>
        {sent && !error && <Hint className="text-p-good">{sent}</Hint>}
      </Section>

      {error && (
        <p role="alert" className="text-[14px] font-semibold text-p-bad">
          {error}
        </p>
      )}
    </PanelCard>
  )
}

// Account and rent card: a note, the linked proxy, the rent end date and the bot's own character.
export function AccountRentCard({ account, minute, proxies, actions, onExtend }) {
  const [label, setLabel] = useState(account.label)
  const [choosing, setChoosing] = useState(false)
  const [error, run] = useActionResult()
  const days = account.rentDaysLeft
  const rentTone = days <= 3 ? "bad" : days <= RENT_WARNING_DAYS ? "warn" : null
  const options = proxies.filter((proxy) => proxy.bot === null || proxy.bot === account.name)

  const saveLabel = () => {
    if (label !== account.label) run(actions.setLabel(account.slot, label))
  }

  const pickProxy = (proxyId) => {
    const result = run(actions.assignProxy(account.slot, proxyId))
    if (result.ok) setChoosing(false)
  }

  return (
    <PanelCard className="flex flex-col gap-5 p-6">
      <h3 className="text-[17px] font-bold">Account and rent</h3>
      <div className="grid gap-x-5 gap-y-5 sm:grid-cols-[7.5rem_1fr] sm:items-start">
        <label htmlFor={`label-${account.slot}`} className="pt-2.5 text-p-muted">
          Name
        </label>
        <div className="flex flex-col gap-1.5">
          <Input
            id={`label-${account.slot}`}
            value={label}
            maxLength={40}
            onChange={(event) => setLabel(event.target.value)}
            onBlur={saveLabel}
            onKeyDown={(event) => {
              if (event.key === "Enter") event.currentTarget.blur()
            }}
            placeholder="a note, for example “main seller”"
            className={inputClass}
          />
          <Hint>Only shown in this panel. Saved when you leave the field.</Hint>
        </div>

        <span className="pt-2.5 text-p-muted">Proxy</span>
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center gap-2">
            {account.proxy ? (
              <span className="flex h-10 items-center rounded-[10px] border border-p-line px-3.5 font-panel-mono text-[14px]">
                {account.proxy.id} · {account.proxy.country} · {account.proxy.quality}
              </span>
            ) : (
              <StatusPill tone="warn">no proxy</StatusPill>
            )}
            <Button variant="panel-outline" size="lg" className="px-4" onClick={() => setChoosing(!choosing)}>
              {choosing ? "Close" : "Change proxy"}
            </Button>
          </div>
          {choosing && (
            <div className="flex flex-wrap gap-2 rounded-xl bg-p-surface-2 p-2.5" role="group" aria-label="Choose a proxy">
              <Button
                variant="panel-outline"
                size="sm"
                disabled={!account.proxy}
                onClick={() => pickProxy(null)}
              >
                No proxy
              </Button>
              {options.map((proxy) => (
                <Button
                  key={proxy.id}
                  variant={proxy.bot === account.name ? "panel" : "panel-outline"}
                  size="sm"
                  className="font-panel-mono"
                  onClick={() => pickProxy(proxy.id)}
                >
                  {proxy.id} · {proxy.country} · {proxy.quality}
                </Button>
              ))}
              {options.length <= 1 && <Hint className="self-center px-1">No free proxies. Buy more on the Proxies tab.</Hint>}
            </div>
          )}
          <Hint>
            Without a proxy an account is banned about {NO_PROXY_BAN_MULTIPLIER} times more often. Poor proxies are riskier
            and go down more often.
          </Hint>
        </div>

        <span className="pt-2.5 text-p-muted">Rent until</span>
        <div className="flex flex-col items-start gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="flex h-10 items-center rounded-[10px] border border-p-line px-3.5 font-panel-mono text-[14px]">
              {clockLabel(account.rentUntil)}
            </span>
            {rentTone && (
              <StatusPill tone={rentTone} dot={false}>
                {panelRentLeft(days)} left
              </StatusPill>
            )}
          </div>
          <Button variant="panel" size="lg" className="px-4" onClick={onExtend}>
            Extend rent
          </Button>
          <Hint>
            {rentTone ? "The account is returned when the rent ends." : `${panelRentLeft(days)} left.`} Extending costs cash.
          </Hint>
        </div>

        <span className="text-p-muted">Bot profile</span>
        <div className="flex flex-col gap-1">
          <span>
            Efficiency <span className="font-panel-mono font-semibold">{Math.round(account.skill * 100)}%</span> ·{" "}
            {account.strategyLabel} strategy
          </span>
          <Hint>Every bot is a little different. Its profile was set when the account was rented.</Hint>
        </div>
      </div>

      {error && (
        <p role="alert" className="text-[14px] font-semibold text-p-bad">
          {error}
        </p>
      )}
      <span className="sr-only">Simulated time: {clockLabel(minute)}</span>
    </PanelCard>
  )
}
