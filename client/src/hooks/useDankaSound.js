import { useEffect, useRef } from 'react';

/**
 * Danka sound design — Prototype 7.0
 * ===================================
 * Every sound is synthesized live with the Web Audio API. There are no
 * audio files, no downloads and no third-party samples (see
 * SOUNDS_LICENCE.md at the repo root), so the total asset cost is 0 KB.
 *
 * - Card slides / flips / shuffles / whooshes are filtered-noise gestures:
 *   band-passed noise whose centre frequency sweeps the way a real card
 *   brightens as it leaves the deck and dulls as it lands on felt, plus
 *   tiny high-passed "paper crackle" ticks.
 * - Chips are inharmonic metallic partials (ratios ≈ 1 : 1.51 : 2.32 :
 *   3.43 over a ~2.3 kHz base) with very fast decays and a noise tick —
 *   the signature of ceramic chips clinking — over a soft felt thud.
 * - Musical cues (turn, win, lose, Well Cut, one-card) are soft bells:
 *   a sine fundamental with quiet 2x/3x harmonics and a generated
 *   impulse-response reverb send, kept low so the table stays calm.
 * - A master gain + gentle compressor keeps stacked events from ever
 *   getting harsh, and per-sound throttles stop repeats piling up.
 *
 * Public API
 * ----------
 * useDankaSound(room, enabled, playerId?)
 *   Backward compatible with the old useDankaSound(room, soundOn) call.
 *   `playerId` is optional (a string, or an object { playerId }); pass it
 *   to enable the personal cues: turn chime when the turn reaches you,
 *   win vs. soft-lose on the winner announcement, and the flip when you
 *   see your own cards. Without it those fall back to neutral cues.
 *   The hook watches room diffs and plays: shuffle (Place Cut starts),
 *   deal (status -> betting), chip (pot grows), drop (a player folds),
 *   flip (cards opened / Place Cut pick), turn, win/lose, Well Cut
 *   sting and the one-card cue, sequenced so coincident events layer
 *   instead of colliding (e.g. Well Cut sting, then the deal).
 *
 * playDankaSound(name, options?)
 *   Play one sound directly — e.g. from a button handler:
 *     onClick={() => playDankaSound('click')}
 *   Names: 'click' | 'deal' | 'flip' | 'chip' | 'pot' | 'drop' | 'turn'
 *          | 'win' | 'lose' | 'shuffle' | 'wellCut' | 'oneCard'
 *          | 'blindBet' | 'openBet' | 'askSide' | 'show' | 'cut'
 *          | 'quickChat'  (7.2: a distinct sound per action)
 *   Aliases: 'button'->click, 'seeCards'->flip, 'coin'->chip,
 *            'chipStack'->pot, 'winner'->win.
 *   options: { delay = 0 (seconds), gain = 1 (0..1 scale),
 *              amount (coins, for 'chip'), count (players, for 'deal'),
 *              force = false (play even if sound is toggled off — for
 *              the confirmation click when switching sound back on) }
 *   Calling it from a user gesture also unlocks/resumes audio, so a
 *   click sound works on the very first tap. Prefer 'click' for generic
 *   buttons only; bet / drop / see-cards already get richer sounds from
 *   the room diff, so adding a click there would double up.
 *
 * setDankaSoundEnabled(enabled)
 *   Mirror the App's sound toggle into the engine immediately (the hook
 *   also syncs it on every render). Call this in the toggle handler if
 *   you want a confirmation click in the same tap.
 *
 * unlockDankaSound()
 *   Create/resume the AudioContext from a user gesture (e.g. the Join
 *   button). Returns a Promise<boolean> for whether audio is running.
 *   Optional — the hook unlocks on the first pointerdown/keydown anyway.
 */

export const DANKA_SOUND_NAMES = [
  'click', 'deal', 'flip', 'chip', 'pot', 'drop',
  'turn', 'win', 'lose', 'shuffle', 'wellCut', 'oneCard',
  'blindBet', 'openBet', 'askSide', 'show', 'cut', 'quickChat',
];

const ALIASES = {
  button: 'click',
  seeCards: 'flip',
  coin: 'chip',
  chipStack: 'pot',
  winner: 'win',
};

/** Minimum gap between repeats of the same sound, in milliseconds. */
const THROTTLE_MS = {
  click: 45,
  chip: 110,
  flip: 140,
  drop: 280,
  deal: 700,
  shuffle: 900,
  turn: 900,
  win: 1200,
  lose: 1200,
  wellCut: 1200,
  oneCard: 900,
  pot: 350,
  blindBet: 160,
  openBet: 160,
  askSide: 300,
  show: 400,
  cut: 300,
  quickChat: 250,
};

