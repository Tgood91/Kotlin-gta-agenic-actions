# Grand Theft Calgary — 403 / YYC Edition (`Chinook Drift`)

> **Open-world 3D driving & on-foot action across Calgary's four quadrants (NW · NE · SW · SE), Bow Valley Foothills, Kananaskis Pass, 312, 1017, and the 312 ↔ 1017 Island Corridor.**
>
> **100% standalone & offline-first** — zero API keys required, zero external runtime dependencies, Android touch-first UX, full cover-art landing page, free Beta firearms, pure TypeScript Lua v4.1 parity core, and deploy-ready Base Sepolia (`84532`) marketplace verification specs.

![Black coupe on an evening street with the Rockies behind](docs/images/evening-drive.webp)

<img src="docs/images/first-person.webp" alt="First-person view with a rifle beside the black coupe" width="49%">
<img src="docs/images/rally-lever-action.webp" alt="First-person view with an engraved lever-action beside the blue rally car" width="49%">
<img src="docs/images/convoy-fight.webp" alt="Blue rally car facing an armed convoy" width="49%">
<img src="docs/images/showroom.webp" alt="Marketplace showroom with a white sedan on the turntable" width="49%">

In-game screenshots. Map data © OpenStreetMap contributors.

---

## Table of Contents

1. [Landing Cover & Visual Identity](#landing-cover--visual-identity)
2. [World Sectors & Coverage Truth](#world-sectors--coverage-truth)
3. [Quick Start & Development Scripts](#quick-start--development-scripts)
4. [Controls — Desktop & Android Touch-First](#controls--desktop--android-touch-first)
5. [GTA-Style Tactical GPS Map & World Atlas](#gta-style-tactical-gps-map--world-atlas)
6. [Weapons Roster & Free Beta Loadouts](#weapons-roster--free-beta-loadouts)
7. [Vehicles, Jobs, Tactical Ops & Garage](#vehicles-jobs-tactical-ops--garage)
8. [Economy, Lua Core v4.1 & Golden Parity](#economy-lua-core-v41--golden-parity)
9. [Flagged Cross-Spec Drifts (Unresolved)](#flagged-cross-spec-drifts-unresolved)
10. [Your Marketplace Items](#your-marketplace-items)
11. [Marketplace Verification & Base Sepolia Contracts](#marketplace-verification--base-sepolia-contracts)
12. [Photo Mode & Visual Pipeline](#photo-mode--visual-pipeline)
13. [Layered Terrain & Procedural PBR Assets](#layered-terrain--procedural-pbr-assets)
14. [Phone-First HUD & Standalone Persistence](#phone-first-hud--standalone-persistence)
15. [Repository Structure](#repository-structure)
16. [Security, Boundaries & Release Status](#security-boundaries--release-status)

---

## Landing Cover & Visual Identity

The title screen (`src/components/TitleScreen.tsx`) opens on full-bleed **Grand Theft Calgary** cover art (`/assets/aistudio/1797638476713_88e3dd8f.jpg`) depicting a red sports car drifting past **Beltline** and **9 Ave SW** with CPS police cruisers in pursuit beneath the **Calgary Tower** and downtown skyline.

- Mobile-first framing keeps the car, police chase, and skyline unobstructed at `390px` phone widths and widescreen desktop viewports.
- One-tap launch (`Tap to Start` / `Continue Free-Roam`) loads straight into the live 3D world.
- High-contrast flat scrim styling (no gradients, no blocking splash overlays).

---

## World Sectors & Coverage Truth

### Live Playable 3D Sectors (`src/game/catalog.ts`, `src/game/maps.ts`)

| Sector ID | Name | Region | Elevation | World Radius | Highlights |
| --- | --- | --- | --- | --- | --- |
| `downtown_calgary` | **Downtown Calgary** | 403 / YYC · Real Streets | 1,048 m | `1943` | Calgary Tower & Stephen Avenue, Peace Bridge & Prince's Island, Beltline & 17 Avenue, Saddledome & East Village |
| `frayser_memphis` | **Frayser, Memphis** | 901 / TN · Real Streets | 90 m | `2456` | Frayser Boulevard strip, Ridgecrest Street, Bluff Lantern Court, Frayser Park |
| `bow_valley` | **Bow Valley Foothills** | Calgary West · Cozy Mountain Town | 1,185 m | `155` | Timber lodge village, crimson Peace Bridge crossing, alpine garage & sawmill |
| `kananaskis_pass` | **Kananaskis & Nose Hill Ridge** | Calgary NW · High Alpine Pass | 1,420 m | `165` | Nose Hill radar ridge, glacial tarn loop, timber snow-shed switchbacks |
| `chicago_312` | **312** | 312 / IL · Real Streets | 181 m | `1803` | Willis Tower & The Loop, the L & the river bridges, Cloud Gate & Grant Park, Navy Pier |
| `atlanta_1017` | **1017** | 1017 Sector · Perimeter & Peachtree | 320 m | `175` | Orange I-285 Perimeter, Peachtree St & Capitol, Hartsfield-Jackson runways |
| `island_312_1017` | **312 ↔ 1017 Island Corridor** | Coastal Mega-Island · Port & Runways | 410 m | `185` | North Port 312 docks, central mountain ring road, South 1017 skyline & airport |

### Real Downtown Calgary

New players start here. Returning players stay on the map they last used.

One game unit is one metre, measured from the Calgary Tower. The area runs from the Bow River to 17 Avenue; the rest of the city is still to come.

- **Streets and buildings**: about 118 km of real streets and alleys and 4,622 buildings with their real outlines. Some heights are estimates where the map has none.
- **Places**: 1,445 real place names, labelled with Mapbox category ids. Zoom in on the `M` map to see them.
- **Materials**: brick, stone, glass, slate, asphalt, pavers, canvas and denim, each with colour, normal, roughness and shade maps. Awnings hang on real shop fronts and banners on lamp posts.
- **Street vehicles**: 29 original designs in `src/game/streetFleet.ts`, from hatchbacks to a fire engine, each with its own size and ride height and denim, canvas or leather seats. They drive in traffic and are not for sale.
- **Evening light**: a real sunset sky lights the streets and reflects in paint and glass.
- **Traffic and police** follow the streets, and the map line does too.

### Real Chicago, 312

Central Chicago on its true streets, 3.6 km by 2.2 km, measured from State and Madison. Travel there from the `M` map.

- **Streets and buildings**: about 96 km of real streets, 16 km of alleys and 1,385 buildings with their real outlines. Heights are real where the map has them and estimates elsewhere.
- **One level**: Chicago stacks its streets. The game keeps the upper level and leaves out Lower Wacker and the rest.
- **The L**: the real elevated tracks run over the streets, with a train on them. Willis Tower, Cloud Gate and the Navy Pier wheel have their own models.
- **Lake and river**: Lake Michigan, the river, and every bridge you can drive over.
- **Made up**: every business that hires you. Hot runs only use street corners.

### Real Frayser, Memphis

North Memphis on its true streets, 4.9 km by 2.4 km. Travel there from the `M` map.

- **Streets and buildings**: about 109 km of real streets, 30 km of alleys and service roads, and 5,186 buildings with their real outlines. Most heights are estimates.
- **Made up**: every business that hires you, and Bluff Lantern Court, which gives a real apartment complex a different name and look. Yard trees and most street lamps are filled in, because the map lists few.
- **Jobs** stop at real places, at an unnumbered home on a street, or at street corners. Hot runs only use street corners.
- **Loading**: the city downloads when someone first travels there, so it does not slow the start.

Sky and most surface materials come from [ambientCG](https://ambientcg.com) (CC0). The Rockies use the project's own terrain maps.

Source data: © OpenStreetMap contributors, Open Database License. The credit shows on the minimap and the map screen; keep it there.

| Vendor (all made up) | What they do |
| --- | --- |
| 5 food stalls | Food for health, drinks for nitro, and food delivery runs |
| 3 back-lot dealers | Buy and sell street goods; prices differ by dealer and change every four minutes. Also hot runs, with police |
| 2 cab stands | Cab shifts: pick up and drop off until you cancel |
| Lumber mill | Haul boards to a building site; hard hits cost pay |
| Dispatch van | Downtown ops and courier jobs |
| Red Mile Racers | Five-checkpoint street race |
| Parcels, tow yard | Four-stop deliveries, and repo jobs |

Stop at a stall and press `E`, or tap its name on a phone. Street goods trade for in-game Silver only and have no link to the on-chain marketplace.

Rebuild the data with `tools/calgary-map` and the materials with `tools/downtown-textures`.

### Tracked Project Coverage Figures (Never Derived — Recorded Spec Truth)

- **Overall**: `577 / 601` (`96.0%`)
- **Calgary**: `242 / 253` (`SW 70/70`, `NW 56/57`, `NE 54/60`, `SE 62/66`)
- **Canada Hwy Segments**: `17 / 24`
- **Grande Prairie → Nova Scotia Route**: `7 / 9 legs`
- **1017 South**: `240 / 240` complete

*(The app reads saved values and never invents or derives fake segment counts.)*

---

## Quick Start & Development Scripts

### Prerequisites

- **Node.js** 20.19+ or 22.12+ (or Bun)
- Modern WebGL-capable desktop or Android mobile browser

### Run it on your own PC (free)

In Git Bash on Windows, or a terminal on macOS or Linux:

```bash
bash start-local.sh
```

It installs the packages on the first run, then serves the game at http://localhost:3000. Phones on the same Wi-Fi can play at `http://<this PC's address>:3000`. The game plays on its own; marketplace items come from a marketplace server on the same PC, which Tanazolab's `calgary-gta/start-local.sh` starts in a second window. Add `--live-shop` to use the live marketplace instead.

### Commands

```bash
# Install dependencies
npm install

# Run Vite dev server on http://0.0.0.0:3000
npm run dev

# Type-check with TypeScript
npm run lint

# Build production bundle to dist/
npm run build

# Preview production build locally
npm run preview

# Clean build artifacts
npm run clean
```

### Environment Variables

`VITE_MARKET_URL` (optional, build time) points the game at another marketplace server. It is a public address, not a secret.

`VITE_CDP_PROJECT_ID` (optional, build time) turns on email login through Coinbase Embedded Wallets. It is a public id from [portal.cdp.coinbase.com](https://portal.cdp.coinbase.com), and that project must list the game's address as an allowed origin. Without it, players log in with a wallet only.

See `.env.example`. **No API keys are required** to play the game, run the map/atlas, trade in the Lua marketplace, verify invariants, use Photo Mode, or test on Android touchscreens. Never commit private keys, API keys, or `.env` secrets.

---

## Controls — Desktop & Android Touch-First

The full list is in the game: press `H`, or use **Controls** on the title screen, in the Phone menu or on the pause screen (`src/components/ControlsGuide.tsx`).

### Android / Phone Touch Controls (`src/components/MobileControls.tsx`)

Touch controls auto-enable on touch/mobile viewports (`(pointer: coarse)`, mobile UA, or `innerWidth <= 900`) and can be toggled anytime via **`🎮 Touch Pad`** inside the **403 Phone** app drawer.

- **Two analog sticks** (`src/components/Stick.tsx`), 112–136px, with a touch area 16px wider than the ring
- **Driving**: the left stick steers, and pushing further turns harder. The right stick is gas (up) and brake or reverse (down); pushing it sideways drifts, so one thumb can do both. Buttons: turret, `Drift`, `N2O` (filled to the nitro left)
- **On foot**: the left stick walks and the right stick turns and aims. Buttons: Reload, `Roll`, `Run`, Fire. Tap the weapon name at the top left for the next weapon
- Speed, health, Silver, get in/out, camera and the ☰ menu sit at the top (`src/components/MobileHud.tsx`), because in-app browsers cover the bottom edge with their own bar
- PC keeps its own layout (`src/components/Hud.tsx`). Colours, sizes and rules for both are in [docs/DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md)
- Viewport hardened in `index.html`: `maximum-scale=1.0, user-scalable=no, viewport-fit=cover`, `mobile-web-app-capable`, `apple-mobile-web-app-capable`, `touch-none overscroll-none`, and `theme-color="#11171c"`.

### Desktop Keyboard & Mouse

| Action | Key / Input |
| --- | --- |
| Drive / Walk | `W` `A` `S` `D` or Arrow Keys |
| Handbrake Drift / Dodge | `Space` |
| Nitro Boost / Sprint | `Shift` |
| Exit / Enter / Jack Vehicle | `E` or `V` |
| Cycle Camera (`Follow` → `Hood` or `First Person` → `Iso`) | `C` |
| Look Around (first person) | Move the mouse after the first click, or drag on a touch screen |
| Aim Down Sights (first person) | Hold right mouse button |
| Fire Weapon (Turret or On-Foot) | `F` or Mouse Click |
| Reload On-Foot Firearm | `R` |
| Quick-Switch Weapons | `1` – `8` |
| Talk to a Vendor (Downtown) | `E` at the stall |
| Open Garage / Armory / Marketplace | `G` (or `E` at Garage Bay) |
| Open GTA Tactical GPS Map & Atlas | `M` |
| Open Cinematic Photo Mode | `P` |
| Controls Guide | `H` |
| Pause / Save Export & Import | `Esc` |

---

## GTA-Style Tactical GPS Map & World Atlas

Press **`M`** (or tap Map in the **403 Phone** drawer) to open `src/components/CalgaryMapModal.tsx`, featuring two modes:

### 1. 🎯 Tactical GPS Map (Default)
- **Tap-to-Pin Custom Waypoints**: Tap or click anywhere on the map to drop a persistent GPS pin (auto-snaps to nearby landmarks, saved per sector in `localStorage`).
- **Street-Grid GPS Routing**: Draws a crisp street-aligned route corridor from your live player chevron to your custom pin (purple) or active mission objective (amber), complete with live **distance (`m`)**, **compass bearing (`N/NE/E/SE/S/SW/W/NW`)**, and **ETA (`~s`)**.
- **Toggleable Tactical Layers**:
  - `🛣 Roads` — avenues, highways, and river bridges
  - `📍 POIs` — named landmarks (click to snap waypoint)
  - `🔥 Heat` — live enemy/boss/wanted radius zones
  - `⛰ Topo` — elevation contour rings (Nose Hill, Rockies, Mt. Fuugee)
  - `📏 Grid` — alphanumeric `A1–F6` grid with live cursor & player coordinate readout
- **Pan & Zoom**: Drag with mouse or touch, plus `+` / `−` / `⌖` recenter buttons.
- **Interactive Legend & Blip Directory**: Filter by `All`, `📍 POIs`, `🎯 Obj`, or `🚨 Threats` and tap any item to route straight to it.
- **District Intel Dossier**: Displays quadrant/zone profile, sightline notes, recommended **escape corridors**, nearest **standalone shop**, and live objective/hostile counts.

### 2. 🌍 World Atlas & Fast Travel
- Switch between `satellite`, `topo`, `streets`, and `night` offline cartographic styles (zero map API keys).
- Drag/zoom and click any of the 6 sector pins to fast-travel instantaneously.

---

## Weapons Roster & Free Beta Loadouts

Source: `src/game/onFootWeapons.ts` and `src/game/models.ts` (with unique synthesized Web Audio effects in `src/game/audio.ts`).

### Free in Beta (Auto-Unlocked for New & Existing Saves)

Both cards below are priced at **`0 Silver`** and automatically merged into `ownedOnFootWeapons` in `DEFAULT_SAVE`, `loadSaveData()`, and save imports (`BETA_FREE_ON_FOOT_WEAPONS`).

| Slot | Weapon | Tier / Stars | Mag | Hit DMG | vs Teflon | Fire Mode | Visual Model |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `5` | **Black Draco 7.62mm** | ★★★★★ Mythical Automatic Rifle · **FREE · BETA** | `32` | `-15` | `-10` | Full-Auto ~600 RPM | Matte black receiver with gold scrollwork trim, M-LOK rail handguard, red-dot optic, translucent purple curved banana mag |
| `6` | **Stampede Lever-Action 30-30** | ★★★★ Lever-Action Rifle · **FREE · BETA** | `6` | `-14` | `-11` | Lever-Action | Walnut wood stock & forend, crimson barrel/grip bands, gold-engraved receiver, lever loop, blued barrel + tube mag |

### Full On-Foot Firearms (`1–8`)

| # | Weapon | Category | Mag | Damage | vs Teflon | Price (Silver) |
| --- | --- | --- | --- | --- | --- | --- |
| `1` | Baretta 9mm | Pistol · Starter | 12 | `-9` | `-7` | `0` |
| `2` | Glizzy19 (Glock 19) | Pistol · Wired Live | 18 | `-10` | `-8` | `650` |
| `3` | Mozzburg 300 | 12G Pump Shotgun | 8 | `-12 × 5` | `-10` | `1,450` |
| `4` | .223 Mini-14 Tactical | Carbine · Armour-Piercing | 21 | `-12` | `-10` | `3,333` |
| `5` | **Black Draco 7.62mm** | Mythical Automatic Rifle (`FREE · BETA`) | 32 | `-15` | `-10` | **`0`** |
| `6` | **Stampede Lever-Action 30-30** | Lever-Action Rifle (`FREE · BETA`) | 6 | `-14` | `-11` | **`0`** |
| `7` | Winchesstar 300 Magnum | Precision Rifle (Ignores Armour) | 5 | `-13` | Ignores | `5,555` |
| `8` | RPEEG Rocket Launcher | Heavy Launcher (Ignores Armour, splash) | 1 | `-17` | Ignores | `10,017` |

- **Teflon Armour Vest**: `2,200 Silver` cash / `2,400 Silver` bank spec — reduces incoming damage by `32%` (never deletes damage completely).
- **Vehicle Turrets**: `Twin Alpine Autocannon`, `Frostbite Rail-Slug`, `Chinook Mortar Pod`, `EMP Arc Disruptor`, plus imported Gatekeeper Lua turrets (`Bushido Carbine`, `Harbor Shotgun`, `Mythical Black Draco`, `GeePee 223`).

---

## Vehicles, Jobs, Tactical Ops & Garage

- **Drivable 3D Vehicles** (`src/game/catalog.ts`): `Chinook 4x4 Timber`, `Banff GT Rally`, `Bow River Interceptor`, `Stampede 6x6 Rig`, `Kananaskis Apex Rover`, plus Gatekeeper imports (`ZipZap GT`, `Tanaz Tummy Truck`, `Night Runner`, `GRT-777`).
- **Showroom cars**: four detailed builds (Silvia S15, 180SX, Skyline R34, Lancer Evolution VI) in the Aftermarket showroom, camera-checked by `npm run golden`. See `docs/showroom-handoff.md`.
- **Aftermarket**: a marketplace of six bolt-on parts (bought with Silver, fitted to one vehicle), nine Nissan RB engines and nine cars with real specs, read from `data/*.lua`.
- **Upgrades**: Engine (`Turbocharger Tune`), Tires (`Studded Drift Compound`), Nitro (`Chinook Nitro Core`), Armor (`Reinforced Rollcage`), and Weapon (`Cryo Barrel Cooling`) — each up to Level 5.
- **Jobs**: Timber firewood runs, drift showcases, Calgary Tower courier express, Kananaskis avalanche barricade clears, 312 Navy Pier express, 1017 Perimeter drift kings, and 312↔1017 port-to-runway hauls.
- **Tactical Ops**: Rogue convoys, signal jammer sweeps, downtown interceptor sieges, and Apex dreadnought bosses across all sectors.
- **Marketplace cars and rifles**: see [Your Marketplace Items](#your-marketplace-items).
- **Paint Swatches**: Alpine Pine, Chinook Crimson, Foothills Ochre, Bow Glacier, Obsidian Slate, and Kananaskis Snow.

---

## Economy, Lua Core v4.1 & Golden Parity

### Pure TypeScript Port (`src/game/calgaryCore.ts`)
Zero-native, zero-side-effect TypeScript port of `lua/calgary_core.lua` v4.1:
- `ECONOMY`:
  - `LOG_PAYOUT_SILVER = 145` (`lumberMill` Hollow Creek)
  - `MICRO_USDC_PER_SILVER = 5000` (`1 Silver = $0.005 USDC`)
  - `MAX_FEE_BPS = 500` (`5.00%` hard cap — provisional)
  - `RESTOCK_TARGET_PCT = 80` every `4` game hours
  - `BASE_SEPOLIA_CHAIN_ID = 84532` (testnet only)
- `STANDALONE_SHOPS`: `Tanaz Ammo`, `Bushido Supply`, `Glizzys Depot`, `Tanaz-tummy Express`
- `VEHICLE_SPEEDS_MS`: `Compact 120`, `Sedan 136`, `Sports 192`, `Super 232`, `Semi 108`, `Plane 300`
- `JDM_BEHEMOTH_8` (provisional Silver prices) & `JDM_CATALOG_6` (`Sultan`, `Elegy RH8`, `Kuruma`, `Jester`, `Blista`, `GRT-777`)
- Pure helpers: `payForLogs()`, `silverToMicroUsdc()`, `canAfford()`, `applyFee()`, `calcWeaponShot()`

### Golden Parity Suite (`src/game/goldenParity.ts`)
TypeScript port of `parity/golden_cases.lua` v1.0.0 with `runGoldenParitySuite()` executable right inside the **Marketplace → Core v4.1 & Parity** console. Verified **32 / 32 golden cases passing** without mutating either source file.

### Gatekeeper Lua & Marketplace Scripting (`src/game/gatRpMuseImport.ts`, `src/game/luaMarketplace.ts`)
Includes editable live consoles for:
- `custom_content.lua` (`Tgood91/gat-rp-muse`) — validates `CustomVendors`, `CustomVehicles`, `CustomArmour`, `CustomAmmo`, and `CustomFirearms` cross-links.
- `marketplace.lua` — live dynamic item catalog & quote evaluation.
- Key-free GitHub sync metadata check (`src/game/githubSync.ts`) for `Tgood91/gat-rp-muse` & `Tgood91/Tanazolab`.

---

## Flagged Cross-Spec Drifts (Unresolved)

Per project rules, neither side was silently edited to hide spec differences. Both drifts are surfaced automatically in `runGoldenParitySuite()` and inside the **Core v4.1 & Parity** panel:

1. **Black Draco 7.62mm Damage**:
   - `lua/calgary_core.lua` v4.1: `-45` flat, `ignoresTeflon = true`
   - `parity/golden_cases.lua` v1.0.0 & uploaded weapon card: `-15` / `-10 vs Teflon` (the live gameplay card uses `-15` / `-10`)
2. **Silver Micro-USDC Peg**:
   - `lua/calgary_core.lua` v4.1: `5000` micro-USDC (`$0.005` per Silver)
   - `parity/golden_cases.lua` v1.0.0: `1000` `usdcUnits` (`$0.001` per Silver)

---

## Your Marketplace Items

Choose **Log in** on the title screen, or in the Garage under **Lua Marketplace → Your marketplace items**. Use your own wallet and sign one free message, or enter your email and the six-digit code it receives; Coinbase then makes a wallet for that email. Whatever the wallet bought on the [testnet marketplace](https://calgary-gta-marketplace.onrender.com/testnet) becomes usable: 36 cars to drive and nine firearms to equip, including two rifles sold nowhere else.

- The game asks for a signature only. It never sends a transaction or asks for a key.
- Bought items sit apart from things earned in the game. They cannot be sold or traded for in-game Silver, and resetting progress keeps them.
- The game remembers what it saw at the last check. **Check for new items** asks again; **Log out** removes them from the game, not from the wallet.
- The testnet shop page works with a player's own wallet only. An email wallet cannot buy there yet.
- This is a single-player game that saves in the browser, so the list is a convenience, not proof of ownership. The contract on Base Sepolia is the record.
- The marketplace server must name the game's address in its `GAME_ORIGIN` setting. Free hosting sleeps, so the first check can take a minute.

Code: `src/game/marketLink.ts` (sign-in), `src/game/emailLogin.ts` (email login, loaded only when used), `src/components/LoginModal.tsx`, `src/game/marketItems.ts` (what each item does), `src/components/MarketItemsPanel.tsx`.

---

## Marketplace Verification & Base Sepolia Contracts

Located in `contracts/` and `src/game/marketplaceVerification.ts`, exposed in the Garage under **Lua Marketplace → 🔐 Verify Contracts**:

- **`contracts/CalgaryMarketplace.sol`** (`Solidity ^0.8.24`):
  - Enforces `BASE_SEPOLIA_CHAIN_ID = 84532` (reverts on wrong chain)
  - Enforces `MICRO_USDC_PER_SILVER = 5000`, `LOG_PAYOUT_SILVER = 145`, `MAX_FEE_BPS = 500` (capped & visible, zero hidden spreads), and `80% / 4h` restock constants
  - Registers the 4 standalone shops (`Tanaz Ammo`, `Bushido Supply`, `Glizzys Depot`, `Tanaz-tummy Express`)
  - Implements replay-protected EIP-712 `JobClaim` signature verification & settlement
- **`contracts/deploy.base-sepolia.json`**:
  - Explicitly records `"deploymentStatus": "NOT_DEPLOYED"` and `null` contract addresses with `"mainnetBroadcastAllowed": false`
- **In-Game Verification Console**:
  - Audits live marketplace invariants offline (chain guard, Silver peg, fee cap, restock rule, catalog integrity, address format validation)
  - Computes real browser-native **WebCrypto SHA-256** manifest digests
  - Builds & copies **EIP-712 `JobClaim`** typed-data JSON
  - Downloads `calgary-gta-base-sepolia-manifest.json`
  - Accepts user-supplied deployed `0x...` Base Sepolia addresses (stored locally) and links directly to `https://sepolia.basescan.org/address/...`

> **Deployment Status**: **NOT DEPLOYED.** No contracts have been broadcast, no mainnet actions are permitted, and no fake contract addresses or private keys exist in this repository. Deploy only after explicit wallet confirmation on Base Sepolia (`84532`).

---

## Photo Mode & Visual Pipeline

Press **`P`** (or tap the camera button in the **403 Phone** drawer) to enter **Photo Mode** (`src/components/PhotoModeOverlay.tsx`, `src/game/photoPostFx.ts`):
- Free 3D orbit camera around your car or on-foot character
- Depth of field (focus distance + aperture blur)
- Film filters (`Cinematic`, `Chinook Gold`, `Alpine Noir`, `Vintage Film`, `Cyber 403`, `Warm Sepia`, `Frost Blue`)
- FOV, exposure, vignette, grain, letterbox, rule-of-thirds grid, world freeze, shutter sound, and instant PNG download

---

## Layered Terrain & Procedural PBR Assets

- **`src/game/terrainLayers.ts`**: Vertex-displaced Rocky Mountain massifs with aligned heightfield, dendritic hydraulic-erosion flow mask, cavity AO (`uv2`), slope roughness, tangent-space normal map, and dual snow-alpine / olive-green foothills biomes.
- **`src/game/textures.ts`**: Procedural seamless PBR textures & textiles (native `1024×1024` scans, linear bump maps, up to `16×` anisotropy).
- **`src/game/models.ts`**: Detailed procedural 3D vehicles, roof turrets, Calgary landmarks (Calgary Tower, Bow River bridges, Saddledome, brick low-rises), on-foot character rig with visible Teflon vest, and distinct weapon models (`Black Draco 7.62mm`, `Stampede Lever-Action 30-30`, etc.).

---

## Phone-First HUD & Standalone Persistence

- Slim **403 Phone** drawer (`src/components/PhoneMenu.tsx`) with emoji-based app launcher (`Car/Walk`, `Camera`, `Garage`, `Map`, `Photo`, `Touch Pad`, `Mute`, `GitHub Sync`, `Pause`).
- On PC, a non-blocking top coverage pull-down showing saved segment progress (`577/601`) and live wanted stars.
- Zoomable/draggable minimap showing roads, river bands, landmarks, objectives, hostiles, and player heading.
- Automatic `localStorage` persistence for cash (Silver), Rep, owned/equipped vehicles & paint, weapons, Teflon Armour, upgrades, map, Lua scripts, custom waypoints, and optional Base Sepolia contract addresses.
- **Export / Import JSON save** inside the Pause menu (`Esc`).

---

## Repository Structure

```text
.
├── contracts/
│   ├── CalgaryMarketplace.sol        # Deploy-ready Base Sepolia (84532) EIP-712 contract spec
│   └── deploy.base-sepolia.json      # Honest NOT_DEPLOYED manifest (null addresses)
├── public/
│   └── assets/aistudio/
│       └── 1797638476713_88e3dd8f.jpg # Full-bleed Grand Theft Calgary cover art
├── src/
│   ├── App.tsx                       # Root state machine, modals, touch callbacks & HUD wiring
│   ├── index.css                     # Tailwind CSS v4 entry
│   ├── main.tsx                      # React bootstrap
│   ├── components/
│   │   ├── CalgaryMapModal.tsx       # GTA-style Tactical GPS Map & Offline World Atlas
│   │   ├── GarageModal.tsx           # Vehicles, Upgrades, Weapons, Jobs, Ops, Lua & Contract Verifier
│   │   ├── Hud.tsx                   # PC HUD: coverage pull-down, minimap & quick weapon swap
│   │   ├── MiniMap.tsx               # Live street map, shared by both HUDs
│   │   ├── MobileControls.tsx        # Two-stick touch controls and action buttons
│   │   ├── MobileHud.tsx             # Touch-screen HUD
│   │   ├── PhoneMenu.tsx             # 403 Phone menu, shared by both HUDs
│   │   ├── Stick.tsx                 # Analog thumb stick
│   │   ├── PauseModal.tsx            # Controls reference, JSON save export/import & settings
│   │   ├── PhotoModeOverlay.tsx      # Cinematic Photo Mode UI & PNG export
│   │   └── TitleScreen.tsx           # Cover-art landing page
│   └── game/
│       ├── audio.ts                  # Synthesized Web Audio SFX (engines, drifts, guns, shutter)
│       ├── calgaryCore.ts            # Pure TS port of lua/calgary_core.lua v4.1
│       ├── catalog.ts                # Maps, vehicles, turrets, jobs, ops, upgrades & save IO
│       ├── engine.ts                 # Three.js game loop, physics, police AI, touch input API
│       ├── gatRpMuseImport.ts        # Imported custom_content.lua & Gatekeeper Lua evaluator
│       ├── githubSync.ts             # Key-free GitHub repo metadata sync helper
│       ├── goldenParity.ts           # Pure TS port of parity/golden_cases.lua (32/32 passing)
│       ├── luaMarketplace.ts         # Dynamic Lua marketplace evaluator & quote pricing
│       ├── maps.ts                   # 3D geometry builders for all 6 playable sectors
│       ├── marketplaceVerification.ts# Base Sepolia invariant auditor, EIP-712 builder & SHA-256 digest
│       ├── models.ts                 # 3D vehicles, landmarks, character rig & weapon meshes
│       ├── onFootWeapons.ts          # On-foot firearms roster (incl. FREE · BETA Draco & Stampede)
│       ├── photoPostFx.ts            # Photo Mode post-processing & filter pipeline
│       ├── terrainLayers.ts          # Hydraulic-erosion layered Rocky Mountain terrain PBR
│       ├── textures.ts               # Procedural seamless PBR textures & bump maps
│       ├── types.ts                  # Shared TypeScript interfaces & unions
│       └── vehiclePhysics.ts         # Arcade-drift vehicle dynamics controller
├── .env.example                      # Empty template (no secrets)
├── index.html                        # Android viewport hardening & app meta
├── metadata.json                     # App metadata
├── package.json                      # Scripts & dependencies
├── tsconfig.json                     # TypeScript config
└── vite.config.ts                    # Vite config
```

---

## Security, Boundaries & Release Status

- **Unreleased Beta**: The game remains in active beta until final Calgary segments, facade/Hwy 1 grading, and vehicle detailing are signed off.
- **No Secrets**: Zero private keys, API keys, or `.env` values are committed or embedded in client code.
- **Testnet Only**: All on-chain tooling targets **Base Sepolia (`84532`)** exclusively. Nothing deploys to mainnet or broadcasts without explicit user approval.
- **Transparent Fees**: All marketplace fees are capped (`<= 500 bps`) and explicitly shown—never hidden in spreads.
- **No Public Monetization / Listings**: Standalone build; no ads, store listings, or public hosting configured.
