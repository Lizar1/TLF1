import { Link, useNavigate } from "react-router-dom"
import AuthForm from "@/components/auth/AuthForm"
import { postJson } from "@/lib/api"

export default function RegisterPage() {
  const navigate = useNavigate()

  const register = async (credentials) => {
    await postJson("/api/register", credentials)
    navigate("/login", { state: { message: "Account created" } })
  }

  return (
    <AuthForm
      title="Sign up"
      subtitle="Create an account with a username and password."
      submitLabel="Sign up"
      pendingLabel="Creating account..."
      passwordAutoComplete="new-password"
      onSubmit={register}
      footer={
        <>
          Already have an account?{" "}
          <Link to="/login" className="font-semibold text-foreground underline-offset-4 hover:underline">
            Log in
          </Link>
        </>
      }
    />
  )
}
