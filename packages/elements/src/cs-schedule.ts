import { css, html } from "lit";
import { getSchedule } from "@conferencesuite/core/schedule/api";
import { lookups, scheduleDays, sessionsOnDay, sortSessions } from "@conferencesuite/core/schedule/logic";
import { formatDay, formatTime } from "@conferencesuite/core/schedule/time";
import { safeColor } from "@conferencesuite/core/schedule/theme";
import type { Schedule } from "@conferencesuite/core/schedule/types";
import type { ResolvedConfig } from "@conferencesuite/core/types";
import { CsElement } from "./base";

/** `<cs-schedule org="MCBIOS" theme="org">`: the published programme, day by day, in the conference's own time zone. */
export class CsSchedule extends CsElement {
  private schedule: Schedule | null = null;

  static override styles = [
    CsElement.baseStyles,
    css`
      h3 { margin: 1.5rem 0 0.5rem; font-size: 1.125rem; }
      ol { list-style: none; margin: 0; padding: 0; display: grid; gap: 0.5rem; }
      li { display: grid; grid-template-columns: 7.5rem 1fr; gap: 0.75rem; }
      time { font-variant-numeric: tabular-nums; }
      .title { font-weight: 600; margin: 0; }
      .meta { margin: 0.125rem 0 0; font-size: 0.875rem; }
      .track { display: inline-block; width: 0.75rem; height: 0.75rem; border-radius: 9999px; margin-right: 0.375rem; vertical-align: middle; border: 1px solid currentColor; }
      @media (max-width: 30rem) { li { grid-template-columns: 1fr; gap: 0; } }
    `,
  ];

  protected async ready(config: ResolvedConfig) {
    const res = await getSchedule(config);
    if (res.kind === "fresh") this.schedule = res.schedule;
  }

  override render() {
    if (this.failure) return this.renderError(this.failure);
    const s = this.schedule;
    if (!s) return html`<p class="muted" role="status">Loading the schedule…</p>`;
    const tz = s.timezone;
    const days = scheduleDays(s.sessions, tz);
    if (days.length === 0) return html`<p class="muted">The schedule has not been published yet.</p>`;
    const look = lookups(s);
    return html`${days.map((day) => {
      const list = sortSessions(sessionsOnDay(s.sessions, day, tz));
      return html`<section aria-labelledby=${`d-${day}`}>
        <h3 id=${`d-${day}`}>${formatDay(day, "long")}</h3>
        <ol>
          ${list.map((x) => {
            const room = x.room_id ? look.rooms.get(x.room_id) : null;
            const track = x.track_id ? look.tracks.get(x.track_id) : null;
            return html`<li>
              <time datetime=${x.starts_at}>${formatTime(x.starts_at, tz)} – ${formatTime(x.ends_at, tz)}</time>
              <div>
                <p class="title">${x.title}</p>
                <p class="meta muted">
                  ${track ? html`<span class="track" style=${`background:${safeColor(track.color)}`} aria-hidden="true"></span>${track.name}` : null}
                  ${track && room ? " · " : null}${room ?? null}
                  ${x.speakers.length ? html`${track || room ? " · " : null}${x.speakers.map((p) => p.name).join(", ")}` : null}
                </p>
              </div>
            </li>`;
          })}
        </ol>
      </section>`;
    })}`;
  }
}
customElements.get("cs-schedule") ?? customElements.define("cs-schedule", CsSchedule);
