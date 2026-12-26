"use client";

import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import type { CharacterItem } from "@/lib/characters";

function itemName(item: CharacterItem) {
  return item.item_name?.trim() || `Unknown item #${item.item_id}`;
}

export function ItemIcon({ item }: { item: Pick<CharacterItem, "icon_path" | "icon_position"> }) {
  const [dimensions, setDimensions] = useState<{ path: string; width: number; height: number } | null>(null);
  const path = item.icon_path;
  useEffect(() => {
    if (!path) return;
    let active = true;
    const image = new window.Image();
    image.onload = () => { if (active) setDimensions({ path, width: image.naturalWidth, height: image.naturalHeight }); };
    image.onerror = () => { if (active) setDimensions({ path, width: 0, height: 0 }); };
    image.src = path;
    return () => { active = false; image.onload = null; image.onerror = null; };
  }, [path]);

  const position = item.icon_position;
  const size = dimensions?.path === path ? dimensions : null;
  const columns = size ? Math.floor(size.width / 64) : 0;
  const rows = size ? Math.floor(size.height / 64) : 0;
  if (!path || position === null || !Number.isInteger(position) || position < 0 || !size || columns < 1 || rows < 1 || position >= columns * rows) {
    return <span className="character-item-fallback" aria-hidden="true">?</span>;
  }
  return <span className="character-item-image" aria-hidden="true" style={{
    backgroundImage: `url("${path}")`,
    backgroundSize: `${size.width * 0.5}px ${size.height * 0.5}px`,
    backgroundPosition: `${-(position % columns) * 32}px ${-Math.floor(position / columns) * 32}px`,
  }} />;
}

type ItemDetail = Omit<CharacterItem, "slot" | "item_id" | "table_code"> & { item_id: number | null; table_code: number | null };

