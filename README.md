# Turkey Run — The Great Thanksgiving Escape

> "The farmer is right behind you, the oven is already hot, and the forest is 1200 metres away. Run, turkey, run."

[![make.fun · turkey-run-game-01](https://make.fun/badge/turkey-run-game-01.svg)](https://make.fun/bounty/turkey-run-game-01?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)
[![rank](https://make.fun/badge/turkey-run-game-01/Flowjack94/turkey-run-game-01/rank.svg)](https://make.fun/bounty/turkey-run-game-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)
[![reward](https://make.fun/badge/turkey-run-game-01/Flowjack94/turkey-run-game-01/reward.svg)](https://make.fun/bounty/turkey-run-game-01?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)

Entry for the [make.fun](https://make.fun) bounty [turkey-run-game-01](https://make.fun/bounty/turkey-run-game-01).

A complete, original auto-runner game in plain static files: you are a turkey fleeing the farm on Thanksgiving morning. The farmer chases you with a carving knife, hurling knives at your head while the yard throws fences, hay bales and glowing ovens in your path. Jump them, duck the knives, eat corn for points, and run 1200 metres to the forest — get caught three times, or let the farmer close the gap, and you are dinner. Warm sunset palette, parallax farm (barn, silo, trees, fence), squash-and-stretch turkey, dust and feather particles, screen shake, floating score popups, synthesized WebAudio sound, and a difficulty ramp that speeds the run up to level 12. Title screen, live HUD (score, level, distance-to-forest bar, hearts, farmer warning), pause, and two end screens — caught or escaped — with restart.

`main.ts` (Node 22, standard library only) copies `game/` and `screenshots/` into the output directory and writes `dossier.json` with the vendored make.fun library. The screenshots are real renders of the game's own code, staged deterministically with `?shot=start|play|end|escape&seed=1`; serve the game locally with `node serve.ts` and open http://localhost:8080.
