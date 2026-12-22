# Sound licence

Danka ships **no audio files**. Every sound effect — card slides, flips,
shuffles, chip clinks, whooshes, chimes and stings — is synthesized live
in the browser with the Web Audio API by
`client/src/hooks/useDankaSound.js`, written for this project.

Because no third-party samples, recordings or sound packs are used, there
are no external licences, attributions or credits to carry, and the total
audio asset size is 0 KB. CC0 packs (e.g. Kenney Casino Audio) were
considered for Prototype 7.0, but synthesis was chosen instead: zero
download, zero licence risk, and sounds that can be tuned to the game's
minimal-luxury feel in code.

If sampled sounds are ever added under `client/public/sounds/`, record
each file's source URL and licence in this file before shipping it.
