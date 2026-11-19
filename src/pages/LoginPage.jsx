import { Link, useLocation, useNavigate } from "react-router-dom"
import AuthForm from "@/components/auth/AuthForm"
import { postJson } from "@/lib/api"
import { saveUsername } from "@/lib/auth"

export default function LoginPage() {
  const navigate = useNavigate()
  const location = useLocation()

  const logIn = async (credentials) => {
    const data = await postJson("/api/login", credentials)
    saveUsername(data.username ?? credentials.username)
    navigate("/app/dashboard")
  }

  return (
    <AuthForm
      title="Log in"
      subtitle="Welcome back. Enter your username and password."
      submitLabel="Log in"
      pendingLabel="Logging in..."
      passwordAutoComplete="current-password"
      notice={location.state?.message}
      onSubmit={logIn}
      footer={
        <>
          No account yet?{" "}
          <Link to="/register" className="font-semibold text-foreground underline-offset-4 hover:underline">
            Sign up
          </Link>
        </>
      }
    />
  )
}
