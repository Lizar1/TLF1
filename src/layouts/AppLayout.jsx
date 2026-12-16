import { Outlet } from "react-router-dom"
import PanelProvider from "@/components/panel/PanelProvider"

// Every page after log in shares one running simulation, so it keeps going when you switch pages.
// The pages bring their own top bar.
export default function AppLayout() {
  return (
    <PanelProvider>
      <Outlet />
    </PanelProvider>
  )
}
