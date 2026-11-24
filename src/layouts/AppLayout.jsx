import { Outlet } from "react-router-dom"

// Pages after log in bring their own top bar (the accounts panel has its own), so this layout only
// renders the page.
export default function AppLayout() {
  return <Outlet />
}
