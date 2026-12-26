"use client";

import { FormEvent, useEffect, useState } from "react";
import { auditedFetch } from "@/lib/audit";
import { getDetail, isRecord } from "@/lib/types";

const CONFIRMATION = "GIVE TO ALL ACTIVE CHARACTERS";
const TALICS = ["", "Empty Slot", "Restoration", "Mercy", "Grace", "Glory", "Guard",
  "Belief", "Sacred Flame", "Wisdom", "Favor", "Hatred", "Chaos", "Darkness", "Destruction", "Ignorant"];
type Item = { id: number; itemCode: string; amount: number; rentalPeriod: number; talicIds: number[]; selectedTalic: number };
const newItem = (id: number): Item => ({ id, itemCode: "", amount: 1, rentalPeriod: 0, talicIds: [], selectedTalic: 15 });

function message(value: unknown): string | undefined {
  return getDetail(value) || (isRecord(value) && typeof value.message === "string" ? value.message : undefined);
}

export default function GiveMassItemPage() {
  const [items, setItems] = useState<Item[]>([newItem(0)]);
  const [nextId, setNextId] = useState(1);
  const [count, setCount] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const response = await auditedFetch("/api/admin/give-mass-item", { cache: "no-store" });
          const result: unknown = await response.json();
        if (!response.ok || !isRecord(result) || !isRecord(result.data)
            || typeof result.data.recipientCount !== "number" || !Number.isSafeInteger(result.data.recipientCount)
            || result.data.recipientCount < 0) throw new Error(message(result) || "Unable to load active character count.");
        if (active) setCount(result.data.recipientCount);
      } catch (e) {
        if (active) setError(e instanceof Error ? e.message : "Unable to load active character count.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => { active = false; };
  }, []);

  function update(id: number, patch: Partial<Item>) {
    setItems((current) => current.map((item) => item.id === id ? { ...item, ...patch } : item));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || confirmation !== CONFIRMATION || count === null || count <= 0) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const response = await auditedFetch("/api/admin/give-mass-item", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          confirmation,
          items: items.map(({ itemCode, amount, rentalPeriod, talicIds }) => ({ itemCode, amount, rentalPeriod, talicIds })),
        }),
      });
      let result: unknown;
      try { result = await response.json(); } catch {
        throw new Error("The server response could not be verified. Check delivery records before retrying.");
      }
      if (!response.ok) {
        const detail = message(result) || "Unable to give mass items.";
        throw new Error(response.status >= 500 ? `${detail} Check delivery records before retrying.` : detail);
      }
      if (!isRecord(result) || typeof result.message !== "string" || !isRecord(result.data)
          || typeof result.data.recipientCount !== "number" || typeof result.data.insertedRows !== "number") {
        throw new Error("The server response could not be verified. Check delivery records before retrying.");
      }
      setNotice(result.message);
      setConfirmation(""); setItems([newItem(nextId)]); setNextId((id) => id + 1);
    } catch (e) {
      setError(e instanceof TypeError ? "Unable to verify the result. Check delivery records before retrying."
        : e instanceof Error ? e.message : "Unable to verify the result. Check delivery records before retrying.");
    } finally { setBusy(false); }
  }

  return <main className="dashboard-page"><div className="dashboard-content overview-content">
    <header className="character-page-banner"><div>
      <span className="eyebrow">ADMINISTRATION</span><h1>Give Mass Item<span className="accent">.</span></h1>
      <p>Grant items to every active character on the server.</p>
    </div></header>
    <section className="account-change-card">
      <p>Active character recipients: <strong>{loading ? "Loading..." : count === null ? "Unavailable" : count.toLocaleString()}</strong></p>
      <p>Items are queued for every active character at submission time. This action cannot be automatically undone.
        Rental time only works for items in the server&apos;s TimerItem.dat. Some item types are not supported.</p>
      {error && <div className="notice" role="alert">{error}</div>}
      {notice && <div className="account-change-success" role="status">{notice}</div>}
      <form onSubmit={submit}>
        <fieldset disabled={busy}>
          <legend>Items to grant (up to 20)</legend>
          {items.map((item, index) => <fieldset key={item.id}>
            <legend>Item {index + 1}</legend>
            <label>Item code
              <input value={item.itemCode} required maxLength={50} pattern="[A-Za-z0-9_]{2,50}"
                onChange={(event) => update(item.id, { itemCode: event.target.value })} />
            </label>
            <label>Amount (equipment: 0 or 1)
              <input type="number" required min={0} max={99} step={1} value={item.amount}
                onChange={(event) => update(item.id, { amount: event.target.valueAsNumber })} />
            </label>
            <label>Rental time (0 = permanent)
              <input type="number" required min={0} max={2147483647} step={1} value={item.rentalPeriod}
                onChange={(event) => update(item.id, { rentalPeriod: event.target.valueAsNumber })} />
            </label>
            <label>Talic (equipment only)
              <select value={item.selectedTalic} onChange={(event) => update(item.id, { selectedTalic: Number(event.target.value) })}>
                {TALICS.slice(1).map((name, i) => <option key={name} value={i + 1}>{name}</option>)}
              </select>
            </label>
            <p>Talic slots ({item.talicIds.length}/7): {item.talicIds.map((id) => TALICS[id]).join(", ") || "None"}</p>
            <div className="admin-form-actions">
              <button type="button" className="outline-button" disabled={item.talicIds.length >= 7}
                onClick={() => update(item.id, { talicIds: [...item.talicIds, item.selectedTalic] })}>Add talic</button>
              <button type="button" className="outline-button" disabled={!item.talicIds.length}
                onClick={() => update(item.id, { talicIds: item.talicIds.slice(0, -1) })}>Remove last talic</button>
              {items.length > 1 && <button type="button" className="outline-button"
                onClick={() => setItems((current) => current.filter((entry) => entry.id !== item.id))}>Remove item {index + 1}</button>}
            </div>
          </fieldset>)}
          <button type="button" className="outline-button" disabled={items.length >= 20}
            onClick={() => { setItems((current) => [...current, newItem(nextId)]); setNextId((id) => id + 1); }}>+ Add item</button>
          <label>Type <strong>{CONFIRMATION}</strong> to confirm
            <input value={confirmation} autoComplete="off" onChange={(event) => setConfirmation(event.target.value)} />
          </label>
          <button type="submit" className="outline-button" disabled={loading || count === null || count === 0 || confirmation !== CONFIRMATION}>
            {busy ? "Giving items..." : "Give to all active characters"}
          </button>
        </fieldset>
      </form>
    </section>
  </div></main>;
}
