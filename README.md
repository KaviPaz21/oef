# Sandglass Meridian

A first-person tactical game for the browser by Riverston Games. This edition contains Mission 1, *Border Crossing*. All events, people, places and equipment are fictional.

Use a desktop browser with WebGL 2 (Chrome, Edge or Firefox) and a mouse and keyboard. A gamepad also works.

## Run it

```
npm install
npm run dev      # play while editing
npm test         # rules tests
npm run build    # makes dist/, which any static host can serve
```

`tests/browser/` drives the real game through its input layer: `play.mjs` plays the mission from start to finish, `checks.mjs` covers stealth, damage, vaulting and saves. Open the game with `?test` to expose the hooks they use.

## Layout

| Path | What it holds |
|---|---|
| `src/rules.js` | Detection, health, weapons and objectives, free of drawing code |
| `src/mission.js`, `src/mission-data.js` | Mission 1 script, objectives and lines |
| `src/soldiers.js`, `src/nav.js`, `src/crowd.js` | Guards, path finding, airstrip officers and civilians |
| `src/player.js`, `src/viewmodel.js`, `src/jeep.js` | Movement, arms and weapons, the truck |
| `src/terrain.js`, `src/scatter.js`, `src/level.js`, `src/kit.js` | Ground, plants and rocks, buildings |
| `src/shading.js`, `src/sky.js`, `src/post.js`, `src/fx.js` | Light, haze, sky, final image, effects |
| `src/proc.js`, `src/green.js`, `src/dress.js`, `src/gear.js` | Textures, plants, set dressing and people's equipment made by code |
| `src/guide.js`, `src/ui.js` | Way marker, key lessons and key page, menus and the scroll journey |
| `tools/` | Scripts that prepared the terrain, textures and models |

See [LICENSES.md](LICENSES.md) for the sources of all models, textures and sounds.
