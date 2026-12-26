"use client";

import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import { auditedFetch } from "@/lib/audit";
import { getDetail } from "@/lib/types";

const configs = {
  "cash-coin": { title: "Give Cash Coin", unit: "Cash Coins", target: "account", mass: false, max: 2147483647, phrase: "" },
  "gold-point": { title: "Give Gold Point", unit: "Gold Points", target: "character", mass: false, max: 2147483647, phrase: "" },
  "premium-service": { title: "Give Premium Service", unit: "Days", target: "account", mass: false, max: 36500, phrase: "" },
  "mass-cash-coin": { title: "Give Mass Cash Coin", unit: "Cash Coins", target: "account", mass: true, max: 2147483647, phrase: "GIVE CASH COINS TO ALL ACCOUNTS" },
  "mass-gold-point": { title: "Give Mass Gold Point", unit: "Gold Points", target: "character", mass: true, max: 2147483647, phrase: "GIVE GOLD POINTS TO ALL ACTIVE CHARACTERS" },
  "mass-premium-service": { title: "Give Mass Premium Service", unit: "Days", target: "account", mass: true, max: 36500, phrase: "GIVE PREMIUM SERVICE TO ALL ACCOUNTS" },
} as const;

type Kind = keyof typeof configs;
type Target = { username?: string; serial?: number; name?: string };
type Result = { message?: string; data?: { target?: Target; recipientCount?: number; updatedRows?: number } };

async function call(url: string, options?: RequestInit): Promise<Result> {
  const response = await auditedFetch(url, { cache: "no-store", ...options });
  const data: unknown = await response.json();
  if (!response.ok) throw new Error(getDetail(data) || (typeof data === "object" && data !== null && "message" in data && typeof data.message === "string" ? data.message : "Request failed."));
  return data as Result;
}

export default function GrantPage({ kind }: { kind: Kind }) {
  const config = configs[kind];
  const route = `/api/admin/give-values/${kind}`;
  const [username, setUsername] = useState("");
  const [name, setName] = useState("");
  const [serial, setSerial] = useState("");
  const [target, setTarget] = useState<Target | null>(null);
  const [amount, setAmount] = useState("1");
  const [confirmation, setConfirmation] = useState("");
  const [count, setCount] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [countBusy, setCountBusy] = useState(config.mass);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const lookupVersion = useRef(0);
  const resetTarget = () => { lookupVersion.current++; setTarget(null); };

  const refreshCount = useCallback(async () => {
    setCountBusy(true);
    setError("");
    try {
      const result = await call(route);
      if (typeof result.data?.recipientCount !== "number") throw new Error("Unable to load recipient count.");
      setCount(result.data.recipientCount);
    } catch (e) {
      setCount(null);
      setError(e instanceof Error ? e.message : "Unable to load recipient count.");
    } finally { setCountBusy(false); }
  }, [route]);
  useEffect(() => {
    if (!config.mass) return;
    let active = true;
    call(route).then((result) => {
      if (typeof result.data?.recipientCount !== "number") throw new Error("Unable to load recipient count.");
      if (active) setCount(result.data.recipientCount);
    }).catch((e) => {
      if (active) setError(e instanceof Error ? e.message : "Unable to load recipient count.");
    }).finally(() => { if (active) setCountBusy(false); });
    return () => { active = false; };
  }, [config.mass, route]);

  async function lookup(event: FormEvent) {
    event.preventDefault();
    const params = new URLSearchParams();
    if (config.target === "account") {
      if (!username.trim()) { setError("Enter an account username."); return; }
      params.set("username", username.trim());
    } else {
      if ((!name.trim() && !serial.trim()) || (name.trim() && serial.trim()) || (serial.trim() && !/^[0-9]+$/.test(serial.trim()))) {
        setError("Enter either a character name or a valid serial number."); return;
      }
      params.set(serial.trim() ? "serial" : "name", serial.trim() || name.trim());
    }
    const version = ++lookupVersion.current;
    setTarget(null); setBusy(true); setError(""); setNotice("");
    try {
      const result = await call(`${route}?${params}`);
      if (!result.data?.target) throw new Error("Unable to find recipient.");
      if (version === lookupVersion.current) setTarget(result.data.target);
    } catch (e) { if (version === lookupVersion.current) setError(e instanceof Error ? e.message : "Unable to find recipient."); }
    finally { setBusy(false); }
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    const value = Number(amount);
    if (!/^[0-9]+$/.test(amount) || !Number.isSafeInteger(value) || value < 1 || value > config.max) {
      setError(`Enter a whole number from 1 to ${config.max.toLocaleString()}.`); return;
    }
    if (!config.mass && !target) { setError("Find and confirm the recipient first."); return; }
    if (config.mass && (count === null || count === 0 || confirmation !== config.phrase)) {
      setError("Check the recipient count and enter the confirmation phrase."); return;
    }
    setBusy(true); setError(""); setNotice("");
    try {
      const result = await call(route, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount: value,
          ...(config.mass ? { confirmation } : config.target === "account" ? { username: target?.username } : { characterSerial: target?.serial }),
        }),
      });
      setNotice(result.message || "Grant completed.");
      if (config.mass) { setConfirmation(""); void refreshCount(); }
    } catch (e) { setError(e instanceof Error ? e.message : "Unable to complete grant."); }
    finally { setBusy(false); }
  }

  return <main className="dashboard-page"><div className="dashboard-content overview-content">
    <header className="character-page-banner"><div><span className="eyebrow">ADMINISTRATION</span>
      <h1>{config.title}<span className="accent">.</span></h1>
      <p>{config.mass ? `Grant to all ${config.target === "account" ? "linked billing accounts" : "active characters"}.` : `Grant to one ${config.target}.`}</p>
    </div></header>
    {error && <div className="notice" role="alert">{error}</div>}
    {notice && <div className="account-change-success" role="status">{notice}</div>}
    <section className="account-change-card">
      {config.mass ? <div>
        <p>Eligible recipients: {countBusy ? "Loading..." : count?.toLocaleString() ?? "Unavailable"}</p>
        <button className="outline-button" type="button" disabled={countBusy || busy} onClick={() => void refreshCount()}>Refresh count</button>
        <p>This action affects every eligible recipient and cannot be automatically undone. Verify the count and amount.</p>
      </div> : <form onSubmit={lookup}>
        <h2>Find recipient</h2>
        {config.target === "account" ? <label>Account username <input maxLength={13} value={username} onChange={(e) => { setUsername(e.target.value); resetTarget(); }} /></label> :
          <><label>Character name <input maxLength={17} value={name} onChange={(e) => { setName(e.target.value); resetTarget(); }} /></label>
            <label>Character serial <input inputMode="numeric" maxLength={10} value={serial} onChange={(e) => { setSerial(e.target.value); resetTarget(); }} /></label></>}
        <button className="outline-button" disabled={busy} type="submit">Find recipient</button>
      </form>}
      {target && <p>Selected: {target.username || `${target.name} (#${target.serial})`}</p>}
      <form onSubmit={submit}>
        <label>{config.unit} to add <input type="number" min={1} max={config.max} step={1} required value={amount} onChange={(e) => setAmount(e.target.value)} /></label>
        {config.mass && <label>Type <strong>{config.phrase}</strong> to confirm <input required autoComplete="off" value={confirmation} onChange={(e) => setConfirmation(e.target.value)} /></label>}
        <button className="outline-button" type="submit" disabled={busy || countBusy || (!config.mass && !target) || (config.mass && !count)}>{busy ? "Working..." : config.title}</button>
      </form>
    </section>
  </div></main>;
}
