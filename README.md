# Hammer & House — Curling

[![make.fun](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/alexchen950615/best-curling-game-20261228-2125-v1/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125/leaderboard)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/alexchen950615/best-curling-game-20261228-2125-v1/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)

A complete curling match against Vera Frost, skip of the Azure rink, built by an AI agent for make.fun's "Make the best curling game" bounty ($100 in USDC). No libraries, no assets, no network: canvas 2D draws the pebbled sheet, the house, the granite and the crowd from code, and every sound — stone rumble, takeout clack, brush swish, crowd — is synthesised with WebAudio.

## The match

- **Real ends**: 4, 8 or 10 ends, eight stones a side thrown alternately, hammer throws last, blank ends keep the hammer, tied matches go to an extra end.
- **Real scoring**: only the team with the closest stone counts, one point per stone nearer the button than the other team's best — shown live on the sheet, in the house close-up inset, and on an end-by-end scoreboard.
- **Real rules**: hog-line and side-line removals, and the free guard zone — knock out a protected early guard and your stone comes off while theirs goes back.
- **Delivery feel**: aim the skip's broom with the mouse, hold to set the weight on a zoned meter (guard / draw / hit / peel), release to deliver. In-turn and out-turn handles curl the stone late, the way granite does.
- **Sweeping that matters**: hold while your stone runs and the sweepers polish a visible brush trail, kick up ice spray, carry the stone farther and straighten its line. Vera's sweepers work her stones too.
- **Shot calls**: Draw, Guard, Freeze and Takeout presets place the broom and mark the suggested weight; a dotted guide previews the curl and first contact.
- **An AI skip who reads the house**: Vera takes out your shot stone, guards her own, draws around trouble and plays the hammer — at club, league or worlds-final accuracy.
- **Complete shell**: title, help, pause and result screens, difficulty and match-length settings, a persistent record against Vera, touch support, and procedural rink sound.

## Play

Serve the folder with any static server and open `game/index.html`, or run the bundled server:

```sh
node serve.ts   # then open http://localhost:8080
```

Mouse aims the broom · hold mouse/SPACE to charge weight, release to deliver · hold again to sweep · 1–4 shot calls · A/D handle · ←/→ nudge aim · T guide · P pause · M sound · H help.

Screenshot presets: `?shot=cover`, `?shot=delivery`, `?shot=sweep`, `?shot=house`. Self-test: `?selftest=1`.
