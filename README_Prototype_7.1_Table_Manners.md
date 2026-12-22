# Prototype 7.1 — Table Manners

Frontend-only. Server and shared rules byte-identical to 7.0.
**No backend redeploy needed.** Not deployed — screenshots first.

Nutan played 7.0 and asked for three things:

## 1. No auto-deal — the dealer deals when ready
- Cards no longer distribute automatically after a cycle ends.
- The viewing pause stays as a minimum (≤3 players: 2 s, >3: 3 s):
  the dealer's **Deal Next Cycle** button shows a countdown
  ("Deal Next Cycle · 3") and is disabled during the pause, then
  enables with a gentle gold pulse. Only the dealer's tap deals.
- Everyone else sees one short line: "Waiting for {dealer} to deal…"
  with all revealed cards visible.
- Banner is now simply "You won with Pair." / "{name} won with Pair."
  (no "next cycle in X seconds").
- Dealer absent/disconnected: existing fallbacks unchanged (host End
  Session from Players panel at roundOver; cycle-break options).
  Client-side last-action wording "deals automatically" is shown as
  "deals when ready" (server text untouched).

## 2. Lobby, simplified
Was: banner sentence + "THE TABLE IS FORMING" + "Share this code
with your friends" + code + share row + Players heading + settings
table + hints.
Now: **big room code → Copy code / Share invite → one line
"100 COINS · 20 CYCLES" → player list (Host tag only) → Start Game**
(host) or "Waiting for the host…" (guest). M NUTAN P credit kept.
No banner in the lobby. Fits one portrait screen at 5 players, no
scroll; landscape is two calm columns.

## 3. Background music
- Synthesized lounge loop, no audio files/licence: slow warm pad
  progression (Cmaj9 – Am9 – Fmaj9 – G13) crossfading every 7.5 s,
  soft sine bass root, sparse Rhodes-like plucks from chord tones,
  through a low-pass filter at very low gain under the card/chip
  sounds. Ducks briefly under the win/lose sting.
- Starts after the first tap (autoplay policy), fades in/out gently,
  pauses when the tab is hidden, resumes on return.
- Separate **music-note toggle** beside the sound toggle (home,
  lobby, table); preference persisted (`danka.music`), default on.
  Sound-effects toggle is independent.
- A handful of oscillators per chord on a 7.5 s timer — negligible
  CPU. Quality/balance to be judged by ear on device.

Also: portrait topbar wordmark yields so Room/Players/Result plus
both toggles fit without clipping.

## Visual testing
Real Chromium, local server + Vite, 5 simulated players portrait
360×800 + 2-player landscape 800×360, real clicks through lobby →
Place Cut → betting → cycle end. **24/24 assertions**: old lobby
sentences absent, settings line present, lobby no-scroll, music
playing after gesture / toggle off stops / toggle on restarts
(audio-graph state via `window.__dankaMusic`), winner banner has no
countdown wording, Deal disabled during viewing pause, **no
auto-deal after 5 s at 5p and 4.5 s at 2p**, Deal enabled after
pause, waiting line for others, tap Deal starts next cycle (both
sizes), no console errors (Google Fonts tunnel failures in the rig
excluded — external, pre-existing). Screenshots in `7.1-test-shots/`
beside the project. Vite build passes (JS 297.2 KB / 91.3 gzip);
hand tests 12/12.

## Deploy (frontend only)
Upload changed files vs 7.0 to `nutanpavan135-eng/danka-game` main,
per-folder: `client/src/App.jsx`,
`client/src/components/ActionDock.jsx`,
`client/src/hooks/useDankaSound.js`, `client/src/styles/index.css`,
`client/package.json` (version 7.1.0), this README. Wait for Vercel
Ready, verify live home + manifest. No reinstall needed.

## Honest unverified
- Music quality/balance on a real phone speaker; pad voicings and
  gains are conservative one-line tweaks.
- If the dealer closes their tab at cycle end, the table waits
  (host can end session; no host-deal fallback exists server-side —
  unchanged from 7.0, flagged).
- 9–13 player density still untested visually.
