import { ScheduleBadge, SchedulePage, SessionDialog } from "@conferencesuite/ui";
import type { ScheduleSession } from "@conferencesuite/core/schedule/types";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { configOf } from "./config";

/** The public programme: day tabs, a rooms-by-time grid on wide screens (a list on narrow ones), filters, bookmarks and calendar feeds. */
const meta: Meta = { title: "Schedule" };
export default meta;
type Story = StoryObj;

export const Page: Story = {
  name: "SchedulePage",
  render: (_a, { globals }) => <SchedulePage config={configOf(globals)} />,
};

export const Badge: Story = {
  name: "ScheduleBadge",
  render: (_a, { globals }) => (
    <p>
      Schedule: <span className="badge badge-secondary"><ScheduleBadge config={configOf(globals)} /></span>
    </p>
  ),
};

const SESSION: ScheduleSession = {
  id: "s1",
  title: "Single-cell genomics",
  description: "How single-cell methods changed what we can ask of a tissue.\n\nBring questions.",
  kind: "talk",
  starts_at: "2027-03-17T15:15:00Z",
  ends_at: "2027-03-17T16:15:00Z",
  room_id: "r2",
  track_id: "k1",
  speakers: [{ name: "Barbara McClintock", title: "Professor", affiliation: "Cold Spring Harbor", talk: "Jumping genes", urls: ["https://example.org/mcclintock"] }],
};

export const Dialog: Story = {
  name: "SessionDialog",
  render: () => {
    const [open, setOpen] = useState(false);
    const [mine, setMine] = useState<Set<string>>(new Set());
    return (
      <>
        <button type="button" className="btn btn-primary" onClick={() => setOpen(true)}>
          Open the session
        </button>
        <SessionDialog
          session={open ? SESSION : null}
          allSessions={[SESSION]}
          lookup={{ rooms: new Map([["r2", "Room B"]]), tracks: new Map([["k1", { name: "Genomics", color: "#1d4ed8" }]]) }}
          tz="America/Chicago"
          agenda={mine}
          onToggle={(id) => setMine((m) => { const n = new Set(m); if (n.has(id)) n.delete(id); else n.add(id); return n; })}
          onClose={() => setOpen(false)}
          returnFocus={() => null}
          themed={{}}
        />
      </>
    );
  },
};
