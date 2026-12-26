import { css, html, nothing } from "lit";
import { createAgendaStore, mergeAgenda, pruneAgenda } from "@conferencesuite/core/schedule/agenda";
import { getMyAgenda, getSchedule, publicFeedUrl, putMyAgenda, webcalUrl } from "@conferencesuite/core/schedule/api";
import { agendaConflicts, dayHeading, filterSessions, groupByStart, lookups, NO_FILTERS, scheduleDays, sessionsOnDay } from "@conferencesuite/core/schedule/logic";
import { safeColor } from "@conferencesuite/core/schedule/theme";
import { formatDay, formatTime, minutesBetween, viewerZone, zonedParts, zoneName } from "@conferencesuite/core/schedule/time";
import type { Filters, Schedule, ScheduleSession } from "@conferencesuite/core/schedule/types";
import type { ResolvedConfig } from "@conferencesuite/core/types";
import { CsElement } from "./base";
import { getElementSession, type ElementSession } from "./session";

type Sync = "local" | "syncing" | "synced" | "failed";

/**
 * `<cs-schedule org="MCBIOS" theme="org">`: the published programme, with everything the SDK's schedule page has: day tabs,
 * search and track/room filters, a session dialog with speakers, "My schedule" bookmarks (kept on this device, and
 * synced to the account when signed in through `<cs-auth>`), the viewer's time zone, calendar feeds and a clean print
 * layout. Times are in the conference's own time zone unless the viewer chooses theirs.
 */
export class CsSchedule extends CsElement {
  static override properties = { ...CsElement.properties };

  private schedule: Schedule | null = null;
  private session: ElementSession | null = null;
  private stopAuth: (() => void) | null = null;
  private userId: string | null = null;
  private filters: Filters = NO_FILTERS;
  private day = "";
  private local = false;
  private openId: string | null = null;
  private opener: HTMLElement | null = null;
  private announce = "";
  private ids: string[] = [];
  private base: string[] = [];
  private feedUrl: string | null = null;
  private sync: Sync = "local";
  private timer: number | null = null;
  private store: ReturnType<typeof createAgendaStore> | null = null;

  static override styles = [
    CsElement.baseStyles,
    CsElement.formStyles,
    css`
      :host { color: var(--cs-fg, inherit); }
      .controls { display: grid; gap: 0.75rem; margin-bottom: 1rem; }
      .bar { display: flex; flex-wrap: wrap; gap: 0.5rem; align-items: center; }
      .bar .grow { margin-left: auto; }
      .filters { display: grid; gap: 0.5rem; grid-template-columns: 1fr; }
      @media (min-width: 40rem) { .filters { grid-template-columns: 1fr auto auto; } }
      .pressed { background: var(--cs-accent, #1d4ed8); color: var(--cs-accent-fg, #fff); border-color: transparent; }
      [role="tablist"] { display: flex; flex-wrap: wrap; gap: 0.25rem; border-bottom: 1px solid color-mix(in srgb, currentColor 25%, transparent); }
      [role="tab"] { background: none; border: 0; border-bottom: 4px solid transparent; color: inherit; font: inherit; font-weight: 600; padding: 0.5rem 1rem; cursor: pointer; }
      [role="tab"][aria-selected="true"] { border-bottom-color: var(--cs-accent, #1d4ed8); }
      [role="tabpanel"] { padding-top: 1rem; }
      .group { display: grid; grid-template-columns: 7.5rem 1fr; gap: 0.75rem; margin-bottom: 0.75rem; }
      @media (max-width: 30rem) { .group { grid-template-columns: 1fr; gap: 0.25rem; } }
      time { font-variant-numeric: tabular-nums; font-weight: 600; }
      .cards { display: grid; gap: 0.5rem; }
      .card { display: flex; gap: 0.5rem; justify-content: space-between; align-items: flex-start; padding: 0.75rem; border: 1px solid color-mix(in srgb, currentColor 25%, transparent); border-radius: 0.5rem; background: var(--cs-surface, transparent); }
      .card.mine { border-color: var(--cs-accent, #1d4ed8); }
      .open { all: unset; cursor: pointer; display: grid; gap: 0.125rem; text-align: left; flex: 1; }
      .open:focus-visible { outline: 2px solid var(--cs-accent, #1d4ed8); outline-offset: 2px; }
      .title { font-weight: 700; }
      .meta { font-size: 0.875rem; }
      .track { display: inline-block; width: 0.75rem; height: 0.75rem; border-radius: 9999px; margin-right: 0.375rem; vertical-align: middle; border: 1px solid currentColor; }
      .clash { font-size: 0.875rem; border-left: 4px solid #b45309; padding-left: 0.5rem; }
      dialog { color: var(--cs-fg, CanvasText); background: var(--cs-surface, Canvas); border: 1px solid color-mix(in srgb, currentColor 30%, transparent); border-radius: 0.75rem; padding: 1.5rem; width: min(40rem, 94vw); max-height: 90vh; }
      dialog::backdrop { background: rgb(0 0 0 / 0.55); }
      .x { position: absolute; right: 0.75rem; top: 0.75rem; }
      .kind { font-size: 0.875rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.04em; margin: 0; }
      .print { display: none; }
      @media print {
        .controls, [role="tablist"], [role="tabpanel"], .take, dialog { display: none !important; }
        .print { display: block; color: #000; }
        .print li { break-inside: avoid; border-bottom: 1px solid #0003; padding: 0.125rem 0; font-size: 0.875rem; }
      }
    `,
  ];

