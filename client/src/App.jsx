import { useEffect, useRef, useState } from 'react';
import { useDankaRoom } from './hooks/useDankaRoom';
import { useDankaSound, playDankaSound, useDankaMusic } from './hooks/useDankaSound';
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

function MusicToggle({ musicOn, onToggle }) {
  return (
    <button
      type="button"
      className={`pill-toggle icon-toggle${musicOn ? '' : ' is-off'}`}
      onClick={onToggle}
      aria-pressed={musicOn}
      aria-label={musicOn ? 'Music on. Turn music off' : 'Music off. Turn music on'}
      title={musicOn ? 'Music on' : 'Music off'}
    >
      <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false">
        <path d="M9 18.2V6.1c0-.5.3-.9.8-1l8-1.8c.6-.1 1.2.3 1.2 1v11.3" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
        <ellipse cx="6.4" cy="18.2" rx="2.7" ry="2.1" fill="currentColor" transform="rotate(-14 6.4 18.2)" />
        <ellipse cx="16.4" cy="15.6" rx="2.7" ry="2.1" fill="currentColor" transform="rotate(-14 16.4 15.6)" />
        {!musicOn && <path d="M4 4l16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />}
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

function ConnectionStatus({ connected, latencyMs = null }) {
  const quality = !connected ? 'offline'
    : latencyMs == null ? 'good'
    : latencyMs < 180 ? 'good' : latencyMs < 450 ? 'fair' : 'poor';
  const label = connected
    ? `Connected${latencyMs != null ? ` · ${latencyMs} ms` : ''}`
    : 'Reconnecting…';
  return (
    <span
      className={`connection ${connected ? 'is-connected' : 'is-offline'} quality-${quality}`}
      role="status"
      title={connected && latencyMs != null ? `Connection ${latencyMs} ms` : undefined}
    >
      <span className="connection-dot" aria-hidden="true" />
      {connected ? 'Connected' : 'Reconnecting…'}
      {connected && latencyMs != null && <span className="connection-ms">{latencyMs}ms</span>}
      <span className="sr-only">{label}</span>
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
  connected, latencyMs, error, soundOn, onToggleSound, musicOn, onToggleMusic,
  entryMode, setEntryMode, name, setName,
  startingCoins, setStartingCoins, cyclesPerRound, setCyclesPerRound,
  joinCode, setJoinCode, onCreate, onJoin, onPlayComputer,
  botCount, setBotCount, installPrompt, onInstall,
}) {
  const nameReady = name.trim().length > 0;
  const [busy, setBusy] = useState(false);
  const submit = (fn) => () => {
    if (busy) return;
    setBusy(true);
    window.setTimeout(() => setBusy(false), 6000);
    fn();
  };
  return (
    <main className="home">
      <div className="home-topbar">
        <ConnectionStatus connected={connected} latencyMs={latencyMs} />
        <span className="topbar-toggles">
          <MusicToggle musicOn={musicOn} onToggle={onToggleMusic} />
          <SoundToggle soundOn={soundOn} onToggle={onToggleSound} />
        </span>
      </div>

      <section className="home-hero">
        <p className="eyebrow">A private card room</p>
        <h1 className="wordmark">DANKA</h1>
        <GoldRule />
        <div className="hero-cards" aria-hidden="true">
          {HERO_CARDS.map((card, i) => (
            <PlayingCard key={card.label} card={card} size="lg" tone="open" className={`hero-card hero-card-${i}`} />
          ))}
        </div>
        <p className="home-tagline">The game you play with friends, wherever they are.</p>
      </section>

      <section className="home-panel" aria-live="polite">
        {entryMode === 'choose' && (
          <>
            <div className="entry-choices">
              <button type="button" className="entry-choice" onClick={() => { playDankaSound('click'); setEntryMode('create'); }}>
                <span className="entry-choice-title">Create Room</span>
                <span className="entry-choice-sub">Start a new table and invite your friends.</span>
              </button>
              <button type="button" className="entry-choice" onClick={() => { playDankaSound('click'); setEntryMode('join'); }}>
                <span className="entry-choice-title">Join Room</span>
                <span className="entry-choice-sub">Enter the room code your friend shared.</span>
              </button>
              <button type="button" className="entry-choice entry-choice-wide" onClick={() => { playDankaSound('click'); setEntryMode('computer'); }}>
                <span className="entry-choice-title">Play with Computer</span>
                <span className="entry-choice-sub">No friends around? Play against the computer.</span>
              </button>
            </div>
          </>
        )}

        {entryMode === 'create' && (
          <form
            className="entry-form"
            onSubmit={(e) => { e.preventDefault(); if (nameReady) submit(onCreate)(); }}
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
            <button type="submit" className="btn btn-primary btn-wide" disabled={!nameReady || !connected || busy} aria-busy={busy || undefined}>
              {busy ? 'Creating…' : 'Create Room'}
            </button>
          </form>
        )}

        {entryMode === 'join' && (
          <form
            className="entry-form"
            onSubmit={(e) => { e.preventDefault(); if (nameReady && joinCode.trim()) submit(onJoin)(); }}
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
              disabled={!nameReady || !joinCode.trim() || !connected || busy}
              aria-busy={busy || undefined}
            >
              {busy ? 'Joining…' : 'Join Room'}
            </button>
          </form>
        )}

        {entryMode === 'computer' && (
          <form
            className="entry-form"
            onSubmit={(e) => { e.preventDefault(); if (nameReady) submit(onPlayComputer)(); }}
          >
            <button type="button" className="back-link" onClick={() => setEntryMode('choose')}>← Back</button>
            <h2 className="panel-title">Play with Computer</h2>
            <div className="field">
              <label className="field-label" htmlFor="computer-name">Your name</label>
              <input
                id="computer-name"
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
              <Stepper label="Computer players" value={botCount} setValue={setBotCount} min={1} max={5} />
            </div>
            <button type="submit" className="btn btn-primary btn-wide" disabled={!nameReady || !connected || busy} aria-busy={busy || undefined}>
              {busy ? 'Setting the table…' : 'Play with Computer'}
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

function PlayerList({ room, playerId, compact = false }) {
  return (
    <ul className="player-list">
      {room.players.map((player, index) => (
        <li key={player.id} className={player.id === playerId ? 'is-me' : ''}>
          <span className="avatar" aria-hidden="true">{initials(player.name)}</span>
          <span className="player-list-name">
            <span className="player-list-name-text">{player.name}</span>
            {player.id === playerId && <span className="you-suffix">· You</span>}
          </span>
          {compact ? (
            (player.id === room.adminPlayerId || player.isBot) && (
              <span className="player-list-meta">{player.id === room.adminPlayerId ? 'Host' : 'Computer'}</span>
            )
          ) : (
            <span className="player-list-meta">
              {player.id === room.adminPlayerId
                ? 'Host'
                : index === room.dealerIndex && room.status !== 'lobby'
                  ? 'Dealer'
                  : playerStateLabel(player)}
              {' · '}{player.coins} coins
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}

function LobbyScreen({ room, roomCode, playerId, permissions, actions }) {
  const enoughPlayers = room.players.length >= 2;
  const [starting, setStarting] = useState(false);
  return (
    <section className="lobby">
      <div className="lobby-code" aria-label={`Room code ${roomCode}`}>{roomCode}</div>
      <div className="lobby-share-row">
        <CopyCodeButton code={roomCode} large />
        <ShareInviteButton code={roomCode} />
      </div>
      <p className="lobby-settings-line">
        {room.startingCoins} coins · {room.cyclesPerRound} cycles
      </p>
      <div className="lobby-players">
        <PlayerList room={room} playerId={playerId} compact />
      </div>
      {permissions.isAdmin ? (
        <button
          type="button"
          className="btn btn-primary btn-wide lobby-start"
          disabled={!enoughPlayers || starting}
          aria-busy={starting || undefined}
          onClick={() => {
            if (starting) return;
            setStarting(true);
            window.setTimeout(() => setStarting(false), 6000);
            actions.startGame();
          }}
        >
          {starting ? 'Starting…' : enoughPlayers ? 'Start Game' : 'Waiting for players…'}
        </button>
      ) : (
        <p className="muted lobby-waiting">Waiting for the host…</p>
      )}
      <MakerCredit className="maker-credit-lobby" />
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Table                                                               */
/* ------------------------------------------------------------------ */

/** True when the viewport is taller than wide (phone portrait). */
function usePortrait() {
  const [portrait, setPortrait] = useState(
    () => typeof window !== 'undefined' && window.innerHeight > window.innerWidth,
  );
  useEffect(() => {
    const update = () => setPortrait(window.innerHeight > window.innerWidth);
    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
    };
  }, []);
  return portrait;
}

/**
 * Own seat at the bottom; everyone else around the table.
 * Landscape: full ellipse (6.3 geometry, proven).
 * Portrait (7.0): opponents spread along the top arc and sides
 * (75°–285° through the top) so the bottom stays clear for your
 * cards and the thumb dock — mockup-inspired vertical oval.
 */
/**
 * Portrait seat slots (7.0 v3). Explicit geometry per opponent
 * count — each opponent's small fan sits ON their name board (inside
 * the pod, beside the state pill), one compact seat unit like your
 * own cards with your pod. Slots are listed in relative-seat
 * order (right side, over the top, to the left side) matching turn
 * flow. Coordinates are % of the table stage; podMax/cardW are px at
 * a 360px-wide phone and scale up via CSS on wider portrait screens.
 */
const PORTRAIT_SLOTS = {
  1: [
    { pod: [50, 13], podMax: 196, cardW: 34 },
  ],
  2: [
    { pod: [74, 15], podMax: 168, cardW: 30 },
    { pod: [26, 15], podMax: 168, cardW: 30 },
  ],
  3: [
    { pod: [79, 43], podMax: 152, cardW: 28 },
    { pod: [50, 12], podMax: 168, cardW: 28 },
    { pod: [21, 43], podMax: 152, cardW: 28 },
  ],
  4: [
    { pod: [80, 54], podMax: 158, cardW: 26 },
    { pod: [74, 13], podMax: 162, cardW: 26 },
    { pod: [26, 13], podMax: 162, cardW: 26 },
    { pod: [20, 54], podMax: 158, cardW: 26 },
  ],
  5: [
    { pod: [80, 57], podMax: 142, cardW: 24 },
    { pod: [80, 30], podMax: 142, cardW: 24 },
    { pod: [50, 11], podMax: 152, cardW: 24 },
    { pod: [20, 30], podMax: 142, cardW: 24 },
    { pod: [20, 57], podMax: 142, cardW: 24 },
  ],
  6: [
    { pod: [81, 62], podMax: 134, cardW: 23 },
    { pod: [82, 39], podMax: 134, cardW: 23 },
    { pod: [74, 16], podMax: 138, cardW: 23 },
    { pod: [26, 16], podMax: 138, cardW: 23 },
    { pod: [18, 39], podMax: 134, cardW: 23 },
    { pod: [19, 62], podMax: 134, cardW: 23 },
  ],
  7: [
    { pod: [82, 65], podMax: 134, cardW: 22 },
    { pod: [82, 45], podMax: 134, cardW: 22 },
    { pod: [78, 25], podMax: 134, cardW: 22 },
    { pod: [50, 9], podMax: 144, cardW: 22 },
    { pod: [22, 25], podMax: 134, cardW: 22 },
    { pod: [18, 45], podMax: 134, cardW: 22 },
    { pod: [18, 65], podMax: 134, cardW: 22 },
  ],
};

function portraitSlot(relativeIndex, total) {
  const slots = PORTRAIT_SLOTS[total - 1];
  if (!slots || relativeIndex < 1) return null;
  return slots[relativeIndex - 1] || null;
}

function seatPosition(relativeIndex, total, portrait = false) {
  if (portrait) {
    if (relativeIndex === 0) return { x: 50, y: 93 };
    const slot = portraitSlot(relativeIndex, total);
    if (slot) return { x: slot.pod[0], y: slot.pod[1] };
    // 9–13 players: ellipse fallback (compact density).
    const opponents = Math.max(total - 1, 1);
    const degrees = 70 + ((relativeIndex - 1) * 220) / Math.max(opponents - 1, 1);
    const angle = (degrees * Math.PI) / 180;
    return {
      x: 50 + 34 * Math.sin(angle),
      y: 50 + 41 * Math.cos(angle),
    };
  }
  const angle = (2 * Math.PI * relativeIndex) / Math.max(total, 1);
  const radiusX = total > 5 ? 36 : 34;
  const radiusY = total > 5 ? 39 : 37;
  return {
    x: 50 + radiusX * Math.sin(angle),
    y: 50 + radiusY * Math.cos(angle),
  };
}

function isWinnerSeed(room, player) {
  return room.winnerId === player.id
    && ['roundOver', 'cycleBreak', 'sessionEnded'].includes(room.status);
}

function useCountUp(target, from, awardId) {
  const [display, setDisplay] = useState(target);
  useEffect(() => {
    if (!awardId || !from || from >= target) { setDisplay(target); return undefined; }
    let raf = 0;
    const start = performance.now() + 650; // coins land first
    const duration = 1100;
    const tick = (now) => {
      const t = Math.min(1, Math.max(0, (now - start) / duration));
      const eased = 1 - (1 - t) ** 3;
      setDisplay(Math.round(from + (target - from) * eased));
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    setDisplay(from);
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, from, awardId]);
  return display;
}

function SeatPod({
  room, player, playerIndex, relativeIndex, total, playerId, permissions, actions,
  portrait = false, wonAmount = 0, chat = null,
}) {
  const isMe = player.id === playerId;
  const isTurn = ['betting', 'chooseOneCardMode'].includes(room.status)
    && room.players[room.turnIndex]?.id === player.id;
  const isDealer = playerIndex === room.dealerIndex
    && ['betting', 'roundOver', 'cycleBreak', 'chooseOneCardMode', 'sessionEnded'].includes(room.status);
  const isWinner = room.winnerId === player.id
    && ['roundOver', 'cycleBreak', 'sessionEnded'].includes(room.status);
  const canChoose = room.status === 'chooseSeat' && permissions.canChooseSeat;
  const pos = seatPosition(relativeIndex, total, portrait);
  const tone = playerStateTone(player);
  const displayCoins = useCountUp(
    player.coins,
    isWinnerSeed(room, player) ? player.coins - wonAmount : player.coins,
    isWinnerSeed(room, player) ? room.winnerAnnouncement?.id : null,
  );

  const stateText = isWinner && playerStateLabel(player) !== 'Winner'
    ? 'Winner'
    : playerStateLabel(player);
  const slotForCards = portrait ? portraitSlot(relativeIndex, total) : null;
  const content = (
    <>
      {chat && (
        <span className={`chat-bubble${pos.y < 26 && !isMe ? ' bubble-below' : ''}`} key={chat.id} role="status">
          {chat.phrase}
        </span>
      )}
      {room.status === 'chooseSeat' && <span className="seat-number">Seat {playerIndex + 1}</span>}
      <span className="pod-main">
        <span className="avatar-wrap">
          <span className="avatar" aria-hidden="true">{initials(player.name)}</span>
          {isDealer && <span className="dealer-badge" title="Dealer" aria-label="Dealer">D</span>}
        </span>
        <span className="pod-text">
          <span className={`pod-name${player.name.length > 13 ? ' name-xl' : player.name.length > 10 ? ' name-long' : ''}`}>
            <span className="pod-name-text">
              {room.status === 'chooseSeat' ? 'Choose here' : player.name}
            </span>
            {isMe && room.status !== 'chooseSeat' && <span className="you-suffix">· You</span>}
          </span>
          <span className={`pod-coins${isWinner && wonAmount > 0 ? ' is-counting' : ''}`}>
            <span className="coin-dot" aria-hidden="true" />
            {displayCoins} coins
          </span>
        </span>
      </span>
      <span className="pod-sub">
        <span className={`state-pill tone-${isWinner ? 'winner' : tone}`}>{stateText}</span>
        {!isMe && (
          <PodCards room={room} player={player} cardW={slotForCards?.cardW} />
        )}
      </span>
    </>
  );

  const [seatBusy, setSeatBusy] = useState(false);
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
  const slot = portrait && !isMe ? portraitSlot(relativeIndex, total) : null;
  const style = {
    left: `${pos.x}%`,
    top: `${pos.y}%`,
    ...(slot ? { '--pod-max': `${slot.podMax}px` } : {}),
  };

  if (room.status === 'chooseSeat') {
    return (
      <button
        type="button"
        className={className}
        style={style}
        disabled={!canChoose || seatBusy}
        onClick={() => {
          if (seatBusy) return;
          setSeatBusy(true);
          window.setTimeout(() => setSeatBusy(false), 6000);
          actions.chooseSeat(playerIndex);
        }}
        aria-label={canChoose ? `Choose seat ${playerIndex + 1} and become dealer` : `Seat ${playerIndex + 1}`}
      >
        {content}
      </button>
    );
  }
  return <div className={className} style={style}>{content}</div>;
}

/**
 * Opponent fan ON the name board (7.0 v3, Nutan's request): small
 * cards inside the pod beside the state pill — one compact seat
 * unit. Silver backs while blind, gold once seen; revealed cards
 * stay readable via the big-rank faces.
 */
function PodCards({ room, player, cardW = null }) {
  const count = Math.max(player.cardCount || 0, player.cards?.length || 0);
  if (!count || room.status === 'placeCut' || room.status === 'chooseSeat') return null;
  const tone = playerStateTone(player);
  const backStatus = player.folded ? 'dropped' : player.sawCards ? 'open' : 'blind';
  const isWinner = room.winnerId === player.id
    && ['roundOver', 'cycleBreak', 'sessionEnded'].includes(room.status);
  const isTurn = room.status === 'betting' && room.players[room.turnIndex]?.id === player.id;
  return (
    <span
      className={`opponent-cards pod-cards count-${count} tone-${tone}${player.folded ? ' is-dropped' : ''}${isWinner ? ' is-winner-cards' : ''}${isTurn ? ' is-turn-cards' : ''}`}
      style={cardW ? { '--opp-card-w': `${cardW}px` } : undefined}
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
            tone={player.sawCards || isWinner ? 'open' : 'blind'}
            size="sm"
            className="fan-card"
            style={{ '--fan-rotate': `${(i - (count - 1) / 2) * 4}deg`, '--deal-i': i }}
          />
        );
      })}
    </span>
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
    <div className="own-zone">
    <div
      className={`own-cards count-${count}${me.folded ? ' is-dropped' : ''}${isWinner ? ' is-winner-cards' : ''}${isTurn ? ' is-turn-cards' : ''}`}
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
            tone={me.sawCards || isWinner ? 'open' : 'blind'}
            size="lg"
            className="fan-card own-fan-card"
            style={{ '--fan-rotate': `${(i - (count - 1) / 2) * 3.5}deg`, '--fan-lift': `${Math.abs(i - (count - 1) / 2) * 3}px`, '--deal-i': i }}
          />
        );
      })}
    </div>
    </div>
  );
}

function hiddenAll(player) {
  return player.cardsHidden || !player.cards?.length;
}

function PotCentre({ room }) {
  if (!['betting', 'roundOver', 'cycleBreak'].includes(room.status)) return null;
  return (
    <div className="pot-centre" aria-label={`Pot: ${room.pot} coins`}>
      <span className="pot-label">Pot</span>
      <span className="pot-amount">{room.pot}</span>
      <span className="pot-coins" key={room.pot} aria-hidden="true">
        {Array.from({ length: Math.min(9, Math.max(2, Math.ceil((room.pot || 0) / 4))) }).map((_, i) => (
          <span
            key={i}
            className={`pot-chip chip-${['gold', 'silver', 'black'][i % 3]}`}
            style={{ '--chip-i': i }}
          />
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
  const [picking, setPicking] = useState(false);
  return (
    <section className="centre-panel placecut-panel" aria-label="Place Cut">
      <p className="eyebrow">Place Cut</p>
      <h2 className="centre-title">
        {myPick ? 'Your card is chosen' : 'Pick a face-down card'}
      </h2>
      {myPick?.card && (
        <p className="centre-sub">
          You picked <strong className="gold-text">{cardText(myPick.card)}</strong>
        </p>
      )}
      <div className="placecut-spread" role="group" aria-label="Face-down cards to pick from">
        {Array.from({ length: remaining }).map((_, index) => (
          <button
            key={index}
            type="button"
            className="spread-card-btn"
            disabled={!canPick || picking}
            onClick={() => {
              if (picking) return;
              setPicking(true);
              window.setTimeout(() => setPicking(false), 6000);
              actions.pickPlaceCutCard(index);
            }}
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

function DealingOverlay({ room, myIndex, portrait = false }) {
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
        const pos = relativeIndex === 0
          ? { x: 50, y: portrait ? 76 : 78 }
          : seatPosition(relativeIndex, total, portrait);
        sequence.push({ order, dx: pos.x - 50, dy: pos.y - (portrait ? 46 : 47) });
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

function ChipFlight({ room, myIndex, portrait = false }) {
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
      const pos = seatPosition(relativeIndex, total, portrait);
      const id = Date.now();
      setFlight({ id, dx: pos.x - 50, dy: pos.y - (portrait ? 44 : 47), amount: room.pot - prev.pot });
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

/**
 * Winner moment: a stream of coins flies from the pot to the winner's
 * pod while their coin count ticks up (see SeatPod useCountUp).
 */
function WinnerFlight({ room, myIndex, portrait = false, wonAmount = 0 }) {
  const [flight, setFlight] = useState(null);
  const awardId = room.winnerAnnouncement?.id;

  useEffect(() => {
    if (!awardId || !room.winnerId) return undefined;
    const total = room.players.length || 1;
    const winnerIndex = room.players.findIndex((pl) => pl.id === room.winnerId);
    if (winnerIndex < 0) return undefined;
    const relativeIndex = (winnerIndex - myIndex + total) % total;
    const pos = seatPosition(relativeIndex, total, portrait);
    const potY = portrait ? 44 : 46;
    setFlight({
      id: awardId,
      dx: pos.x - 50,
      dy: pos.y - potY,
      coins: Math.min(14, Math.max(6, wonAmount || 8)),
    });
    const timer = window.setTimeout(
      () => setFlight((f) => (f?.id === awardId ? null : f)),
      2400,
    );
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [awardId]);

  if (!flight) return null;
  return (
    <div className="winner-flight" aria-hidden="true">
      {Array.from({ length: flight.coins }).map((_, i) => (
        <span
          key={`${flight.id}-${i}`}
          className={`winner-coin coin-${['gold', 'silver', 'black'][i % 3]}`}
          style={{
            '--dx': flight.dx + ((i % 5) - 2) * 1.6,
            '--dy': flight.dy + ((i % 3) - 1) * 1.4,
            animationDelay: `${0.15 + i * 0.07}s`,
          }}
        />
      ))}
    </div>
  );
}

/* ------------------------- Table stage ---------------------------- */

function TableStage({ room, playerId, permissions, actions, portrait = false, quickChats = {} }) {
  const total = room.players.length;
  const myIndex = Math.max(0, room.players.findIndex((p) => p.id === playerId));
  const me = room.players[myIndex];
  const density = total > 9 ? 'density-tiny' : total > 5 ? 'density-compact' : '';

  // Remember the last positive pot: at the win the server zeroes the
  // pot and credits the winner in the same update, so the flight and
  // count-up need the amount from the previous state.
  const lastPotRef = useRef(0);
  const wonAmount = room.winnerId
    && ['roundOver', 'cycleBreak'].includes(room.status)
    ? lastPotRef.current
    : 0;
  useEffect(() => {
    if (room.pot > 0) lastPotRef.current = room.pot;
  }, [room.pot]);

  return (
    <section
      className={`table-stage ${density} status-${room.status} ${portrait ? 'is-portrait' : 'is-landscape'}`}
      aria-label="Danka table"
    >
      <div className="table-oval" aria-hidden="true">
        <span className="table-watermark">DANKA</span>
      </div>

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

      <DealingOverlay room={room} myIndex={myIndex} portrait={portrait} />
      <ChipFlight room={room} myIndex={myIndex} portrait={portrait} />
      <WinnerFlight room={room} myIndex={myIndex} portrait={portrait} wonAmount={wonAmount} />

      <TimedAnnouncement announcement={room.wellCutAnnouncement} eyebrow="Special sequence" className="announcement-wellcut" />
      <TimedAnnouncement announcement={room.oneCardModeAnnouncement} eyebrow="Single-card cycle" />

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
          portrait={portrait}
          wonAmount={wonAmount}
          chat={quickChats[player.id] || null}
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
                {statusLabel(room.status)} · {roundLabel(room.roundType, room.oneCardMode)} · Pot {room.pot}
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

/**
 * Minimum viewing time after a cycle ends before the Deal button
 * unlocks (Nutan): small tables move fast, bigger tables get a beat
 * longer to read everyone's revealed cards. Dealing itself is
 * always the dealer's tap — never automatic (7.1).
 */
function nextCycleDelayMs(room) {
  return room.players.length > 3 ? 3000 : 2000;
}

function bannerText(room, playerId, permissions) {
  const me = room.players.find((p) => p.id === playerId);
  const current = room.players[room.turnIndex];
  const highest = room.placeCut?.order?.[0];

  switch (room.status) {
    case 'lobby':
      return ''; // the lobby speaks for itself: code, share, players, start
    case 'placeCut':
      return permissions.canPickPlaceCutCard ? 'Pick a card' : 'Waiting…';
    case 'chooseSeat':
      return permissions.canChooseSeat
        ? 'Choose your seat'
        : `${highest?.playerName || 'Highest card'} chooses a seat`;
    case 'chooseOneCardMode':
      return permissions.canChooseOneCardMode
        ? 'Highest or Lowest?'
        : `Waiting for ${current?.name || "the dealer's left"}`;
    case 'betting': {
      const single = room.roundType === 'one'
        ? ` · ${room.oneCardMode === 'lowest' ? 'Lowest' : 'Highest'} wins`
        : '';
      if (current?.id === playerId) return `Your turn${single}`;
      if (me?.folded) return `Dropped · ${current?.name || ''} to act${single}`;
      return `${current?.name || 'Player'} to act${single}`;
    }
    case 'roundOver': {
      // Winner announcement lives in the top banner (Nutan) so every
      // player's revealed cards stay fully visible.
      const winner = room.players.find((p) => p.id === room.winnerId);
      const handName = room.lastCycleReveal?.winningHand?.name;
      if (winner && handName) {
        return winner.id === playerId
          ? `You won with ${handName}.`
          : `${winner.name} won with ${handName}.`;
      }
      if (room.winnerAnnouncement?.text) return `${room.winnerAnnouncement.text}.`;
      return 'Cycle complete.';
    }
    case 'cycleBreak':
      return 'All cycles complete';
    case 'sessionEnded':
      return 'Session ended';
    default:
      return '';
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
/* Quick chat (7.2) + settlement popup                                 */
/* ------------------------------------------------------------------ */

const QUICK_CHAT_PHRASES = [
  'Nice!', 'Well played', 'Come on!', 'Show me',
  'Too much!', "I'm out", 'One more cycle', 'Good game',
];

function QuickChat({ onSend }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="quick-chat">
      {open && (
        <div className="quick-chat-tray" role="group" aria-label="Quick chat phrases">
          {QUICK_CHAT_PHRASES.map((phrase) => (
            <button
              key={phrase}
              type="button"
              className="quick-chat-phrase"
              onClick={() => {
                setOpen(false);
                playDankaSound('quickChat');
                onSend(phrase);
              }}
            >
              {phrase}
            </button>
          ))}
        </div>
      )}
      <button
        type="button"
        className={`quick-chat-fab${open ? ' is-open' : ''}`}
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label={open ? 'Close quick chat' : 'Quick chat'}
        title="Quick chat"
      >
        <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false">
          <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v8A2.5 2.5 0 0 1 17.5 16H9l-5 4.5V5.5Z" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
          <circle cx="8.2" cy="9.5" r="1.15" fill="currentColor" />
          <circle cx="12" cy="9.5" r="1.15" fill="currentColor" />
          <circle cx="15.8" cy="9.5" r="1.15" fill="currentColor" />
        </svg>
      </button>
    </div>
  );
}

/** Settlement table as a popup for everyone at finish (7.2). */
function SettlementPopup({ settlement, title = 'Settlement', onClose, closeLabel = 'Done' }) {
  if (!settlement) return null;
  return (
    <div className="settlement-popup-root" role="dialog" aria-modal="true" aria-label={title}>
      <button type="button" className="settlement-popup-backdrop" aria-label="Close settlement" onClick={onClose} />
      <section className="settlement-popup">
        <p className="eyebrow">{title}</p>
        <GoldRule />
        <div className="settlement-popup-body">
          <SettlementPanel settlement={settlement} heading="Who pays whom" />
        </div>
        <button type="button" className="btn btn-primary btn-wide" onClick={onClose}>
          {closeLabel}
        </button>
      </section>
    </div>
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
  const [botCount, setBotCount] = useState(4);
  const [soundOn, setSoundOn] = useState(() => {
    try { return window.localStorage.getItem('danka.sound') !== 'off'; } catch { return true; }
  });
  const [musicOn, setMusicOn] = useState(() => {
    try { return window.localStorage.getItem('danka.music') !== 'off'; } catch { return true; }
  });
  const [drawerTab, setDrawerTab] = useState(null);
  const [dismissedSettlementId, setDismissedSettlementId] = useState(null);
  const portrait = usePortrait();

  useDankaSound(room, soundOn, playerId);

  useEffect(() => {
    if (danka.exitSettlement) setEntryMode('choose');
  }, [danka.exitSettlement]);
  useDankaMusic(musicOn);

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

  // 7.1: no auto-deal. After the viewing pause the dealer taps
  // Deal Next Cycle when ready (see ActionDock countdown/pulse).

  function toggleSound() {
    setSoundOn((current) => {
      const next = !current;
      try { window.localStorage.setItem('danka.sound', next ? 'on' : 'off'); } catch { /* private mode */ }
      if (next) playDankaSound('click', { force: true });
      return next;
    });
  }

  function toggleMusic() {
    setMusicOn((current) => {
      const next = !current;
      try { window.localStorage.setItem('danka.music', next ? 'on' : 'off'); } catch { /* private mode */ }
      return next;
    });
  }

  function rememberName() {
    try { window.localStorage.setItem('danka.playerName', name.trim()); } catch { /* private mode */ }
  }

  if (!room && danka.rejoining) {
    return (
      <>
      <SettlementPopup settlement={danka.exitSettlement} title="Your settlement" onClose={danka.dismissExitSettlement} />
      <main className="home rejoin-screen">
        <div className="home-topbar">
          <ConnectionStatus connected={connected} latencyMs={danka.latencyMs} />
          <span className="topbar-toggles">
            <MusicToggle musicOn={musicOn} onToggle={toggleMusic} />
            <SoundToggle soundOn={soundOn} onToggle={toggleSound} />
          </span>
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
      <SettlementPopup settlement={danka.exitSettlement} title="Your settlement" onClose={danka.dismissExitSettlement} />
      <HomeScreen
        connected={connected}
        latencyMs={danka.latencyMs}
        error={error}
        soundOn={soundOn}
        onToggleSound={toggleSound}
        musicOn={musicOn}
        onToggleMusic={toggleMusic}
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
        onPlayComputer={() => { rememberName(); danka.playWithComputer({ playerName: name.trim(), startingCoins, cyclesPerRound, botCount }); }}
        botCount={botCount}
        setBotCount={setBotCount}
        installPrompt={installPrompt}
        onInstall={handleInstall}
      />
      </>
    );
  }

  const permissions = getPermissions(room, playerId);
  const atTable = !['lobby', 'sessionEnded'].includes(room.status);

  function confirmEndSession() {
    if (window.confirm('End the session for everyone?')) {
      danka.endSession();
    }
  }

  const actions = {
    ...danka,
    exitGame: () => {
      if (window.confirm('Exit now? Your settlement will be shown.')) {
        danka.exitGame();
        return true;
      }
      return false;
    },
  };

  return (
    <>
    <main className="room-shell">
      <header className="topbar">
        <div className="topbar-brand">
          <span className="topbar-wordmark">DANKA</span>
          <ConnectionStatus connected={connected} latencyMs={danka.latencyMs} />
        </div>
        <div className="topbar-centre" aria-label="Game progress">
          <span>{statusLabel(room.status)}</span>
          <span className="topbar-sep" aria-hidden="true">·</span>
          <span>{roundLabel(room.roundType, room.oneCardMode)}</span>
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
          <MusicToggle musicOn={musicOn} onToggle={toggleMusic} />
          <SoundToggle soundOn={soundOn} onToggle={toggleSound} />
        </div>
      </header>

      {bannerText(room, playerId, permissions) && (
      <div className="banner" role="status">
        <p className={`banner-main${room.status === 'roundOver' ? ' is-winner-banner' : ''}`}>{bannerText(room, playerId, permissions)}</p>
        {room.sideReveal?.message && room.status === 'betting' && (
          <p className="banner-sub">{room.sideReveal.message}</p>
        )}
      </div>
      )}

      {room.cycleTarget > 0 && atTable && (() => {
        // Show the cycle being played, not cycles already finished:
        // during cycle 1 this reads 1/20, not 0/20 (7.2.1). At the
        // final break it reads target/target.
        const inCycle = ['betting', 'chooseOneCardMode'].includes(room.status);
        const displayCycle = Math.min(
          room.cycleTarget,
          Math.max(1, room.completedRounds + (inCycle ? 1 : 0)),
        );
        return (
        <div
          className="cycle-counter"
          role="status"
          aria-label={`Cycle ${displayCycle} of ${room.cycleTarget}`}
          title={`Cycle ${displayCycle} of ${room.cycleTarget}`}
        >
          <span className="cycle-counter-value">
            {displayCycle}<span className="cycle-counter-total">/{room.cycleTarget}</span>
          </span>
          <span className="cycle-counter-label">Cycle</span>
        </div>
        );
      })()}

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
          <TableStage room={room} playerId={playerId} permissions={permissions} actions={actions} portrait={portrait} quickChats={danka.quickChats} />
          <QuickChat onSend={danka.sendQuickChat} />
          <div className="dock-area">
            {room.lastActionMessage && room.status === 'betting' && (
              <p className="last-action">{room.lastActionMessage}</p>
            )}
            <ActionDock room={room} playerId={playerId} actions={actions} viewingDelayMs={nextCycleDelayMs(room)} />
          </div>
        </>
      )}

      {room.status === 'sessionEnded' && (
        <SessionEnded room={room} actions={actions} onShowResult={() => setDrawerTab('result')} />
      )}

      {['sessionEnded', 'cycleBreak'].includes(room.status) && room.settlement
        && dismissedSettlementId !== (room.settlement.id || 'final') && (
        <SettlementPopup
          settlement={room.settlement}
          title="Final settlement"
          onClose={() => setDismissedSettlementId(room.settlement.id || 'final')}
        />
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