/* ------------------------------------------------------------------ */
/* Engine (module singleton so playDankaSound works outside the hook)  */
/* ------------------------------------------------------------------ */

const engine = {
  ctx: null,
  master: null,
  reverb: null,
  reverbSend: null,
  noiseBuffer: null,
  enabled: true,
  unlocked: false,
  lastPlayedAt: new Map(),
};

const rand = (min, max) => min + Math.random() * (max - min);

function buildGraph(ctx) {
  const compressor = ctx.createDynamicsCompressor();
  compressor.threshold.value = -20;
  compressor.knee.value = 18;
  compressor.ratio.value = 6;
  compressor.attack.value = 0.003;
  compressor.release.value = 0.18;
  compressor.connect(ctx.destination);

  const master = ctx.createGain();
  master.gain.value = 0.9;
  master.connect(compressor);

  // Short generated room reverb: stereo decaying noise, ~0.45 s.
  const length = Math.floor(ctx.sampleRate * 0.45);
  const impulse = ctx.createBuffer(2, length, ctx.sampleRate);
  for (let channel = 0; channel < 2; channel += 1) {
    const data = impulse.getChannelData(channel);
    for (let i = 0; i < length; i += 1) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, 2.6);
    }
  }
  const reverb = ctx.createConvolver();
  reverb.buffer = impulse;
  const reverbOut = ctx.createGain();
  reverbOut.gain.value = 0.55;
  reverb.connect(reverbOut);
  reverbOut.connect(master);

  const reverbSend = ctx.createGain();
  reverbSend.gain.value = 1;
  reverbSend.connect(reverb);

  // One second of white noise, reused by every noise gesture.
  const noiseBuffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const noiseData = noiseBuffer.getChannelData(0);
  for (let i = 0; i < noiseData.length; i += 1) {
    noiseData[i] = Math.random() * 2 - 1;
  }

  engine.master = master;
  engine.reverb = reverb;
  engine.reverbSend = reverbSend;
  engine.noiseBuffer = noiseBuffer;
}

function ensureContext() {
  if (typeof window === 'undefined') return null;
  try {
    if (!engine.ctx) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return null;
      engine.ctx = new AudioContextClass();
      buildGraph(engine.ctx);
    }
    return engine.ctx;
  } catch {
    return null; // Audio unavailable: stay silent, never throw.
  }
}

export function unlockDankaSound() {
  const ctx = ensureContext();
  if (!ctx) return Promise.resolve(false);
  engine.unlocked = true;
  if (ctx.state === 'running') return Promise.resolve(true);
  try {
    return ctx.resume().then(() => ctx.state === 'running').catch(() => false);
  } catch {
    return Promise.resolve(false);
  }
}

export function setDankaSoundEnabled(enabled) {
  engine.enabled = Boolean(enabled);
}

/* ------------------------------------------------------------------ */
/* Primitives                                                          */
/* ------------------------------------------------------------------ */

function output(pan = 0, reverbAmount = 0) {
  const { ctx, master, reverbSend } = engine;
  const node = ctx.createGain();
  let tail = node;
  if (pan && typeof ctx.createStereoPanner === 'function') {
    const panner = ctx.createStereoPanner();
    panner.pan.value = Math.max(-1, Math.min(1, pan));
    node.connect(panner);
    tail = panner;
  }
  tail.connect(master);
  if (reverbAmount > 0) {
    const send = ctx.createGain();
    send.gain.value = reverbAmount;
    tail.connect(send);
    send.connect(reverbSend);
  }
  return node;
}

/** Smooth attack/decay envelope; returns the gain node to connect into. */
function envelope(start, duration, peak, attack = 0.008) {
  const { ctx } = engine;
  const gain = ctx.createGain();
  const safePeak = Math.max(0.0002, peak);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(safePeak, start + Math.min(attack, duration / 2));
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  return gain;
}

/** Filtered-noise gesture: the basis of every card sound. */
function noise({
  delay = 0, duration = 0.15, type = 'bandpass', from = 1200, to = null,
  q = 0.9, gain = 0.1, attack = 0.01, pan = 0, reverbAmount = 0,
}) {
  const { ctx, noiseBuffer } = engine;
  const start = ctx.currentTime + delay;
  const source = ctx.createBufferSource();
  source.buffer = noiseBuffer;
  source.loop = true;
  source.playbackRate.value = rand(0.92, 1.08);
  const filter = ctx.createBiquadFilter();
  filter.type = type;
  filter.Q.value = q;
  filter.frequency.setValueAtTime(from, start);
  if (to) filter.frequency.exponentialRampToValueAtTime(to, start + duration);
  const env = envelope(start, duration, gain, attack);
  source.connect(filter);
  filter.connect(env);
  env.connect(output(pan, reverbAmount));
  source.start(start, rand(0, 0.6));
  source.stop(start + duration + 0.05);
}

