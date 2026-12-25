# Vehicle data

`vehicles.lua` is the Lua source of truth for vehicle specs. It returns a list of tables, one per car.

## Newly filed (Dec 25, 2026)

| id | Car | Engine | Redline | Top speed | Drivetrain | Gearbox | Compression |
|---|---|---|---|---|---|---|---|
| `nissan_skyline_r32_gtr` | Nissan Skyline GT-R R32 | RB26DETT, 2.6L twin-turbo I6 | 8,000 rpm | 280 km/h | AWD (ATTESA) | 5MT | 8.5:1 |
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

## Conventions

- Factory figures go in the top-level fields. Build-only changes go in `build` with `customBuild = true`.
- Unverified figures carry an inline comment in `vehicles.lua`.
- Do not convert the file to JSON until it has been verified. The header says so.
