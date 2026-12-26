"use client";

import { useCallback, useEffect, useState } from "react";
import { useAccess } from "@/components/access-shell";
import { navigation } from "@/lib/navigation";
import { getDetail } from "@/lib/types";
import { auditedFetch } from "@/lib/audit";

type Admin = { username: string; pages: string[] };
type Policy = { admins: Admin[]; player_pages: string[] };
type AdminForm = { mode: "add" | "edit"; username: string; pages: string[] };

const playerPages = [
  { href: "/dashboard", label: "Dashboard" },
  ...navigation.filter((group) => group.label !== "Admin")
    .flatMap((group) => group.items.map((item) => ({ href: item.href, label: `${group.label}: ${item.label}` }))),
];
const adminPages = [...playerPages, ...navigation.filter((group) => group.label === "Admin")
  .flatMap((group) => group.items.map((item) => ({
    href: item.href,
    label: item.href === "/admin/management" ? "Admin Management (read-only)" : item.label,
  })))];
const pageLabels = new Map(adminPages.map((page) => [page.href, page.label]));

function isStrings(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item: unknown) => typeof item === "string");
}

function isPolicy(value: unknown): value is Policy {
  if (!value || typeof value !== "object") return false;
  const data = value as Record<string, unknown>;
  return isStrings(data.player_pages) && Array.isArray(data.admins) && data.admins.every((item: unknown) => {
    if (!item || typeof item !== "object") return false;
    const admin = item as Record<string, unknown>;
    return typeof admin.username === "string" && isStrings(admin.pages);
  });
}

function togglePage(pages: string[], page: string): string[] {
  return pages.includes(page) ? pages.filter((item) => item !== page) : [...pages, page];
}

