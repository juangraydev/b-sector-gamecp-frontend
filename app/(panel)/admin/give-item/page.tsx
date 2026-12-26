"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { useRouter } from "next/navigation";
import { auditedFetch } from "@/lib/audit";
import { getDetail, isRecord } from "@/lib/types";

type Character = { serial: number; name: string; race: number };
type Item = { id: number; itemCode: string; itemName: string; amount: string; rentalPeriod: string; selectedTalic: number; talicIds: number[] };

const talics = ["Empty Slot", "Restoration", "Mercy", "Grace", "Glory", "Guard", "Belief", "Sacred Flame", "Wisdom", "Favor", "Hatred", "Chaos", "Darkness", "Destruction", "Ignorant"];
const newItem = (id: number): Item => ({ id, itemCode: "", itemName: "", amount: "1", rentalPeriod: "0", selectedTalic: 15, talicIds: [] });

function isCharacter(value: unknown): value is Character {
  return isRecord(value) && Number.isInteger(value.serial) && typeof value.name === "string" && Number.isInteger(value.race);
}

export default function GiveItemPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [serial, setSerial] = useState("");
  const [character, setCharacter] = useState<Character | null>(null);
  const [items, setItems] = useState<Item[]>([newItem(0)]);
  const [nextId, setNextId] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  function update(id: number, changes: Partial<Item>) {
    setItems((current) => current.map((item) => item.id === id ? { ...item, ...changes } : item));
  }

  async function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedName = name.trim();
    const trimmedSerial = serial.trim();
    setCharacter(null);
    setMessage("");
    if (Boolean(trimmedName) === Boolean(trimmedSerial) || (trimmedSerial && (!/^[0-9]+$/.test(trimmedSerial) || Number(trimmedSerial) < 1 || Number(trimmedSerial) > 2147483647))) {
      setError("Enter either a character name or a valid serial number.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const params = new URLSearchParams(trimmedName ? { name: trimmedName } : { serial: trimmedSerial });
      const response = await auditedFetch(`/api/admin/give-item?${params}`, { cache: "no-store" });
      if (response.status === 401) { router.replace("/"); return; }
      const result: unknown = await response.json();
      if (!response.ok) setError(getDetail(result) || "Unable to load the character.");
      else if (!isRecord(result) || !isCharacter(result.data)) setError("The service returned invalid character details.");
      else setCharacter(result.data);
    } catch {
      setError("Unable to reach the service.");
    } finally {
      setBusy(false);
    }
  }

  async function lookupItem(item: Item) {
    const code = item.itemCode.trim();
    if (!/^[a-z0-9_]{2,50}$/i.test(code)) { setError("Enter a valid item code."); return; }
    setBusy(true);
    setError("");
    try {
      const response = await auditedFetch(`/api/admin/give-item?${new URLSearchParams({ itemCode: code })}`, { cache: "no-store" });
      if (response.status === 401) { router.replace("/"); return; }
      const result: unknown = await response.json();
      if (!response.ok) setError(getDetail(result) || "Unable to find the item.");
      else if (isRecord(result) && isRecord(result.data) && typeof result.data.itemName === "string")
        update(item.id, { itemName: result.data.itemName.replaceAll("_", " ") });
      else setError("The service returned invalid item details.");
    } catch {
      setError("Unable to reach the service.");
    } finally {
      setBusy(false);
    }
  }

  async function grant(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!character) return;
    if (items.some((item) => !/^[a-z0-9_]{2,50}$/i.test(item.itemCode.trim()) ||
      !/^[0-9]+$/.test(item.amount) || Number(item.amount) > 99 ||
      !/^[0-9]+$/.test(item.rentalPeriod) || Number(item.rentalPeriod) > 2147483647)) {
      setError("Enter valid item codes, amounts (0–99), and rental periods.");
      return;
    }
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const response = await auditedFetch("/api/admin/give-item", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ characterSerial: character.serial, items: items.map((item) => ({
          itemCode: item.itemCode.trim(), amount: Number(item.amount), talicIds: item.talicIds, rentalPeriod: Number(item.rentalPeriod),
        })) }),
      });
      if (response.status === 401) { router.replace("/"); return; }
      const result: unknown = await response.json();
      if (!response.ok) setError(getDetail(result) || "Unable to give items.");
      else if (isRecord(result) && typeof result.message === "string") {
        setMessage(result.message);
        setItems([newItem(nextId)]);
        setNextId((id) => id + 1);
      } else setError("The result is unknown. Check the delivery list before retrying.");
    } catch {
      setError("The result is unknown. Check the delivery list before retrying.");
    } finally {
      setBusy(false);
    }
  }

  return <main className="dashboard-page"><div className="dashboard-content overview-content">
    <header className="character-page-banner"><div><span className="eyebrow">ADMINISTRATION</span>
      <h1>Give Item<span className="accent">.</span></h1><p>Add items to one character&apos;s delivery list.</p>
    </div></header>
    {error && <div className="notice" role="alert">{error}</div>}
    {message && <div className="account-change-success" role="status">{message}</div>}
    <section className="account-change-card">
      <h2>Find an active character</h2>
      <form className="character-search-form" onSubmit={search}>
        <label>Character name<input value={name} onChange={(event) => { setName(event.target.value); setCharacter(null); }} maxLength={50} disabled={busy} /></label>
        <label>Character serial<input value={serial} onChange={(event) => { setSerial(event.target.value); setCharacter(null); }} inputMode="numeric" maxLength={10} disabled={busy} /></label>
        <button className="primary-button" disabled={busy}>{busy ? "PLEASE WAIT..." : "SEARCH"}</button>
      </form>
    </section>
    {character && <section className="account-change-card">
      <h2>{character.name} (#{character.serial})</h2><p>Race {character.race} · Active character</p>
      <p>Rental time works only for items listed in the server&apos;s TimerItem.dat. Items are delivered through the game&apos;s waiting list.</p>
      <form onSubmit={grant}>
        <fieldset disabled={busy}>
          <legend>Items to grant (up to 20)</legend>
          {items.map((item, index) => <fieldset key={item.id}>
            <legend>Item {index + 1}</legend>
            <label>Item code<input required maxLength={50} value={item.itemCode} onChange={(event) => update(item.id, { itemCode: event.target.value, itemName: "" })} /></label>
            <button type="button" className="outline-button" onClick={() => void lookupItem(item)}>Look up item</button>
            {item.itemName && <p>Item name: {item.itemName}</p>}
            <label>Amount (0–99)<input required type="number" min="0" max="99" step="1" value={item.amount} onChange={(event) => update(item.id, { amount: event.target.value })} /></label>
            <label>Rental period (0 = permanent)<input required type="number" min="0" max="2147483647" step="1" value={item.rentalPeriod} onChange={(event) => update(item.id, { rentalPeriod: event.target.value })} /></label>
            <label>Talic<select value={item.selectedTalic} onChange={(event) => update(item.id, { selectedTalic: Number(event.target.value) })}>
              {talics.map((talic, i) => <option key={i} value={i + 1}>{talic}</option>)}
            </select></label>
            <p>Talic slots ({item.talicIds.length}/7): {item.talicIds.map((id) => talics[id - 1]).join(", ") || "None"}</p>
            <button type="button" className="outline-button" disabled={item.talicIds.length >= 7} onClick={() => update(item.id, { talicIds: [...item.talicIds, item.selectedTalic] })}>Add talic</button>{" "}
            <button type="button" className="outline-button" disabled={!item.talicIds.length} onClick={() => update(item.id, { talicIds: item.talicIds.slice(0, -1) })}>Remove last talic</button>{" "}
            {items.length > 1 && <button type="button" className="outline-button" onClick={() => setItems((current) => current.filter((entry) => entry.id !== item.id))}>Remove item</button>}
          </fieldset>)}
          <button type="button" className="outline-button" disabled={items.length >= 20} onClick={() => { setItems((current) => [...current, newItem(nextId)]); setNextId((id) => id + 1); }}>+ Add item</button>{" "}
          <button className="primary-button" type="submit">Give {items.length === 1 ? "item" : "items"}</button>
        </fieldset>
      </form>
    </section>}
  </div></main>;
}
