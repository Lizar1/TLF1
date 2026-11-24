import { useState } from "react"
import { ChevronDown, Pause, RotateCcw, SlidersHorizontal } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"
import { Slider } from "@/components/ui/slider"
import { Switch } from "@/components/ui/switch"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import InfoTip from "@/components/simulator/InfoTip"
import {
  ACCOUNT_RENT_PER_WEEK,
  AUTO_PRICE_FLOOR,
  BOT_RAM_GB,
  ITEMS,
  MAX_ACCOUNTS,
  MIN_ACCOUNTS,
  PRESETS,
  PRICE_MAX,
  PRICE_MIN,
  PRICE_STEP,
  PROXY_COST_PER_MONTH,
  SPEEDS,
  STRATEGIES,
  VPS_SIZES,
} from "@/lib/simulator/constants"
import { strategyById } from "@/lib/simulator/engine"
import { formatEur, formatPrice } from "@/lib/simulator/format"
import { cn } from "@/lib/utils"

function Step({ number, title, tip, children, aside }) {
  return (
    <section className="flex flex-col gap-3 border-t border-border pt-5 first:border-t-0 first:pt-0">
      <div className="flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-1 text-base font-bold">
          {number && (
            <span className="mr-1 inline-flex size-6 items-center justify-center rounded-full bg-muted text-xs font-extrabold text-muted-foreground">
              {number}
            </span>
          )}
          {title}
          {tip && <InfoTip text={tip} />}
        </h3>
        {aside}
      </div>
      {children}
    </section>
  )
}

function speedLabel(speed) {
  return speed === 0 ? "Pause" : `${speed.toLocaleString("en-US")}×`
}

