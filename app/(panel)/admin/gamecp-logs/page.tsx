"use client";

import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { auditedFetch } from "@/lib/audit";
import { getDetail, isRecord } from "@/lib/types";

type Filters = { username: string; action: string; outcome: string };
type Log = {
  id: number;
  created_at: string;
  username: string;
  action: string;
  target: string | null;
  outcome: string;
  details: string | null;
};
type LogsResponse = { rows: Log[]; total: number; page: number; page_size: number };
type Result = { key: string; data: LogsResponse | null; error: string };

const PAGE_SIZE = 50;
const emptyFilters: Filters = { username: "", action: "", outcome: "" };

function isLogsResponse(value: unknown): value is LogsResponse {
  if (!isRecord(value) || !Array.isArray(value.rows)
    || !Number.isSafeInteger(value.total) || (value.total as number) < 0
    || !Number.isSafeInteger(value.page) || (value.page as number) < 1
    || !Number.isSafeInteger(value.page_size) || (value.page_size as number) < 1 || (value.page_size as number) > 100) return false;
  return value.rows.every((row: unknown) => isRecord(row)
    && Number.isSafeInteger(row.id)
    && typeof row.created_at === "string"
    && typeof row.username === "string"
    && typeof row.action === "string"
    && (row.target === null || typeof row.target === "string")
    && typeof row.outcome === "string"
    && (row.details === null || typeof row.details === "string"));
}

function formatDetails(value: string) {
  try { return JSON.stringify(JSON.parse(value), null, 2); }
  catch { return value; }
}

export default function GameCpLogsPage() {
  const [filters, setFilters] = useState<Filters>(emptyFilters);
  const [applied, setApplied] = useState<Filters>(emptyFilters);
  const [page, setPage] = useState(1);
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState<Result | null>(null);

  const query = useMemo(() => {
    const params = new URLSearchParams({ page: String(page), page_size: String(PAGE_SIZE) });
    for (const [name, value] of Object.entries(applied)) {
      if (value) params.set(name, value);
    }
    return params.toString();
  }, [applied, page]);
  const key = `${query}:${revision}`;

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const response = await auditedFetch(`/api/admin/gamecp-logs?${query}`, { cache: "no-store", signal: controller.signal });
        const body: unknown = await response.json().catch(() => null);
        if (!response.ok) throw new Error(getDetail(body) || `Unable to load GameCP logs (HTTP ${response.status}).`);
        if (!isLogsResponse(body)) throw new Error("The service returned invalid GameCP log data.");
        if (!controller.signal.aborted) setResult({ key, data: body, error: "" });
      } catch (error) {
        if (!controller.signal.aborted) setResult({
          key, data: null, error: error instanceof Error ? error.message : "Unable to load GameCP logs.",
        });
      }
    }
    void load();
    return () => controller.abort();
  }, [key, query]);

  const loading = result?.key !== key;
  const current = loading ? null : result;
  const data = current?.data;
  const totalPages = data ? Math.max(1, Math.ceil(data.total / data.page_size)) : 1;

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setApplied({
      username: filters.username.trim(),
      action: filters.action.trim(),
      outcome: filters.outcome.trim(),
    });
    setPage(1);
    setRevision((value) => value + 1);
  }

  return <main className="dashboard-page"><div className="dashboard-content overview-content">
    <header className="character-page-banner"><div>
      <span className="eyebrow">ADMINISTRATION</span>
      <h1>GameCP Logs<span className="accent">.</span></h1>
      <p>Review recorded GameCP activity.</p>
    </div></header>
    <section className="account-change-card server-data-card" aria-labelledby="logs-heading">
      <div className="server-section-heading"><div><h2 id="logs-heading">Audit logs</h2>
        <p>Filter by username, action or outcome.</p></div></div>
      <form onSubmit={search}>
        <div className="fields-grid">
          <label>Username<input value={filters.username} onChange={(event) => setFilters({ ...filters, username: event.target.value })} /></label>
          <label>Action<input value={filters.action} onChange={(event) => setFilters({ ...filters, action: event.target.value })} /></label>
          <label>Outcome<input value={filters.outcome} onChange={(event) => setFilters({ ...filters, outcome: event.target.value })} /></label>
        </div>
        <div className="admin-form-actions">
          <button className="outline-button admin-save" type="submit">Search logs</button>
          <button className="outline-button" type="button" onClick={() => {
            setFilters(emptyFilters); setApplied(emptyFilters); setPage(1); setRevision((value) => value + 1);
          }}>Clear filters</button>
        </div>
      </form>

      <div style={{ marginTop: 24 }} aria-busy={loading}>
        {loading && <p role="status">Loading GameCP logs...</p>}
        {current?.error && <div className="notice" role="alert">
          {current.error}{" "}
          <button className="outline-button" type="button" onClick={() => setRevision((value) => value + 1)}>Retry</button>
        </div>}
        {data && <>
          <div className="server-section-heading">
            <p>{data.total.toLocaleString()} log{data.total === 1 ? "" : "s"}</p>
          </div>
          <div className="server-table-scroll"><table className="server-table">
            <thead><tr><th scope="col">Time</th><th scope="col">User</th><th scope="col">Action</th>
              <th scope="col">Target</th><th scope="col">Outcome</th><th scope="col">Details</th></tr></thead>
            <tbody>{data.rows.length === 0 ? <tr><td colSpan={6}>No logs found.</td></tr> : data.rows.map((log) =>
              <tr key={log.id}>
                <td>{log.created_at}</td><td>{log.username}</td><td>{log.action}</td>
                <td>{log.target || "—"}</td><td>{log.outcome}</td>
                <td>{log.details ? <details><summary>View details</summary>
                  <pre style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere", maxHeight: 280, overflow: "auto" }}>{formatDetails(log.details)}</pre>
                </details> : "—"}</td>
              </tr>)}</tbody>
          </table></div>
          <nav className="admin-form-actions" aria-label="Log pagination">
            <button className="outline-button" type="button" disabled={data.page <= 1}
              onClick={() => { setPage(data.page - 1); setRevision((value) => value + 1); }}>Previous</button>
            <span className="muted" style={{ alignSelf: "center", fontSize: 12 }}>Page {data.page} of {totalPages}</span>
            <button className="outline-button" type="button" disabled={data.page >= totalPages}
              onClick={() => { setPage(data.page + 1); setRevision((value) => value + 1); }}>Next</button>
          </nav>
        </>}
      </div>
    </section>
  </div></main>;
}
