import { useContext } from "react"
import { DialogContent } from "@/components/ui/dialog"
import { PanelThemeContext } from "@/hooks/usePanelTheme"
import { cn } from "@/lib/utils"

// Dialogs open outside the panel element, so this copies the panel colours and theme onto them.
// Focus stays on the dialog itself when it opens, so no option looks pre-selected by a focus ring.
export default function PanelDialogContent({ className, children, ...props }) {
  const theme = useContext(PanelThemeContext)
  return (
    <DialogContent
      data-theme={theme}
      onOpenAutoFocus={(event) => event.preventDefault()}
      className={cn(
        "panel gap-5 rounded-[16px] border border-p-line bg-p-surface p-6 text-[15px] text-p-fg shadow-panel ring-0 sm:max-w-md",
        className
      )}
      {...props}
    >
      {children}
    </DialogContent>
  )
}