function tone({
  delay = 0, duration = 0.2, freq = 440, freqEnd = null, type = 'sine',
  gain = 0.06, attack = 0.008, pan = 0, reverbAmount = 0,
}) {
  const { ctx } = engine;
  const start = ctx.currentTime + delay;
  const oscillator = ctx.createOscillator();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(freq, start);
  if (freqEnd) oscillator.frequency.exponentialRampToValueAtTime(freqEnd, start + duration);
  const env = envelope(start, duration, gain, attack);
  oscillator.connect(env);
  env.connect(output(pan, reverbAmount));
  oscillator.start(start);
  oscillator.stop(start + duration + 0.05);
}

/** Soft musical bell: fundamental + quiet harmonics, gentle reverb. */
function bell(freq, delay, gain = 0.09, duration = 0.7) {
  tone({ delay, duration, freq, gain, attack: 0.005, reverbAmount: 0.35 });
  tone({ delay, duration: duration * 0.55, freq: freq * 2, gain: gain * 0.32, reverbAmount: 0.25 });
  tone({ delay, duration: duration * 0.3, freq: freq * 3.01, gain: gain * 0.1, reverbAmount: 0.2 });
}

/** One ceramic chip clink: inharmonic partials + a bright tick. */
function chipClink(delay, gain = 0.14, base = rand(2150, 2850)) {
  const partials = [
    [1, 0.5, 0.075],
    [1.51, 0.32, 0.055],
    [2.32, 0.2, 0.04],
    [3.43, 0.1, 0.028],
  ];
  partials.forEach(([ratio, level, duration]) => {
    tone({
      delay, duration, freq: base * ratio, gain: gain * level,
      attack: 0.002, reverbAmount: 0.12,
    });
  });
  noise({
    delay, duration: 0.022, type: 'highpass', from: 3800, q: 0.7,
    gain: gain * 0.35, attack: 0.002,
  });
}

/** Chips or a card landing on felt. */
function feltThud(delay, gain = 0.08) {
  tone({ delay, duration: 0.09, freq: 150, freqEnd: 72, gain, attack: 0.004 });
  noise({
    delay, duration: 0.06, type: 'lowpass', from: 520, to: 240, q: 0.6,
    gain: gain * 0.7, attack: 0.004,
  });
}

/** A card sliding across the felt, with paper crackle. */
function cardSlide(delay, gain = 0.11, pan = 0) {
  noise({
    delay, duration: 0.17, from: rand(850, 1100), to: rand(2400, 3200),
    q: 0.8, gain, attack: 0.045, pan,
  });
  noise({
    delay: delay + 0.1, duration: 0.07, from: 2600, to: 1300,
    q: 1.1, gain: gain * 0.55, attack: 0.01, pan,
  });
  for (let i = 0; i < 2; i += 1) {
    noise({
      delay: delay + rand(0.02, 0.13), duration: 0.018, type: 'highpass',
      from: 4200, q: 0.7, gain: gain * 0.3, attack: 0.002, pan,
    });
  }
}

/** Lifting and turning a card over: swish, then the snap. */
function cardFlip(delay, gain = 0.12) {
  noise({
    delay, duration: 0.13, from: 1900, to: 850, q: 1,
    gain: gain * 0.8, attack: 0.03,
  });
  noise({
    delay: delay + 0.1, duration: 0.035, type: 'highpass', from: 3000,
    q: 0.7, gain, attack: 0.003,
  });
  tone({
    delay: delay + 0.1, duration: 0.055, freq: 330, freqEnd: 185,
    gain: gain * 0.35, attack: 0.003,
  });
}

function chipCascade(delay, count, gain, interval = 0.045) {
  for (let i = 0; i < count; i += 1) {
    const settle = 1 - (i / Math.max(1, count)) * 0.16; // pitch settles as the stack lands
    chipClink(delay + i * interval + rand(0, 0.012), gain * rand(0.8, 1.05), rand(2250, 2800) * settle);
  }
  feltThud(delay + count * interval * 0.7, gain * 0.55);
}

/* ------------------------------------------------------------------ */
/* The sounds themselves                                               */
/* ------------------------------------------------------------------ */

