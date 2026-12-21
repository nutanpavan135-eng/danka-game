import { useEffect, useRef, useState } from 'react';
import { useDankaRoom } from './hooks/useDankaRoom';
import { useDankaSound } from './hooks/useDankaSound';
import PlayingCard from './components/PlayingCard';
import ActionDock from './components/ActionDock';
import SettlementPanel from './components/SettlementPanel';
import HandRanking from './components/HandRanking';
import { getPermissions } from './utils/buttonPermissions';
import {
  roundLabel,
  statusLabel,
  playerStateLabel,
  playerStateTone,
  initials,
  cardText,
} from './utils/displayHelpers';

/* ------------------------------------------------------------------ */
/* Small shared pieces                                                 */
/* ------------------------------------------------------------------ */

function GoldRule() {
  return (
    <div className="gold-rule" aria-hidden="true">
      <span className="gold-rule-line" />
      <span className="gold-rule-diamond" />
      <span className="gold-rule-line" />
    </div>
  );
}

function SoundToggle({ soundOn, onToggle }) {
  return (
    <button
      type="button"
      className="pill-toggle icon-toggle"
      onClick={onToggle}
      aria-pressed={soundOn}
      aria-label={soundOn ? 'Sound on. Turn sound off' : 'Sound off. Turn sound on'}
      title={soundOn ? 'Sound on' : 'Sound off'}
    >
      <svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true" focusable="false">
        <path d="M4 9.5v5h3.4L12 18.6V5.4L7.4 9.5H4Z" fill="currentColor" />
        {soundOn ? (
          <>
            <path d="M15 9.2a4 4 0 0 1 0 5.6" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
            <path d="M17.4 6.8a7.4 7.4 0 0 1 0 10.4" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
          </>
        ) : (
          <>
            <path d="M15.5 9.5l5 5M20.5 9.5l-5 5" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
          </>
        )}
      </svg>
    </button>
  );
}

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const area = document.createElement('textarea');
    area.value = text;
    document.body.appendChild(area);
    area.select();
    document.execCommand('copy');
    area.remove();
  }
}

function ConnectionStatus({ connected }) {
  return (
    <span className={`connection ${connected ? 'is-connected' : 'is-offline'}`} role="status">
      <span className="connection-dot" aria-hidden="true" />
      {connected ? 'Connected' : 'Reconnecting…'}
    </span>
  );
}

function CopyCodeButton({ code, large = false, iconOnly = false }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    await copyText(String(code));
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  }
  if (iconOnly) {
    return (
      <button
        type="button"
        className="btn btn-ghost btn-small icon-btn"
        onClick={copy}
        aria-label={copied ? 'Room code copied' : `Copy room code ${code}`}
        title={copied ? 'Copied' : 'Copy room code'}
      >
        {copied ? (
          <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M4.5 12.5 10 18 19.5 6.5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
        ) : (
          <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2.5" fill="none" stroke="currentColor" strokeWidth="1.8" /><path d="M5 15H4.5A2.5 2.5 0 0 1 2 12.5v-8A2.5 2.5 0 0 1 4.5 2h8A2.5 2.5 0 0 1 15 4.5V5" fill="none" stroke="currentColor" strokeWidth="1.8" transform="translate(2 2)" /></svg>
        )}
      </button>
    );
  }
  return (
    <button
      type="button"
      className={`btn btn-ghost ${large ? '' : 'btn-small'}`}
      onClick={copy}
      aria-label={`Copy room code ${code}`}
    >
      {copied ? 'Copied' : 'Copy code'}
    </button>
  );
}

function ShareInviteButton({ code }) {
  const [feedback, setFeedback] = useState('');
  async function share() {
    const text = `Join my Danka room: ${code} \u2014 https://danka-game.vercel.app`;
    if (navigator.share) {
      try {
        await navigator.share({ title: 'Danka', text, url: 'https://danka-game.vercel.app' });
        return;
      } catch (err) {
        if (err?.name === 'AbortError') return;
      }
    }
    await copyText(text);
    setFeedback('Invite copied');
    window.setTimeout(() => setFeedback(''), 2200);
  }
  return (
    <button type="button" className="btn btn-ghost" onClick={share} aria-label="Share room invite">
      {feedback || 'Share invite'}
    </button>
  );
}

function MakerCredit({ className = '' }) {
  return <p className={`maker-credit ${className}`}>M NUTAN P</p>;
}

function RotateScreen() {
  return (
    <div className="rotate-screen" role="alertdialog" aria-label="Rotate your phone to landscape">
      <p className="eyebrow">A private card room</p>
      <p className="rotate-wordmark">DANKA</p>
      <div className="hero-cards rotate-cards" aria-hidden="true">
        {HERO_CARDS_ROTATE.map((card, i) => (
          <PlayingCard key={card.label} card={card} size="lg" className={`hero-card hero-card-${i}`} />
        ))}
      </div>
      <p className="rotate-title">Rotate your phone</p>
      <p className="rotate-sub">Danka is played in landscape, like a real table.<br />Turn your phone sideways to continue — your seat is kept.</p>
      <span className="rotate-phone" aria-hidden="true">
        <svg viewBox="0 0 24 24" width="30" height="30"><rect x="7" y="2.5" width="10" height="19" rx="2.5" fill="none" stroke="currentColor" strokeWidth="1.6" /><path d="M10.5 18.8h3" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
      </span>
      <MakerCredit />
    </div>
  );
}

const HERO_CARDS_ROTATE = [
  { label: 'Q', suit: '\u2666', suitName: 'Diamonds', color: 'red' },
  { label: 'A', suit: '\u2660', suitName: 'Spades', color: 'black' },
  { label: 'K', suit: '\u2665', suitName: 'Hearts', color: 'red' },
];

