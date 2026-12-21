# Danka Prototype 6.1 — Mobile Polish

Fixes from the first live play-test of Prototype 6.0 (room 6000), keeping the
minimal-luxury identity: near-black, thin gold hairlines, ivory, serif DANKA.

## What changed (client only)

- **Big-rank card face (chosen design B).** Every playing card — your hand,
  revealed opponent cards, Place Cut picks and ranking, previous-cycle result,
  and the home hero fan — now shows one large centred rank with the suit below
  it. No corner indices and no giant centre suit competing for space, so Q♥,
  10♠, 5♣ read instantly at phone size, including the small result cards.
  Card backs keep the gold D monogram.
- **App icon + theme.** The game previously had no manifest or icon files, so
  Android kept a default icon and its default teal theme (the teal bar at the
  bottom of the phone). Added `client/public/manifest.webmanifest`
  (background/theme `#0a0908`), a gold-D-on-black icon set
  (`icon-192.png`, `icon-512.png`, `icon-maskable-512.png`,
  `apple-touch-icon.png`, `favicon.svg`, `favicon-32.png`), and the matching
  `<link>`/meta tags in `client/index.html`. Orientation is `"any"` on purpose:
  home and lobby are comfortable in portrait, and the table already guides
  players to landscape without the install forcing rotation.
  **Note:** an already-installed home-screen shortcut may keep the old icon and
  teal bar until it is removed and re-added after this update — Android holds
  onto the old install. A fresh install gets the new icon and black theme.
- **Mobile overlap fixes (landscape phone first).** The table now has clear
  vertical zones — opponent pod, opponent cards, pot, your cards, your pod,
  action dock — with none covering another:
  - Seat pods are compact horizontal bars on short landscape screens; your pod
    no longer covers your cards or the dock buttons.
  - The pot is one calm horizontal line in clear centre space; the DANKA
    watermark is hidden on short landscape screens so the pot number reads
    cleanly.
  - Opponent cards sit below their pod with a gap instead of tucked under it.
  - Your cards fan wider with gentler rotation, so every rank and suit is
    fully visible.
  - The Place Cut result panel is smaller and click-through (only its own
    controls capture taps), so the "Choose here" seats stay visible and
    tappable.
  - Header controls are more compact on short screens, giving the table height.
  - Previous-cycle result cards are larger, with the big-rank face.
  - Safe-area padding and a black page background throughout; no teal anywhere.

## What did NOT change

- **Server and shared code are byte-identical to Prototype 5.25** (verified
  with `diff -r`). Rules, hand evaluation, betting, Cut, Side, Show, Well Cut,
  Place Cut, seating, cycles, settlement, socket protocol and
  button-permission logic are exactly as before.
- Animations and synthesized sounds are kept, with the sound toggle.

## How to deploy

Frontend only — the backend is unchanged, so **no Render redeploy is needed**.

Upload these changed/added files to GitHub at the same paths under
`danka-game/client` (including the new `public/` folder), then Vercel
redeploys automatically:

- `client/index.html`
- `client/src/App.jsx`
- `client/src/components/PlayingCard.jsx`
- `client/src/styles/index.css`
- `client/public/manifest.webmanifest`
- `client/public/icon-192.png`
- `client/public/icon-512.png`
- `client/public/icon-maskable-512.png`
- `client/public/apple-touch-icon.png`
- `client/public/favicon.svg`
- `client/public/favicon-32.png`

Optional, for the repo record: `README_Prototype_6.1_Mobile_Polish.md` at the
repo root.

Suggested GitHub commit message:

```
Prototype 6.1 - mobile polish, big-rank cards, app icon and theme
```

After deploying: hard-refresh the site, then remove the old home-screen
shortcut and re-add it so the new icon and black theme apply.

## Quick phone check

- [ ] Home shows big-rank hero cards; browser/install icon is the gold D.
- [ ] No teal bar at the bottom after reinstalling the shortcut.
- [ ] Place Cut result: both "Choose here" seats fully visible and tappable.
- [ ] Betting: your cards, pod and dock buttons do not overlap; pot is clear.
- [ ] Q / 10 / 5 read instantly on your cards and in Previous cycle.
- [ ] Lobby, one-card choice, cycle break and settlement actions not clipped.
