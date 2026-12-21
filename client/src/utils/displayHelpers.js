export function roundLabel(type, oneCardMode) {
  if (type === 'four') return 'Four-card cycle';
  if (type === 'two') return 'Two-card cycle';
  if (type === 'one') {
    return oneCardMode === 'lowest'
      ? 'One-card cycle · Lowest wins'
      : 'One-card cycle · Highest wins';
  }
  return 'Three-card cycle';
}

export function statusLabel(status) {
  const labels = {
    lobby: 'Lobby',
    placeCut: 'Place Cut',
    chooseSeat: 'Choose a seat',
    chooseOneCardMode: 'Single-card choice',
    betting: 'Betting',
    roundOver: 'Cycle complete',
    cycleBreak: 'Round break',
    sessionEnded: 'Session ended',
  };
  return labels[status] || status || '';
}

/** Short, calm state shown on a seat pod. */
export function playerStateLabel(player) {
  if (!player) return '';
  if (player.connected === false) return 'Away';
  if (player.folded) return 'Dropped';
  if ((player.cutLockTurns || 0) > 0) return `Cut · ${player.cutLockTurns}`;
  const raw = String(player.status || '');
  if (/cycle winner/i.test(raw)) return 'Winner';
  if (/won side/i.test(raw)) return 'Won Side';
  if (/asked side/i.test(raw)) return 'Side';
  if (/asked show/i.test(raw)) return 'Show';
  if (/picked place cut/i.test(raw)) return 'Picked';
  if (/waiting to pick/i.test(raw)) return 'Picking';
  if (/choose highest/i.test(raw)) return 'Choosing';
  if (/waiting for single/i.test(raw)) return 'Waiting';
  if (player.sawCards) return 'Open';
  if (raw && !/^(blind|open|waiting|place cut done)$/i.test(raw)) return raw;
  return player.sawCards ? 'Open' : 'Blind';
}

export function playerStateTone(player) {
  if (!player || player.connected === false) return 'away';
  if (player.folded) return 'dropped';
  if ((player.cutLockTurns || 0) > 0) return 'cut';
  return player.sawCards ? 'open' : 'blind';
}

export function initials(name) {
  const parts = String(name || '?').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function cardText(card) {
  return card ? `${card.label}${card.suit}` : 'Hidden';
}
