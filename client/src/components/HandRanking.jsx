const HANDS = [
  ['Danka', 'Three of a kind'],
  ['Flash', 'Same-suit sequence'],
  ['Tick', 'Sequence, three suits'],
  ['Color', 'Same suit'],
  ['Pair', 'Two of a kind'],
  ['High Card', 'Highest card wins'],
];

export default function HandRanking({ compact = false }) {
  if (compact) {
    return (
      <p className="hand-ranking-compact" aria-label="Hand ranking, strongest first">
        {HANDS.map(([name], i) => (
          <span key={name}>
            {i > 0 && <span className="ranking-sep" aria-hidden="true">›</span>}
            <span className={i === 0 ? 'ranking-top' : ''}>{name}</span>
          </span>
        ))}
      </p>
    );
  }
  return (
    <section className="hand-ranking" aria-label="Hand ranking">
      <h3 className="drawer-heading">Hand ranking</h3>
      <ol>
        {HANDS.map(([name, meaning], i) => (
          <li key={name}>
            <span className="ranking-index">{i + 1}</span>
            <strong>{name}</strong>
            <span className="muted">{meaning}</span>
          </li>
        ))}
      </ol>
      <p className="muted ranking-note">
        A-2-3 and Q-K-A are sequences; K-A-2 is not. Suit order ♠ › ♥ › ♦ › ♣.
      </p>
      <div className="state-legend" aria-label="Card colour legend">
        <span className="legend-item">
          <span className="legend-swatch legend-silver" aria-hidden="true">D</span>
          Silver — blind, cards unseen
        </span>
        <span className="legend-item">
          <span className="legend-swatch legend-gold" aria-hidden="true">D</span>
          Gold — open, cards seen
        </span>
      </div>
    </section>
  );
}
