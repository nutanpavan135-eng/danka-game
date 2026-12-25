import { useEffect, useRef, useState } from 'react';
import { getPermissions } from '../utils/buttonPermissions';
import { playDankaSound } from '../hooks/useDankaSound';

/* Distinct sound per action (7.2), played on the tap itself so the
   feedback is instant; the room-diff hook skips the echo for me. */
const ACTION_SOUNDS = {
  blind: 'blindBet',
  open: 'openBet',
  side: 'askSide',
  drop: 'drop',
  show: 'show',
  cut: 'cut',
  see: 'flip',
};

function DockButton({ label, amount, variant = 'ghost', onClick, pending, disabled, className = '' }) {
  return (
    <button
      type="button"
      className={`btn btn-${variant} dock-btn${pending ? ' is-pending' : ''}${className ? ` ${className}` : ''}`}
      onClick={onClick}
      disabled={disabled}
      aria-busy={pending || undefined}
    >
      <span>{label}</span>
      {amount != null && (
        <span className="dock-amount" aria-label={`${amount} coins`}>
          <span className="coin-symbol" aria-hidden="true" />
          {amount}
        </span>
      )}
      {pending && <span className="dock-spinner" aria-hidden="true" />}
    </button>
  );
}

/**
 * Shows only the actions the existing permission rules allow.
 *
 * Button order (7.2, Nutan): Drop always left, main action centre.
 *   Blind: Drop · See Cards · Blind Bet
 *   Seen:  Drop · Open Bet · Ask Side (or Show with two left)
 *   Cut required: Drop · Cut
 * Cycle end: Exit left, Deal Next Cycle centre (dealer); everyone
 * else gets the waiting line plus Exit. Round break: Exit ·
 * Request Place Cut · Continue.
 *
 * Tap feedback: pressed state + the action's own sound fire on the
 * tap, the dock locks until the server update lands (or a safety
 * timeout), and the label stays put — no width jump to "Sending…".
 */
export default function ActionDock({ room, playerId, actions, viewingDelayMs = 2000 }) {
  const p = getPermissions(room, playerId);
  const [pendingKey, setPendingKey] = useState(null);
  // No auto-deal (7.1): Deal unlocks after a minimum viewing pause;
  // the dealer then taps when ready. Keyed per completed cycle.
  const [dealWaitMs, setDealWaitMs] = useState(0);
  const roundOverKey = room.status === 'roundOver'
    ? `${room.completedRounds}-${room.winnerId}` : null;
  useEffect(() => {
    if (!roundOverKey) { setDealWaitMs(0); return undefined; }
    const startedAt = Date.now();
    setDealWaitMs(viewingDelayMs);
    const tick = window.setInterval(() => {
      const left = viewingDelayMs - (Date.now() - startedAt);
      setDealWaitMs(Math.max(0, left));
      if (left <= 0) window.clearInterval(tick);
    }, 100);
    return () => window.clearInterval(tick);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roundOverKey]);
  const roomRef = useRef(room);
  const timerRef = useRef(null);

  // Any fresh room state from the server clears the pending lock.
  useEffect(() => {
    if (roomRef.current !== room) {
      roomRef.current = room;
      setPendingKey(null);
      if (timerRef.current) window.clearTimeout(timerRef.current);
    }
  }, [room]);

  useEffect(() => () => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
  }, []);

  function act(key, fn) {
    return () => {
      if (pendingKey) return;
      if (ACTION_SOUNDS[key]) playDankaSound(ACTION_SOUNDS[key]);
      setPendingKey(key);
      if (timerRef.current) window.clearTimeout(timerRef.current);
      // Safety unlock: if no update arrives, let the player retry
      // rather than leaving the dock locked forever.
      timerRef.current = window.setTimeout(() => setPendingKey(null), 4000);
      // A cancelled confirm (Exit) returns false: unlock at once.
      if (fn() === false) { setPendingKey(null); window.clearTimeout(timerRef.current); }
    };
  }

  const exitDef = p.canExitGame
    ? ['exit', 'Exit', null, 'danger', actions.exitGame] : null;

  const defs = [];
  if (room.status === 'betting') {
    if (p.canDrop) defs.push(['drop', 'Drop', null, 'danger', actions.drop]);
    if (p.canSeeCards) defs.push(['see', 'See Cards', null, 'primary', actions.seeCards]);
    if (p.canCut) defs.push(['cut', 'Cut', 1, 'primary', actions.cut]);
    if (p.canOpenBet) defs.push(['open', 'Open Bet', 2, 'primary', actions.openBet]);
    if (p.canBlindBet) defs.push(['blind', 'Blind Bet', 1, 'ghost', actions.blindBet]);
    if (p.canSide) defs.push(['side', 'Ask Side', 2, 'ghost', actions.askSide]);
    if (p.canShow) defs.push(['show', 'Show', 2, 'ghost', actions.askShow]);
  } else if (room.status === 'roundOver') {
    if (exitDef) defs.push(exitDef);
    if (p.canStartNextRound) {
      const waiting = dealWaitMs > 0;
      defs.push(['deal',
        waiting ? `Deal Next Cycle · ${Math.ceil(dealWaitMs / 1000)}` : 'Deal Next Cycle',
        null, 'primary', actions.startNextRound,
        { disabled: waiting, className: waiting ? 'is-viewing-wait' : 'is-deal-ready' }]);
    }
  } else if (room.status === 'cycleBreak') {
    if (exitDef) defs.push(exitDef);
    if (p.canRequestPlaceCut) defs.push(['placecut', 'Request Place Cut', null, 'primary', actions.requestPlaceCut]);
    if (p.canContinueSamePlayers) defs.push(['continue', 'Continue Same Players', null, 'ghost', actions.continueSamePlayers]);
  }

  if (!defs.length) return null;

  const showWaiting = room.status === 'roundOver' && !p.canStartNextRound;
  const dealer = room.players[room.dealerIndex];
  return (
    <div className="dock-stack">
      {showWaiting && (
        <p className="dock-waiting-line" role="status">
          Waiting for {dealer?.name || 'the dealer'} to deal…
        </p>
      )}
      <div className="action-dock" role="group" aria-label="Your actions">
        {defs.map(([key, label, amount, variant, fn, opts = {}]) => (
          <DockButton
            key={key}
            label={label}
            amount={amount}
            variant={variant}
            onClick={act(key, fn)}
            pending={pendingKey === key}
            disabled={Boolean(pendingKey) || Boolean(opts.disabled)}
            className={opts.className || ''}
          />
        ))}
      </div>
    </div>
  );
}
