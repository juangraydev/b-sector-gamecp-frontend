"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { auditedFetch } from "@/lib/audit";
import { getDetail, isRecord } from "@/lib/types";

type Character = { serial: number; name: string; isDeleted: boolean };
type Account = {
  serial: number; accountName: string; realName: string | null;
  grade: number; subGrade: number; expireDate: string | null; isOnline: boolean;
  characters: Character[];
};
type Draft = { accountName: string; password: string; realName: string; grade: number; subGrade: number; expireDate: string };

function defaultDraft(): Draft {
  const date = new Date();
  date.setMonth(date.getMonth() + 1);
  return { accountName: "", password: "", realName: "", grade: 1, subGrade: 0,
    expireDate: `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}` };
}

function isAccount(value: unknown): value is Account {
  if (!isRecord(value)) return false;
  return typeof value.serial === "number" && typeof value.accountName === "string"
    && (typeof value.realName === "string" || value.realName === null)
    && typeof value.grade === "number" && typeof value.subGrade === "number"
    && (typeof value.expireDate === "string" || value.expireDate === null)
    && typeof value.isOnline === "boolean" && Array.isArray(value.characters)
    && value.characters.every((character: unknown) => isRecord(character)
      && typeof character.serial === "number" && typeof character.name === "string"
      && typeof character.isDeleted === "boolean");
}

