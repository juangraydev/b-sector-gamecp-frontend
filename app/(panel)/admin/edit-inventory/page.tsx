"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { auditedFetch } from "@/lib/audit";
import { getDetail, isRecord } from "@/lib/types";

type Slot = {
  slot: number; itemCode: string; itemName: string; quantity: number; encodedSlot: number;
  rawK: number; rawUpgradeData: number; preserveRaw: boolean; talicSlots: number[];
};
type Character = { serial: number; accountSerial: number; name: string; race: number };
type Loaded = { character: Character; inventory: Slot[]; version: string };

const talics = [
  [15, "Ignorant"], [14, "Destruction"], [13, "Darkness"], [12, "Chaos"], [11, "Hatred"], [10, "Favor"], [9, "Wisdom"],
  [8, "Sacred Flame"], [7, "Belief"], [6, "Guard"], [5, "Glory"], [4, "Grace"], [3, "Mercy"], [2, "Restoration"], [1, "Empty Slot"],
] as const;
const talicName = (id: number) => talics.find(([value]) => value === id)?.[1] ?? "Empty Slot";

function isLoaded(value: unknown): value is Loaded {
  if (!isRecord(value) || !isRecord(value.character) || typeof value.version !== "string") return false;
  return Number.isInteger(value.character.serial) && typeof value.character.name === "string"
    && Array.isArray(value.inventory) && value.inventory.length === 100;
}

export default function EditInventoryPage() {
  const [name, setName] = useState("");
  const [data, setData] = useState<Loaded | null>(null);
  const [selectedTalic, setSelectedTalic] = useState<Record<number, number>>({});
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  function update(slot: number, changes: Partial<Slot>) {
    setData((current) => current && {
      ...current, inventory: current.inventory.map((item) => (item.slot === slot ? { ...item, ...changes } : item)),
    });
  }

  async function search(event: FormEvent) {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) { setError("Enter a character name."); return; }
    setBusy(true); setError(""); setMessage(""); setData(null);
    try {
      const response = await auditedFetch(`/api/admin/edit-inventory?name=${encodeURIComponent(trimmed)}`, { cache: "no-store" });
      const body: unknown = await response.json();
      const loaded = isRecord(body) ? body.data : undefined;
      if (!response.ok || !isLoaded(loaded)) { setError(getDetail(body) || "Unable to load character inventory."); return; }
      setData(loaded);
    } catch {
      setError("Unable to load character inventory.");
    } finally {
      setBusy(false);
    }
  }

  async function lookup(slot: Slot) {
    const code = slot.itemCode.trim();
    if (!code || code === "-") { update(slot.slot, { itemCode: "", itemName: "", quantity: 0, talicSlots: [] }); return; }
    try {
      const response = await auditedFetch(`/api/admin/edit-inventory?itemCode=${encodeURIComponent(code)}`, { cache: "no-store" });
      const body: unknown = await response.json();
      const item = isRecord(body) && isRecord(body.data) ? body.data : null;
      if (!response.ok || !item || typeof item.itemName !== "string") {
        setError(`Slot ${slot.slot + 1}: ${getDetail(body) || "Item code not found."}`);
        return;
      }
      const itemName = item.itemName;
      setData((current) => current && {
        ...current,
        inventory: current.inventory.map((entry) => (entry.slot === slot.slot && entry.itemCode.trim() === code ? { ...entry, itemName } : entry)),
      });
    } catch {
      setError(`Slot ${slot.slot + 1}: unable to look up item code.`);
    }
  }

  async function save() {
    if (!data) return;
    setBusy(true); setError(""); setMessage("");
    try {
      const response = await auditedFetch("/api/admin/edit-inventory", {
        method: "PUT", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ characterSerial: data.character.serial, version: data.version, inventory: data.inventory }),
      });
      const body: unknown = await response.json();
      if (!response.ok) { setError(getDetail(body) || "Unable to save character inventory."); return; }
      setMessage(isRecord(body) && typeof body.message === "string" ? body.message : "Inventory saved.");
    } catch {
      setError("Unable to save character inventory.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="space-y-6">
      <h1 className="text-xl font-bold">Edit Inventory</h1>
      <form onSubmit={(event) => void search(event)} className="flex gap-3">
        <input aria-label="Character name" value={name} maxLength={50} onChange={(event) => setName(event.target.value)}
          placeholder="Exact character name" className="min-w-0 flex-1 rounded border px-3 py-2" />
        <button type="submit" disabled={busy} className="rounded bg-red-600 px-4 py-2 font-bold disabled:opacity-50">Search</button>
      </form>
      <p role="note" className="text-sm">Changes are written directly to the game database. Saving is rejected unless the server can verify the character is safe to edit.</p>
      {error && <p role="alert" className="text-red-400">{error}</p>}
      {message && <p role="status" className="text-emerald-400">{message}</p>}
      {data && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <p>{data.character.name} · serial {data.character.serial} · account {data.character.accountSerial} · race {data.character.race}</p>
            <button type="button" disabled={busy} onClick={() => void save()} className="rounded bg-emerald-600 px-4 py-2 font-bold disabled:opacity-50">Save Inventory</button>
          </div>
          <div className="max-h-[70vh] overflow-auto">
            <table className="w-full min-w-[980px] text-left text-sm">
              <thead><tr><th>Slot</th><th>Item Code</th><th>Item Name</th><th>Amount</th><th>Talic Slots</th></tr></thead>
              <tbody>
                {data.inventory.map((slot) => (
                  <tr key={slot.slot}>
                    <td>{slot.slot + 1}</td>
                    <td><input aria-label={`Slot ${slot.slot + 1} item code`} value={slot.itemCode} maxLength={50} placeholder="-"
                      onChange={(event) => update(slot.slot, { itemCode: event.target.value, itemName: "", preserveRaw: false })}
                      onBlur={() => void lookup(slot)} className="w-full rounded border px-2 py-1 font-mono" /></td>
                    <td>{slot.itemName || "Empty"}</td>
                    <td><input aria-label={`Slot ${slot.slot + 1} amount`} type="number" min={0} max={2147483647} value={slot.quantity}
                      onChange={(event) => update(slot.slot, { quantity: Number(event.target.value) })} className="w-full rounded border px-2 py-1" /></td>
                    <td>
                      <div className="flex items-center gap-1">
                        <select aria-label={`Slot ${slot.slot + 1} selected talic`} disabled={slot.preserveRaw}
                          value={selectedTalic[slot.slot] ?? 15} onChange={(event) => setSelectedTalic({ ...selectedTalic, [slot.slot]: Number(event.target.value) })}>
                          {talics.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
                        </select>
                        <button type="button" aria-label={`Remove last talic from slot ${slot.slot + 1}`} disabled={slot.preserveRaw || slot.talicSlots.length === 0}
                          onClick={() => update(slot.slot, { talicSlots: slot.talicSlots.slice(0, -1) })}>-</button>
                        <button type="button" aria-label={`Add selected talic to slot ${slot.slot + 1}`} disabled={slot.preserveRaw || slot.talicSlots.length >= 7}
                          onClick={() => update(slot.slot, { talicSlots: [...slot.talicSlots, selectedTalic[slot.slot] ?? 15] })}>+</button>
                        <span className="truncate text-xs">{slot.talicSlots.map(talicName).join(", ") || "None"} ({slot.talicSlots.length}/7)</span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </main>
  );
}