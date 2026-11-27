import { useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import { PanelCard } from "@/components/panel/PanelCard"
import StatusPill from "@/components/panel/StatusPill"
import { usePanel } from "@/hooks/usePanel"

// Clock check overlay, shown when the address ends with ?clockcheck.
// It shows the measured speed once a second and runs the 10-second test: at 1000× the clock must move
// 10 000 ± 200 game seconds.
export default function ClockCheck() {
  const { measureClock, speed } = usePanel()
  const [live, setLive] = useState(null)
  const [result, setResult] = useState(null)
  const [running, setRunning] = useState(false)

  useEffect(() => {
    const timer = setInterval(() => setLive(window.__simClock ?? null), 500)
    return () => clearInterval(timer)
  }, [])

  const run = async () => {
    setRunning(true)
    setResult(await measureClock(10))
    setRunning(false)
  }

  return (
    <PanelCard className="fixed bottom-4 left-4 z-40 w-80 p-4 text-[13px]" role="status" aria-label="Clock check">
      <p className="font-semibold">Clock check</p>
      <p className="mt-1 font-panel-mono">
        {live ? `${live.rate.toFixed(1)} game s / real s at ${live.speed}×` : "measuring…"}
        {live?.backlogSeconds > 0 && ` · backlog ${live.backlogSeconds.toFixed(0)} s`}
      </p>
      <Button variant="panel-outline" size="sm" className="mt-2" disabled={running || speed === 0} onClick={run}>
        {running ? "Measuring 10 s…" : "Run 10 s test"}
      </Button>
      {result && (
        <p className="mt-2 flex flex-wrap items-center gap-2 font-panel-mono">
          <StatusPill tone={result.pass ? "good" : "bad"} dot={false}>
            {result.pass ? "pass" : "fail"}
          </StatusPill>
          {result.gameSeconds.toFixed(0)} game s in {result.realSeconds.toFixed(2)} s (expected {result.expected.toFixed(0)} ±{" "}
          {result.tolerance.toFixed(0)})
        </p>
      )}
    </PanelCard>
  )
}