export function ItemDetails({ item, children }: { item: ItemDetail | null; children?: ReactNode }) {
  if (!item) return <p className="character-item-help">Select an item to view its details.</p>;
  return <div className="character-item-detail">
    <div className="character-item-detail-title"><ItemIcon item={item} /><div><strong>{item.item_name?.trim() || (item.item_id !== null ? `Unknown item #${item.item_id}` : item.item_code || "Unknown item")}</strong><p>{item.item_type || (item.table_code !== null ? `Unknown type (${item.table_code})` : "Unknown type")}</p></div></div>
    <dl>
      <div><dt>Item code</dt><dd>{item.item_code?.trim() || "—"}</dd></div>
      {item.item_id !== null && <div><dt>Item ID</dt><dd>{item.item_id}</dd></div>}
      {item.quantity !== null && <div><dt>Quantity / data</dt><dd>{BigInt(item.quantity).toLocaleString()}</dd></div>}
      {item.required_level !== null && <div><dt>Required level</dt><dd>{item.required_level}</dd></div>}
      {item.upgrade_data !== null && <div><dt>Upgrade data</dt><dd>{item.upgrade_data.toLocaleString()}</dd></div>}
    </dl>
    {children}
    {Object.values(item.attributes).some((value) => value !== null && value.trim() !== "") && <details className="character-item-attributes">
      <summary>Item attributes</summary>
      <dl>{Object.entries(item.attributes).filter(([, value]) => value !== null && value.trim() !== "").map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl>
    </details>}
  </div>;
}

const leftSlots = ["helmet", "upper", "lower", "gauntlet", "shoe", "cloak"];
const rightSlots = ["accessory0", "accessory1", "accessory2", "accessory3", "accessory4", "accessory5"];
const slotLabels: Record<string, string> = {
  helmet: "Helmet", upper: "Upper", lower: "Lower", gauntlet: "Gauntlet", shoe: "Shoes",
  weapon: "Weapon", shield: "Shield", cloak: "Cloak",
  accessory0: "Accessory 1", accessory1: "Accessory 2", accessory2: "Accessory 3",
  accessory3: "Accessory 4", accessory4: "Accessory 5", accessory5: "Accessory 6",
};

function ItemTooltip({ item }: { item: CharacterItem }) {
  const quantity = item.quantity !== null ? BigInt(item.quantity).toLocaleString() : null;
  const attributes = item.attributes;
  const attribute = (name: string) => attributes[name]?.trim() || "";
  const civilRace = (unionNames = false) => {
    const civil = attribute("Race code").trim();
    if (!civil || civil === "0") return "All races";
    if (/^[01]{5}$/.test(civil)) {
      if (civil === "11111") return "All Race";
      if (civil === "11000") return unionNames ? "Bellato Union" : "Bellato";
      if (civil === "00110") return unionNames ? "Cora Federation" : "Cora";
      if (civil === "00001") return unionNames ? "Accretia Empire" : "Accretia";
      if (civil === "11110") return unionNames ? "Bellato / Cora" : "Bellato / Cora";
      const races: string[] = [];
      if (civil.slice(0, 2).includes("1")) races.push(unionNames ? "Bellato Union" : "Bellato");
      if (civil.slice(2, 4).includes("1")) races.push(unionNames ? "Cora Federation" : "Cora");
      if (civil[4] === "1") races.push(unionNames ? "Accretia Empire" : "Accretia");
      return races.length ? races.join(" / ") : "No race";
    }
    if (civil === "1") return unionNames ? "Bellato Union" : "Bellato";
    if (civil === "2") return unionNames ? "Cora Federation" : "Cora";
    if (civil === "3") return unionNames ? "Accretia Empire" : "Accretia";
    return `Race code ${civil}`;
  };
  const elements = ["Fire", "Water", "Soil", "Wind"].map((name) => ({ name, value: attribute(name) })).filter((entry) => entry.value && entry.value !== "0");
  const effects = [1, 2, 3, 4].map((index) => [attribute(`Effect ${index} code`), attribute(`Effect ${index} value`)]).filter(([code, value]) => code || value);
  const rfCard = (rows: Array<[string, string]>, description = "Item description unavailable.", transaction = true) => <div className="character-item-tooltip rf-item-tooltip" role="tooltip">
    <div className="rf-item-name">{item.item_name?.trim() || `Unknown item #${item.item_id}`}</div>
    <div className="rf-item-icon"><ItemIcon item={item} /></div>
    {rows.map(([label, value]) => <div className="rf-item-row" key={label}><span>{label}</span><b>{value}</b></div>)}
    {transaction && <div className="rf-item-row rf-item-transaction"><span>Transaction</span><b>◉  ◈  ◇</b></div>}
    <div className="rf-item-description"><span>[Description]</span><p>{description}</p></div>
  </div>;

  if (item.table_code === 10 || item.item_type === "Bullet") {
    const attack = [attribute("Minimum attack"), attribute("Maximum attack")].filter(Boolean);
    return rfCard([
      ["Type", "Ammo"],
      ["Quantity", quantity || "0"],
      ["Attack", attack.length ? attack.join("  -  ") : "0  -  0"],
      ["Usable with", "—"],
      ["Machine Gun", "—"],
      ["Element", elements.length ? elements.map((entry) => `${entry.name} ${entry.value}`).join(", ") : "None"],
    ], "Item description unavailable.", false);
  }
  if ([8, 9].includes(item.table_code) || item.item_type === "Ring" || item.item_type === "Amulet") {
    return rfCard([
      ["Required Level", item.required_level?.toString() || "0"],
      ["Type", item.item_type || "Accessory"],
      ["Race", civilRace()],
      ["Special Effects", effects.length ? effects.map(([code, value]) => [code, value].filter(Boolean).join(" ")).join(", ") : "—"],
      ["Element", elements.length ? elements.map((entry) => `${entry.name} ${entry.value}`).join(", ") : "None"],
    ]);
  }
  if (item.table_code === 7 || item.item_type === "Cloak") {
    const skill = [attribute("Required skill 1"), attribute("Required skill 1 level")].filter(Boolean).join(" ");
    return rfCard([
      ["Type", item.item_type || "Upper"],
      ["Required Level", item.required_level?.toString() || "0"],
      ["Race", civilRace(true)],
      ["Division", "—"],
      ["Required Skill", skill || "None"],
      ["Durability", attribute("Durability") || "No limitation"],
      ["Element", elements.length ? elements.map((entry) => `${entry.name} ${entry.value}`).join(", ") : "None"],
      ["Special Effects", effects.length ? effects.map(([code, value]) => [code, value].filter(Boolean).join(" ")).join(", ") : "—"],
    ]);
  }
  if (item.table_code === 20 || item.item_type === "Booty") {
    return rfCard([
      ["Type", "Booty(Hunting Item)"],
      ["Quantity", quantity || "0"],
    ]);
  }
  if ([13, 30, 31, 32].includes(item.table_code) || ["Potion", "Recovery potion"].includes(item.item_type || "")) {
    return rfCard([
      ["Type", item.item_type || "Potion"],
      ["Race", civilRace(true)],
      ["Target", "—"],
      ["Special Effects", effects.length ? effects.map(([code, value]) => [code, value].filter(Boolean).join(" ")).join(", ") : "—"],
      ["Quantity", quantity || "0"],
      ["Cast Delay", "—"],
      ["Use Status", "Always"],
    ], "Item description unavailable.", false);
  }
  if ([17, 18].includes(item.table_code) || ["Ore", "Resource"].includes(item.item_type || "") || item.table_code === 16) {
    return rfCard([
      ["Type", item.item_type || "Resource"],
      ["Quantity", quantity || "0"],
      ["Rental period", "—"],
      ["Special Effects", effects.length ? effects.map(([code, value]) => [code, value].filter(Boolean).join(" ")).join(", ") : "—"],
    ]);
  }
  if (item.table_code === 5 || item.item_type === "Shield") {
    const skill = [attribute("Required skill 1"), attribute("Required skill 1 level")].filter(Boolean).join(" ");
    const race = civilRace(true);
    const shieldRows: Array<[string, string]> = [
      ["Type", "Shield"],
      ["Required Level", item.required_level?.toString() || "0"],
      ["Hand(s) Used", "Left Hand"],
      ["Race", race],
      ["Division", "—"],
      ["Required Skill", skill || "—"],
      ["Durability", attribute("Durability") || "No limitation"],
      ["Avg. Def. Pwr.", attribute("Defense power") || "0"],
      ["Avg. Def. Range", attribute("Defense range") || "0"],
      ["Defense Success Rate", attribute("Defense success rate") || "0"],
      ["Element", elements.length ? elements.map((entry) => `${entry.name} ${entry.value}`).join(", ") : "None"],
      ["Special Effects", effects.length ? effects.map(([code, value]) => [code, value].filter(Boolean).join(" ")).join(", ") : "—"],
    ];
    return rfCard(shieldRows);
  }
  if ([0, 1, 2, 3, 4].includes(item.table_code) || item.item_type === "Upper" || item.item_type === "Lower"
    || item.item_type === "Gauntlet" || item.item_type === "Shoes" || item.item_type === "Helmet") {
    const attributes = item.attributes;
    const attribute = (name: string) => attributes[name]?.trim() || "";
    const race = civilRace(true);
    const skill = [attribute("Required skill 1"), attribute("Required skill 1 level")].filter(Boolean).join(" ");
    const elements = ["Fire", "Water", "Soil", "Wind"].map((name) => ({ name, value: attribute(name) })).filter((entry) => entry.value && entry.value !== "0");
    const effects = [1, 2, 3, 4].map((index) => [attribute(`Effect ${index} code`), attribute(`Effect ${index} value`)]).filter(([code, value]) => code || value);
    const armorRows = [
      ["Type", item.item_type || "Armor"],
      ["Required Level", item.required_level?.toString() || "0"],
      ["Race", race],
      ["Division", "—"],
      ["Required Skill", skill || "—"],
      ["Durability", attribute("Durability") || "No limitation"],
      ["Avg. Def. Pwr.", attribute("Defense power") || "0"],
      ["Avg. Def. Range", attribute("Defense range") || "0"],
      ["Defense Success Rate", attribute("Defense success rate") || "0"],
      ["Element", elements.length ? elements.map((entry) => `${entry.name} ${entry.value}`).join(", ") : "None"],
      ["Special Effects", effects.length ? effects.map(([code, value]) => [code, value].filter(Boolean).join(" ")).join(", ") : "—"],
    ];
    return <div className="character-item-tooltip rf-item-tooltip" role="tooltip">
      <div className="rf-item-name">{item.item_name?.trim() || `Unknown item #${item.item_id}`}</div>
      <div className="rf-item-icon"><ItemIcon item={item} /></div>
      {armorRows.map(([label, value]) => <div className="rf-item-row" key={label}><span>{label}</span><b>{value}</b></div>)}
      <div className="rf-item-row rf-item-transaction"><span>Transaction</span><b>◉  ◈  ◇</b></div>
      <div className="rf-item-description"><span>[Description]</span><p>Item description unavailable.</p></div>
    </div>;
  }
  if (item.table_code === 6 || item.item_type === "Weapon") {
    const attributes = item.attributes;
    const attribute = (name: string) => attributes[name]?.trim() || "";
    const race = civilRace();
    const minimumAttack = attribute("Minimum attack");
    const maximumAttack = attribute("Maximum attack");
    const attack = minimumAttack || maximumAttack ? `${minimumAttack || "0"}  -  ${maximumAttack || "0"}` : "0  -  0";
    const force = attribute("Defense power") || "0";
    const elements = ["Fire", "Water", "Soil", "Wind"].map((name) => ({ name, value: attribute(name) })).filter((entry) => entry.value && entry.value !== "0");
    const effects = [1, 2, 3, 4].map((index) => [attribute(`Effect ${index} code`), attribute(`Effect ${index} value`)]).filter(([code, value]) => code || value);
    const skill = [attribute("Required skill 1"), attribute("Required skill 1 level")].filter(Boolean).join(" ");
    const durability = attribute("Durability") || "No limitation";
    const weaponRows = [
      ["Type", item.item_type || "Weapon"],
      ["Required Level", item.required_level?.toString() || "0"],
      ["Hands(s) Used", "—"],
      ["Race", race],
      ["Required Skill", skill || "—"],
      ["Ammo", "—"],
      ["Durability", durability],
      ["Attack", attack],
      ["Force Attack", force],
      ["Element", elements.length ? elements.map((entry) => `${entry.name} ${entry.value}`).join(", ") : "None"],
      ["Special Effects", effects.length ? effects.map(([code, value]) => [code, value].filter(Boolean).join(" ")).join(", ") : "—"],
      ["Upgrade", item.upgrade_data?.toLocaleString() || "0"],
    ];
    return <div className="character-item-tooltip rf-item-tooltip" role="tooltip">
      <div className="rf-item-name">{item.item_name?.trim() || `Unknown item #${item.item_id}`}</div>
      <div className="rf-item-icon"><ItemIcon item={item} /></div>
      {weaponRows.map(([label, value]) => <div className="rf-item-row" key={label}><span>{label}</span><b>{value}</b></div>)}
      <div className="rf-item-row rf-item-transaction"><span>Transaction</span><b>◉  ◈  ◇</b></div>
      <div className="rf-item-description"><span>[Description]</span><p>Item description unavailable.</p></div>
    </div>;
  }
  return <div className="character-item-tooltip" role="tooltip">
    <div className="character-item-detail-title"><ItemIcon item={item} /><div><strong>{item.item_name?.trim() || `Unknown item #${item.item_id}`}</strong><p>{item.item_type || "Unknown type"}</p></div></div>
    <dl>
      <div><dt>Item code</dt><dd>{item.item_code?.trim() || "—"}</dd></div>
      {quantity !== null && <div><dt>Quantity / data</dt><dd>{quantity}</dd></div>}
      {item.required_level !== null && <div><dt>Required level</dt><dd>{item.required_level}</dd></div>}
      {item.upgrade_data !== null && <div><dt>Upgrade data</dt><dd>{item.upgrade_data.toLocaleString()}</dd></div>}
    </dl>
  </div>;
}

export function SmartItemTooltip({ item }: { item: CharacterItem }) {
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const anchor = root.parentElement;
    if (!anchor) return;

    const place = () => {
      const card = root.firstElementChild as HTMLElement | null;
      if (!card) return;
      const anchorRect = (anchor.closest(".character-gear-slot-wrap, .character-storage-slot-wrap, .history-item-tooltip-anchor") || anchor).getBoundingClientRect();
      const cardRect = card.getBoundingClientRect();
      const gap = 8;
      const margin = 8;
      const candidates = [
        { left: anchorRect.right + gap, top: anchorRect.top },
        { left: anchorRect.right + gap, top: anchorRect.bottom - cardRect.height },
        { left: anchorRect.left - cardRect.width - gap, top: anchorRect.top },
        { left: anchorRect.left - cardRect.width - gap, top: anchorRect.bottom - cardRect.height },
      ];
      const usableArea = (left: number, top: number) => {
        const visibleWidth = Math.max(0, Math.min(left + cardRect.width, window.innerWidth - margin) - Math.max(left, margin));
        const visibleHeight = Math.max(0, Math.min(top + cardRect.height, window.innerHeight - margin) - Math.max(top, margin));
        return visibleWidth * visibleHeight;
      };
      const best = candidates.reduce((current, candidate) =>
        usableArea(candidate.left, candidate.top) > usableArea(current.left, current.top) ? candidate : current
      );
      const left = Math.max(margin, Math.min(best.left, window.innerWidth - cardRect.width - margin));
      const top = Math.max(margin, Math.min(best.top, window.innerHeight - cardRect.height - margin));
      root.style.left = `${left}px`;
      root.style.top = `${top}px`;
      root.style.opacity = "1";
    };

    const frame = requestAnimationFrame(place);
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [item]);

  return <div ref={rootRef} className="smart-item-tooltip-root"><ItemTooltip item={item} /></div>;
}

