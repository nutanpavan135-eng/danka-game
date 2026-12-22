import { memo } from 'react';

/**
 * Big-rank card. State colour language (7.0):
 *  - blind / unseen  -> black & silver
 *  - open / seen     -> black & gold
 * `backStatus` colours face-down backs; `tone` colours the edge of a
 * face-up card ('blind' silver edge until seen, 'open' gold edge).
 */
function PlayingCard({
  card,
  hidden = false,
  backStatus = 'blind',
  tone = null,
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
        aria-label={backStatus === 'open' ? 'Face-down card, seen by its owner' : 'Face-down card, blind'}
      >
        <span className="card-back-frame" aria-hidden="true">
          <span className="card-back-monogram">D</span>
        </span>
      </div>
    );
  }

  const red = card.color === 'red';
  const toneClass = tone ? ` card-tone-${tone}` : '';
  return (
    <div
      className={`playing-card card-face ${red ? 'is-red' : 'is-black'}${card.label === '10' ? ' is-ten' : ''}${toneClass} card-${size} ${className}`}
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

// Room updates arrive as fresh JSON each time; compare by value so
// unchanged cards skip re-rendering (tap-lag fix, 7.0).
function areEqual(prev, next) {
  const a = prev.card;
  const b = next.card;
  const sameCard = a === b || (a && b
    && a.label === b.label && a.suit === b.suit && a.color === b.color);
  const sa = prev.style || {};
  const sb = next.style || {};
  return sameCard
    && prev.hidden === next.hidden
    && prev.backStatus === next.backStatus
    && prev.tone === next.tone
    && prev.size === next.size
    && prev.className === next.className
    && sa['--fan-rotate'] === sb['--fan-rotate']
    && sa['--fan-lift'] === sb['--fan-lift']
    && sa['--deal-i'] === sb['--deal-i'];
}

export default memo(PlayingCard, areEqual);
