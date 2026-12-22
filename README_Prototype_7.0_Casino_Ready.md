# Prototype 7.0 — Casino Ready

Frontend-only release. Server and shared rules are byte-identical to
Prototype 6.3 (shared identical to the original 5.25). **No backend
redeploy needed** — Render is untouched.

## What changed

### Portrait is back (and landscape stays)
- Proper portrait table inspired by the Danka Premium Mockup: vertical
  oval, opponents spread along the top arc and sides, your cards and
  pod at the bottom, big thumb dock (52px targets) in the bottom third.
- Landscape keeps the proven 6.3 geometry, with the new colours,
  sounds and winner flight.
- Rotate screen removed. Manifest `orientation: "any"` — the game
  adapts to how the phone is held. Home, lobby, Place Cut, choose
  seat, winner and the info drawer (now a bottom sheet in portrait)
  are all portrait-clean.

### Blind = silver, open = gold
- Unseen/blind card backs are black & silver (silver D monogram and
  hairline); seen/open backs are black & gold. Face-up cards carry
  the same story on their edge: silver until seen, gold once open.
- Seat-pod pills match: silver BLIND, gold OPEN. A legend sits in the
  Hands panel. Pill text remains, so it never relies on colour alone.
- Turn player's cards still glow gold and pulse (now an opacity-only
  pulse — see Performance).

### Winner moment
- A stream of gold/silver/black coins flies from the pot to the
  winner's pod, and the winner's coin count ticks up as they land,
  with the existing gold-dust shimmer and win sound. Bet coin flight
  and the dealing animation work in both orientations.

### Sound (richer, zero downloads)
- Fully synthesized WebAudio design — no audio files, no licence
  risk, 0 KB. Filtered-noise card slides/flips/shuffle riffle,
  inharmonic ceramic chip clinks, soft bells with generated reverb.
- Cues: Place Cut shuffle, deal (scaled by player count), flip on
  See Cards, chip clinks scaled by bet size, drop whoosh, soft turn
  chime when it reaches you, Well Cut sting, one-card flip, win
  arpeggio with pot-collecting cascade, gentle lose tone, button
  click. Sound toggle respected and persisted; unlocks on first tap;
  no autoplay. See `SOUNDS_LICENCE.md`.

### Icon from the home hero
- New app icon is the home entrance composition itself: fanned
  Q♦ A♠ K♥ big-rank ivory cards on black with a thin gold ring.
  Regenerated at 192/512/maskable (safe-zone padded), Apple touch
  180, favicon 32 (simplified A♠) and favicon.svg.

### Casino-ready details
- Pot chips now come in gold/silver/black denominations; felt has a
  subtle texture and vignette; cycle progress hairline under the
  banner; connection indicator shows live latency (ms) with a
  good/fair/poor dot.

## Performance / tap-lag fixes

Audit (see `7.0-perf-audit.md` beside the project) found the lag was
perceived-lag amplification, not slow game logic:
1. **No tap feedback**: buttons looked dead until the server reply
   (median ~330 ms to any visible change in a 4×-CPU-throttled rig,
   0.5–1.5 s with real network), so extra taps followed. Now every
   action button shows an instant pressed/"Sending…" state and the
   dock locks until the room update lands; create/join/start/pick/
   choose-seat have double-tap guards. Measured tap-to-feedback after
   the fix: ~65 ms in the same throttled rig.
2. **Paint-expensive infinite animations** (box-shadow + filter pulse
   on turn cards, box-shadow pod pulse, backdrop blur on every pod):
   idle frame rate was 6 fps vs 30 fps with them off in the audit rig
   (software rendering; ratios are the signal). Pulses are now
   opacity-only rings; backdrop blur is off on touch devices (panels
   were already near-opaque). After-fix rig measured 60 fps idle in
   portrait at 4× throttle (different rig config — direction, not a
   like-for-like claim).
3. **Silent dead-connection taps**: action emits had no ack timeout.
   Now 8 s timeouts with a clear slow-connection message, actions
   gated on connection with instant feedback, WebSocket-first
   transport, snappier bounded reconnection, reconnect + quiet
   reattach on returning to the tab, and error toasts that stay until
   dismissed instead of being cleared by the next broadcast.
- Cards are memoised by value so unchanged cards skip re-rendering.
- Bundle: JS 293.8 KB raw / 90.5 KB gzip (6.3: 279.6 / 85.3 — the
  sound engine is the growth), CSS 50.6 KB / 10.9 KB gzip
  (6.3: 37.7 / 8.8 — the portrait table). No audio assets.

Known server-side hygiene (not changed, flagged for later): every
action synchronously rewrites all rooms to disk and rooms never
expire; negligible at current scale, worth a debounce/expiry pass
before any public launch. Render cold start only affects first
connection if the backend ever idles on a free plan.