export function EquipmentView({ items, children }: { items: CharacterItem[]; children: ReactNode }) {
  const [hovered, setHovered] = useState<CharacterItem | null>(null);
  const leaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const bySlot = new Map(items.map((item) => [item.slot, item]));

  function showItem(item: CharacterItem) {
    if (leaveTimer.current) clearTimeout(leaveTimer.current);
    setHovered(item);
  }

  function hideItem(item: CharacterItem) {
    if (leaveTimer.current) clearTimeout(leaveTimer.current);
    leaveTimer.current = setTimeout(() => setHovered((current) => current === item ? null : current), 120);
  }

  function renderSlot(slot: string, side: "left" | "right" | "hand" = "left") {
    const item = bySlot.get(slot);
    const label = slotLabels[slot];
    return <div className={`character-gear-slot-wrap character-gear-slot-${side}`} key={slot}
      onMouseEnter={() => item && showItem(item)}
      onMouseLeave={() => item && hideItem(item)}>
      {item
        ? <button type="button" className="character-gear-slot" onFocus={() => showItem(item)} onBlur={() => hideItem(item)} aria-label={`${label}: ${itemName(item)}`}><ItemIcon item={item} /><span>{label}</span></button>
        : <div className="character-gear-slot character-gear-empty" aria-label={`${label}: empty`}><span>{label}</span></div>}
      {item && hovered === item && <SmartItemTooltip item={{ ...item, slot: String(item.slot) }} />}
    </div>;
  }

  return <>
    <div className="character-profile-body">
      <div className="character-equipment" aria-label="Character equipment">
        <div className="character-gear-column">{leftSlots.map((slot) => renderSlot(slot, "left"))}</div>
        <div className="character-preview" role="group" aria-label="Character preview, intentionally blank" />
        <div className="character-gear-column">{rightSlots.map((slot) => renderSlot(slot, "right"))}</div>
        <div className="character-hand-slots">{["weapon", "shield"].map((slot) => renderSlot(slot, "hand"))}</div>
      </div>
      <aside className="character-stats-panel" aria-label="Character information">{children}</aside>
    </div>
  </>;
}

