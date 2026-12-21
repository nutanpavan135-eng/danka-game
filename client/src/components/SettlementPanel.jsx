export default function SettlementPanel({ room, heading = 'Settlement' }) {
  const settlement = room?.settlement;
  if (!settlement) return null;
  return (
    <section className="settlement" aria-label={heading}>
      <h3 className="drawer-heading">{heading}</h3>
      <ul className="settlement-results">
        {settlement.results.map((r) => (
          <li key={r.playerId}>
            <span>{r.name}</span>
            <strong className={r.net >= 0 ? 'net-positive' : 'net-negative'}>
              {r.net >= 0 ? '+' : ''}{r.net} coins
            </strong>
          </li>
        ))}
      </ul>
      <h4 className="settlement-subheading">Payments</h4>
      {settlement.payments.length === 0 ? (
        <p className="muted">No payments needed. Everyone is even.</p>
      ) : (
        <ul className="settlement-payments">
          {settlement.payments.map((p, i) => (
            <li key={`${p.from}-${p.to}-${i}`}>
              <span>{p.from} <span className="gold-arrow" aria-hidden="true">→</span> {p.to}</span>
              <strong>{p.amount} coins</strong>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
