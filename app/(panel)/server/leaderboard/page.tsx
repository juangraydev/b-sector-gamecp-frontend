 "use client";

import { useState } from "react";
import ServerDataPage from "@/components/server-data-page";

type CharacterRow = { name: string; level?: number; race?: number; class_name?: string; score?: number; dalant?: number; gold?: number; guild_name?: string };
type Leaderboard = {
  cpt: CharacterRow[]; pvp: CharacterRow[]; money: CharacterRow[]; gold: CharacterRow[];
  gold_points: CharacterRow[]; guilds: Record<string, unknown>[]; daily_kills: Record<string, unknown>[]; latest_kills: Record<string, unknown>[];
};

function isLeaderboard(value: unknown): value is Leaderboard {
  return typeof value === "object" && value !== null
    && ["cpt", "pvp", "money", "gold", "gold_points", "guilds", "daily_kills", "latest_kills"].every((key) => Array.isArray((value as Record<string, unknown>)[key]));
}

function CharacterTable({ rows, valueKey }: { rows: CharacterRow[]; valueKey?: "score" | "dalant" | "gold" }) {
  const raceName = (race: number | undefined) => race === 0 || race === 1 ? "Bellato" : race === 2 || race === 3 ? "Cora" : race === 4 ? "Accretia" : "—";
  return <div className="server-table-scroll"><table className="server-table">
    <thead><tr><th>Rank</th><th>Character</th><th>Level</th><th>Race</th><th>Class</th>{valueKey && <th>{valueKey === "score" ? "Score" : valueKey}</th>}<th>Guild</th></tr></thead>
    <tbody>{rows.map((row, index) => <tr key={`${row.name}-${index}`}>
      <td><span className="leaderboard-rank">{index + 1}</span></td><td className="leaderboard-character">{row.name}</td><td>{row.level ?? "—"}</td><td>{raceName(row.race)}</td><td>{row.class_name ?? "—"}</td>
      {valueKey && <td>{row[valueKey]?.toLocaleString() ?? "—"}</td>}<td>{row.guild_name ?? "—"}</td>
    </tr>)}</tbody>
  </table></div>;
}

export default function Page() {
  const [tab, setTab] = useState("cpt");
  const tabs: Record<string, string> = {
    cpt: "CPT", pvp: "PVP", money: "Money", gold: "Gold", gold_points: "Gold Points",
    guilds: "Guild", daily_kills: "Today’s Kills", latest_kills: "Latest Kills",
  };
  const raceName = (race: unknown) => race === 0 || race === 1 ? "Bellato" : race === 2 || race === 3 ? "Cora" : race === 4 ? "Accretia" : "—";
  return <ServerDataPage title="Leaderboard" description="Server rankings from configured game databases." resource="leaderboard" validate={isLeaderboard}>
    {(data) => <>
      <div className="leaderboard-tabs" aria-label="Leaderboard categories">
        {Object.entries(tabs).map(([key, label]) => <button key={key} type="button" aria-pressed={tab === key} onClick={() => setTab(key)}>{label}</button>)}
      </div>
      <section className="account-change-card server-data-card leaderboard-card">
        <div className="server-section-heading"><div><h2>{tabs[tab]}</h2></div></div>
        {tab === "cpt" && <CharacterTable rows={data.cpt} valueKey="score" />}
        {tab === "pvp" && <CharacterTable rows={data.pvp} valueKey="score" />}
        {tab === "money" && <CharacterTable rows={data.money} valueKey="dalant" />}
        {tab === "gold" && <CharacterTable rows={data.gold} valueKey="gold" />}
        {tab === "gold_points" && <CharacterTable rows={data.gold_points} valueKey="score" />}
        {tab === "guilds" && <div className="server-table-scroll"><table className="server-table"><thead><tr><th>Rank</th><th>Guild</th><th>Master</th><th>Race</th><th>Members</th><th>Grade</th><th>Created</th></tr></thead><tbody>{data.guilds.map((row, index) => <tr key={index}><td>{index + 1}</td><td>{String(row.guild_name ?? "—")}</td><td>{String(row.master_name ?? "—")}</td><td>{raceName(row.race)}</td><td>{String(row.member_count ?? "—")}</td><td>{String(row.grade ?? "—")}</td><td>{String(row.create_date ?? "—")}</td></tr>)}</tbody></table></div>}
        {tab === "daily_kills" && <div className="server-table-scroll"><table className="server-table"><thead><tr><th>Rank</th><th>Character</th><th>Kills</th><th>Deaths</th><th>Race</th></tr></thead><tbody>{data.daily_kills.map((row, index) => <tr key={index}><td>{index + 1}</td><td>{String(row.name ?? "—")}</td><td>{String(row.kills ?? "—")}</td><td>{String(row.deaths ?? "—")}</td><td>{raceName(row.race)}</td></tr>)}</tbody></table></div>}
        {tab === "latest_kills" && <div className="server-table-scroll"><table className="server-table"><thead><tr><th>Rank</th><th>Killer</th><th>Killer race</th><th>Death</th><th>Death race</th></tr></thead><tbody>{data.latest_kills.map((row, index) => <tr key={index}><td>{index + 1}</td><td>{String(row.killer ?? "—")}</td><td>{raceName(row.killer_race)}</td><td>{String(row.death ?? "—")}</td><td>{raceName(row.death_race)}</td></tr>)}</tbody></table></div>}
      </section>
    </>}
  </ServerDataPage>;
}
