import { useEffect, useRef, useState } from 'react';
import { getPermissions } from '../utils/buttonPermissions';

function DockButton({ label, amount, variant = 'ghost', onClick, pending, disabled, className = '' }) {
  return (
    <button
      type="button"
      className={`btn btn-${variant} dock-btn${pending ? ' is-pending' : ''}${className ? ` ${className}` : ''}`}
      onClick={onClick}
      disabled={disabled}
      aria-busy={pending || undefined}
    >
      <span>{pending ? 'Sending…' : label}</span>
      {amount != null && !pending && (
        <span className="dock-amount" aria-label={`${amount} coins`}>{amount}</span>
      )}
      {pending && <span className="dock-spinner" aria-hidden="true" />}
    </button>
  );
}

/**
 * Shows only the actions the existing permission rules allow.
 * Permission semantics live in utils/buttonPermissions.js, unchanged.
 *
 * 7.0 tap-lag fix: the moment a button is tapped it shows a pressed /
 * "Sending…" state and the whole dock locks until the server's room
 * update lands (or a safety timeout), so a slow connection can never
 * look like a dead button or queue duplicate taps.
 */
export default function ActionDock({ room, playerId, actions, viewingDelayMs = 2000 }) {
  const p = getPermissions(room, playerId);
  const [pendingKey, setPendingKey] = useState(null);
  // 7.1 no auto-deal: Deal unlocks after a minimum viewing pause;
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
      setPendingKey(key);
      if (timerRef.current) window.clearTimeout(timerRef.current);
      // Safety unlock: if no update arrives, let the player retry
      // rather than leaving the dock locked forever.
      timerRef.current = window.setTimeout(() => setPendingKey(null), 4000);
      fn();
    };
  }

  const defs = [];
  if (p.canSeeCards) defs.push(['see', 'See Cards', null, 'primary', actions.seeCards]);
  if (p.canBlindBet) defs.push(['blind', 'Blind Bet', 1, 'ghost', actions.blindBet]);
  if (p.canCut) defs.push(['cut', 'Cut', 1, 'primary', actions.cut]);
  if (p.canOpenBet) defs.push(['open', 'Open Bet', 2, 'primary', actions.openBet]);
  if (p.canSide) defs.push(['side', 'Ask Side', 2, 'ghost', actions.askSide]);
  if (p.canShow) defs.push(['show', 'Show', 2, 'ghost', actions.askShow]);
  if (p.canDrop) defs.push(['drop', 'Drop', null, 'danger', actions.drop]);
  if (p.canStartNextRound) {
    const waiting = dealWaitMs > 0;
    defs.push(['deal',
      waiting ? `Deal Next Cycle · ${Math.ceil(dealWaitMs / 1000)}` : 'Deal Next Cycle',
      null, 'primary', actions.startNextRound,
      { disabled: waiting, className: waiting ? 'is-viewing-wait' : 'is-deal-ready' }]);
  }
  if (p.canRequestPlaceCut) defs.push(['placecut', 'Request Place Cut', null, 'primary', actions.requestPlaceCut]);
  if (p.canContinueSamePlayers) defs.push(['continue', 'Continue Same Players', null, 'ghost', actions.continueSamePlayers]);
  if (p.canLeaveAtCycleBreak) defs.push(['leave', 'Leave at Round Break', null, 'danger', actions.leaveGameAtCycleBreak]);

  if (!defs.length) {
    // Everyone else at cycle end: one short line, cards stay visible.
    if (room.status === 'roundOver') {
      const dealer = room.players[room.dealerIndex];
      return (
        <div className="action-dock action-dock-waiting" role="status">
          <p className="dock-waiting-line">Waiting for {dealer?.name || 'the dealer'} to deal…</p>
        </div>
      );
    }
    return null;
  }
  return (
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
  );
}
