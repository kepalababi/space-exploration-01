# Ember Reach — Chart the Sector

A complete, original space exploration game that plays offline in a desktop
browser from static files. You fly the survey skiff **Kestrel** across the
Ember Reach: seven sites to chart, salvage and crystals to harvest, a fuel
gauge that makes every burn a decision, and a 12:00 expedition clock.

Launch from Harborlight station, thrust between planets with WASD or the
arrow keys (coasting is free — fuel only burns while you thrust), click to
set a nav beacon or target a site, press **E** to scan it when close, and
**SPACE** to harvest in orbit. Every scan and harvest lands in the discovery
log on the right of the screen. Dock at Harborlight with **R** to refuel,
repair and sell salvage; press **U** there to buy upgrades — a bigger tank,
a long-range scanner, hull plating. Solar flares roll through every 75
seconds and halve your thrust while they burn. Run out of fuel and the
Harborlight tug tows you home for 30 credits. Chart and harvest all seven
sites — the rust deserts of Vesska, the ice moon Iolanthe, ringed gas giant
Kethra-3, the derelict ark The Hollow, the glowing Myrrh Gardens, the
Cinder Belt asteroid field, and the ancient Pale Beacon — before the clock
runs out.

The sector is one big map (3,600 × 2,600) with a sector map in the corner,
a parallax starfield, nebulae, a drifting asteroid belt, and WebAudio bleeps
for scans, discoveries and impacts — no audio files, no libraries, no
network. The screenshots are real renders of the game's own code, staged
with `?shot=` poses that play the game's rules forward from a fresh world.

`main.ts` copies `game/` and `screenshots/` to `/output` and writes
`/output/dossier.json` with `buildDossier` from `vendor/makefun-game.ts` —
no network, no build step, no libraries.

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/kepalababi/space-exploration-01/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/kepalababi/space-exploration-01/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
