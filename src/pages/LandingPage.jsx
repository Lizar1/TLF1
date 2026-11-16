import { useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { CircleAlert, CircleCheck, Coins, Store, TrendingUp, Users, Zap } from "lucide-react"
import { cn } from "@/lib/utils"
import { config } from "@/lib/config"

const { brandName, apiBaseUrl, stats, reviews } = config

// One tile per question an adult would ask. "span" is the tile's width on wide screens,
// where the grid has six columns.
const questionTiles = [
  {
    icon: Coins,
    title: "What I sell",
    body: (
      <>
        Virtual currency for an online game. Players use this{" "}
        <span className="whitespace-nowrap">in-game</span> money to buy items.
      </>
    ),
    span: "lg:col-span-2",
  },
  {
    icon: TrendingUp,
    title: "Where it comes from",
    body: "My accounts trade on the game's own market. They buy low, sell higher and collect the profit as currency.",
    span: "lg:col-span-2",
  },
  {
    icon: Users,
    title: "Who buys it",
    body: "Players who want to progress faster. They pay to save hours of playing.",
    span: "lg:col-span-2",
  },
  {
    icon: Store,
    title: "How they buy",
    body: "Through an online marketplace, like eBay for gamers. Software delivers the currency automatically and instantly.",
    span: "lg:col-span-3",
  },
  {
    icon: Zap,
    title: "Why me",
    body: "Instant automated delivery. Most sellers deliver by hand, so I can charge more and still win orders.",
    span: "sm:col-span-2 lg:col-span-3",
  },
]

const statItems = [
  { value: stats.rating, label: "Rating out of 5" },
  { value: stats.reviewCount, label: "Customer reviews" },
  { value: stats.ordersCompleted, label: "Completed orders" },
  { value: stats.repeatCustomerRate, label: "Buy again" },
]

const wishlistMessages = {
  success: { icon: CircleCheck, text: "Thank you. You are on the list." },
  error: { icon: CircleAlert, text: "Something went wrong. Please try again later." },
}

function Tile({ className, ...props }) {
  return (
    <Card
      className={cn("rounded-2xl border-0 p-6 shadow-none sm:rounded-3xl sm:p-8", className)}
      {...props}
    />
  )
}

function Hero() {
  return (
    <Tile className="col-span-full flex flex-col justify-end gap-5 sm:p-12 lg:min-h-104 lg:p-16">
      <h1 className="text-hero font-extrabold tracking-tight text-balance">
        I run a small business inside an online game.
      </h1>
      <p className="max-w-3xl text-lg font-medium text-balance text-muted-foreground sm:text-xl">
        I earn virtual currency in a game and sell it to other players for real money.
      </p>
    </Tile>
  )
}

function QuestionTile({ icon: Icon, title, body, span }) {
  return (
    <Tile className={cn("flex flex-col justify-between gap-8 lg:min-h-72 lg:gap-10", span)}>
      <div className="flex flex-col gap-3">
        <h2 className="text-2xl font-extrabold tracking-tight text-balance sm:text-3xl">{title}</h2>
        <p className="max-w-md font-medium text-muted-foreground sm:text-lg">{body}</p>
      </div>
      <Icon
        aria-hidden="true"
        strokeWidth={1.5}
        className="h-16 w-16 self-end text-foreground/30 sm:h-20 sm:w-20 lg:h-24 lg:w-24"
      />
    </Tile>
  )
}

function Stats() {
  return (
    <Tile className="col-span-full sm:p-10 lg:p-12">
      <h2 className="sr-only">Results</h2>
      <dl className="grid grid-cols-2 gap-x-6 gap-y-10 md:flex md:justify-between">
        {statItems.map((item) => (
          <div key={item.label} className="flex flex-col-reverse gap-2">
            <dt className="text-sm font-semibold text-muted-foreground sm:text-base">{item.label}</dt>
            <dd className="text-stat font-extrabold tracking-tight text-primary">{item.value}</dd>
          </div>
        ))}
      </dl>
    </Tile>
  )
}

function Reviews() {
  return (
    <ul className="col-span-full grid gap-3 sm:gap-4 lg:grid-cols-3">
      {reviews.map((quote) => (
        <li key={quote}>
          <Tile className="flex h-full flex-col justify-between gap-4 sm:p-6">
            <blockquote className="font-semibold text-balance sm:text-lg">“{quote}”</blockquote>
            <p className="text-sm text-muted-foreground">Customer review, translated</p>
          </Tile>
        </li>
      ))}
    </ul>
  )
}

function StayUpdated() {
  const [email, setEmail] = useState("")
  const [status, setStatus] = useState("idle")

  const handleSubmit = async (event) => {
    event.preventDefault()
    setStatus("sending")

    try {
      const response = await fetch(`${apiBaseUrl}/api/wishlist`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() }),
      })
      if (!response.ok) throw new Error(`Request failed with status ${response.status}`)
      setEmail("")
      setStatus("success")
    } catch {
      setStatus("error")
    }
  }

  const message = wishlistMessages[status]

  return (
    <Tile className="col-span-full grid gap-6 lg:grid-cols-2 lg:items-center lg:gap-12 lg:p-12">
      <div className="flex flex-col gap-3">
        <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Stay updated</h2>
        <p className="font-medium text-muted-foreground sm:text-lg">
          Leave your email to hear how the project grows.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col">
        <div className="flex flex-col gap-3 sm:flex-row">
          <label htmlFor="wishlist-email" className="sr-only">
            Email address
          </label>
          <Input
            id="wishlist-email"
            type="email"
            required
            autoComplete="email"
            placeholder="you@example.com"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className="h-12 rounded-full border-transparent bg-background px-5 md:text-base"
          />
          <Button
            type="submit"
            size="xl"
            disabled={status === "sending"}
            className="rounded-full px-7 font-bold"
          >
            {status === "sending" ? "Joining..." : "Join the list"}
          </Button>
        </div>
        <p
          role="status"
          className={cn(
            "flex items-center gap-2 px-1 text-sm font-semibold lg:mt-3 lg:min-h-5",
            message && "mt-3"
          )}
        >
          {message && (
            <>
              <message.icon aria-hidden="true" className="h-4 w-4 shrink-0" />
              {message.text}
            </>
          )}
        </p>
      </form>
    </Tile>
  )
}

export default function LandingPage() {
  useEffect(() => {
    document.title = `${brandName} | How My Online Business Works`
  }, [])

  return (
    <div className="mx-auto grid w-full max-w-6xl grid-cols-1 gap-3 px-4 sm:grid-cols-2 sm:gap-4 sm:px-6 lg:grid-cols-6">
      <Hero />
      {questionTiles.map((tile) => (
        <QuestionTile key={tile.title} {...tile} />
      ))}
      <Stats />
      <Reviews />
      <StayUpdated />
    </div>
  )
}
