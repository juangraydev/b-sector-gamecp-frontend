"use client";

import ServerDataPage from "@/components/server-data-page";
import { isServerStatus } from "@/lib/server-data";

export default function ServerStatusPage() {
  return <ServerDataPage title="Server Status" description="Live server overview and character database totals."
    resource="status" validate={isServerStatus}>
    {(data) => {
      const races = [
        { name: "Bellato", key: "bellato", value: data.races?.bellato ?? null, symbol: "◇" },
        { name: "Cora", key: "cora", value: data.races?.cora ?? null, symbol: "✦" },
        { name: "Accretia", key: "accretia", value: data.races?.accretia ?? null, symbol: "⬡" },
      ];
      const active = data.active_races;
      const deleted = data.deleted_races;
      const raceCount = (counts: { bellato: number; cora: number; accretia: number } | undefined, key: "bellato" | "cora" | "accretia") =>
        counts?.[key]?.toLocaleString() ?? "—";
      return <section className="status-reference" aria-labelledby="status-title">
        <header className="status-reference-header">
          <h2 id="status-title">Server Status</h2>
          <strong>Total Online: {data.races?.total.toLocaleString() ?? "Unavailable"}</strong>
          <small>Last Update: {new Date(data.last_updated).toLocaleString()}</small>
        </header>
        <div className="status-race-heroes">
          {races.map((race) => <div className={`status-race-hero status-race-${race.key}`} key={race.key}>
            <span aria-hidden="true">{race.symbol}</span><strong>{race.value?.toLocaleString() ?? "—"}</strong>
          </div>)}
        </div>
        <div className="status-center-metrics">
          <div><span aria-hidden="true">♟</span>Registered Accounts: <strong>{data.registered_accounts?.toLocaleString() ?? "—"}</strong></div>
          <div><span aria-hidden="true">ⓘ</span>Total Characters: <strong>{((data.active_characters ?? 0) + (data.deleted_characters ?? 0)).toLocaleString()}</strong></div>
        </div>
        <div className="status-character-columns">
          <div className="status-character-column">
            <h3><span aria-hidden="true">♥</span> Active Characters: <strong>{data.active_characters?.toLocaleString() ?? "—"}</strong></h3>
            {races.map((race) => <div className={`status-character-race status-race-${race.key}`} key={race.key}><span>{race.symbol}</span><b>{raceCount(active, race.key as "bellato" | "cora" | "accretia")}</b></div>)}
          </div>
          <div className="status-character-column">
            <h3><span aria-hidden="true">▱</span> Deleted Characters: <strong>{data.deleted_characters?.toLocaleString() ?? "—"}</strong></h3>
            {races.map((race) => <div className={`status-character-race status-race-${race.key}`} key={race.key}><span>{race.symbol}</span><b>{raceCount(deleted, race.key as "bellato" | "cora" | "accretia")}</b></div>)}
          </div>
        </div>
      </section>;
    }}
  </ServerDataPage>;
}