  protected async ready(config: ResolvedConfig) {
    this.session = getElementSession(config);
    this.store = createAgendaStore(config.shortName.toLowerCase(), typeof window === "undefined" ? undefined : window.localStorage);
    const res = await getSchedule(config);
    if (res.kind === "fresh") this.schedule = res.schedule;
    const s = this.store.load();
    this.ids = s.ids;
    this.base = s.base;
    if (this.schedule) {
      const known = new Set(this.schedule.sessions.map((x) => x.id));
      this.ids = pruneAgenda(this.ids, known);
      this.day = scheduleDays(this.schedule.sessions, this.schedule.timezone)[0] ?? "";
    }
    this.stopAuth?.();
    this.stopAuth = this.session.service.onChange((u) => {
      const id = u?.id ?? null;
      if (id === this.userId) return;
      this.userId = id;
      void this.pull(config).then(() => this.requestUpdate());
    });
    this.userId = (await this.session.user())?.id ?? null;
    await this.pull(config);
  }

  override disconnectedCallback() {
    this.stopAuth?.();
    if (this.timer) window.clearTimeout(this.timer);
    super.disconnectedCallback();
  }

  // "My schedule": on this device at once; signed in, merged with the account's (three-way, so removals and adds both survive) -----

  private commit(ids: string[], base = this.base) {
    this.ids = ids;
    this.base = base;
    this.store?.save({ ids, base });
  }

  private async pull(config: ResolvedConfig) {
    const s = this.schedule;
    const token = await this.session?.token();
    if (!s || !token || !this.userId) {
      this.sync = "local";
      this.feedUrl = null;
      return;
    }
    this.sync = "syncing";
    try {
      const remote = await getMyAgenda(config, token);
      const known = new Set(s.sessions.map((x) => x.id));
      const merged = pruneAgenda(mergeAgenda(this.ids, remote.session_ids, this.base), known);
      this.commit(merged, remote.session_ids);
      this.feedUrl = remote.feed_url;
      const same = merged.length === remote.session_ids.length && merged.every((i) => remote.session_ids.includes(i));
      if (same) this.sync = "synced";
      else await this.push();
    } catch {
      this.sync = "failed";
    }
  }

  private async push() {
    const config = this.config;
    const token = await this.session?.token();
    if (!config || !token) {
      this.sync = "local";
      return this.requestUpdate();
    }
    this.sync = "syncing";
    this.requestUpdate();
    try {
      const saved = await putMyAgenda(config, token, this.ids);
      this.commit(this.ids, saved.session_ids);
      this.feedUrl = saved.feed_url;
      this.sync = "synced";
    } catch {
      this.sync = "failed";
    }
    this.requestUpdate();
  }

  private toggle(id: string) {
    const s = this.schedule?.sessions.find((x) => x.id === id);
    const on = this.ids.includes(id);
    this.commit(on ? this.ids.filter((i) => i !== id) : [...this.ids, id]);
    if (s) this.announce = on ? `Removed “${s.title}” from your schedule.` : `Added “${s.title}” to your schedule.`;
    if (this.userId) {
      if (this.timer) window.clearTimeout(this.timer);
      this.timer = window.setTimeout(() => void this.push(), 600);
    }
    this.requestUpdate();
  }