export default function ControlPanel({ view, settings, speed, actions, className }) {
  const [advancedOpen, setAdvancedOpen] = useState(false)
  const strategy = strategyById(settings.strategy)
  const allProxies = view.withoutProxy === 0
  const tooMany = settings.accounts - view.capacity

  return (
    <Card className={cn("rounded-2xl sm:rounded-3xl", className)}>
      <CardHeader className="pb-4">
        <CardTitle className="flex items-center gap-2 text-xl font-extrabold">
          <SlidersHorizontal className="h-5 w-5 text-primary" />
          Run your business
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-5">
        <Step
          title="Time"
          tip="Speed up the clock. At 10000×, one in-game day passes in about 9 seconds."
          aside={
            <Button variant="outline" size="sm" onClick={actions.reset} className="gap-1.5">
              <RotateCcw />
              Reset
            </Button>
          }
        >
          <div className="rounded-xl bg-muted/50 px-4 py-3 text-center">
            <div className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">In-game clock</div>
            <div className="text-2xl font-extrabold tabular-nums">{view.clock}</div>
          </div>
          <ToggleGroup
            type="single"
            value={String(speed)}
            onValueChange={(value) => value && actions.setSpeed(Number(value))}
            className="grid w-full grid-cols-6"
            size="sm"
            aria-label="Simulation speed"
          >
            {SPEEDS.map((option) => (
              <ToggleGroupItem
                key={option}
                value={String(option)}
                aria-label={speedLabel(option)}
                className="px-1 text-xs"
              >
                {option === 0 ? <Pause /> : speedLabel(option)}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </Step>

        <Step title="Quick start" tip="Each preset restarts the simulation with a ready-made setup.">
          <div className="grid grid-cols-3 gap-2">
            {PRESETS.map((preset) => (
              <Button
                key={preset.id}
                variant="secondary"
                onClick={() => actions.applyPreset(preset.id)}
                className="h-auto flex-col gap-0 py-2 whitespace-normal"
              >
                <span className="font-bold">{preset.label}</span>
                <span className="text-xs text-muted-foreground">{preset.detail}</span>
              </Button>
            ))}
          </div>
        </Step>

        <Step
          number={1}
          title="Server"
          tip={`All bots run on one rented server. Each bot needs ${BOT_RAM_GB} GB of memory (RAM).`}
        >
          <ToggleGroup
            type="single"
            value={settings.vps}
            onValueChange={(value) => value && actions.update({ vps: value })}
            className="grid w-full grid-cols-4"
            size="lg"
            aria-label="Server size"
          >
            {VPS_SIZES.map((vps) => (
              <ToggleGroupItem key={vps.id} value={vps.id} className="h-auto flex-col gap-0 py-2">
                <span className="text-base font-extrabold">{vps.id}</span>
                <span className="text-[11px] font-semibold opacity-80">{vps.ramGb} GB</span>
                <span className="text-[11px] font-semibold opacity-80">€{vps.costPerMonth}/mo</span>
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
          <p className="text-sm text-muted-foreground">
            Fits <span className="font-bold text-foreground">{view.capacity} bots</span> at {BOT_RAM_GB} GB each.
          </p>
        </Step>

        <Step
          number={2}
          title="Accounts"
          tip={`Game accounts you rent, ${formatEur(ACCOUNT_RENT_PER_WEEK, 0)} a week each. Every account runs one trading bot.`}
          aside={<span className="text-2xl font-extrabold tabular-nums">{settings.accounts}</span>}
        >
          <Slider
            min={MIN_ACCOUNTS}
            max={MAX_ACCOUNTS}
            step={1}
            value={[settings.accounts]}
            onValueChange={([value]) => actions.update({ accounts: value })}
            aria-label="Accounts rented"
          />
          <p className="text-sm text-muted-foreground">
            Rent: {formatEur(settings.accounts * ACCOUNT_RENT_PER_WEEK, 0)} per week.
          </p>
          {tooMany > 0 && (
            <p className="rounded-lg bg-destructive/15 px-3 py-2 text-sm font-semibold text-destructive">
              {tooMany} bot{tooMany > 1 ? "s" : ""} can't run: not enough RAM.
            </p>
          )}
        </Step>

        <Step
          number={3}
          title="Proxies"
          tip={`A proxy hides that all bots share one server. Without one, a bot is banned 5 times more often. ${formatEur(PROXY_COST_PER_MONTH)} per month.`}
        >
          <label className="flex items-center justify-between gap-3 rounded-xl bg-muted/50 px-4 py-3">
            <span className="flex flex-col">
              <span className="font-bold">Proxy for every account</span>
              <span className="text-sm text-muted-foreground">
                {settings.accounts - view.withoutProxy} of {settings.accounts} protected
              </span>
            </span>
            <Switch checked={allProxies} onCheckedChange={actions.setAllProxies} aria-label="Proxy for every account" />
          </label>
          <p className="text-xs text-muted-foreground">You can also switch single proxies in the accounts table.</p>
        </Step>

        <Step
          number={4}
          title="Bot strategy"
          tip="How boldly the bots trade. Bolder bots earn more, but get banned and crash more often."
        >
          <ToggleGroup
            type="single"
            value={settings.strategy}
            onValueChange={(value) => value && actions.update({ strategy: value })}
            className="grid w-full grid-cols-3"
            aria-label="Bot strategy"
          >
            {STRATEGIES.map((option) => (
              <ToggleGroupItem key={option.id} value={option.id}>
                {option.label}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
          <p className="text-sm text-muted-foreground">{strategy.description}</p>
        </Step>

        <Step
          number={5}
          title="Coin price"
          tip="What you charge buyers for 1 million coins. Cheaper than the competitor brings many orders; pricier brings few."
          aside={<span className="text-xl font-extrabold tabular-nums">{formatPrice(view.price)}</span>}
        >
          <Slider
            min={PRICE_MIN}
            max={PRICE_MAX}
            step={PRICE_STEP}
            value={[settings.price]}
            onValueChange={([value]) => actions.update({ price: Number(value.toFixed(4)) })}
            disabled={settings.autoPrice}
            aria-label="Coin price in euros per 1 million coins"
          />
          <div className="flex items-center justify-between text-sm text-muted-foreground">
            <span>per 1M coins</span>
            <span>
              Competitor: <span className="font-bold text-foreground tabular-nums">{formatPrice(view.competitor)}</span>
            </span>
          </div>
        </Step>

        <Collapsible open={advancedOpen} onOpenChange={setAdvancedOpen} className="border-t border-border pt-4">
          <CollapsibleTrigger asChild>
            <Button variant="ghost" className="w-full justify-between px-2 text-base font-bold">
              Advanced
              <ChevronDown className={cn("transition-transform", advancedOpen && "rotate-180")} />
            </Button>
          </CollapsibleTrigger>
          <CollapsibleContent className="flex flex-col gap-4 pt-3">
            <div className="flex flex-col gap-2">
              <div className="flex items-center gap-1 text-sm font-bold">
                Items the bots trade
                <InfoTip text="Each item is another way to earn. Fast items sell often with a small profit; slow ones rarely." />
              </div>
              {ITEMS.map((item) => (
                <label key={item.id} className="flex items-center justify-between gap-3 rounded-lg bg-muted/50 px-3 py-2">
                  <span className="flex items-center gap-2 font-semibold">
                    {item.name}
                    <Badge variant="outline">{item.speed}</Badge>
                  </span>
                  <Switch
                    checked={settings.items[item.id]}
                    onCheckedChange={(checked) => actions.setItem(item.id, checked)}
                    aria-label={`Trade ${item.name}`}
                  />
                </label>
              ))}
            </div>
            <label className="flex items-center justify-between gap-3 rounded-lg bg-muted/50 px-3 py-2">
              <span className="flex flex-col">
                <span className="flex items-center gap-1 font-semibold">
                  Auto-price
                  <InfoTip
                    text={`Always sell a little cheaper than the competitor, but never below ${formatPrice(AUTO_PRICE_FLOOR)}.`}
                  />
                </span>
                <span className="text-xs text-muted-foreground">Follows the competitor</span>
              </span>
              <Switch
                checked={settings.autoPrice}
                onCheckedChange={(checked) => actions.update({ autoPrice: checked })}
                aria-label="Auto-price"
              />
            </label>
          </CollapsibleContent>
        </Collapsible>
      </CardContent>
    </Card>
  )
}