const SOUNDS = {
  click({ delay, gain }) {
    noise({
      delay, duration: 0.028, type: 'highpass', from: 2200, q: 0.7,
      gain: 0.05 * gain, attack: 0.002,
    });
    tone({ delay, duration: 0.04, freq: 1180, freqEnd: 940, gain: 0.028 * gain, attack: 0.002 });
  },

  deal({ delay, gain, count }) {
    const players = Math.max(2, Math.min(8, count || 4));
    const slides = Math.max(6, Math.min(12, players * 2));
    for (let i = 0; i < slides; i += 1) {
      const pan = slides > 1 ? -0.45 + (0.9 * i) / (slides - 1) : 0;
      cardSlide(delay + i * 0.078, 0.1 * gain, pan);
    }
    // The ante landing in the middle as the last cards arrive.
    chipCascade(delay + slides * 0.078 + 0.04, 3, 0.09 * gain, 0.05);
  },

  flip({ delay, gain }) {
    cardFlip(delay, 0.13 * gain);
  },

  chip({ delay, gain, amount }) {
    const clinks = amount >= 2 ? 4 : 3;
    chipCascade(delay, clinks, 0.15 * gain, 0.048);
  },

  pot({ delay, gain }) {
    chipCascade(delay, 8, 0.13 * gain, 0.042);
  },

  drop({ delay, gain }) {
    // Cards pushed away: a falling whoosh ending in a felt thud.
    noise({
      delay, duration: 0.38, from: 1500, to: 300, q: 1.15,
      gain: 0.13 * gain, attack: 0.07,
    });
    noise({
      delay: delay + 0.05, duration: 0.3, type: 'highpass', from: 3200, to: 900,
      q: 0.7, gain: 0.045 * gain, attack: 0.06,
    });
    feltThud(delay + 0.3, 0.09 * gain);
  },

  turn({ delay, gain }) {
    bell(1318.5, delay, 0.065 * gain, 0.65); // E6
    bell(1975.5, delay + 0.1, 0.03 * gain, 0.5); // B6, a soft fifth above
  },

  win({ delay, gain }) {
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
      bell(freq, delay + i * 0.095, 0.105 * gain, 0.85);
    });
    bell(1318.5, delay + 0.38, 0.05 * gain, 0.9);
    chipCascade(delay + 0.44, 7, 0.11 * gain, 0.04); // collecting the pot
  },

  lose({ delay, gain }) {
    tone({
      delay, duration: 0.34, freq: 440, type: 'triangle',
      gain: 0.05 * gain, attack: 0.02, reverbAmount: 0.3,
    });
    tone({
      delay: delay + 0.22, duration: 0.55, freq: 349.23, type: 'triangle',
      gain: 0.055 * gain, attack: 0.02, reverbAmount: 0.35,
    });
    tone({
      delay: delay + 0.22, duration: 0.55, freq: 174.61,
      gain: 0.03 * gain, attack: 0.02, reverbAmount: 0.25,
    });
  },

  shuffle({ delay, gain }) {
    // Riffle: accelerating card ticks…
    let t = delay;
    for (let i = 0; i < 17; i += 1) {
      noise({
        delay: t, duration: 0.026, from: rand(1500, 3400), q: 1.2,
        gain: rand(0.05, 0.1) * gain, attack: 0.003, pan: rand(-0.25, 0.25),
      });
      t += 0.042 - i * 0.0011;
    }
    // …the bridge cascade…
    for (let i = 0; i < 9; i += 1) {
      noise({
        delay: t + i * 0.03, duration: 0.03, from: rand(1200, 2600), q: 1.1,
        gain: rand(0.045, 0.085) * gain, attack: 0.003, pan: rand(-0.2, 0.2),
      });
    }
    // …then squaring the deck up on the felt.
    const end = t + 9 * 0.03 + 0.05;
    feltThud(end, 0.11 * gain);
    cardSlide(end + 0.02, 0.07 * gain, 0);
  },

  wellCut({ delay, gain }) {
    [587.33, 739.99, 880, 1174.66].forEach((freq, i) => {
      bell(freq, delay + i * 0.085, 0.1 * gain, 0.9); // D major lift
    });
    chipClink(delay + 0.36, 0.1 * gain, 3200);
    chipClink(delay + 0.44, 0.09 * gain, 3600);
    noise({
      delay: delay + 0.3, duration: 0.5, type: 'highpass', from: 6000, to: 9000,
      q: 0.6, gain: 0.016 * gain, attack: 0.12, reverbAmount: 0.4,
    });
  },

  /* --- 7.2: one distinct sound per action --- */

  blindBet({ delay, gain }) {
    // One silver chip, low and quiet — betting in the dark.
    chipClink(delay, 0.11 * gain, rand(1750, 2050));
    feltThud(delay + 0.02, 0.07 * gain);
  },

  openBet({ delay, gain }) {
    // Two gold chips, brighter and confident.
    chipClink(delay, 0.13 * gain, rand(2600, 3000));
    chipClink(delay + 0.09, 0.12 * gain, rand(2900, 3300));
    feltThud(delay + 0.1, 0.06 * gain);
  },

  askSide({ delay, gain }) {
    // A challenge: two rising bells over a chip.
    bell(880, delay, 0.07 * gain, 0.55);
    bell(1174.66, delay + 0.11, 0.075 * gain, 0.65);
    chipClink(delay + 0.05, 0.09 * gain, rand(2400, 2800));
  },

  show({ delay, gain }) {
    // Cards turned face-up for the reveal, then a held bell.
    cardFlip(delay, 0.13 * gain);
    cardFlip(delay + 0.12, 0.11 * gain);
    bell(1046.5, delay + 0.24, 0.08 * gain, 0.9);
  },

  cut({ delay, gain }) {
    // A blade of a card slide ending in a single chip.
    noise({
      delay, duration: 0.16, from: 3400, to: 900, q: 1.4,
      gain: 0.1 * gain, attack: 0.015,
    });
    chipClink(delay + 0.14, 0.1 * gain, rand(2200, 2600));
  },

  quickChat({ delay, gain }) {
    // Soft pop, like a speech bubble landing.
    tone({
      delay, duration: 0.09, freq: 620, freqEnd: 980, type: 'sine',
      gain: 0.045 * gain, attack: 0.006, reverbAmount: 0.2,
    });
  },

  oneCard({ delay, gain }) {
    cardFlip(delay, 0.11 * gain);
    bell(1046.5, delay + 0.14, 0.075 * gain, 0.8);
  },
};

