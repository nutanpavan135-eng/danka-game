# Prototype 7.2 — Table Talk

From Nutan's feedback after playing 7.1 with friends (25 Dec 2026), plus
Play with Computer. Minimal luxury, portrait-first, M NUTAN P — unchanged.
Hand rules unchanged. This release **does** need the backend deployed
(server changes below); Render auto-deploys from GitHub main, Vercel the
frontend. No home-screen reinstall needed.

## The 11 points

1. **Exit after a completed cycle** — Exit sits left of Deal Next Cycle
   (dealer) / under the waiting line (everyone else), and at the round
   break. Never mid-cycle. Exiting snapshots the settlement including
   the leaver, shows it as a popup, resets remaining players'
   startCoins so their later settlement balances, passes dealing to
   the next player if the dealer/winner left, and ends the session if
   fewer than 2 (or only computer players) remain.
2. **Quick chat** — round chat button bottom-left, phrase tray:
   Nice! · Well played · Come on! · Show me · Too much! · I'm out ·
   One more cycle · Good game. Bubble over the sender's name board for
   ~3.2 s, relayed to all (server whitelist + rate limit). Own bubble
   is optimistic, so it feels instant.
3. **Button lag** — measured: tap → pending state 6–25 ms locally,
   paint ~27 ms single-page (194 ms double-rAF with 5 headless
   contexts sharing one CPU — rig artefact). The felt lag is the
   network round-trip to Render plus two real costs fixed here:
   (a) the server wrote the room store to disk synchronously on every
   broadcast, blocking its event loop — now debounced + async;
   (b) tap feedback waited for the server reply — now the action's
   own sound + pressed state fire on the tap, the label no longer
   jumps to "Sending…", and dock transitions are 90 ms.
4. **Blind order** — Drop · See Cards · Blind Bet.
5. **Seen order** — Drop · Open Bet · Ask Side (Show on the right with
   two players left; Cut takes the centre when required).
6. **Cycle counter** — small gold circle top-right, just below the top
   bar (e.g. 3/20). Removed from the top bar, bottom text and the
   progress hairline.
7. **Less explanation text** — banner is now "Your turn" / "Priya to
   act"; server last-action lines are short ("Priya · Open Bet");
   centre-panel sub-sentences and drawer notes trimmed; last-action
   shows one short line during betting only.
8. **Coin symbol** beside every button amount (Blind Bet 🪙1, Open
   Bet 🪙2, Ask Side 🪙2, Show 🪙2, Cut 🪙1) and in settlement rows.
9. **Distinct sound per action** — Blind Bet (one low silver chip),
   Open Bet (two bright gold chips), Ask Side (rising challenge
   bells), Drop (whoosh + thud), Show (double flip + bell), Cut
   (slide + chip), See Cards (flip). Server tags each action
   (`lastAction`) so other players hear the right sound; your own
   plays on the tap and the echo is skipped.
10. **Settlement popup** — proper table (net per player + who pays
    whom) pops up for everyone when the session ends, and for the
    leaver on Exit. Still in the drawer too.
11. **Play with Computer** — home entry; human is host, 1–5 computer
    players (default 4, table of 5). Bots are server-side ordinary
    players acting through the real socket handlers, so rules/turns/
    settlement/exit/quick-chat all work unchanged. Decisions use
    evaluated hand strength + per-bot personality (aggression/bluff)
    + noise: blind a few turns, open and judge, bluff occasionally,
    Side with strong hands, Show with decent ones, drop weak ones,
    resolve long cycles. Bot dealer deals after the viewing pause;
    bots pick Place Cut cards, choose seats, choose Highest/Lowest,
    and occasionally quick-chat ("Nice!", "Well played"). Lobby tags
    them "Computer". If the human exits a bot table, the session ends
    with the settlement popup.

## Server files changed vs 7.1

- `server/src/gameLogic/bots.js` — **new** (bot engine + Play with Computer)
- `server/server.js` — registers bot events + broadcast hook
- `server/src/rooms/roomState.js` — broadcast hook, `isBot`, `lastAction`
- `server/src/rooms/roomStore.js` — debounced async save (lag fix)
- `server/src/rooms/roomHelpers.js` — `markAction`
- `server/src/socket/advancedEvents.js` — `exitGame`, Side tagging, shorter messages
- `server/src/socket/bettingEvents.js` — action tagging, shorter messages
- `server/src/socket/roomEvents.js` — `quickChat` relay
- `server/src/socket/setupEvents.js` — shorter messages
- `server/src/gameLogic/roundFlow.js` — shorter messages only
- `shared/eventNames.js` — `EXIT_GAME`, `QUICK_CHAT`

Hand evaluator, deck, permissions rules: untouched.

## Client files changed vs 7.1

`client/src/App.jsx`, `client/src/components/ActionDock.jsx`,
`client/src/components/SettlementPanel.jsx`,
`client/src/hooks/useDankaRoom.js`, `client/src/hooks/useDankaSound.js`,
`client/src/styles/index.css`, `client/src/utils/buttonPermissions.js`,
`client/package.json` (7.2.0), this README.

## Verification

Real Chromium rig, 5 simulated players portrait 360×800 + 2-player
landscape: 33/34 assertions pass (the one failure was the double-rAF
paint measure under 5-context CPU contention; single-page re-measure
25 ms pending / 27 ms paint). Bot game: 3 full cycles vs 4 bots with
no stalls, bot dealer/chat observed. Overlap/truncation audits clean;
screenshots eyeballed in `7.2-test-shots/`. Vite build passes
(JS 302.4 KB / 92.4 gzip); hand tests pass.

Honest imperfections: sound character unverified by ear; bot strength
is heuristic (fun first, not optimal); 9–13 player portrait density
still untested visually; quick-chat tray briefly covers own cards
while choosing a phrase.
