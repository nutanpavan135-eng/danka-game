import { getPermissions } from '../utils/buttonPermissions';

function DockButton({ label, amount, variant = 'ghost', onClick }) {
  return (
    <button type="button" className={`btn btn-${variant} dock-btn`} onClick={onClick}>
      <span>{label}</span>
      {amount != null && <span className="dock-amount" aria-label={`${amount} coins`}>{amount}</span>}
    </button>
  );
}

/**
 * Shows only the actions the existing permission rules allow.
 * Permission semantics live in utils/buttonPermissions.js, unchanged.
 */
export default function ActionDock({ room, playerId, actions }) {
  const p = getPermissions(room, playerId);
  const buttons = [];

  if (p.canSeeCards) {
    buttons.push(<DockButton key="see" label="See Cards" variant="primary" onClick={actions.seeCards} />);
  }
  if (p.canBlindBet) {
    buttons.push(<DockButton key="blind" label="Blind Bet" amount={1} onClick={actions.blindBet} />);
  }
  if (p.canCut) {
    buttons.push(<DockButton key="cut" label="Cut" amount={1} variant="primary" onClick={actions.cut} />);
  }
  if (p.canOpenBet) {
    buttons.push(<DockButton key="open" label="Open Bet" amount={2} variant="primary" onClick={actions.openBet} />);
  }
  if (p.canSide) {
    buttons.push(<DockButton key="side" label="Ask Side" amount={2} onClick={actions.askSide} />);
  }
  if (p.canShow) {
    buttons.push(<DockButton key="show" label="Show" amount={2} onClick={actions.askShow} />);
  }
  if (p.canDrop) {
    buttons.push(<DockButton key="drop" label="Drop" variant="danger" onClick={actions.drop} />);
  }
  if (p.canStartNextRound) {
    buttons.push(<DockButton key="deal" label="Deal Next Cycle" variant="primary" onClick={actions.startNextRound} />);
  }
  if (p.canRequestPlaceCut) {
    buttons.push(<DockButton key="placecut" label="Request Place Cut" variant="primary" onClick={actions.requestPlaceCut} />);
  }
  if (p.canContinueSamePlayers) {
    buttons.push(<DockButton key="continue" label="Continue Same Players" onClick={actions.continueSamePlayers} />);
  }
  if (p.canLeaveAtCycleBreak) {
    buttons.push(<DockButton key="leave" label="Leave at Round Break" variant="danger" onClick={actions.leaveGameAtCycleBreak} />);
  }

  if (!buttons.length) return null;
  return (
    <div className="action-dock" role="group" aria-label="Your actions">
      {buttons}
    </div>
  );
}
