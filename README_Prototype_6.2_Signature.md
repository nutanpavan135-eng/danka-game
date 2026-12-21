# Danka Prototype 6.2 — Signature Edition

User-approved update (all 10 proposed changes + fanned-cards icon).
Rules, hand evaluation and betting permissions are unchanged; shared
code is byte-identical to Prototype 5.25.

## What changed

0. **New app icon — fanned cards.** Three ivory cards (♠ ♥ ♦) fanned on
   near-black inside a thin gold ring. All icon assets regenerated
   (192 / 512 / maskable 512 / apple-touch 180 / favicon SVG + 32).
   After deploying, remove the old home-screen shortcut and re-add /
   reinstall Danka to see the new icon.
1. **Seat pod redesign.** One clean row: avatar, name + coins, single
   status pill. Dealer D is a tiny badge on the avatar corner; the YOU
   pill is gone — your pod reads "Name · You". Compact/tiny densities
   hide coins before anything can overlap.
2. **Cards lifted in every state** (blind / open / dropped / winner),
   with dropped cards dimmed for you and opponents.
3. **Header declutter.** Copy-code and sound are compact icon buttons;
   End Session moved into the Players panel (same host-only permission
   and confirm dialog as before).
4. **Maker's credit.** "M NUTAN P" in letterspaced gold at the bottom
   of the home screen, and quietly in the lobby footer.
5. **Turn glow + vibration.** Active pod glows gold; your turn pulses
   gently and vibrates once (reduced-motion respected).
6. **Share invite** in the lobby: native share sheet where available,
   otherwise copies "Join my Danka room: CODE — https://danka-game.vercel.app".
7. **Rejoin after refresh.** Your seat is remembered on the device; a
   reload (or socket reconnect) returns you to the same room and seat.
   Cleared on leave, end session, and Start New Game.
8. **Winner gold-dust shimmer** over the winner's cards; pot chip stack
   scales 1–5 with pot size.
9. **Last-action line** above the action dock, from the server's own
   action message (never invented client-side).
10. **Install Danka button** on home when the browser offers install
    and the app is not already installed.

## Server change (small, required for rejoin)

Client-only rejoin was impossible: the old server had no event that
reattaches a socket and returns the room view, and admin checks
compared the raw socket id (which changes on refresh). Changes, in
`server/src/socket/` only, no rules touched:

- `roomEvents.js`: new `rejoinRoom` handler — reattaches the socket to
  its existing playerId via the existing `attachSocketToPlayer`,
  returns that player's private room view, broadcasts. Also restores
  lobby/Place Cut status labels after a disconnect.
- `roomEvents.js`, `advancedEvents.js`, `setupEvents.js`: the four
  admin checks now compare the payload `playerId` (already validated
  by `attachSocketToPlayer`) instead of `socket.id`, so a rejoined
  host can still start / continue / end / auto-run Place Cut.

**Backend redeploy IS required** (Render) for rejoin to work. Until
the backend is redeployed, the client times out the rejoin attempt
after 7 seconds, clears the saved seat, and lands on home — no breakage,
but no rejoin. Deploy backend first or together with the frontend.

## Deploy

Frontend (Vercel, auto from GitHub `main`): upload the changed
`client/` files (see release report for the exact list). Keep the
existing `VITE_SERVER_URL` environment variable unchanged.

Backend (Render): redeploy the `server/` folder (3 changed files under
`server/src/socket/`). No environment changes.

Suggested commit message:
`Prototype 6.2 - signature edition: fanned-cards icon, pod redesign, rejoin and polish`

## After deploying — phone checklist

1. Remove old Danka shortcut, reinstall from the site: fanned-cards
   icon, black bottom bar, "M NUTAN P" on home.
2. Play a 2-player round in landscape: pods have no overlapping badge
   or pills; your cards clear the pod even when dropped; header is
   room code + icons only.
3. Mid-game, refresh the page: "Rejoining room CODE…" then back in
   your seat with your cards and turn intact.
4. Lobby Share invite sends/copies the join message.
5. End Session lives in Players panel (host, after a cycle ends).
