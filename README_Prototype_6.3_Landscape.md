# Danka Prototype 6.3 — Landscape Perfect

Built after live testing of 6.2 showed seat-pod status pills still
overlapping names/coins. This release was visually tested in a real
headless Chromium with 5 simulated players (plus 2-player and 8-player
tables) before packaging: screenshots + automated bounding-box overlap
assertions for every state, iterated until all passed.

## What changed

1. **Seat pods rebuilt** — flex, content-sized pods; the status pill is
   in flow and can never overlay name/coins. "Turn ·" removed from the
   pill (turn is shown by glowing cards, pod ring and banner). Full
   names show at 2–8 players; very long names ellipsize cleanly.
2. **Landscape only** — manifest orientation is `landscape`; portrait
   phones see an elegant full-screen "Rotate your phone" screen
   (fanned cards, DANKA, M NUTAN P). Rotating back restores the exact
   game state. Desktop narrow windows are not blocked.
3. **Turn glow on cards** — the active player's cards (yours and
   opponents') glow gold and gently pulse, obvious across the table.
   Reduced-motion safe (static glow).
4. **Next cycle in 2 seconds** — after a cycle ends, the next cycle
   deals automatically after 2s (winner announcement also 2s). The
   Deal Next Cycle button still deals immediately.
5. **Dealing animation** — cards fly from the centre to each seat in
   dealing order with a slight arc, staggered by round and seat, and
   land with a soft settle. Reduced-motion: instant.
6. **Pot poker coins** — a cluster of gold dashed-edge chips in the
   centre grows with the pot (2–9 chips), pulses when a bet lands, and
   bet coins fly from the bettor's seat to the pot.
7. Home and lobby now fit one landscape screen (two-column layout);
   Place Cut pods shrink to avatar chips so the panel never covers
   text; choose-seat targets are compact and sit above the panel.

Rules, hand evaluation, permissions, shared code and server are
unchanged from 6.2. **No backend redeploy needed** (frontend only).

## Deploy

Upload these files to GitHub `nutanpavan135-eng/danka-game` (main),
preserving paths, then Vercel redeploys automatically:

- `client/src/App.jsx`
- `client/src/styles/index.css`
- `client/public/manifest.webmanifest`
- `README_Prototype_6.3_Landscape.md` (repo root, optional)

Suggested commit message:
`Prototype 6.3 - landscape perfect: pod fix, turn card glow, 2s deal, pot chips`

Note: remove and re-add the home-screen shortcut once so the installed
app picks up the landscape orientation lock.
