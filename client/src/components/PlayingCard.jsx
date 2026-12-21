export default function PlayingCard({
  card,
  hidden = false,
  backStatus = 'blind',
  size = 'md',
  className = '',
  style,
}) {
  if (hidden || !card) {
    return (
      <div
        className={`playing-card card-back back-${backStatus} card-${size} ${className}`}
        style={style}
        role="img"
        aria-label="Face-down card"
      >
        <span className="card-back-frame" aria-hidden="true">
          <span className="card-back-monogram">D</span>
        </span>
      </div>
    );
  }

  const red = card.color === 'red';
  return (
    <div
      className={`playing-card card-face ${red ? 'is-red' : 'is-black'}${card.label === '10' ? ' is-ten' : ''} card-${size} ${className}`}
      style={style}
      role="img"
      aria-label={`${card.label} of ${card.suitName || card.suit}`}
    >
      <span className="card-big-rank" aria-hidden="true">
        <strong>{card.label}</strong>
        <span>{card.suit}</span>
      </span>
    </div>
  );
}
