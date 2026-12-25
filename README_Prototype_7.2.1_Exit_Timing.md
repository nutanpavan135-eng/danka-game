# Prototype 7.2.1 — Exit Timing (2026-12-25)

Correction from Nutan after playing 7.2: Exit must NOT appear after
every cycle. Players cannot leave in the middle; Exit appears only
once all cycles set at room creation are completed (e.g. 20/20),
when they would normally leave and settlement happens.

## Changes

- **Exit only at all-cycles-complete** (`cycleBreak`): removed from
  the cycle-end (`roundOver`) dock for dealer and everyone else;
  server `exitGame`/`leaveGameAtCycleBreak` rejects any other state
  with "Exit is available once all cycles are complete."
- **Settlement popup for everyone at completion**: server snapshots
  settlement when the final cycle completes; client pops it up at
  `cycleBreak` (dismiss reveals Exit · Request Place Cut ·
  Continue Same Players). Leaver still gets their own popup on Exit.
- **Cycle counter** shows the cycle being played: 1/20 during cycle
  1 (was 0/20), target/target at completion.
- **Banner** at completion: "All cycles complete" (was "Round break").
- **Host End Session** (pre-7.2 Players-panel control) restricted to
  lobby / all-cycles-complete so it cannot end things mid-session.
- **Dock labels wrap** inside their pills (Request Place Cut /
  Continue Same Players previously overflowed in portrait).
- Bot tables follow the same rule (same permissions + server gate).

## Cycle counting / Well Cut

`cycleTarget` is the cycles-per-round set at room creation.
`completedRounds` increments for every completed cycle, including
Well Cut special cycles (4/3/2/1-card). If a Well Cut sequence is
still queued when the target is reached, completion (`cycleBreak`,
settlement, Exit) waits until the sequence drains — existing logic,
unchanged — so the final count can land past the target; the counter
caps its display at target/target.

## Changed files vs 7.2 (deploy these 9)

Server: `server/src/socket/advancedEvents.js`,
`server/src/gameLogic/roundFlow.js`
Client: `client/src/App.jsx`, `client/src/components/ActionDock.jsx`,
`client/src/hooks/useDankaRoom.js`, `client/src/styles/index.css`,
`client/src/utils/buttonPermissions.js`, `client/package.json` (7.2.1)
Root: this README.

## Verified

Real Chromium, 5 simulated players, portrait 360×800, 2-cycle room:
counter 1/2 during cycle 1; no Exit after cycle 1; server rejects
exitGame mid-session; settlement popup + "All cycles complete" +
2/2 + Exit at completion; dock overlap/truncation audit clean;
Vite build passes; hand tests 12/12.
Screenshots: `7.2.1-test-shots/`.
