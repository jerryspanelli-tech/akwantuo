import {
  getAkwantuoSession,
  loadOwnedProperties,
  loadPropertyEntrances,
  loadPropertyAccessGrants,
  setPropertyLocked,
  setPropertyEntranceLocked,
  grantPropertyAccess,
  revokePropertyAccess,
  type AkwantuoSession,
  type PropertySecurityRecord,
  type PropertyEntranceRecord,
  type PropertyAccessGrant
} from "../services/supabase";

const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (c) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
}[c] as string));

export function attachPropertySecurityPanel(): void {
  const trigger = document.querySelector<HTMLButtonElement>("#property-security-toggle");
  const panel = document.querySelector<HTMLElement>("#property-security-panel");
  const close = document.querySelector<HTMLButtonElement>("#property-security-close");
  const content = document.querySelector<HTMLElement>("#property-security-content");
  if (!trigger || !panel || !close || !content) return;
  const panelContent: HTMLElement = content;

  let session: AkwantuoSession | null = null;
  let properties: PropertySecurityRecord[] = [];
  let selectedId = "";
  let entrances: PropertyEntranceRecord[] = [];
  let grants: PropertyAccessGrant[] = [];
  let busy = false;

  const showPanel = (show: boolean): void => {
    panel.hidden = !show;
    trigger.setAttribute("aria-expanded", String(show));
    if (show) void refresh();
  };
  const render = (message = "") => {
    const property = properties.find((p) => p.property_id === selectedId);
    if (message) panelContent.innerHTML = `<p class="security-message" role="status">${escapeHtml(message)}</p>`;
    if (!session) {
      panelContent.innerHTML = '<p class="security-empty">Sign in to manage your properties and trusted visitors.</p>';
      return;
    }
    if (!properties.length) {
      panelContent.innerHTML = '<div class="security-empty"><strong>No registered properties yet</strong><p>Your player-owned homes will appear here once they are registered in the world. Security settings will be saved to your account.</p></div>';
      return;
    }
    const options = properties.map((p) => `<option value="${escapeHtml(p.property_id)}" ${p.property_id === selectedId ? "selected" : ""}>${escapeHtml(p.property_name)} · ${escapeHtml(p.property_type)}</option>`).join("");
    const entranceRows = entrances.length ? entrances.map((e) => `<div class="security-row"><div><strong>${escapeHtml(e.entrance_name)}</strong><small>${escapeHtml(e.entrance_id)}</small></div><button type="button" data-action="entrance-lock" data-id="${escapeHtml(e.entrance_id)}" aria-pressed="${e.is_locked}">${e.is_locked ? "UNLOCK" : "LOCK"}</button></div>`).join("") : '<p class="security-muted">No entrances registered for this property yet.</p>';
    const grantRows = grants.length ? grants.map((g) => `<div class="security-row"><div><strong>${escapeHtml(g.guest_id)}</strong><small>${g.can_enter_when_locked ? "May enter while property is locked" : "Access only while unlocked"}</small></div><button type="button" class="security-danger" data-action="revoke" data-id="${escapeHtml(g.guest_id)}">REVOKE</button></div>`).join("") : '<p class="security-muted">No trusted visitors added.</p>';
    panelContent.innerHTML = `
      <label class="security-field">YOUR PROPERTY<select id="security-property-select">${options}</select></label>
      <div class="security-card"><div class="security-card-head"><div><small>WHOLE PROPERTY</small><strong>${property!.is_locked ? "LOCKED" : "UNLOCKED"}</strong></div><button type="button" data-action="property-lock" aria-pressed="${property!.is_locked}">${property!.is_locked ? "UNLOCK HOUSE" : "LOCK HOUSE"}</button></div><p>Controls the main property lock. Individual entrances can also be secured below.</p></div>
      <section class="security-section"><h3>ENTRANCES</h3>${entranceRows}</section>
      <section class="security-section"><h3>TRUSTED VISITORS</h3>${grantRows}
        <form id="security-grant-form" class="security-grant-form"><label>PLAYER ID<input id="security-guest-id" autocomplete="off" placeholder="Enter the player's account ID" required /></label><label class="security-check"><input id="security-guest-override" type="checkbox" /> Allow entry even when the house is locked</label><button type="submit">ADD TRUSTED PLAYER</button></form>
      </section>
      ${message ? `<p class="security-message" role="status">${escapeHtml(message)}</p>` : ""}
    `;
  };

  async function refresh(message = "") {
    if (busy) return;
    busy = true;
    panelContent.innerHTML = '<p class="security-muted">Loading saved property settings…</p>';
    try {
      session = await getAkwantuoSession();
      if (!session) { properties = []; render(); return; }
      properties = await loadOwnedProperties(session);
      if (!properties.some((p) => p.property_id === selectedId)) selectedId = properties[0]?.property_id ?? "";
      if (selectedId) {
        const [e, g] = await Promise.all([
          loadPropertyEntrances(session, selectedId),
          loadPropertyAccessGrants(session, selectedId)
        ]);
        entrances = e;
        grants = g;
      } else { entrances = []; grants = []; }
      render(message);
    } catch (error) {
      console.error("[AKWANTUO] Could not load property security settings.", error);
      panelContent.innerHTML = '<p class="security-message" role="alert">Could not load your property settings. Check your connection and try again.</p><button type="button" data-action="refresh">RETRY</button>';
    } finally { busy = false; }
  }

  panelContent.addEventListener("change", (event) => {
    const target = event.target as HTMLSelectElement;
    if (target.id === "security-property-select") {
      selectedId = target.value;
      void refresh();
    }
  });
  panelContent.addEventListener("click", async (event) => {
    const button = (event.target as HTMLElement).closest<HTMLButtonElement>("button[data-action]");
    if (!button || busy || !session || !selectedId) return;
    const action = button.dataset.action;
    const id = button.dataset.id ?? "";
    busy = true;
    button.disabled = true;
    try {
      const property = properties.find((p) => p.property_id === selectedId);
      if (action === "property-lock" && property) await setPropertyLocked(session, selectedId, !property.is_locked);
      else if (action === "entrance-lock") {
        const entrance = entrances.find((e) => e.entrance_id === id);
        if (entrance) await setPropertyEntranceLocked(session, selectedId, id, !entrance.is_locked);
      } else if (action === "revoke") await revokePropertyAccess(session, selectedId, id);
      else if (action === "refresh") { busy = false; await refresh(); return; }
      busy = false;
      await refresh("Security settings saved.");
    } catch (error) {
      console.error("[AKWANTUO] Property security update failed.", error);
      busy = false;
      await refresh("The change could not be saved. Please try again.");
    }
  });
  panelContent.addEventListener("submit", async (event) => {
    const form = event.target as HTMLFormElement;
    if (form.id !== "security-grant-form" || busy || !session || !selectedId) return;
    event.preventDefault();
    const guestId = (panelContent.querySelector<HTMLInputElement>("#security-guest-id")?.value ?? "").trim();
    const allowLockedEntry: boolean = Boolean(panelContent.querySelector<HTMLInputElement>("#security-guest-override")?.checked);
    if (!guestId) return;
    busy = true;
    try {
      await grantPropertyAccess(session, selectedId, guestId, Boolean(allowLockedEntry));
      busy = false;
      await refresh("Trusted player added.");
    } catch (error) {
      console.error("[AKWANTUO] Could not grant property access.", error);
      busy = false;
      await refresh("Could not add that player. Check the account ID and try again.");
    }
  });
  trigger.addEventListener("click", () => showPanel(Boolean(panel.hidden)));
  close.addEventListener("click", () => showPanel(false));
  panel.addEventListener("keydown", (event) => { if (event.key === "Escape") showPanel(false); });
}