export function playDankaSound(name, options = {}) {
  const resolved = ALIASES[name] || name;
  const sound = SOUNDS[resolved];
  if (!sound) return false;
  const { delay = 0, gain = 1, amount = 1, count = null, force = false } = options || {};
  if (!engine.enabled && !force) return false;

  const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const scheduledAt = now + delay * 1000;
  const last = engine.lastPlayedAt.get(resolved) || -Infinity;
  if (scheduledAt - last < (THROTTLE_MS[resolved] || 100)) return false;

  const ctx = ensureContext();
  if (!ctx) return false;

  const start = () => {
    engine.lastPlayedAt.set(resolved, scheduledAt);
    if (resolved === 'win' || resolved === 'lose') duckMusic();
    try {
      sound({ delay: Math.max(0, delay), gain: Math.max(0, Math.min(1.25, gain)), amount, count });
    } catch {
      /* never let a sound break the game */
    }
  };

  if (ctx.state === 'running') {
    start();
    return true;
  }

  // Suspended (autoplay policy, iOS interruption, tab was hidden).
  // A call from a click handler is itself a gesture, so resume and play —
  // but only if it unlocks promptly, so a stale cue never pops out later
  // when the player finally taps something.
  const calledAt = Date.now();
  engine.unlocked = true;
  try {
    ctx.resume().then(() => {
      if (ctx.state === 'running' && Date.now() - calledAt < 350) start();
    }).catch(() => {});
  } catch {
    return false;
  }
  return true;
}

/* ------------------------------------------------------------------ */
/* Room-diff detection                                                 */
/* ------------------------------------------------------------------ */

function snapshot(room) {
  const players = room.players || [];
  return {
    status: room.status || null,
    pot: typeof room.pot === 'number' ? room.pot : 0,
    playerCount: players.length,
    turnPlayerId: players[room.turnIndex]?.id || null,
    winnerAnnouncementId: room.winnerAnnouncement?.id || null,
    wellCutAnnouncementId: room.wellCutAnnouncement?.id || null,
    oneCardAnnouncementId: room.oneCardModeAnnouncement?.id || null,
    foldedIds: players.filter((p) => p.folded).map((p) => p.id),
    sawIds: players.filter((p) => p.sawCards).map((p) => p.id),
    placeCutPicks: room.placeCut?.picks?.length || 0,
    lastActionId: room.lastAction?.id || null,
    lastActionType: room.lastAction?.type || null,
    lastActionPlayerId: room.lastAction?.playerId || null,
  };
}

