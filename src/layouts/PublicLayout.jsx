import { Link, Outlet } from "react-router-dom"
import { Coins } from "lucide-react"
import { config } from "@/lib/config"

export default function PublicLayout() {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground selection:bg-foreground selection:text-background">
      <header className="mx-auto flex h-16 w-full max-w-6xl items-center px-4 sm:h-20 sm:px-6">
        <Link to="/" className="flex items-center gap-2.5 font-extrabold tracking-tight">
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-foreground text-background">
            <Coins aria-hidden="true" className="h-4 w-4" />
          </span>
          {config.brandName}
        </Link>
      </header>

      <main className="flex-1 pb-6 sm:pb-10">
        <Outlet />
      </main>
    </div>
  )
}