## References used (principles, no copied assets)
- Mobile poker UX conventions: thumb-zone actions in the bottom
  third, pot never overlapping cards, animations <300 ms except
  deal/win moments, contextual sound, 60 fps budget.
- GGPoker/PartyPoker portrait one-handed table layout.
- CC0 sound packs considered (Kenney Casino Audio, SFXMint) —
  synthesis chosen instead for zero licence/download risk.

## Portrait quality pass (v2, after screenshot review)
The first 7.0 screenshots were rejected on review: neighbouring
opponent fans merged into one row, the BLIND pill sat over name/coins
at 8 players, the winner panel ghosted cards through, the dealer
badge covered avatar initials, and long names truncated. Fixed with
explicit per-player-count portrait seat slots (each fan anchored
below its own pod with ≥10px gaps, card width 52px at 2p → 40px at
5p → 32px at 8p), grid pods with the state pill always in flow under
the text, shrink-to-fit long names (14 chars full at 5p and 8p),
dealer badge offset clear of initials, solid winner panel with
dimmed table, two-line wrapping last-action, Place Cut opponent
chips hidden so they never sit on the spread, choose-seat side
targets dropped below the result panel, and landscape fan/pot/own
spacing retuned.

## Visual testing
Real Chromium, local server + Vite, simulated players with real
clicks. Expanded assertions: pill vs name/coins/avatar, badge vs
avatar, pod vs pod, fan vs fan (≥10px), fan vs pot (≥6px), fan vs
own cards, fan vs any pod, own cards vs own pod/pot, pod vs centre
panel, name and ranked-name truncation (scrollWidth), last-action
clipping, announcement opacity, offscreen pods/fans. 15 states
(portrait home/lobby/Place Cut/choose seat/dealing/table blind/
open-own/winner mid-flight, 412×915 5p+8p, 2p/4p/8p portrait,
landscape 5p+8p): **15/15 clean**, every screenshot eyeballed.
Screenshots in `7.0-test-shots-v2/` beside the project (the rejected
first round is kept in `7.0-test-shots/`). Vite production build
passes; `node --test tests/handEvaluator.test.js` 12/12; server and
shared diffs vs 6.3 empty.

## Deploy (frontend only)
Upload the changed files (listed in the delivery report) to
`nutanpavan135-eng/danka-game` main, per-folder, then wait for Vercel
Ready and verify the live home + manifest (`orientation: "any"`).
After deploying, remove and re-add the home-screen shortcut once so
the new icon and free orientation take effect.

## Honest unverified
- Sound quality/balance on a real phone speaker (synthesized, gains
  conservative; one-line tweaks per sound if needed).
- On-device feel: vibration, install prompt, GPU smoothness on
  Nutan's phone; 9–13 player density (tested to 8).
- Latency indicator relies on engine.io ping/pong; guarded so it
  simply hides if unavailable.

## v3 — Nutan's four changes (2026-12-22 evening, not yet deployed)
1. **Opponent cards on the name board**: each opponent's small fan
   now sits inside their pod beside the state pill — one compact
   seat unit, like your own cards with your pod. Opponent cards are
   smaller (22–34px by table size); your cards unchanged. Silver
   blind / gold seen and turn glow preserved; revealed cards stay
   readable via big-rank faces. Portrait seats re-spaced into the
   freed centre; landscape gets the same seat units.
2. **Winner announcement at the top**: the centre winner panel and
   screen dim are gone. The top banner reads e.g. "You won with
   High Card — next cycle in 3 seconds." in gold serif, so every
   player's revealed cards stay fully visible while the pot coins
   stream to the winner and the count ticks up. (Short landscape,
   which hides the banner, shows it as a slim top overlay.)
3. **Next-cycle pause by player count**: 3 or fewer players = 2
   seconds; more than 3 = 3 seconds. Banner text and auto-deal
   timer agree; Deal Next Cycle button still deals immediately.
   Rig-measured: 5p banner "…3 seconds", dealt after ~3.0s;
   2p banner "…2 seconds", dealt after ~2.0s.
4. **Own hand-type label removed**: no more "High Card · Ace high"
   under your cards — players read their own cards. The Hands
   ranking panel in the drawer stays.

Bet coin flight (bettor's name board → pot) and pot→winner stream
re-verified with mid-flight screenshots. Visual testing: 19 states
(portrait 2p/4p/5p/8p blind+open, winner top-banner 2p+5p,
bet flight, 412×915, landscape 5p+8p, home/lobby/Place Cut/
choose seat/dealing) with expanded assertions (fan inside own
pod, fan vs all pod text, no centre winner panel, no hand label,
winner delay/banner checks): **19/19 clean**, screenshots eyeballed
in `7.0-test-shots-v3/` beside the project. Build passes, hand
tests 12/12, server/shared diffs vs 6.3 empty (frontend only).
Changed vs v2: `client/src/App.jsx`, `client/src/styles/index.css`,
deleted `client/src/utils/handLabel.js`, this README.