export default function GMAccountsPage() {
  const [accounts, setAccounts] = useState<Account[] | null>(null);
  const [filter, setFilter] = useState("");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [editing, setEditing] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    try {
      const response = await auditedFetch("/api/admin/gm-accounts", { cache: "no-store" });
      const data: unknown = await response.json();
      if (!response.ok || !isRecord(data) || !Array.isArray(data.data) || !data.data.every(isAccount)) {
        setError(getDetail(data) || "Unable to load GM accounts.");
        return false;
      }
      setAccounts(data.data);
      return true;
    } catch {
      setError("Unable to load GM accounts.");
      return false;
    }
  }, []);

  useEffect(() => { async function initialLoad() { await load(); } void initialLoad(); }, [load]);
  const visible = useMemo(() => {
    const query = filter.trim().toLowerCase();
    return (accounts ?? []).filter((account) => !query || account.accountName.toLowerCase().includes(query)
      || (account.realName ?? "").toLowerCase().includes(query)
      || account.characters.some((character) => character.name.toLowerCase().includes(query)));
  }, [accounts, filter]);

  async function change(method: "POST" | "PATCH" | "DELETE", body?: object, serial?: number) {
    setBusy(true); setError(""); setMessage("");
    try {
      const response = await auditedFetch(`/api/admin/gm-accounts${serial === undefined ? "" : `?serial=${serial}`}`, {
        method, ...(body ? { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {}),
      });
      const data: unknown = await response.json();
      if (!response.ok) {
        setError(getDetail(data) || (isRecord(data) && typeof data.message === "string" ? data.message : "Unable to update GM account."));
        return;
      }
      setDraft(null);
      setEditing(null);
      if (!await load()) {
        setError("The change was saved, but the list could not be refreshed. Reload the page.");
        return;
      }
      setMessage(isRecord(data) && typeof data.message === "string" ? data.message : "GM account updated.");
    } catch {
      setError("Unable to update GM account. Reload the page before retrying.");
    } finally { setBusy(false); }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft) return;
    const details = { realName: draft.realName, grade: draft.grade, subGrade: draft.subGrade, expireDate: draft.expireDate };
    void change(editing === null ? "POST" : "PATCH",
      editing === null ? { ...details, accountName: draft.accountName, password: draft.password } : { ...details, serial: editing });
  }

  return <main className="dashboard-page"><div className="dashboard-content overview-content">
    <header className="character-page-banner"><div><span className="eyebrow">ADMINISTRATION</span>
      <h1>GM Accounts<span className="accent">.</span></h1><p>Manage GM staff accounts and view their characters.</p></div></header>
    {error && <div className="notice" role="alert">{error}</div>}
    {message && <div className="account-change-success" role="status">{message}</div>}
    <section className="account-change-card admin-management-card">
      <div className="server-section-heading"><div><h2>GM accounts</h2>
        <p>{accounts === null ? "Loading accounts..." : `${accounts.length} accounts · ${accounts.filter((a) => a.isOnline).length} online · ${accounts.reduce((n, a) => n + a.characters.filter((c) => !c.isDeleted).length, 0)} active characters`}</p>
      </div><button type="button" className="outline-button" disabled={busy}
        onClick={() => { setEditing(null); setDraft(defaultDraft()); setError(""); setMessage(""); }}>Create GM account</button></div>
      <label htmlFor="gm-filter">Filter by account, real name or character
        <input id="gm-filter" value={filter} onChange={(event) => setFilter(event.target.value)} />
      </label>
      {accounts !== null && <div className="server-table-scroll"><table className="server-table admin-table">
        <thead><tr><th>Status</th><th>Serial</th><th>Account</th><th>Real name</th><th>Grade</th><th>Sub grade</th><th>Expires</th><th>Characters</th><th>Actions</th></tr></thead>
        <tbody>{visible.length === 0 ? <tr><td colSpan={9}>{accounts.length ? "No GM accounts match your filter." : "No GM accounts were found."}</td></tr>
          : visible.map((account) => <tr key={account.serial}>
            <td>{account.isOnline ? "Online" : "Offline"}</td><td>{account.serial}</td><td>{account.accountName}</td>
            <td>{account.realName || "—"}</td><td>{account.grade}</td><td>{account.subGrade}</td><td>{account.expireDate?.slice(0, 10) || "—"}</td>
            <td>{account.characters.length ? account.characters.map((c) => <div key={c.serial}>{c.name}{c.isDeleted ? " (deleted)" : ""}</div>) : "—"}</td>
            <td><div className="admin-actions"><button type="button" className="outline-button" disabled={busy}
              onClick={() => { setEditing(account.serial); setDraft({ accountName: account.accountName, password: "", realName: account.realName ?? "", grade: account.grade, subGrade: account.subGrade, expireDate: account.expireDate?.slice(0, 10) ?? "" }); setError(""); setMessage(""); }}>Edit</button>
              <button type="button" className="outline-button admin-delete" disabled={busy} aria-label={`Delete ${account.accountName}`}
                onClick={() => { if (window.confirm(`Permanently remove GM staff access for ${account.accountName}? This does not delete game characters.`)) void change("DELETE", undefined, account.serial); }}>Delete</button></div></td>
          </tr>)}</tbody>
      </table></div>}
    </section>
    {draft && <section className="account-change-card admin-management-card"><h2>{editing === null ? "Create GM game account" : `Edit ${draft.accountName}`}</h2>
      <p>These credentials are for the game GM account, not a GameCP login.</p>
      <form onSubmit={submit}>
        {editing === null && <><label>GM username<input required maxLength={17} pattern="[\x21-\x7e]{1,17}" autoComplete="off" disabled={busy}
          value={draft.accountName} onChange={(event) => setDraft({ ...draft, accountName: event.target.value })} /></label>
          <label>GM password<input required type="password" maxLength={24} pattern="[\x21-\x7e]{1,24}" autoComplete="new-password" disabled={busy}
            value={draft.password} onChange={(event) => setDraft({ ...draft, password: event.target.value })} /></label></>}
        <label>Real name<input required maxLength={12} disabled={busy} value={draft.realName}
          onChange={(event) => setDraft({ ...draft, realName: event.target.value })} /></label>
        <label>Grade<input required type="number" min={0} max={255} step={1} disabled={busy} value={draft.grade}
          onChange={(event) => setDraft({ ...draft, grade: event.target.valueAsNumber })} /></label>
        <label>Sub grade<input required type="number" min={0} max={255} step={1} disabled={busy} value={draft.subGrade}
          onChange={(event) => setDraft({ ...draft, subGrade: event.target.valueAsNumber })} /></label>
        <label>Expiration date<input required type="date" disabled={busy} value={draft.expireDate}
          onChange={(event) => setDraft({ ...draft, expireDate: event.target.value })} /></label>
        <div className="admin-form-actions"><button type="submit" className="outline-button admin-save" disabled={busy}>{editing === null ? "Create account" : "Save changes"}</button>
          <button type="button" className="outline-button" disabled={busy} onClick={() => { setDraft(null); setEditing(null); }}>Cancel</button></div>
      </form></section>}
  </div></main>;
}