function Stepper({ label, value, setValue, min, max, step = 1, hint }) {
  const clamp = (v) => Math.max(min, Math.min(max, Number.isFinite(v) ? v : min));
  return (
    <div className="field">
      <span className="field-label" id={`label-${label.replace(/\s+/g, '-')}`}>{label}</span>
      <div className="stepper">
        <button type="button" aria-label={`Decrease ${label}`} onClick={() => setValue(clamp(value - step))}>−</button>
        <input
          type="number"
          inputMode="numeric"
          aria-labelledby={`label-${label.replace(/\s+/g, '-')}`}
          min={min}
          max={max}
          value={value}
          onChange={(e) => setValue(clamp(Number(e.target.value)))}
        />
        <button type="button" aria-label={`Increase ${label}`} onClick={() => setValue(clamp(value + step))}>+</button>
      </div>
      {hint && <p className="field-hint">{hint}</p>}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Home                                                                */
/* ------------------------------------------------------------------ */

const HERO_CARDS = [
  { label: 'Q', suit: '♦', suitName: 'Diamonds', color: 'red' },
  { label: 'A', suit: '♠', suitName: 'Spades', color: 'black' },
  { label: 'K', suit: '♥', suitName: 'Hearts', color: 'red' },
];

function HomeScreen({
  connected, error, soundOn, onToggleSound,
  entryMode, setEntryMode, name, setName,
  startingCoins, setStartingCoins, cyclesPerRound, setCyclesPerRound,
  joinCode, setJoinCode, onCreate, onJoin, installPrompt, onInstall,
}) {
  const nameReady = name.trim().length > 0;
  return (
    <main className="home">
      <div className="home-topbar">
        <ConnectionStatus connected={connected} />
        <SoundToggle soundOn={soundOn} onToggle={onToggleSound} />
      </div>

      <section className="home-hero">
        <p className="eyebrow">A private card room</p>
        <h1 className="wordmark">DANKA</h1>
        <GoldRule />
        <div className="hero-cards" aria-hidden="true">
          {HERO_CARDS.map((card, i) => (
            <PlayingCard key={card.label} card={card} size="lg" className={`hero-card hero-card-${i}`} />
          ))}
        </div>
        <p className="home-tagline">The game you play with friends, wherever they are.</p>
      </section>

      <section className="home-panel" aria-live="polite">
        {entryMode === 'choose' && (
          <>
            <div className="entry-choices">
              <button type="button" className="entry-choice" onClick={() => setEntryMode('create')}>
                <span className="entry-choice-title">Create Room</span>
                <span className="entry-choice-sub">Start a new table and invite your friends.</span>
              </button>
              <button type="button" className="entry-choice" onClick={() => setEntryMode('join')}>
                <span className="entry-choice-title">Join Room</span>
                <span className="entry-choice-sub">Enter the room code your friend shared.</span>
              </button>
            </div>
          </>
        )}

        {entryMode === 'create' && (
          <form
            className="entry-form"
            onSubmit={(e) => { e.preventDefault(); if (nameReady) onCreate(); }}
          >
            <button type="button" className="back-link" onClick={() => setEntryMode('choose')}>← Back</button>
            <h2 className="panel-title">Create Room</h2>
            <div className="field">
              <label className="field-label" htmlFor="create-name">Your name</label>
              <input
                id="create-name"
                className="text-input"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Enter your name"
                autoComplete="name"
                maxLength={24}
              />
            </div>
            <div className="field-row">
              <Stepper label="Coins per person" value={startingCoins} setValue={setStartingCoins} min={1} max={100000} step={10} />
              <Stepper
                label="Cycles per round"
                value={cyclesPerRound}
                setValue={setCyclesPerRound}
                min={1}
                max={50}
                hint="After this many cycles, the table takes a round break."
              />
            </div>
            <button type="submit" className="btn btn-primary btn-wide" disabled={!nameReady || !connected}>
              Create Room
            </button>
          </form>
        )}

        {entryMode === 'join' && (
          <form
            className="entry-form"
            onSubmit={(e) => { e.preventDefault(); if (nameReady && joinCode.trim()) onJoin(); }}
          >
            <button type="button" className="back-link" onClick={() => setEntryMode('choose')}>← Back</button>
            <h2 className="panel-title">Join Room</h2>
            <div className="field">
              <label className="field-label" htmlFor="join-name">Your name</label>
              <input
                id="join-name"
                className="text-input"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Enter your name"
                autoComplete="name"
                maxLength={24}
              />
            </div>
            <div className="field">
              <label className="field-label" htmlFor="join-code">Room code</label>
              <input
                id="join-code"
                className="text-input code-input"
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.replace(/\s+/g, ''))}
                placeholder="Enter room code"
                inputMode="numeric"
                autoComplete="off"
                maxLength={12}
              />
            </div>
            <button
              type="submit"
              className="btn btn-primary btn-wide"
              disabled={!nameReady || !joinCode.trim() || !connected}
            >
              Join Room
            </button>
          </form>
        )}

        {error && <p className="error-message" role="alert">{error}</p>}
        {!connected && <p className="muted home-connecting">Connecting to the card room…</p>}
        {installPrompt && (
          <button type="button" className="btn btn-ghost btn-wide install-btn" onClick={onInstall}>
            Install Danka
          </button>
        )}
      </section>

      <footer className="home-footer">
        <HandRanking compact />
        <MakerCredit />
      </footer>
    </main>
  );
}

/* ------------------------------------------------------------------ */
/* Lobby                                                               */
/* ------------------------------------------------------------------ */