export function useDankaSound(room, enabled, playerIdOrOptions) {
  const playerId = typeof playerIdOrOptions === 'string'
    ? playerIdOrOptions
    : playerIdOrOptions?.playerId || null;
  const playerIdRef = useRef(playerId);
  playerIdRef.current = playerId;
  const previousRef = useRef(null);

  // Keep the engine's toggle in sync with App's persisted setting.
  useEffect(() => {
    setDankaSoundEnabled(enabled);
  }, [enabled]);

  // Unlock on the first gesture; keep resuming after interruptions.
  useEffect(() => {
    const unlock = () => { unlockDankaSound(); };
    const onVisibility = () => {
      if (document.visibilityState === 'visible' && engine.unlocked) unlockDankaSound();
    };
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  useEffect(() => {
    if (!room) {
      previousRef.current = null;
      return;
    }
    const prev = previousRef.current;
    const next = snapshot(room);
    previousRef.current = next;
    if (!prev) return; // first sight of the room: sync silently, no replay

    const me = playerIdRef.current;
    const statusChanged = prev.status !== next.status;
    const dealt = statusChanged && next.status === 'betting';
    const newWinner = Boolean(next.winnerAnnouncementId)
      && next.winnerAnnouncementId !== prev.winnerAnnouncementId;
    const newWellCut = Boolean(next.wellCutAnnouncementId)
      && next.wellCutAnnouncementId !== prev.wellCutAnnouncementId;
    const newOneCard = Boolean(next.oneCardAnnouncementId)
      && next.oneCardAnnouncementId !== prev.oneCardAnnouncementId;
    const newlyFolded = next.foldedIds.filter((id) => !prev.foldedIds.includes(id));
    const newlySaw = next.sawIds.filter((id) => !prev.sawIds.includes(id));
    const potDelta = next.pot - prev.pot;
    const myTurnArrived = Boolean(me)
      && next.status === 'betting'
      && next.turnPlayerId === me
      && prev.turnPlayerId !== me;
    // 7.2: the server tags each action; play its distinct sound.
    // My own tap already played it instantly in the dock, so skip
    // the echo. ACTION_SOUND maps server type -> sound name.
    const ACTION_SOUND = {
      blindBet: 'blindBet', openBet: 'openBet', side: 'askSide',
      drop: 'drop', show: 'show', cut: 'cut', seeCards: 'flip',
    };
    const newAction = Boolean(next.lastActionId)
      && next.lastActionId !== prev.lastActionId
      ? ACTION_SOUND[next.lastActionType] : null;
    const actionSound = newAction && next.lastActionPlayerId !== me ? newAction : null;

    // A winner announcement ends the cycle: it outranks everything else
    // in the same update (pot reset, reveal, turn move). A last drop
    // that ends the cycle whooshes first, then the result lands.
    if (newWinner) {
      const winnerId = room.winnerAnnouncement?.winnerId || room.winnerId || null;
      const result = me && winnerId && winnerId !== me ? 'lose' : 'win';
      if (actionSound) {
        // Show / Side / Drop that ended the cycle speaks first.
        playDankaSound(actionSound);
        playDankaSound(result, { delay: 0.45 });
      } else if (newlyFolded.length > 0 && next.lastActionPlayerId !== me) {
        playDankaSound('drop');
        playDankaSound(result, { delay: 0.4 });
      } else {
        playDankaSound(result);
      }
      return;
    }

    // Dealing: the ante pot jump and the turn arriving are part of the
    // deal, not separate chip/turn events. Well Cut and one-card
    // announcements arrive in the same update as the deal, so their
    // sting plays first and the cards follow.
    if (dealt) {
      let dealDelay = 0;
      if (newWellCut) {
        playDankaSound('wellCut');
        dealDelay = 0.55;
      } else if (newOneCard) {
        playDankaSound('oneCard');
        dealDelay = 0.45;
      }
      playDankaSound('deal', { delay: dealDelay, count: next.playerCount });
      if (me && next.turnPlayerId === me) {
        playDankaSound('turn', { delay: dealDelay + 0.85 });
      }
      return;
    }

    // A Well Cut / one-card announcement without a deal (defensive:
    // the server currently always deals in the same update).
    if (newWellCut) playDankaSound('wellCut');
    if (newOneCard) playDankaSound('oneCard');

    if (statusChanged && next.status === 'placeCut') {
      playDankaSound('shuffle');
    }

    // Being asked to choose (one-card mode / seat) gets the turn chime.
    if (statusChanged && me && next.status === 'chooseOneCardMode' && next.turnPlayerId === me) {
      playDankaSound('turn', { delay: 0.15 });
    }
    if (statusChanged && me && next.status === 'chooseSeat'
      && room.placeCut?.highestPlayerId === me) {
      playDankaSound('turn', { delay: 0.15 });
    }

    let turnDelay = 0;
    if (actionSound && next.status === 'betting') {
      playDankaSound(actionSound);
      turnDelay = Math.max(turnDelay, 0.36);
    }
    if (!newAction && next.status === 'betting' && potDelta > 0) {
      playDankaSound('chip', { amount: potDelta });
      turnDelay = Math.max(turnDelay, 0.32);
    }
    if (!newAction && newlyFolded.length > 0 && next.status === 'betting') {
      playDankaSound('drop');
      turnDelay = Math.max(turnDelay, 0.42);
    }
    if (!newAction && newlySaw.length > 0 && next.status === 'betting') {
      // Own cards opening is the full flip; someone else opening (or a
      // Cut opening the table) is the same gesture, softer.
      const mine = me && newlySaw.includes(me);
      playDankaSound('flip', { gain: mine ? 1 : 0.55 });
      turnDelay = Math.max(turnDelay, 0.28);
    }
    if (next.status === 'placeCut' && next.placeCutPicks > prev.placeCutPicks
      && prev.status === 'placeCut') {
      playDankaSound('flip', { gain: 0.6 });
    }
    if (myTurnArrived) {
      playDankaSound('turn', { delay: turnDelay });
    }
  }, [room]);
}

/* ------------------------------------------------------------------ */
/* Background music (7.1) — synthesized lounge loop, no audio files    */
/*                                                                     */
/* A slow warm pad progression (Cmaj9 – Am9 – Fmaj9 – G13), each      */
/* chord crossfading over ~10 s, a soft sine bass root, and sparse    */
/* Rhodes-like plucks from the chord tones. Everything runs through   */
/* one low-pass filter into the shared master/compressor at very low  */
/* gain, so it sits under the card/chip sounds and ducks briefly on   */
/* the win/lose sting. A handful of oscillators per chord, scheduled  */
/* on a 7.5 s timer — negligible CPU. Starts only after a user        */
/* gesture (autoplay policy); preference persisted by the App.        */
/* ------------------------------------------------------------------ */

const MUSIC_CHORDS = [
  [48, 55, 59, 62, 64], // Cmaj9
  [45, 52, 55, 59, 60], // Am9
  [41, 53, 57, 60, 64], // Fmaj9 (root in the bass)
  [43, 53, 57, 59, 64], // G13
];
const MUSIC_CHORD_MS = 7500;
const MUSIC_CHORD_LEN_S = 10.5;

const music = {
  enabled: true,
  playing: false,
  gain: null,
  filter: null,
  timer: null,
  chordIndex: 0,
  active: new Set(),
  duckTimer: null,
};

const midiHz = (midi) => 440 * Math.pow(2, (midi - 69) / 12);

function musicOsc(freq, type, start, duration, peak, attack, detuneCents = 0) {
  const { ctx } = engine;
  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.value = freq;
  osc.detune.value = detuneCents;
  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, start);
  env.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), start + attack);
  env.gain.setValueAtTime(Math.max(0.0002, peak), start + Math.max(attack, duration - 3));
  env.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  osc.connect(env);
  env.connect(music.filter);
  osc.start(start);
  osc.stop(start + duration + 0.1);
  music.active.add(osc);
  osc.onended = () => music.active.delete(osc);
}