  // --------------------------------------------------------------------- UI

  private set<K extends keyof Filters>(k: K, v: Filters[K]) {
    this.filters = { ...this.filters, [k]: v };
    this.requestUpdate();
  }

  private openSession(id: string, e: Event) {
    this.opener = e.currentTarget instanceof HTMLElement ? e.currentTarget : null;
    this.openId = id;
    this.requestUpdate();
    void this.updateComplete.then(() => {
      const d = this.renderRoot.querySelector("dialog");
      if (d && !d.open) d.showModal();
    });
  }

  private closeSession() {
    this.renderRoot.querySelector("dialog")?.close();
    this.openId = null;
    this.requestUpdate();
    void this.updateComplete.then(() => (this.opener?.isConnected ? this.opener : null)?.focus());
  }

  private onTabKey(e: KeyboardEvent, days: string[]) {
    const i = days.indexOf(this.day);
    const to = e.key === "ArrowRight" ? days[(i + 1) % days.length] : e.key === "ArrowLeft" ? days[(i - 1 + days.length) % days.length] : e.key === "Home" ? days[0] : e.key === "End" ? days[days.length - 1] : null;
    if (!to) return;
    e.preventDefault();
    this.day = to;
    this.requestUpdate();
    void this.updateComplete.then(() => this.renderRoot.querySelector<HTMLElement>(`#tab-${to}`)?.focus());
  }

  private card(s: ScheduleSession, schedule: Schedule, tz: string, mineSet: ReadonlySet<string>, clashes: Map<string, ScheduleSession[]>) {
    const look = lookups(schedule);
    const room = s.room_id ? look.rooms.get(s.room_id) : null;
    const track = s.track_id ? look.tracks.get(s.track_id) : null;
    const on = mineSet.has(s.id);
    const clash = clashes.get(s.id);
    return html`<li class="card ${on ? "mine" : ""}">
      <button class="open" type="button" @click=${(e: Event) => this.openSession(s.id, e)}>
        <span class="title">${s.title}</span>
        <span class="meta muted">
          ${formatTime(s.starts_at, tz)} – ${formatTime(s.ends_at, tz)}
          ${track ? html` · <span class="track" style=${`background:${safeColor(track.color)}`} aria-hidden="true"></span>${track.name}` : nothing}
          ${room ? html` · ${room}` : nothing}
          ${s.speakers.length ? html` · ${s.speakers.map((p) => p.name).join(", ")}` : nothing}
        </span>
        ${clash?.length ? html`<span class="clash">Overlaps ${clash.map((c) => c.title).join(", ")}</span>` : nothing}
      </button>
      <button class="btn ghost" type="button" aria-pressed=${on ? "true" : "false"} @click=${() => this.toggle(s.id)}>
        ${on ? "Remove" : "Add"}<span class="sr"> ${on ? "from" : "to"} my schedule: ${s.title}</span>
      </button>
    </li>`;
  }

