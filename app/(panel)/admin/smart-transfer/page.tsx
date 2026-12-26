export default function SmartTransferPage() {
  return <main className="dashboard-page"><div className="dashboard-content overview-content">
    <header className="character-page-banner"><div>
      <span className="eyebrow">ADMINISTRATION</span>
      <h1>Smart Transfer<span className="accent">.</span></h1>
      <p>Race, class, and equipment transfers.</p>
    </div></header>
    <section className="account-change-card" aria-labelledby="transfer-unavailable">
      <h2 id="transfer-unavailable">Transfers unavailable</h2>
      <p>
        Smart Transfer is unavailable until game-server locking and the inventory format
        have been verified. No character data can be changed from this page.
      </p>
    </section>
  </div></main>;
}