function PlayerList({ room, playerId }) {
  return (
    <ul className="player-list">
      {room.players.map((player, index) => (
        <li key={player.id} className={player.id === playerId ? 'is-me' : ''}>
          <span className="avatar" aria-hidden="true">{initials(player.name)}</span>
          <span className="player-list-name">
            <span className="player-list-name-text">{player.name}</span>
            {player.id === playerId && <span className="you-suffix">· You</span>}
          </span>
          <span className="player-list-meta">
            {player.id === room.adminPlayerId
              ? 'Host'
              : index === room.dealerIndex && room.status !== 'lobby'
                ? 'Dealer'
                : playerStateLabel(player)}
            {' · '}{player.coins} coins
          </span>
        </li>
      ))}
    </ul>
  );
}

function LobbyScreen({ room, roomCode, playerId, permissions, actions }) {
  const enoughPlayers = room.players.length >= 2;
  return (
    <section className="lobby">
      <p className="eyebrow">The table is forming</p>
      <h2 className="lobby-title">Share this code with your friends</h2>
      <div className="lobby-code" aria-label={`Room code ${roomCode}`}>{roomCode}</div>
      <div className="lobby-share-row">
        <CopyCodeButton code={roomCode} large />
        <ShareInviteButton code={roomCode} />
      </div>
      <GoldRule />
      <div className="lobby-grid">
        <div className="lobby-players">
          <h3 className="drawer-heading">Players · {room.players.length}</h3>
          <PlayerList room={room} playerId={playerId} />
          {!enoughPlayers && <p className="muted">Waiting for at least one more player to join…</p>}
        </div>
        <div className="lobby-settings">
          <h3 className="drawer-heading">This table</h3>
          <dl className="settings-list">
            <div><dt>Coins per person</dt><dd>{room.startingCoins}</dd></div>
            <div><dt>Cycles per round</dt><dd>{room.cyclesPerRound}</dd></div>
            <div><dt>First step</dt><dd>Place Cut decides seats &amp; dealer</dd></div>
          </dl>
          {permissions.isAdmin ? (
            <>
              <button
                type="button"
                className="btn btn-primary btn-wide"
                disabled={!enoughPlayers}
                onClick={actions.startGame}
              >
                Start Game
              </button>
              {!enoughPlayers && <p className="field-hint">Start unlocks when a friend joins.</p>}
            </>
          ) : (
            <p className="muted lobby-waiting">Waiting for the host to start the game…</p>
          )}
        </div>
      </div>
      <MakerCredit className="maker-credit-lobby" />
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Table                                                               */
/* ------------------------------------------------------------------ */

/** Own seat at the bottom; everyone else around the ellipse. */
function seatPosition(relativeIndex, total) {
  const angle = (2 * Math.PI * relativeIndex) / Math.max(total, 1);
  return {
    x: 50 + 38.5 * Math.sin(angle),
    y: 50 + 41 * Math.cos(angle),
  };
}

function cardsPosition(relativeIndex, total) {
  const seat = seatPosition(relativeIndex, total);
  return {
    x: 50 + (seat.x - 50) * 0.50,
    y: 50 + (seat.y - 50) * 0.42,
  };
}

function SeatPod({
  room, player, playerIndex, relativeIndex, total, playerId, permissions, actions,
}) {
  const isMe = player.id === playerId;
  const isTurn = ['betting', 'chooseOneCardMode'].includes(room.status)
    && room.players[room.turnIndex]?.id === player.id;
  const isDealer = playerIndex === room.dealerIndex
    && ['betting', 'roundOver', 'cycleBreak', 'chooseOneCardMode', 'sessionEnded'].includes(room.status);
  const isWinner = room.winnerId === player.id
    && ['roundOver', 'cycleBreak', 'sessionEnded'].includes(room.status);
  const canChoose = room.status === 'chooseSeat' && permissions.canChooseSeat;
  const pos = seatPosition(relativeIndex, total);
  const tone = playerStateTone(player);

  const stateText = isWinner && playerStateLabel(player) !== 'Winner'
    ? 'Winner'
    : playerStateLabel(player);
  const content = (
    <>
      {room.status === 'chooseSeat' && <span className="seat-number">Seat {playerIndex + 1}</span>}
      <span className="pod-main">
        <span className="avatar-wrap">
          <span className="avatar" aria-hidden="true">{initials(player.name)}</span>
          {isDealer && <span className="dealer-badge" title="Dealer" aria-label="Dealer">D</span>}
        </span>
        <span className="pod-text">
          <span className="pod-name">
            <span className="pod-name-text">
              {room.status === 'chooseSeat' ? 'Choose here' : player.name}
            </span>
            {isMe && room.status !== 'chooseSeat' && <span className="you-suffix">· You</span>}
          </span>
          <span className="pod-coins">
            <span className="coin-dot" aria-hidden="true" />
            {player.coins} coins
          </span>
        </span>
      </span>
      <span className={`state-pill tone-${isWinner ? 'winner' : tone}`}>{stateText}</span>
    </>
  );

  const zone = isMe ? 'zone-me' : pos.y < 26 ? 'zone-top' : pos.x < 26 ? 'zone-left' : pos.x > 74 ? 'zone-right' : 'zone-mid';
  const className = [
    'seat-pod',
    zone,
    isMe ? 'is-me' : '',
    isTurn ? 'is-turn' : '',
    isWinner ? 'is-winner' : '',
    player.folded ? 'is-dropped' : '',
    player.connected === false ? 'is-away' : '',
    canChoose ? 'is-choosable' : '',
  ].join(' ');
  const style = { left: `${pos.x}%`, top: `${pos.y}%` };

  if (room.status === 'chooseSeat') {
    return (
      <button
        type="button"
        className={className}
        style={style}
        disabled={!canChoose}
        onClick={() => actions.chooseSeat(playerIndex)}
        aria-label={canChoose ? `Choose seat ${playerIndex + 1} and become dealer` : `Seat ${playerIndex + 1}`}
      >
        {content}
      </button>
    );
  }
  return <div className={className} style={style}>{content}</div>;
}

function OpponentCards({ room, player, relativeIndex, total }) {
  const count = Math.max(player.cardCount || 0, player.cards?.length || 0);
  if (!count || room.status === 'placeCut' || room.status === 'chooseSeat') return null;
  const pos = cardsPosition(relativeIndex, total);
  const tone = playerStateTone(player);
  const backStatus = player.folded ? 'dropped' : player.sawCards ? 'open' : 'blind';
  const isWinner = room.winnerId === player.id
    && ['roundOver', 'cycleBreak', 'sessionEnded'].includes(room.status);
  const isTurn = room.status === 'betting' && room.players[room.turnIndex]?.id === player.id;
  return (
    <div
      className={`opponent-cards tone-${tone}${player.folded ? ' is-dropped' : ''}${isWinner ? ' is-winner-cards' : ''}${isTurn ? ' is-turn-cards' : ''}`}
      style={{ left: `${pos.x}%`, top: `${pos.y}%` }}
      aria-label={`${player.name} has ${count} card${count === 1 ? '' : 's'}`}
    >
      {Array.from({ length: count }).map((_, i) => {
        const card = player.cards?.[i];
        const hidden = player.cardsHidden || !card;
        return (
          <PlayingCard
            key={`${room.completedRounds}-${room.roundType}-${i}`}
            card={card}
            hidden={hidden}
            backStatus={backStatus}
            size="sm"
            className="fan-card"
            style={{ '--fan-rotate': `${(i - (count - 1) / 2) * 4}deg`, '--deal-i': i }}
          />
        );
      })}
    </div>
  );
}

function OwnCards({ room, me }) {
  if (!me) return null;
  const count = Math.max(me.cardCount || 0, me.cards?.length || 0);
  if (!count || ['placeCut', 'chooseSeat', 'chooseOneCardMode', 'lobby'].includes(room.status)) return null;
  const backStatus = me.folded ? 'dropped' : me.sawCards ? 'open' : 'blind';
  const isWinner = room.winnerId === me.id
    && ['roundOver', 'cycleBreak', 'sessionEnded'].includes(room.status);
  const isTurn = room.status === 'betting' && room.players[room.turnIndex]?.id === me.id;
  return (
    <div
      className={`own-cards${me.folded ? ' is-dropped' : ''}${isWinner ? ' is-winner-cards' : ''}${isTurn ? ' is-turn-cards' : ''}`}
      aria-label="Your cards"
    >
      {Array.from({ length: count }).map((_, i) => {
        const card = me.cards?.[i];
        const hidden = me.cardsHidden || !card;
        return (
          <PlayingCard
            key={`${room.completedRounds}-${room.roundType}-${i}-${hidden ? 'back' : cardText(card)}`}
            card={card}
            hidden={hidden}
            backStatus={backStatus}
            size="lg"
            className="fan-card own-fan-card"
            style={{ '--fan-rotate': `${(i - (count - 1) / 2) * 3.5}deg`, '--fan-lift': `${Math.abs(i - (count - 1) / 2) * 3}px`, '--deal-i': i }}
          />
        );
      })}
    </div>
  );
}

function PotCentre({ room }) {
  if (!['betting', 'roundOver', 'cycleBreak'].includes(room.status)) return null;
  return (
    <div className="pot-centre" aria-label={`Pot: ${room.pot} coins`}>
      <span className="pot-label">Pot</span>
      <span className="pot-amount">{room.pot}</span>
      <span className="pot-coins" key={room.pot} aria-hidden="true">
        {Array.from({ length: Math.min(9, Math.max(2, Math.ceil((room.pot || 0) / 4))) }).map((_, i) => (
          <span key={i} className="pot-chip" style={{ '--chip-i': i }} />
        ))}
      </span>
    </div>
  );
}

/* ------------------------- Centre panels -------------------------- */

function PlaceCutPanel({ room, playerId, permissions, actions }) {
  const picks = room.placeCut?.picks || [];
  const myPick = picks.find((p) => p.playerId === playerId);
  const remaining = room.placeCut?.remainingCards ?? Math.max(0, 52 - picks.length);
  const canPick = permissions.canPickPlaceCutCard;
  return (
    <section className="centre-panel placecut-panel" aria-label="Place Cut">
      <p className="eyebrow">Place Cut</p>
      <h2 className="centre-title">
        {myPick ? 'Your card is chosen' : 'Pick a face-down card'}
      </h2>
      <p className="centre-sub">
        {myPick?.card
          ? <>You picked <strong className="gold-text">{cardText(myPick.card)}</strong>. Waiting for the others…</>
          : 'Highest card chooses the first seat and becomes dealer.'}
      </p>
      <div className="placecut-spread" role="group" aria-label="Face-down cards to pick from">
        {Array.from({ length: remaining }).map((_, index) => (
          <button
            key={index}
            type="button"
            className="spread-card-btn"
            disabled={!canPick}
            onClick={() => actions.pickPlaceCutCard(index)}
            aria-label={`Pick face-down card ${index + 1}`}
          >
            <PlayingCard hidden size="xs" />
          </button>
        ))}
      </div>
      <p className="placecut-progress">
        {picks.length} of {room.players.length} picked
        {picks.length > 0 && (
          <> · {room.players.map((pl) => `${pl.name}${picks.some((pk) => pk.playerId === pl.id) ? ' ✓' : ''}`).join(' · ')}</>
        )}
      </p>
      {permissions.canRunPlaceCut && (
        <button type="button" className="text-button" onClick={actions.runPlaceCut}>
          Host shortcut: auto-pick for everyone
        </button>
      )}
    </section>
  );
}

function ChooseSeatPanel({ room, playerId, permissions }) {
  const order = room.placeCut?.order || [];
  const highest = order[0];
  return (
    <section className="centre-panel centre-panel-compact" aria-label="Place Cut result">
      <p className="eyebrow">Place Cut result</p>
      <h2 className="centre-title">
        {permissions.canChooseSeat
          ? 'You hold the highest card'
          : `${highest?.playerName || 'The highest card'} chooses a seat`}
      </h2>
      <p className="centre-sub">
        {permissions.canChooseSeat
          ? 'Tap a seat on the table. You will become the dealer.'
          : 'Seats are filled in card order from the chosen seat.'}
      </p>
      <ol className="ranked-picks">
        {order.map((pick, index) => (
          <li key={pick.playerId} className={index === 0 ? 'is-top' : ''}>
            <span className="ranked-index">#{index + 1}</span>
            <PlayingCard card={pick.card} size="sm" />
            <span className="ranked-name">
              {pick.playerName}
              {pick.playerId === playerId && <span className="you-suffix">· You</span>}
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}

function OneCardPanel({ room, permissions, actions }) {
  const chooser = room.players[room.turnIndex];
  return (
    <section className="centre-panel" aria-label="Single-card cycle choice">
      <p className="eyebrow">Well Cut · Single-card cycle</p>
      <h2 className="centre-title">
        {permissions.canChooseOneCardMode
          ? 'Highest card, or lowest?'
          : `Waiting for ${chooser?.name || 'the chooser'}`}
      </h2>
      <p className="centre-sub">
        {permissions.canChooseOneCardMode
          ? 'You choose how this one-card cycle is won.'
          : 'They are choosing whether the highest or lowest card wins.'}
      </p>
      {permissions.canChooseOneCardMode && (
        <div className="onecard-choices">
          <button type="button" className="btn btn-primary" onClick={() => actions.chooseOneCardMode('highest')}>
            Highest Wins
          </button>
          <button type="button" className="btn btn-ghost" onClick={() => actions.chooseOneCardMode('lowest')}>
            Lowest Wins
          </button>
        </div>
      )}
    </section>
  );
}

/* ------------------------- Announcements -------------------------- */

function TimedAnnouncement({ announcement, eyebrow, className = '' }) {
  const [visibleId, setVisibleId] = useState(null);
  useEffect(() => {
    if (!announcement?.id) return undefined;
    setVisibleId(announcement.id);
    const timer = window.setTimeout(() => setVisibleId(null), 2000);
    return () => window.clearTimeout(timer);
  }, [announcement?.id]);
  if (!announcement || visibleId !== announcement.id) return null;
  return (
    <div className={`announcement ${className}`} role="status">
      {eyebrow && <p className="eyebrow">{eyebrow}</p>}
      <p className="announcement-text">{announcement.text}</p>
      <GoldRule />
    </div>
  );
}

/* ------------------------- Motion overlays ------------------------ */

function DealingOverlay({ room, myIndex }) {
  const [deal, setDeal] = useState(null);
  const total = room.players.length || 1;
  const cardsEach = Math.max(0, ...room.players.map((p) => p.cardCount || p.cards?.length || 0));
  const dealKey = `${room.status}-${room.completedRounds}-${room.roundType}-${room.dealerIndex}-${room.players.map((p) => p.cardCount || 0).join('.')}`;

  useEffect(() => {
    if (room.status !== 'betting' || cardsEach <= 0) return undefined;
    const sequence = [];
    let order = 0;
    for (let round = 0; round < cardsEach; round += 1) {
      for (let offset = 1; offset <= total; offset += 1) {
        const playerIndex = (room.dealerIndex - offset + total) % total;
        const relativeIndex = (playerIndex - myIndex + total) % total;
        const pos = relativeIndex === 0 ? { x: 50, y: 78 } : cardsPosition(relativeIndex, total);
        sequence.push({ order, dx: pos.x - 50, dy: pos.y - 50 });
        order += 1;
      }
    }
    setDeal({ id: dealKey, sequence });
    const timer = window.setTimeout(
      () => setDeal((current) => (current?.id === dealKey ? null : current)),
      900 + total * 70 + cardsEach * 220,
    );
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dealKey]);

  if (!deal) return null;
  return (
    <div className="dealing-overlay" aria-hidden="true">
      {deal.sequence.map((item) => (
        <span
          key={`${deal.id}-${item.order}`}
          className="flying-card"
          style={{
            '--dx': item.dx,
            '--dy': item.dy,
            animationDelay: `${0.05 + Math.floor(item.order / total) * 0.22 + (item.order % total) * 0.045}s`,
          }}
        >
          D
        </span>
      ))}
    </div>
  );
}

function ChipFlight({ room, myIndex }) {
  const [flight, setFlight] = useState(null);
  const previousRef = useRef({ pot: null, turnIndex: null });

  useEffect(() => {
    const prev = previousRef.current;
    const total = room.players.length || 1;
    if (
      room.status === 'betting'
      && prev.pot !== null
      && room.pot > prev.pot
      && prev.turnIndex !== null
      && room.players[prev.turnIndex]
    ) {
      const relativeIndex = (prev.turnIndex - myIndex + total) % total;
      const pos = seatPosition(relativeIndex, total);
      const id = Date.now();
      setFlight({ id, dx: pos.x - 50, dy: pos.y - 50, amount: room.pot - prev.pot });
      const timer = window.setTimeout(() => setFlight((f) => (f?.id === id ? null : f)), 850);
      previousRef.current = { pot: room.pot, turnIndex: room.turnIndex };
      return () => window.clearTimeout(timer);
    }
    previousRef.current = { pot: room.pot, turnIndex: room.turnIndex };
    return undefined;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room.pot, room.status, room.turnIndex]);

  if (!flight) return null;
  return (
    <span
      className="flying-chip"
      aria-hidden="true"
      style={{ '--dx': flight.dx, '--dy': flight.dy }}
    >
      {flight.amount}
    </span>
  );
}

/* ------------------------- Table stage ---------------------------- */

function TableStage({ room, playerId, permissions, actions }) {
  const total = room.players.length;
  const myIndex = Math.max(0, room.players.findIndex((p) => p.id === playerId));
  const me = room.players[myIndex];
  const density = total > 9 ? 'density-tiny' : total > 5 ? 'density-compact' : '';

  return (
    <section className={`table-stage ${density} status-${room.status}`} aria-label="Danka table">
      <div className="table-oval" aria-hidden="true">
        <span className="table-watermark">DANKA</span>
      </div>

      {room.players.map((player, playerIndex) => {
        const relativeIndex = (playerIndex - myIndex + total) % total;
        if (relativeIndex === 0) return null;
        return (
          <OpponentCards
            key={`cards-${player.id}`}
            room={room}
            player={player}
            relativeIndex={relativeIndex}
            total={total}
          />
        );
      })}

      <PotCentre room={room} />
      {room.status === 'placeCut' && (
        <PlaceCutPanel room={room} playerId={playerId} permissions={permissions} actions={actions} />
      )}
      {room.status === 'chooseSeat' && (
        <ChooseSeatPanel room={room} playerId={playerId} permissions={permissions} />
      )}
      {room.status === 'chooseOneCardMode' && (
        <OneCardPanel room={room} permissions={permissions} actions={actions} />
      )}

      <DealingOverlay room={room} myIndex={myIndex} />
      <ChipFlight room={room} myIndex={myIndex} />

      <TimedAnnouncement announcement={room.wellCutAnnouncement} eyebrow="Special sequence" className="announcement-wellcut" />
      <TimedAnnouncement announcement={room.oneCardModeAnnouncement} eyebrow="Single-card cycle" />
      <TimedAnnouncement announcement={room.winnerAnnouncement} eyebrow="Cycle winner" className="announcement-winner" />

      <OwnCards room={room} me={me} />

      {room.players.map((player, playerIndex) => (
        <SeatPod
          key={player.id}
          room={room}
          player={player}
          playerIndex={playerIndex}
          relativeIndex={(playerIndex - myIndex + total) % total}
          total={total}
          playerId={playerId}
          permissions={permissions}
          actions={actions}
        />
      ))}
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Info drawer: players / previous cycle / settlement / hands          */
/* ------------------------------------------------------------------ */

function PreviousCycle({ room }) {
  const reveal = room.lastCycleReveal;
  if (!reveal) return <p className="muted">No previous cycle yet. It will appear here after the first showdown.</p>;
  return (
    <section aria-label="Previous cycle result">
      <p className="winner-line">
        <strong>{reveal.winnerName}</strong> won with {reveal.winningHand?.name}
      </p>
      <ol className="result-list">
        {reveal.players.map((player, index) => (
          <li key={player.id} className={player.id === reveal.winnerId ? 'is-winner' : ''}>
            <div className="result-head">
              <span>#{index + 1} {player.name}</span>
              <span className="muted">{player.handName}</span>
            </div>
            <div className="result-cards">
              {(player.cards || []).map((card, i) => (
                <PlayingCard key={i} card={card} size="md" />
              ))}
              <span className="muted result-text">{player.orderedCardsText}</span>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

function InfoDrawer({ room, playerId, tab, setTab, onClose, canEndSession, onEndSession }) {
  useEffect(() => {
    if (!tab) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [tab, onClose]);

  if (!tab) return null;
  const tabs = [
    ['players', 'Players'],
    ['result', 'Previous cycle'],
    ...(room.settlement ? [['settlement', 'Settlement']] : []),
    ['hands', 'Hands'],
  ];
  return (
    <div className="drawer-root">
      <button type="button" className="drawer-backdrop" aria-label="Close panel" onClick={onClose} />
      <aside className="drawer" aria-label="Game information">
        <div className="drawer-head">
          <div className="drawer-tabs" role="tablist" aria-label="Information sections">
            {tabs.map(([key, label]) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={tab === key}
                className={tab === key ? 'is-active' : ''}
                onClick={() => setTab(key)}
              >
                {label}
              </button>
            ))}
          </div>
          <button type="button" className="drawer-close" onClick={onClose} aria-label="Close panel">×</button>
        </div>
        <div className="drawer-body">
          {tab === 'players' && (
            <>
              <h3 className="drawer-heading">At the table</h3>
              <PlayerList room={room} playerId={playerId} />
              <p className="muted drawer-note">
                {statusLabel(room.status)} · {roundLabel(room.roundType, room.oneCardMode)} ·
                {' '}Cycle {room.completedRounds}/{room.cycleTarget || '—'} · Pot {room.pot} coins
              </p>
              {canEndSession && (
                <div className="drawer-end-session">
                  <button
                    type="button"
                    className="btn btn-danger btn-wide"
                    onClick={() => { onClose(); onEndSession(); }}
                  >
                    End Session
                  </button>
                  <p className="field-hint">Ends the game for everyone and generates the final settlement.</p>
                </div>
              )}
            </>
          )}
          {tab === 'result' && <PreviousCycle room={room} />}
          {tab === 'settlement' && <SettlementPanel room={room} />}
          {tab === 'hands' && <HandRanking />}
        </div>
      </aside>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Banner copy                                                         */
/* ------------------------------------------------------------------ */

function bannerText(room, playerId, permissions) {
  const me = room.players.find((p) => p.id === playerId);
  const current = room.players[room.turnIndex];
  const highest = room.placeCut?.order?.[0];
  const dealer = room.players[room.dealerIndex];

  switch (room.status) {
    case 'lobby':
      return permissions.isAdmin
        ? 'Share the room code, then start when everyone is in.'
        : 'You are in. Waiting for the host to start.';
    case 'placeCut':
      if (permissions.canPickPlaceCutCard) return 'Your pick: choose one face-down card.';
      return me && room.placeCut?.picks?.some((p) => p.playerId === playerId)
        ? 'Card picked. Waiting for the other players.'
        : 'Waiting for players to pick their Place Cut cards.';
    case 'chooseSeat':
      return permissions.canChooseSeat
        ? 'You picked the highest card — choose your seat and deal.'
        : `Waiting for ${highest?.playerName || 'the highest card holder'} to choose a seat.`;
    case 'chooseOneCardMode':
      return permissions.canChooseOneCardMode
        ? 'Single-card cycle: you choose Highest or Lowest.'
        : `Waiting for ${current?.name || "the dealer's left"} to choose Highest or Lowest.`;
    case 'betting': {
      const single = room.roundType === 'one'
        ? ` ${room.oneCardMode === 'lowest' ? 'Lowest' : 'Highest'} card wins.`
        : '';
      if (current?.id === playerId) {
        if (permissions.canCut) return `Your turn: Cut is required — stay blind while the others open.${single}`;
        if (permissions.canSeeCards && permissions.canBlindBet) return `Your turn: See Cards, or Blind Bet.${single}`;
        if (permissions.canOpenBet && permissions.canSide) return `Your turn: Open Bet, Ask Side, or Drop.${single}`;
        if (permissions.canOpenBet && permissions.canShow) return `Your turn: Open Bet, Show, or Drop.${single}`;
        if (permissions.canOpenBet) return `Your turn: Open Bet, or Drop.${single}`;
        return `Your turn.${single}`;
      }
      if (me?.folded) return `You dropped this cycle. Waiting for ${current?.name || 'the next player'}.${single}`;
      return `Waiting for ${current?.name || 'the current player'} to act.${single}`;
    }
    case 'roundOver':
      return permissions.canStartNextRound
        ? 'You won the cycle. Dealing the next one in 2 seconds…'
        : `Cycle complete. ${dealer?.name || 'The dealer'} deals the next cycle in 2 seconds.`;
    case 'cycleBreak':
      return 'Round break. Request a fresh Place Cut, continue, or leave with settlement.';
    case 'sessionEnded':
      return 'Session ended. Final settlement is below.';
    default:
      return room.lastActionMessage || '';
  }
}

/* ------------------------------------------------------------------ */
/* Session ended                                                       */
/* ------------------------------------------------------------------ */

function SessionEnded({ room, actions, onShowResult }) {
  return (
    <section className="session-ended">
      <p className="eyebrow">Session ended</p>
      <h2 className="lobby-title">Final settlement</h2>
      <GoldRule />
      <div className="session-ended-body">
        {room.settlement
          ? <SettlementPanel room={room} heading="Who pays whom" />
          : <p className="muted">No settlement was generated for this session.</p>}
      </div>
      <div className="session-ended-actions">
        {room.lastCycleReveal && (
          <button type="button" className="btn btn-ghost" onClick={onShowResult}>
            Previous cycle
          </button>
        )}
        <button type="button" className="btn btn-primary" onClick={actions.startNewGame}>
          Start New Game
        </button>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* App                                                                 */
/* ------------------------------------------------------------------ */

export default function App() {
  const danka = useDankaRoom();
  const { connected, room, roomCode, playerId, error } = danka;

  const [entryMode, setEntryMode] = useState('choose');
  const [name, setName] = useState(() => {
    try {
      const saved = window.localStorage.getItem('danka.playerName');
      if (saved) return saved;
      const session = JSON.parse(window.localStorage.getItem('danka.session') || 'null');
      return session?.name || '';
    } catch { return ''; }
  });
  const [installPrompt, setInstallPrompt] = useState(null);
  const [startingCoins, setStartingCoins] = useState(100);
  const [cyclesPerRound, setCyclesPerRound] = useState(20);
  const [joinCode, setJoinCode] = useState('');
  const [soundOn, setSoundOn] = useState(() => {
    try { return window.localStorage.getItem('danka.sound') !== 'off'; } catch { return true; }
  });
  const [drawerTab, setDrawerTab] = useState(null);

  useDankaSound(room, soundOn);

  // Capture the install prompt; only offered on home when the browser
  // supports it and Danka is not already running as an installed app.
  useEffect(() => {
    const standalone = window.matchMedia?.('(display-mode: standalone)').matches
      || window.navigator.standalone === true;
    if (standalone) return undefined;
    const onPrompt = (event) => {
      event.preventDefault();
      setInstallPrompt(event);
    };
    const onInstalled = () => setInstallPrompt(null);
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  async function handleInstall() {
    if (!installPrompt) return;
    const promptEvent = installPrompt;
    setInstallPrompt(null);
    try {
      await promptEvent.prompt();
      await promptEvent.userChoice;
    } catch { /* user dismissed or browser declined */ }
  }

  // Gentle vibration once when the turn arrives at you (not on first
  // load or when rejoining mid-turn).
  const wasMyTurnRef = useRef(null);
  useEffect(() => {
    if (!room) { wasMyTurnRef.current = null; return; }
    const isMyTurn = room.status === 'betting'
      && room.players[room.turnIndex]?.id === playerId;
    if (wasMyTurnRef.current === false && isMyTurn) {
      try { window.navigator.vibrate?.(60); } catch { /* unsupported */ }
    }
    wasMyTurnRef.current = isMyTurn;
  }, [room, playerId]);

  // Next cycle deals automatically 2 seconds after a cycle ends
  // (dealer's client triggers it; the Deal Next Cycle button still
  // deals immediately). Once per completed cycle.
  const autoDealKeyRef = useRef(null);
  useEffect(() => {
    if (!room || room.status !== 'roundOver') return undefined;
    const dealerIsMe = room.players[room.dealerIndex]?.id === playerId;
    if (!dealerIsMe) return undefined;
    const key = `${room.completedRounds}-${room.winnerId}`;
    if (autoDealKeyRef.current === key) return undefined;
    const timer = window.setTimeout(() => {
      autoDealKeyRef.current = key;
      danka.startNextRound();
    }, 2000);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room, playerId]);

  function toggleSound() {
    setSoundOn((current) => {
      const next = !current;
      try { window.localStorage.setItem('danka.sound', next ? 'on' : 'off'); } catch { /* private mode */ }
      return next;
    });
  }

  function rememberName() {
    try { window.localStorage.setItem('danka.playerName', name.trim()); } catch { /* private mode */ }
  }

  if (!room && danka.rejoining) {
    return (
      <>
      <RotateScreen />
      <main className="home rejoin-screen">
        <div className="home-topbar">
          <ConnectionStatus connected={connected} />
          <SoundToggle soundOn={soundOn} onToggle={toggleSound} />
        </div>
        <section className="home-hero">
          <p className="eyebrow">A private card room</p>
          <h1 className="wordmark">DANKA</h1>
          <GoldRule />
          <p className="home-tagline">Rejoining room {danka.rejoining}…</p>
          <button type="button" className="btn btn-ghost rejoin-cancel" onClick={danka.cancelRejoin}>
            Cancel and go home
          </button>
        </section>
        <footer className="home-footer">
          <MakerCredit />
        </footer>
      </main>
      </>
    );
  }

  if (!room) {
    return (
      <>
      <RotateScreen />
      <HomeScreen
        connected={connected}
        error={error}
        soundOn={soundOn}
        onToggleSound={toggleSound}
        entryMode={entryMode}
        setEntryMode={setEntryMode}
        name={name}
        setName={setName}
        startingCoins={startingCoins}
        setStartingCoins={setStartingCoins}
        cyclesPerRound={cyclesPerRound}
        setCyclesPerRound={setCyclesPerRound}
        joinCode={joinCode}
        setJoinCode={setJoinCode}
        onCreate={() => { rememberName(); danka.createRoom({ playerName: name.trim(), startingCoins, cyclesPerRound }); }}
        onJoin={() => { rememberName(); danka.joinRoom({ roomCode: joinCode.trim(), playerName: name.trim() }); }}
        installPrompt={installPrompt}
        onInstall={handleInstall}
      />
      </>
    );
  }

  const permissions = getPermissions(room, playerId);
  const atTable = !['lobby', 'sessionEnded'].includes(room.status);

  function confirmEndSession() {
    if (window.confirm('End the session for everyone and generate the final settlement?')) {
      danka.endSession();
    }
  }

  const actions = {
    ...danka,
    leaveGameAtCycleBreak: () => {
      if (window.confirm('Leave at this round break? Your settlement will be generated.')) {
        danka.leaveGameAtCycleBreak();
      }
    },
  };

  return (
    <>
    <RotateScreen />
    <main className="room-shell">
      <header className="topbar">
        <div className="topbar-brand">
          <span className="topbar-wordmark">DANKA</span>
          <ConnectionStatus connected={connected} />
        </div>
        <div className="topbar-centre" aria-label="Game progress">
          <span>{statusLabel(room.status)}</span>
          <span className="topbar-sep" aria-hidden="true">·</span>
          <span>{roundLabel(room.roundType, room.oneCardMode)}</span>
          <span className="topbar-sep" aria-hidden="true">·</span>
          <span>Cycle {room.completedRounds}/{room.cycleTarget || '—'}</span>
          {room.specialQueue?.length > 0 && (
            <>
              <span className="topbar-sep" aria-hidden="true">·</span>
              <span className="gold-text">Well Cut sequence</span>
            </>
          )}
        </div>
        <div className="topbar-actions">
          <span className="room-code-chip" aria-label={`Room code ${roomCode}`}>
            Room <strong>{roomCode}</strong>
          </span>
          <CopyCodeButton code={roomCode} iconOnly />
          <button type="button" className="btn btn-ghost btn-small" onClick={() => setDrawerTab('players')}>
            Players
          </button>
          {room.lastCycleReveal && (
            <button type="button" className="btn btn-ghost btn-small" onClick={() => setDrawerTab('result')}>
              Result
            </button>
          )}
          <SoundToggle soundOn={soundOn} onToggle={toggleSound} />
        </div>
      </header>

      <div className="banner" role="status">
        <p className="banner-main">{bannerText(room, playerId, permissions)}</p>
        {room.sideReveal?.message && room.status === 'betting' && (
          <p className="banner-sub">{room.sideReveal.message}</p>
        )}
      </div>

      {error && (
        <div className="error-toast" role="alert">
          <span>{error}</span>
          <button type="button" onClick={() => danka.setError('')} aria-label="Dismiss error">×</button>
        </div>
      )}

      {room.status === 'lobby' && (
        <LobbyScreen
          room={room}
          roomCode={roomCode}
          playerId={playerId}
          permissions={permissions}
          actions={actions}
        />
      )}

      {atTable && (
        <>
          <TableStage room={room} playerId={playerId} permissions={permissions} actions={actions} />
          <div className="dock-area">
            {room.lastActionMessage && (
              <p className="last-action" title={room.lastActionMessage}>{room.lastActionMessage}</p>
            )}
            <ActionDock room={room} playerId={playerId} actions={actions} />
          </div>
        </>
      )}

      {room.status === 'sessionEnded' && (
        <SessionEnded room={room} actions={actions} onShowResult={() => setDrawerTab('result')} />
      )}

      <InfoDrawer
        room={room}
        playerId={playerId}
        tab={drawerTab}
        setTab={setDrawerTab}
        onClose={() => setDrawerTab(null)}
        canEndSession={permissions.canEndSession}
        onEndSession={confirmEndSession}
      />
    </main>
    </>
  );
}
