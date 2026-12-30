# Showroom builds: handoff for Claude Code

## Start here

Paste this into Claude Code, in a clone of `Tgood91/Kotlin-gta-agenic-actions`:

> Check out branch `claude/video-builds-showroom` and read `docs/showroom-handoff.md`. Run `bun install --frozen-lockfile`, `npm run golden`, `npx tsc --noEmit` and `bun run build`, and tell me the results. Then open the Aftermarket > Cars showroom in the game and look at the four new cars. Do not merge to `main` or deploy until I say so (a push to `main` deploys calgary-gta.onrender.com). First jobs, in order: (1) the concrete floor in the "JDM Showroom" Airogel project is still a plain colour; build a material from `src/assets/showroom/floor-*.webp`; (2) round-nosed 180SX front end and the simple R34 tail lights listed under Known gaps; (3) ask me for specs before adding the four cars to the marketplace list in `data/vehicles.lua`.

The branch is pushed and finished. Nothing from it is deployed.

Four cars built from the owner's clips and stills, coded twice (Lua and TypeScript) and checked against one golden file.

| Car | Taken from | Look |
|---|---|---|
| Nissan Silvia S15 | clip 4543, still 4528 | white, JDM and HKS lettering on the doors |
| Nissan 180SX | clip 4542, still 4536 | bronze, carbon bonnet, NISMO lettering on the intercooler |
| Nissan Skyline R34 | clip 4535 | red |
| Mitsubishi Lancer Evolution VI | still 4529 | dark red, carbon bonnet, "Foothills Rally" side livery |

Red brake calipers are on all four.

## What is where

| File | Job |
|---|---|
| `lua/showroom.lua` | Camera script for Airogel's "JDM Showroom" project. Holds the four cars' specs and camera paths. |
| `src/game/showroomBuilds.ts` | The same numbers and camera maths in TypeScript. |
| `golden/showroom.golden.json` | 1,335 values both sides must produce (camera poses at 31 times a car, wheel centres, every spec). |
| `tools/golden/make_showroom.py` | Writes the golden file, with its own third copy of the maths. `verify.ts` checks the two real sides against it. |
| `src/game/showroomBody.ts` | Builds a car body from measured lines: sections, wheel arches, cut-outs, lamps, cabin and glass. |
| `src/game/showroomCars.ts` | The measured lines for each car. This is where a shape is changed. |
| `src/game/showroomParts.ts` | Wheels, brake discs and calipers, intercooler, seats, cage, exhaust, wing, mirrors. |
| `src/game/showroomModel.ts` | Materials and textures, then assembles a car. Entry point: `createShowroomCar(id)`. |
| `src/game/studio.ts` | The dark photo-studio reflections used by the showroom and by `Showroom.tsx`. |
| `tools/showroom/build_textures.py` | Rebuilds `src/assets/showroom/` (textures, lamp photos, decals). |

## Checks

```
npm run golden     # Lua and TypeScript against the golden file; both must say PASS
npx tsc --noEmit
bun run build
```

`npm run golden` was seen to fail when one number was changed on one side only, so it is a real check.

## Airogel

Project "JDM Showroom" (`prj_ZA4N9mExMXnriWg7JPBqalok`), scene `80b3040e-2d28-4e4b-b86b-000a64047ee2`. The script `Showroom` is attached to the object "Showroom Camera". Its text is the same file as `lua/showroom.lua` (compared by SHA-256 after the last edit).

Things learned about the engine:

- A camera is moved only by a script attached to that camera, and it uses `gameObject.*`. A scene script that calls `scene.getObjectByName` or moves the camera does nothing or errors.
- An engine run of 60 s cycled all four cars in order with no script errors, and its first camera sample equals the golden value for t = 0.
- Cars are uploaded as GLB files (about 11 to 13 MB each, textures at 512 px). To re-export, load `createShowroomCar(id)` in a page and use three's `GLTFExporter`.

## Decisions to keep

- The Evolution VI has no clip, so its camera path is a plain lap. Replace `path` in both Lua and TypeScript, then run `make_showroom.py`.
- The metrics in `data/vehicles.lua` are untouched. The four showroom cars are not in the 9-car marketplace list. Adding a car there needs specs from the owner.
- Prices are not set for anything. That is still the owner's call.

## Textures and credits

CC0 (no credit needed, kept here for the record): ambientCG Fabric004 (carbon), Rubber004, Metal009, Fabric030; Poly Haven `hangar_concrete_floor`. The lamp and headlight faces are warped crops of the owner's own stills.

Decals are plain lettering in Poppins (OFL) in `src/assets/showroom/decals/`. To change one, replace its file: `<car id>-<slot>.webp`.

**Brand names.** The NISMO, HKS and JDM lettering is there because the owner says Nismo and HKS told him on Instagram it is fine to use their names for promotion. That is the owner's word, not something checked here. Keep the messages or an email on file in case the game's site is ever challenged. The Mitsubishi has generic rally lettering because no permission was mentioned for Mitsubishi or Ralliart.

## Known gaps

- Front end of the 180SX is rounder than the real car; the bumper bulges below the lamps.
- The Skyline R34 rear has simple ring lamps, not the real lamp internals.
- Interiors are simple (two seats, dash, wheel, cage on the 180SX).
- The first load of a car takes about a second on the main thread while its body is built.
- The Airogel project's "Studio Floor" is a plain dark colour. The game's showroom uses the real concrete textures (`Showroom.tsx`); the Airogel scene does not yet.
- The Airogel scene has no floor reflections of the car; the game showroom has none either.
- The overhead strip lights wash out roofs a little in some views. Lower the panel values in `studio.ts` if that bothers.