export function StorageView({ items, slots }: { items: CharacterItem[]; slots: number }) {
  const [hovered, setHovered] = useState<CharacterItem | null>(null);
  const leaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const bySlot = new Map(items.map((item) => [item.slot, item]));

  function showItem(item: CharacterItem) {
    if (leaveTimer.current) clearTimeout(leaveTimer.current);
    setHovered(item);
  }

  function hideItem(item: CharacterItem) {
    if (leaveTimer.current) clearTimeout(leaveTimer.current);
    leaveTimer.current = setTimeout(() => setHovered((current) => current === item ? null : current), 120);
  }

  return <div>
    <div className="character-storage-grid">{Array.from({ length: slots }, (_, slot) => {
        const item = bySlot.get(slot);
        return <div className="character-storage-slot-wrap" key={slot}
          onMouseEnter={() => item && showItem(item)}
          onMouseLeave={() => item && hideItem(item)}>
          {item
            ? <button type="button" className="character-storage-slot" aria-label={`Slot ${slot + 1}: ${itemName(item)}`} onFocus={() => showItem(item)} onBlur={() => hideItem(item)}><ItemIcon item={item} /><span>{slot + 1}</span></button>
            : <div className="character-storage-slot character-storage-empty" aria-label={`Slot ${slot + 1}: empty`}><span>{slot + 1}</span></div>}
          {item && hovered === item && <SmartItemTooltip item={item} />}
        </div>;
      })}</div>
  </div>;
}