export default function ManagementPage() {
  const { access, refresh } = useAccess();
  const [policy, setPolicy] = useState<Policy | null>(null);
  const [playerPagesDraft, setPlayerPagesDraft] = useState<string[]>([]);
  const [form, setForm] = useState<AdminForm | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const canEdit = access.role === 2;

  const load = useCallback(async (syncPlayerPages: boolean) => {
    try {
      const response = await auditedFetch("/api/access/management", { cache: "no-store" });
      const data: unknown = await response.json();
      if (!response.ok || !isPolicy(data)) {
        const detail = !response.ok
          ? getDetail(data) || `Unable to load access settings (HTTP ${response.status}).`
          : "Unable to load access settings: the server returned an unexpected response. Check that the frontend and backend versions match.";
        setError(detail);
        return detail;
      }
      setPolicy(data);
      if (syncPlayerPages) setPlayerPagesDraft(data.player_pages);
      return null;
    } catch {
      const detail = "Unable to load access settings. Check the connection to the GameCP API.";
      setError(detail);
      return detail;
    }
  }, []);
  useEffect(() => { async function initialLoad() { await load(true); } void initialLoad(); }, [load]);

  async function change(resource: "management" | "admins", method: "PUT" | "POST" | "DELETE", body: object) {
    setBusy(true);
    setMessage("");
    setError("");
    try {
      const response = await auditedFetch(`/api/access/${resource}`, {
        method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
      });
      const data: unknown = await response.json();
      if (!response.ok) { setError(getDetail(data) || "Unable to update access."); return false; }
      const loadError = await load(resource === "management");
      if (loadError) {
        setError(`The change was saved, but the updated list could not be loaded. ${loadError}`);
        if (resource === "admins") setForm(null);
        return false;
      }
      await refresh();
      setMessage(resource === "admins" ? "Admin updated." : "Player page access saved.");
      return true;
    } catch {
      setError("Unable to update access.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  return <main className="dashboard-page"><div className="dashboard-content overview-content">
    <header className="character-page-banner"><div>
      <span className="eyebrow">ADMINISTRATION</span><h1>Admin Management<span className="accent">.</span></h1>
      <p>{canEdit ? "Manage admins and their individual page access." : "View admin assignments and page access. Only super admins can make changes."}</p>
    </div></header>
    {error && <div className="notice" role="alert">{error}</div>}
    {message && <div className="account-change-success" role="status">{message}</div>}
    {!policy ? !error && <p role="status">Loading access settings...</p> : <>
      <section className="account-change-card admin-management-card" aria-labelledby="admins-heading">
        <div className="server-section-heading">
          <div><h2 id="admins-heading">Admins</h2><p>Each admin can access only the pages assigned to their account.</p></div>
          {canEdit && <button className="outline-button" type="button" disabled={busy}
            onClick={() => { setError(""); setMessage(""); setForm({ mode: "add", username: "", pages: [] }); }}>
            + Add admin
          </button>}
        </div>
        <div className="server-table-scroll"><table className="server-table admin-table">
          <thead><tr><th scope="col">Username</th><th scope="col">Role</th><th scope="col">Page access</th>{canEdit && <th scope="col">Actions</th>}</tr></thead>
          <tbody>{policy.admins.length === 0 ? <tr><td colSpan={canEdit ? 4 : 3}>No admins assigned.</td></tr> :
            policy.admins.map((admin) => <tr key={admin.username}>
              <td><strong>{admin.username}</strong></td><td>Admin (1)</td>
              <td>{admin.pages.length ? <div className="admin-chips">{admin.pages.map((page) =>
                <span className="admin-chip" key={page}>{pageLabels.get(page) ?? page}</span>)}</div> : <span className="muted">No pages</span>}</td>
              {canEdit && <td><div className="admin-actions">
                <button className="outline-button" type="button" disabled={busy} aria-label={`Edit ${admin.username}`}
                  onClick={() => { setError(""); setMessage(""); setForm({ mode: "edit", username: admin.username, pages: [...admin.pages] }); }}>Edit</button>
                <button className="outline-button admin-delete" type="button" disabled={busy} aria-label={`Delete ${admin.username}`}
                  onClick={() => {
                    if (window.confirm(`Remove admin access for ${admin.username}?`)) {
                      void change("admins", "DELETE", { username: admin.username }).then((ok) => {
                        if (ok && form?.username === admin.username) setForm(null);
                      });
                    }
                  }}>Delete</button>
              </div></td>}
            </tr>)}
          </tbody>
        </table></div>
      </section>
      {canEdit && form && <section className="account-change-card admin-management-card" aria-labelledby="admin-form-heading">
        <div className="server-section-heading"><div>
          <h2 id="admin-form-heading">{form.mode === "add" ? "Add admin" : `Edit ${form.username}`}</h2>
          <p>Choose the complete list of pages this admin can access.</p>
        </div></div>
        <form onSubmit={(event) => {
          event.preventDefault();
          void change("admins", form.mode === "add" ? "POST" : "PUT", {
            username: form.username.trim(), pages: form.pages,
          }).then((ok) => { if (ok) setForm(null); });
        }}>
          <label htmlFor="admin-username">Existing login username (case-sensitive)
            <input id="admin-username" value={form.username} maxLength={13} required disabled={form.mode === "edit" || busy}
              onChange={(event) => setForm({ ...form, username: event.target.value })} />
          </label>
          <fieldset className="admin-page-fieldset" disabled={busy}>
            <legend>Pages this admin can access</legend>
            <div className="admin-page-options">{adminPages.map((page) => <label className="admin-checkbox" key={page.href}>
              <input type="checkbox" checked={form.pages.includes(page.href)}
                onChange={() => setForm({ ...form, pages: togglePage(form.pages, page.href) })} />{page.label}
            </label>)}</div>
          </fieldset>
          <div className="admin-form-actions">
            <button className="outline-button admin-save" type="submit" disabled={busy}>{form.mode === "add" ? "Add admin" : "Save changes"}</button>
            <button className="outline-button" type="button" disabled={busy} onClick={() => setForm(null)}>Cancel</button>
          </div>
        </form>
      </section>}
      <section className="account-change-card admin-management-card">
        <div className="server-section-heading"><div><h2>Player page access</h2>
          <p>These settings apply to players only. Admins have their own page access.</p></div></div>
        <fieldset className="admin-page-fieldset" disabled={!canEdit || busy}>
          <legend>Pages available to players</legend>
          <div className="admin-page-options">{playerPages.map((page) => <label className="admin-checkbox" key={page.href}>
            <input type="checkbox" checked={playerPagesDraft.includes(page.href)}
              onChange={() => setPlayerPagesDraft((pages) => togglePage(pages, page.href))} />{page.label}
          </label>)}</div>
        </fieldset>
        {canEdit && <div className="admin-form-actions"><button className="outline-button admin-save" type="button" disabled={busy}
          onClick={() => void change("management", "PUT", { player_pages: playerPagesDraft })}>Save player access</button></div>}
      </section>
    </>}
  </div></main>;
}
