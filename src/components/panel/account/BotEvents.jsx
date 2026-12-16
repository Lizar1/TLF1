import { Table, Td, Th } from "@/components/panel/DataTable"
import { EVENT_KINDS } from "@/components/panel/labels"
import { PanelCard } from "@/components/panel/PanelCard"
import StatusPill from "@/components/panel/StatusPill"
import { clockLabel } from "@/lib/simulator/engine"

// This bot's own events, newest first: time · event · details.
export default function BotEvents({ events }) {
  return (
    <PanelCard className="overflow-hidden p-0">
      <h3 className="px-6 pt-5 pb-4 text-[17px] font-bold">Events</h3>
      <div className="relative max-h-[32rem] overflow-auto">
        <Table className="min-w-[640px]">
          <thead className="sticky top-0 z-10">
            <tr>
              <Th className="w-44">Time</Th>
              <Th className="w-44">Event</Th>
              <Th>Details</Th>
            </tr>
          </thead>
          <tbody>
            {events.map((event) => {
              const kind = EVENT_KINDS[event.kind] ?? { tone: "muted", label: event.kind }
              return (
                <tr key={event.id}>
                  <Td mono className="py-3 text-[13px] text-p-muted">
                    {clockLabel(event.minute)}
                  </Td>
                  <Td className="py-3">
                    <StatusPill tone={kind.tone} dot={false}>
                      {kind.label}
                    </StatusPill>
                  </Td>
                  <Td className="py-3">{event.text}</Td>
                </tr>
              )
            })}
            {events.length === 0 && (
              <tr>
                <Td colSpan={3} className="text-center text-p-muted">
                  No events yet. They appear as the bot trades.
                </Td>
              </tr>
            )}
          </tbody>
        </Table>
      </div>
    </PanelCard>
  )
}