  private renderDialog(schedule: Schedule, tz: string, mineSet: ReadonlySet<string>) {
    const s = schedule.sessions.find((x) => x.id === this.openId) ?? null;
    const look = lookups(schedule);
    const track = s?.track_id ? look.tracks.get(s.track_id) : undefined;
    const room = s?.room_id ? look.rooms.get(s.room_id) : undefined;
    const clash = s ? agendaConflicts(schedule.sessions, mineSet).get(s.id) : undefined;
    return html`<dialog aria-labelledby="dlg-title" @close=${() => this.openId && ((this.openId = null), this.requestUpdate())}>
      ${s
        ? html`<button class="btn ghost x" type="button" aria-label="Close" @click=${() => this.closeSession()}>✕</button>
            <p class="kind">${track ? html`<span class="track" style=${`background:${safeColor(track.color)}`} aria-hidden="true"></span>${track.name}` : s.kind}</p>
            <h2 id="dlg-title">${s.title}</h2>
            <p class="muted">
              ${formatDay(zonedParts(s.starts_at, tz).date, "long")}, ${formatTime(s.starts_at, tz)} to ${formatTime(s.ends_at, tz)} (${minutesBetween(s.starts_at, s.ends_at)} minutes)${room ? `, ${room}` : ""}
            </p>
            ${s.description ? html`<p style="white-space:pre-line">${s.description}</p>` : nothing}
            ${s.speakers.length
              ? html`<section aria-label=${s.speakers.length === 1 ? "Speaker" : "Speakers"}>
                  <h3>${s.speakers.length === 1 ? "Speaker" : "Speakers"}</h3>
                  <ul class="plain">
                    ${s.speakers.map(
                      (p) => html`<li>
                        <strong>${p.name}</strong>
                        <div class="muted">${[p.title, p.department, p.affiliation].filter(Boolean).join(", ")}</div>
                        ${p.talk ? html`<div>Talk: ${p.talk}</div>` : nothing}
                        ${(p.urls ?? []).filter((u) => /^https?:\/\//i.test(u)).map((u) => html`<a href=${u} target="_blank" rel="noopener noreferrer">${u.replace(/^https?:\/\/(www\.)?/i, "").replace(/\/$/, "")}<span class="sr"> (opens in a new tab)</span></a> `)}
                      </li>`,
                    )}
                  </ul>
                </section>`
              : nothing}
            ${clash?.length ? html`<p class="clash">This overlaps ${clash.map((c) => c.title).join(", ")} in your schedule.</p>` : nothing}
            <div class="row">
              <button class="btn" type="button" aria-pressed=${mineSet.has(s.id) ? "true" : "false"} @click=${() => this.toggle(s.id)}>${mineSet.has(s.id) ? "Remove from my schedule" : "Add to my schedule"}</button>
              <button class="btn ghost" type="button" @click=${() => this.closeSession()}>Close</button>
            </div>`
        : nothing}
    </dialog>`;
  }

  override render() {
    if (this.failure) return this.renderError(this.failure);
    const schedule = this.schedule;
    const config = this.config;
    if (!schedule || !config) return html`<p class="muted" role="status">Loading the schedule…</p>`;
    if (schedule.sessions.length === 0) return html`<div class="surface" role="status"><h2>The program hasn't been published yet</h2><p>Check back soon. Once sessions are published they will appear here.</p></div>`;

    const eventZone = schedule.timezone;
    const mine = viewerZone();
    const canLocal = !!mine && mine !== eventZone;
    const tz = this.local && mine ? mine : eventZone;
    const mineSet = new Set(this.ids);
    const filtered = filterSessions(schedule.sessions, this.filters, mineSet);
    const days = scheduleDays(schedule.sessions, tz);
    const day = days.includes(this.day) ? this.day : days[0];
    const clashes = agendaConflicts(schedule.sessions, mineSet);
    const f = this.filters;
    const hasFilters = !!(f.track || f.room || f.text.trim());
    const feed = publicFeedUrl(config);
    const look = lookups(schedule);

    return html`
      <div class="sr" role="status" aria-live="polite">${this.announce}</div>
      <div class="controls">
        <div class="bar">
          <div role="group" aria-label="Which sessions to show" class="row">
            <button type="button" class="btn ghost ${!f.mine ? "pressed" : ""}" aria-pressed=${!f.mine ? "true" : "false"} @click=${() => this.set("mine", false)}>Full schedule</button>
            <button type="button" class="btn ghost ${f.mine ? "pressed" : ""}" aria-pressed=${f.mine ? "true" : "false"} @click=${() => this.set("mine", true)}>My schedule (${mineSet.size})</button>
          </div>
          <button type="button" class="btn ghost grow" @click=${() => window.print()}>Print</button>
        </div>
        <div class="filters">
          <div><label class="sr" for="q">Search sessions, speakers and topics</label><input id="q" type="search" placeholder="Search sessions, speakers, topics" .value=${f.text} @input=${(e: Event) => this.set("text", (e.target as HTMLInputElement).value)} /></div>
          <div><label class="sr" for="track">Track</label><select id="track" .value=${f.track ?? ""} @change=${(e: Event) => this.set("track", (e.target as HTMLSelectElement).value || null)}><option value="">All tracks</option>${schedule.tracks.map((t) => html`<option value=${t.id} ?selected=${f.track === t.id}>${t.name}</option>`)}</select></div>
          <div><label class="sr" for="room">Room</label><select id="room" .value=${f.room ?? ""} @change=${(e: Event) => this.set("room", (e.target as HTMLSelectElement).value || null)}><option value="">All rooms</option>${schedule.rooms.map((r) => html`<option value=${r.id} ?selected=${f.room === r.id}>${r.name}</option>`)}</select></div>
        </div>
        <div class="split meta">
          <p class="muted" style="margin:0">
            Times are in ${zoneName(tz, new Date(schedule.sessions[0].starts_at), "long")} (${tz}).
            ${canLocal ? html`<label style="display:inline-flex;gap:0.5rem;align-items:center;margin-left:0.75rem;font-weight:400"><input type="checkbox" style="width:auto;min-height:0" .checked=${this.local} @change=${(e: Event) => { this.local = (e.target as HTMLInputElement).checked; this.requestUpdate(); }} /> Show in my time zone (${mine})</label>` : nothing}
          </p>
          <p class="muted" style="margin:0" role="status">
            ${hasFilters || f.mine ? `${filtered.length} session${filtered.length === 1 ? "" : "s"} match.` : `${schedule.sessions.length} sessions.`}
            ${hasFilters ? html`<button class="linkish" type="button" @click=${() => { this.filters = { ...NO_FILTERS, mine: f.mine }; this.requestUpdate(); }}>Clear filters</button>` : nothing}
          </p>
        </div>
      </div>

      <div role="tablist" aria-label="Conference days" @keydown=${(e: KeyboardEvent) => this.onTabKey(e, days)}>
        ${days.map((d) => html`<button role="tab" id=${`tab-${d}`} aria-selected=${d === day ? "true" : "false"} aria-controls=${`panel-${d}`} tabindex=${d === day ? "0" : "-1"} @click=${() => { this.day = d; this.requestUpdate(); }}>${formatDay(d)}<span class="sr"> (${sessionsOnDay(filtered, d, tz).length} sessions)</span></button>`)}
      </div>
      ${days.map((d) => {
        if (d !== day) return nothing;
        const list = sessionsOnDay(filtered, d, tz);
        return html`<div role="tabpanel" id=${`panel-${d}`} aria-labelledby=${`tab-${d}`}>
          <h2>${dayHeading(d, list.length)}</h2>
          ${f.mine && list.length === 0
            ? html`<p class="muted">You haven't added anything on this day. Use “Add” on a session to build your agenda.</p>`
            : groupByStart(list).map((g) => html`<div class="group"><time datetime=${g.at}>${formatTime(g.at, tz)}</time><ul class="plain cards">${g.sessions.map((s) => this.card(s, schedule, tz, mineSet, clashes))}</ul></div>`)}
        </div>`;
      })}

      <section aria-label="Take it with you" class="surface stack take" style="margin-top:1rem">
        <h3>Take it with you</h3>
        <p role="status" style="margin:0">
          ${this.userId
            ? this.sync === "failed"
              ? "Your schedule is saved on this device, but we couldn't sync it to your account."
              : this.sync === "syncing"
                ? "Saving your schedule to your account…"
                : "Your schedule is saved to your account and follows you across devices."
            : "Your schedule is saved on this device."}
          ${!this.userId && document.querySelector("cs-auth") ? html` <button class="linkish" type="button" @click=${() => (document.querySelector("cs-auth") as (HTMLElement & { show?: (m: "signin") => void }) | null)?.show?.("signin")}>Sign in to keep it across devices</button>.` : nothing}
          ${this.sync === "failed" ? html` <button class="linkish" type="button" @click=${() => void this.push()}>Try again</button>` : nothing}
        </p>
        <ul class="plain">
          <li><a href=${webcalUrl(feed)}>Subscribe to the full schedule in your calendar</a></li>
          ${this.feedUrl ? html`<li><a href=${webcalUrl(this.feedUrl)}>Subscribe to my schedule in your calendar</a></li>` : nothing}
          <li><a href=${feed}>Download the full schedule (.ics)</a></li>
        </ul>
      </section>

      <div class="print" aria-hidden="true">
        <h2>Schedule</h2>
        ${scheduleDays(filtered, tz).map((d) => html`<section><h3>${formatDay(d, "long")}</h3><ul class="plain">${sessionsOnDay(filtered, d, tz).map((s) => html`<li><strong>${formatTime(s.starts_at, tz)}</strong> ${s.title}${s.room_id ? ` · ${look.rooms.get(s.room_id)}` : ""}${s.speakers.length ? ` · ${s.speakers.map((p) => p.name).join(", ")}` : ""}</li>`)}</ul></section>`)}
        <p>Times in ${tz}. ${schedule.sessions.length} sessions.</p>
      </div>

      ${this.renderDialog(schedule, tz, mineSet)}
    `;
  }
}
customElements.get("cs-schedule") ?? customElements.define("cs-schedule", CsSchedule);
