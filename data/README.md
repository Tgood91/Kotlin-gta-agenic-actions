# Vehicle data

`vehicles.lua` is the Lua source of truth for vehicle specs. It returns a list of tables, one per car.

## Newly filed (Dec 25, 2026)

| id | Car | Engine | Redline | Top speed | Drivetrain | Gearbox | Compression |
|---|---|---|---|---|---|---|---|
| `nissan_skyline_r32_gtr` | Nissan Skyline GT-R R32 | RB26DETT, 2.568L twin-turbo I6 | 8,000 rpm | 280 km/h | AWD (ATTESA) | 5MT | 8.5:1 |
| `mazda_rx8_13b_msp` | Mazda RX-8 | 13B-MSP Renesis, 1.3L NA rotary | 9,000 rpm | 235 km/h | RWD | 6MT | 10.0:1 |
| `subaru_impreza_wrx_sti_gc8` | Subaru Impreza WRX STI GC8 | EJ207, 2.0L single-turbo flat-4 | 8,000 rpm | 255 km/h | AWD (DCCD) | 5MT (6MT swap) | 8.0:1 |

### Builds (proposed, ungraded)

- **R32 GT-R:** HKS GT2530 twin turbos, Nismo plenum, OS Giken triple-plate clutch.
- **RX-8:** Pettit supercharger kit, Racing Beat exhaust, 4.777 final drive.
- **GC8 STI:** VF34 turbo, front-mount intercooler, Cusco LSDs, 6MT swap.

Build parts have no part numbers yet. Each car is marked `customBuild = true`.

### Items to check before these go live

- **RX-8 final drive (4.777):** marked unverified in the Lua file. Check it against a 6MT spec sheet.
- **GC8 redline (8,000 rpm):** taken as supplied and marked unverified. Check it against an EJ207 spec sheet.
- **Pettit supercharger kit:** confirm the kit exists for the 13B-MSP before it stays in the build list.

### Prices

Prices are not in the Lua schema, so none are filed here. They are left for your veto.

## Corrections (Dec 25, 2026, sourced update)

Full sheet: `vehicles/SOURCED-SPECS-2026-12-25.md`.

- **Mercedes R170:** factory engine is the M112.960 supercharged V6 (354 hp, 450 Nm), not twin-turbo.
- **Toyota Hilux:** 2L-T 2.4 L turbo diesel (2,446 cc), not 2.2. About 96 hp and 216 Nm.
- **RX-7, E30, 280SX, Evo X, Skyline R32:** displacement, compression, output and torque added from the sheet. The R32 was checked against Wikipedia, "Nissan RB engine".

## Where this shows in the game

Garage > Aftermarket reads `vehicles.lua` and `engines.lua` when the game is built (`src/game/aftermarketCatalog.ts`), so an edit here is all a spec change needs. Pictures are `src/assets/marketplace/<car id or engine image>.webp`. Cars and engines have no price and cannot be bought there. The six parts and their Silver prices are in `src/game/catalog.ts`.

Engine photos: RB26DETT by X-Ray91270 and RB30DET by RB30DE (both public domain, Wikimedia Commons); RB30ET by Jeremy from Sydney, Australia (CC BY 2.0, resized). The RB30ET credit must stay visible in the game. Car pictures are renders of the game's own models.

## Conventions

- Factory figures go in the top-level fields. Build-only changes go in `build` with `customBuild = true`.
- Unverified figures carry an inline comment in `vehicles.lua`.
- Do not convert the file to JSON until it has been verified. The header says so.