function musicPluck(freq, start) {
  const { ctx } = engine;
  // Rhodes-ish: sine fundamental + soft tine harmonic, long decay,
  // a touch of the shared reverb.
  [[1, 0.02, 3.2], [2, 0.006, 1.4], [3.01, 0.002, 0.7]].forEach(([ratio, peak, duration]) => {
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = freq * ratio;
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, start);
    env.gain.exponentialRampToValueAtTime(peak, start + 0.012);
    env.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(env);
    env.connect(music.gain);
    const send = ctx.createGain();
    send.gain.value = 0.45;
    env.connect(send);
    send.connect(engine.reverbSend);
    osc.start(start);
    osc.stop(start + duration + 0.1);
    music.active.add(osc);
    osc.onended = () => music.active.delete(osc);
  });
}

function scheduleChord() {
  if (!music.playing || !engine.ctx) return;
  const { ctx } = engine;
  const chord = MUSIC_CHORDS[music.chordIndex % MUSIC_CHORDS.length];
  music.chordIndex += 1;
  const start = ctx.currentTime + 0.05;
  // Bass root, an octave under the lowest voicing note.
  musicOsc(midiHz(chord[0] - 12), 'sine', start, MUSIC_CHORD_LEN_S, 0.026, 2.4);
  chord.slice(1).forEach((midi) => {
    const freq = midiHz(midi);
    musicOsc(freq, 'triangle', start, MUSIC_CHORD_LEN_S, 0.013, 3.2, -4);
    musicOsc(freq, 'sine', start, MUSIC_CHORD_LEN_S, 0.011, 3.6, 4);
  });
  // Sparse plucks: 2–4 per chord, chord tones an octave up.
  const plucks = 2 + Math.floor(Math.random() * 3);
  for (let i = 0; i < plucks; i += 1) {
    const midi = chord[1 + Math.floor(Math.random() * (chord.length - 1))] + 12;
    musicPluck(midiHz(midi), start + 0.8 + Math.random() * 6.2);
  }
}

