import { useEffect, useRef, useState } from 'react';
import { getPermissions } from '../utils/buttonPermissions';

function DockButton({ label, amount, variant = 'ghost', onClick, pending, disabled }) {
  return (
    <button
      type="button"
      className={`btn btn-${variant} dock-btn${pending ? ' is-pending' : ''}`}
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
export default function ActionDock({ room, playerId, actions }) {
  const p = getPermissions(room, playerId);
  const [pendingKey, setPendingKey] = useState(null);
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
  if (p.canStartNextRound) defs.push(['deal', 'Deal Next Cycle', null, 'primary', actions.startNextRound]);
  if (p.canRequestPlaceCut) defs.push(['placecut', 'Request Place Cut', null, 'primary', actions.requestPlaceCut]);
  if (p.canContinueSamePlayers) defs.push(['continue', 'Continue Same Players', null, 'ghost', actions.continueSamePlayers]);
  if (p.canLeaveAtCycleBreak) defs.push(['leave', 'Leave at Round Break', null, 'danger', actions.leaveGameAtCycleBreak]);

  if (!defs.length) return null;
  return (
    <div className="action-dock" role="group" aria-label="Your actions">
      {defs.map(([key, label, amount, variant, fn]) => (
        <DockButton
          key={key}
          label={label}
          amount={amount}
          variant={variant}
          onClick={act(key, fn)}
          pending={pendingKey === key}
          disabled={Boolean(pendingKey)}
        />
      ))}
    </div>
  );
}
