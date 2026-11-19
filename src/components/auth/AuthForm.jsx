import { useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { CircleAlert, CircleCheck } from "lucide-react"
import { config } from "@/lib/config"

const inputClass = "h-12 rounded-full border-transparent bg-background px-5 md:text-base"

// Username and password form shared by the Sign up and Log in pages.
// onSubmit receives { username, password } and should throw an Error to show its message.
export default function AuthForm({
  title,
  subtitle,
  submitLabel,
  pendingLabel,
  passwordAutoComplete,
  notice,
  onSubmit,
  footer,
}) {
  const [username, setUsername] = useState("")
  const [password, setPassword] = useState("")
  const [error, setError] = useState("")
  const [pending, setPending] = useState(false)

  useEffect(() => {
    document.title = `${title} | ${config.brandName}`
  }, [title])

  const handleSubmit = async (event) => {
    event.preventDefault()
    setError("")
    setPending(true)
    try {
      await onSubmit({ username: username.trim(), password })
    } catch (err) {
      setError(err.message)
      setPending(false)
    }
  }

  return (
    <div className="mx-auto w-full max-w-md px-4 pt-6 sm:px-6 sm:pt-12">
      <Card className="rounded-2xl border-0 p-6 shadow-none sm:rounded-3xl sm:p-10">
        <div className="flex flex-col gap-2">
          <h1 className="text-3xl font-extrabold tracking-tight">{title}</h1>
          <p className="font-medium text-muted-foreground">{subtitle}</p>
        </div>

        {notice && !error && (
          <p role="status" className="mt-6 flex items-center gap-2 text-sm font-semibold text-primary">
            <CircleCheck aria-hidden="true" className="h-4 w-4 shrink-0" />
            {notice}
          </p>
        )}

        <form onSubmit={handleSubmit} className="mt-8 flex flex-col gap-5">
          <div className="flex flex-col gap-2">
            <label htmlFor="auth-username" className="px-1 text-sm font-semibold">
              Username
            </label>
            <Input
              id="auth-username"
              required
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              className={inputClass}
            />
          </div>
          <div className="flex flex-col gap-2">
            <label htmlFor="auth-password" className="px-1 text-sm font-semibold">
              Password
            </label>
            <Input
              id="auth-password"
              type="password"
              required
              autoComplete={passwordAutoComplete}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className={inputClass}
            />
          </div>

          <Button type="submit" size="xl" disabled={pending} className="mt-2 rounded-full font-bold">
            {pending ? pendingLabel : submitLabel}
          </Button>

          {error && (
            <p role="alert" className="flex items-start gap-2 px-1 text-sm font-semibold text-destructive">
              <CircleAlert aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
              {error}
            </p>
          )}
        </form>

        <p className="mt-8 text-sm text-muted-foreground">{footer}</p>
      </Card>
    </div>
  )
}