function startMusic() {
  if (music.playing || !music.enabled) return;
  const ctx = ensureContext();
  if (!ctx) return;
  const begin = () => {
    if (music.playing || !music.enabled || ctx.state !== 'running') return;
    if (!music.gain) {
      music.gain = ctx.createGain();
      music.gain.gain.value = 0.0001;
      music.gain.connect(engine.master);
      music.filter = ctx.createBiquadFilter();
      music.filter.type = 'lowpass';
      music.filter.frequency.value = 820;
      music.filter.Q.value = 0.4;
      music.filter.connect(music.gain);
    }
    music.playing = true;
    const now = ctx.currentTime;
    music.gain.gain.cancelScheduledValues(now);
    music.gain.gain.setValueAtTime(Math.max(0.0001, music.gain.gain.value), now);
    music.gain.gain.exponentialRampToValueAtTime(0.85, now + 2.8); // gentle fade-in
    scheduleChord();
    music.timer = window.setInterval(scheduleChord, MUSIC_CHORD_MS);
  };
  if (ctx.state === 'running') begin();
  else ctx.resume().then(begin).catch(() => {});
}

function stopMusic() {
  if (music.timer) { window.clearInterval(music.timer); music.timer = null; }
  if (!music.playing) return;
  music.playing = false;
  const { ctx } = engine;
  if (ctx && music.gain) {
    const now = ctx.currentTime;
    music.gain.gain.cancelScheduledValues(now);
    music.gain.gain.setValueAtTime(Math.max(0.0001, music.gain.gain.value), now);
    music.gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.2); // gentle fade-out
  }
  const stopping = [...music.active];
  window.setTimeout(() => {
    stopping.forEach((osc) => { try { osc.stop(); } catch { /* already ended */ } });
  }, 1400);
}

/** Dip the music briefly under the win/lose sting. */
function duckMusic() {
  if (!music.playing || !engine.ctx || !music.gain) return;
  const now = engine.ctx.currentTime;
  music.gain.gain.cancelScheduledValues(now);
  music.gain.gain.setValueAtTime(Math.max(0.0001, music.gain.gain.value), now);
  music.gain.gain.exponentialRampToValueAtTime(0.3, now + 0.25);
  music.gain.gain.exponentialRampToValueAtTime(0.85, now + 2.4);
}

export function setDankaMusicEnabled(enabled) {
  music.enabled = Boolean(enabled);
  if (music.enabled) startMusic();
  else stopMusic();
}

export function getDankaMusicState() {
  return {
    enabled: music.enabled,
    playing: music.playing,
    contextState: engine.ctx?.state || 'none',
    activeOscillators: music.active.size,
  };
}

// Diagnostic hook for the visual-test rig (read-only state).
if (typeof window !== 'undefined') {
  window.__dankaMusic = { get state() { return getDankaMusicState(); } };
}

/**
 * Background-music lifecycle: starts after the first user gesture
 * when enabled, stops when toggled off or the tab is hidden, resumes
 * on return. Independent of the sound-effects toggle.
 */
export function useDankaMusic(enabled) {
  useEffect(() => {
    music.enabled = Boolean(enabled);
    if (!enabled) { stopMusic(); return undefined; }
    const start = () => startMusic();
    window.addEventListener('pointerdown', start);
    window.addEventListener('keydown', start);
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') stopMusic();
      else if (music.enabled) startMusic();
    };
    document.addEventListener('visibilitychange', onVisibility);
    startMusic(); // no-op until a gesture unlocks the context
    return () => {
      window.removeEventListener('pointerdown', start);
      window.removeEventListener('keydown', start);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [enabled]);
}
