"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import Sidebar from "@/components/sidebar";
import { auditedFetch } from "@/lib/audit";

export type Access = { username: string; role: 0 | 1 | 2; pages: string[] };
type AccessContextValue = { access: Access; refresh: () => Promise<void> };
const AccessContext = createContext<AccessContextValue | null>(null);

export function useAccess() {
  const value = useContext(AccessContext);
  if (!value) throw new Error("Access provider is missing.");
  return value;
}

function isAccess(value: unknown): value is Access {
  if (!value || typeof value !== "object") return false;
  const data = value as Record<string, unknown>;
  return typeof data.username === "string" && (data.role === 0 || data.role === 1 || data.role === 2)
    && Array.isArray(data.pages) && data.pages.every((page: unknown) => typeof page === "string");
}

export default function AccessShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [verified, setVerified] = useState<{ access: Access; pathname: string } | null>(null);
  const [error, setError] = useState("");
  const [auditWarning, setAuditWarning] = useState(false);
  const requestId = useRef(0);
  const refresh = useCallback(async () => {
    const id = ++requestId.current;
    setError("");
    try {
      const response = await auditedFetch("/api/access/me", { cache: "no-store" });
      if (id !== requestId.current) return;
      if (response.status === 401) { setVerified(null); router.replace("/"); return; }
      const data: unknown = await response.json();
      if (id !== requestId.current) return;
      if (!response.ok || !isAccess(data)) { setVerified(null); setError("Unable to verify page access."); return; }
      setVerified({ access: data, pathname });
    } catch {
      if (id !== requestId.current) return;
      setVerified(null);
      setError("Unable to verify page access.");
    }
  }, [pathname, router]);

  useEffect(() => {
    const warn = () => setAuditWarning(true);
    window.addEventListener("gamecp-audit-warning", warn);
    return () => window.removeEventListener("gamecp-audit-warning", warn);
  }, []);
  useEffect(() => { async function initialLoad() { await refresh(); } void initialLoad(); }, [refresh]);
  useEffect(() => {
    if (!verified || verified.pathname !== pathname || verified.access.role === 0) return;
    async function recordVisit() {
      try {
        const response = await auditedFetch("/api/admin/visit", {
          method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ page: pathname }),
        });
        if (response.status >= 500) setAuditWarning(true);
      } catch {
        setAuditWarning(true);
      }
    }
    void recordVisit();
  }, [verified, pathname]);
  if (!verified || verified.pathname !== pathname) return <main className="dashboard-page"><div className="dashboard-content">
    {error ? <div className="notice" role="alert">{error} <button type="button" onClick={() => void refresh()}>Retry</button></div>
      : <p role="status">Checking access...</p>}
  </div></main>;
  const { access } = verified;
  return <AccessContext.Provider value={{ access, refresh }}>
    <div className="gamecp-shell"><Sidebar /><div className="gamecp-main">
      {auditWarning && <div className="notice" role="alert">
        Admin activity logging is unavailable. Actions may not have been recorded.
        <button type="button" onClick={() => setAuditWarning(false)}>Dismiss</button>
      </div>}
      {access.pages.includes(pathname) ? children : <main className="dashboard-page"><div className="dashboard-content">
        <div className="notice" role="alert">You do not have access to this page.</div>
      </div></main>}
    </div></div>
  </AccessContext.Provider>;
}
