import {
  GAT_RP_IMPORTED_JOBS,
  GAT_RP_IMPORTED_OPS,
  GAT_RP_IMPORTED_VEHICLES,
  GAT_RP_IMPORTED_WEAPONS,
} from './gatRpMuseImport';
import { marketCarSpec, settleEquipped } from './marketItems';
import { BETA_FREE_ON_FOOT_WEAPONS } from './onFootWeapons';
import {
  AftermarketPartId,
  AftermarketPartSpec,
  CalgaryMapInfo,
  JobSpec,
  MapId,
  OpSpec,
  PaintSwatch,
  SaveData,
  UpgradeKey,
  UpgradeSpec,
  VehicleId,
  VehicleSpec,
  WeaponId,
  WeaponSpec,
} from './types';

export const PAINT_SWATCHES: PaintSwatch[] = [
  { id: 'pine', name: 'Alpine Pine', hex: '#2e5945' },
  { id: 'chinook', name: 'Chinook Crimson', hex: '#b63b32' },
  { id: 'ochre', name: 'Foothills Ochre', hex: '#d48731' },
  { id: 'glacier', name: 'Bow Glacier', hex: '#3d6f8e' },
  { id: 'obsidian', name: 'Obsidian Slate', hex: '#28313b' },
  { id: 'ivory', name: 'Kananaskis Snow', hex: '#ddd8ce' },
];

export const VEHICLES: VehicleSpec[] = [
  {
    id: 'chinook_pickup',
    name: 'Chinook 4x4 Timber',
    classLabel: 'Mountain Utility',
    description:
      'Cozy timber-railed mountain pickup built for gravel switchbacks, firewood hauls, and predictable tail-out drifts.',
    price: 0,
    repRequired: 0,
    topSpeed: 31,
    accel: 25,
    handling: 2.65,
    driftControl: 1.0,
    maxHp: 120,
    armorScale: 1.0,
    defaultColor: '#2e5945',
    accentColor: '#d9c8a9',
  },
  {
    id: 'banff_rally',
    name: 'Banff GT Rally',
    classLabel: 'Drift Coupe',
    description:
      'Short-wheelbase widebody rally hatch tuned for razor-sharp Scandinavian flicks and sustained drift chains.',
    price: 1200,
    repRequired: 0,
    topSpeed: 36,
    accel: 32,
    handling: 3.15,
    driftControl: 1.35,
    maxHp: 105,
    armorScale: 0.92,
    defaultColor: '#b63b32',
    accentColor: '#e8dfd1',
  },
  {
    id: 'bow_interceptor',
    name: 'Bow River Interceptor',
    classLabel: 'Pursuit GT',
    description:
      'Low-slung downtown patrol interceptor with blistering straight-line boost and gyro-stabilized roof mount.',
    price: 2800,
    repRequired: 150,
    topSpeed: 42,
    accel: 36,
    handling: 2.95,
    driftControl: 1.2,
    maxHp: 145,
    armorScale: 1.15,
    defaultColor: '#28313b',
    accentColor: '#4fa3d1',
  },
  {
    id: 'stampede_rig',
    name: 'Stampede 6x6 Rig',
    classLabel: 'Heavy Hauler',
    description:
      'Armored twin-stack utility rig with a steel bullbar that shrugs off collisions and crushes barricades.',
    price: 4600,
    repRequired: 350,
    topSpeed: 33,
    accel: 24,
    handling: 2.35,
    driftControl: 0.95,
    maxHp: 230,
    armorScale: 1.5,
    defaultColor: '#d48731',
    accentColor: '#3a3d42',
  },
  {
    id: 'kananaskis_snowcat',
    name: 'Kananaskis Apex Rover',
    classLabel: 'Alpine Tactical',
    description:
      'All-terrain expedition armored rover engineered for summit boss Ops, combining relentless traction and heavy plating.',
    price: 7500,
    repRequired: 600,
    topSpeed: 38,
    accel: 34,
    handling: 2.85,
    driftControl: 1.25,
    maxHp: 280,
    armorScale: 1.75,
    defaultColor: '#ddd8ce',
    accentColor: '#d9532f',
  },
  ...GAT_RP_IMPORTED_VEHICLES,
];

export const WEAPONS: WeaponSpec[] = [
  {
    id: 'autocannon',
    name: 'Twin Alpine Autocannon',
    typeLabel: 'Kinetic Rapid',
    description: 'Twin-barrel roof turret firing rapid amber tracer slugs. Balanced against convoys and drones.',
    price: 0,
    repRequired: 0,
    damage: 18,
    fireInterval: 0.16,
    projectileSpeed: 92,
    range: 75,
    splashRadius: 0,
    slowDuration: 0,
    color: '#f5b041',
  },
  {
    id: 'rail_slug',
    name: 'Frostbite Rail-Slug',
    typeLabel: 'High-Velocity Lance',
    description: 'Superheated glacial lance delivering high single-target armor penetration and heavy recoil impact.',
    price: 1600,
    repRequired: 80,
    damage: 62,
    fireInterval: 0.58,
    projectileSpeed: 155,
    range: 95,
    splashRadius: 0,
    slowDuration: 0,
    color: '#5ec8f2',
  },
  {
    id: 'mortar_rockets',
    name: 'Chinook Mortar Pod',
    typeLabel: 'Explosive Salvo',
    description: 'Launches twin explosive rockets that detonate in a wide concussive blast against clusters and towers.',
    price: 3200,
    repRequired: 220,
    damage: 78,
    fireInterval: 0.72,
    projectileSpeed: 64,
    range: 82,
    splashRadius: 11,
    slowDuration: 0,
    color: '#ef6c3e',
  },
  {
    id: 'emp_arc',
    name: 'EMP Arc Disruptor',
    typeLabel: 'Cryo-Arc Pulse',
    description: 'Discharges a high-voltage pulse that arcs across targets, shredding shields and slowing enemy vehicles.',
    price: 4800,
    repRequired: 420,
    damage: 46,
    fireInterval: 0.36,
    projectileSpeed: 108,
    range: 78,
    splashRadius: 9,
    slowDuration: 3.2,
    color: '#7ee6d2',
  },
  ...GAT_RP_IMPORTED_WEAPONS,
];

export const UPGRADES: UpgradeSpec[] = [
  {
    key: 'engine',
    name: 'Turbocharger Tune',
    description: 'Raises top speed and throttle response across tarmac, expressways, and alpine trails.',
    maxLevel: 5,
    baseCost: 450,
    costStep: 500,
    bonusPerLevelLabel: '+8% Speed & Accel',
  },
  {
    key: 'tires',
    name: 'Studded Drift Compound',
    description: 'Extends drift angle control and boosts cash payout from drift combo multipliers.',
    maxLevel: 5,
    baseCost: 400,
    costStep: 450,
    bonusPerLevelLabel: '+15% Drift Cash & Control',
  },
  {
    key: 'nitro',
    name: 'Chinook Nitro Core',
    description: 'Expands boost duration and speeds up nitro recharge while drifting.',
    maxLevel: 5,
    baseCost: 420,
    costStep: 460,
    bonusPerLevelLabel: '+18% Nitro Recharge',
  },
  {
    key: 'armor',
    name: 'Reinforced Rollcage',
    description: 'Adds maximum chassis integrity and lowers crash & hostile fire damage.',
    maxLevel: 5,
    baseCost: 500,
    costStep: 550,
    bonusPerLevelLabel: '+28 Max HP',
  },
  {
    key: 'weapon',
    name: 'Cryo Barrel Cooling',
    description: 'Boosts roof-mounted weapon fire rate and slug damage output.',
    maxLevel: 5,
    baseCost: 550,
    costStep: 620,
    bonusPerLevelLabel: '+14% Weapon DPS',
  },
];

/** Bolt-on parts. Each one fitted to a vehicle adds one tier to its stat on that vehicle only. */
export const AFTERMARKET_PARTS: AftermarketPartSpec[] = [
  {
    id: 'sport_intake',
    name: 'Sport Air Intake',
    description: 'Cold-air intake and tuned runners that free up the top end on tarmac and expressway.',
    category: 'drivetrain',
    stat: 'engine',
    price: 600,
    bonusLabel: '+1 Engine tier',
  },
  {
    id: 'nitro_injector',
    name: 'Nitro Injector Kit',
    description: 'Second nitro line and a larger tank for longer boosts between drift chains.',
    category: 'drivetrain',
    stat: 'nitro',
    price: 700,
    bonusLabel: '+1 Nitro tier',
  },
  {
    id: 'competition_tires',
    name: 'Competition Tyre Set',
    description: 'Sticky compound tyres that hold a drift angle longer and grip harder through corners.',
    category: 'chassis',
    stat: 'tires',
    price: 550,
    bonusLabel: '+1 Tyre tier',
  },
  {
    id: 'rollcage_plate',
    name: 'Armoured Rollcage Plate',
    description: 'Bolt-on steel plate across the rollcage that absorbs hits before the chassis takes them.',
    category: 'chassis',
    stat: 'armor',
    price: 750,
    bonusLabel: '+1 Armour tier',
  },
  {
    id: 'turret_brace',
    name: 'Turret Recoil Brace',
    description: 'Reinforced mount that steadies the roof turret, so every shot counts for more.',
    category: 'weapon',
    stat: 'weapon',
    price: 800,
    bonusLabel: '+1 Weapon tier (damage and fire rate)',
  },
  {
    id: 'turret_coolant',
    name: 'Turret Coolant Loop',
    description: 'Liquid cooling loop for the turret barrels that keeps the fire rate up under sustained fire.',
    category: 'weapon',
    stat: 'weapon',
    price: 650,
    bonusLabel: '+1 Weapon tier (damage and fire rate)',
  },
];

/** Extra tiers a part-stacked stat may reach beyond its shop maximum. */
export const AFTERMARKET_TIER_CAP_OVER_MAX = 2;

export function getAftermarketPartSpec(id: AftermarketPartId): AftermarketPartSpec {
  return AFTERMARKET_PARTS.find((p) => p.id === id) ?? AFTERMARKET_PARTS[0];
}

/** The shop levels for a vehicle with its fitted parts added on top, capped so parts cannot run away. */
export function effectiveUpgradeLevels(save: SaveData, vehicleId: VehicleId): Record<UpgradeKey, number> {
  const levels: Record<UpgradeKey, number> = { ...save.upgrades };
  const fitted = save.aftermarketParts[vehicleId] ?? [];
  for (const partId of fitted) {
    const part = AFTERMARKET_PARTS.find((p) => p.id === partId);
    if (!part) continue;
    levels[part.stat] += 1;
  }
  for (const spec of UPGRADES) {
    const cap = spec.maxLevel + AFTERMARKET_TIER_CAP_OVER_MAX;
    levels[spec.key] = Math.min(levels[spec.key], cap);
  }
  return levels;
}

export const CALGARY_MAPS: CalgaryMapInfo[] = [
  {
    id: 'bow_valley',
    name: 'Bow Valley Foothills',
    region: 'Calgary West · Cozy Mountain Town',
    elevation: '1,185 m',
    description:
      'A cozy snow-dusted timber town nestled along the glacial Bow River with glowing cedar lodges, a crimson Peace Bridge crossing, and sweeping foothill drift roads.',
    highlights: ['Timber Lodge Village', 'Peace Bridge Crossing', 'Alpine Garage & Sawmill'],
    worldRadius: 155,
    skyColor: 0xd8e4ee,
    fogColor: 0xd4e0eb,
    fogDensity: 0.0029,
    sunColor: 0xffdfa8,
    hemiSky: 0x9ec5eb,
    hemiGround: 0x4c584e,
    spawnPos: [0, 26],
    garagePos: [-32, 22],
  },
  {
    id: 'downtown_calgary',
    name: 'Downtown Calgary',
    region: '403 / YYC · Real Streets',
    elevation: '1,048 m',
    description:
      'The real downtown at true size, from the Bow River to 17 Avenue: every street and alley, 4,600 buildings, food trucks, back-lot dealers, cab stands, a lumber mill and street races. Map data © OpenStreetMap contributors.',
    highlights: ['Calgary Tower & Stephen Avenue', 'Peace Bridge & Prince\'s Island', 'Beltline & 17 Avenue', 'Saddledome & East Village'],
    worldRadius: 1943,
    skyColor: 0xcad9e8,
    fogColor: 0xc8d7e6,
    fogDensity: 0.00026,
    sunColor: 0xffd194,
    hemiSky: 0x91bce6,
    hemiGround: 0x4a5057,
    // The builder puts both at the garage's kerb
    spawnPos: [-165, 189],
    garagePos: [-165, 189],
  },
  {
    id: 'frayser_memphis',
    name: 'Frayser, Memphis',
    region: '901 / TN · Real Streets',
    elevation: '90 m',
    description:
      'North Memphis at true size: Frayser Boulevard, Ridgecrest Street and 109 km of real roads past 5,100 homes and shops, with barbecue wagons, cab stands, a hardwood mill and night racers. Businesses that hire you are made up. Map data © OpenStreetMap contributors.',
    highlights: ['Frayser Boulevard strip', 'Ridgecrest Street', 'Bluff Lantern Court', 'Frayser Park'],
    worldRadius: 2456,
    skyColor: 0xd5dccf,
    fogColor: 0xcfd6c6,
    fogDensity: 0.0003,
    sunColor: 0xffd194,
    hemiSky: 0x9fc0d8,
    hemiGround: 0x55603f,
    // The builder puts both at the garage's kerb
    spawnPos: [1973, 362],
    garagePos: [1973, 362],
  },
  {
    id: 'kananaskis_pass',
    name: 'Kananaskis & Nose Hill Ridge',
    region: 'Calgary NW · High Alpine Pass',
    elevation: '1,420 m',
    description:
      'Rugged rocky hairpins, timber snow-sheds, a frozen alpine lake overlook, and high-altitude radar stations overlooking the Calgary prairie basin.',
    highlights: ['Nose Hill Radar Ridge', 'Glacial Tarn Loop', 'Timber Snow-Shed Switchbacks'],
    worldRadius: 165,
    skyColor: 0xdbe8f2,
    fogColor: 0xd7e4ef,
    fogDensity: 0.0032,
    sunColor: 0xffe4b8,
    hemiSky: 0xaad1f2,
    hemiGround: 0x586268,
    spawnPos: [0, 32],
    garagePos: [-34, 28],
  },
  {
    id: 'chicago_312',
    name: '312',
    region: '312 / IL · Real Streets',
    elevation: '181 m',
    description:
      'Central Chicago at true size, from Willis Tower to Navy Pier: 100 km of real streets and alleys, 1,385 buildings, the river and its bridges, Lake Michigan, and a train on the L overhead. Businesses that hire you are made up. Map data © OpenStreetMap contributors.',
    highlights: ['Willis Tower & The Loop', 'The L & the river bridges', 'Cloud Gate & Grant Park', 'Navy Pier'],
    worldRadius: 1803,
    skyColor: 0xc9dceb,
    fogColor: 0xc7dbe9,
    fogDensity: 0.00026,
    sunColor: 0xffe1b0,
    hemiSky: 0x8fc4eb,
    hemiGround: 0x526157,
    // The builder puts both at the garage's kerb
    spawnPos: [-136, 685],
    garagePos: [-136, 685],
  },
  {
    id: 'atlanta_1017',
    name: '1017',
    region: '1017 Sector · Perimeter & Peachtree',
    elevation: '320 m',
    description:
      'Bold orange I-285 Perimeter and I-75/I-85/I-20 interchanges wrapping Downtown Peachtree St, the gold-domed State Capitol, Georgia Aquarium, Geepee woods, and Hartsfield-Jackson Airport.',
    highlights: ['I-285 Orange Perimeter', 'Peachtree St & Capitol', 'Hartsfield-Jackson Runways'],
    worldRadius: 175,
    skyColor: 0xdbe0d8,
    fogColor: 0xd7dfd5,
    fogDensity: 0.0024,
    sunColor: 0xffd598,
    hemiSky: 0xa3c9e0,
    hemiGround: 0x586b4d,
    spawnPos: [0, 28],
    garagePos: [-46, 26],
  },
  {
    id: 'island_312_1017',
    name: 'Island Corridor 312 ↔ 1017',
    region: 'Coastal Mega-Island · Port & Runways',
    elevation: '410 m',
    description:
      'Sunlit coastal island linking North Port 312 container docks around a massive central alpine mountain ring road down to the South 1017 skyline and dual coastal airport runways.',
    highlights: ['North Port 312 Docks', 'Central Mountain Ring', 'South 1017 Skyline & Airport'],
    worldRadius: 185,
    skyColor: 0xc7e0f0,
    fogColor: 0xc5deee,
    fogDensity: 0.0022,
    sunColor: 0xffe3b3,
    hemiSky: 0x8bc8f0,
    hemiGround: 0x5f6d4f,
    spawnPos: [0, 56],
    garagePos: [-44, 54],
  },
];

export const JOBS: JobSpec[] = [
  {
    id: 'job_timber_run',
    title: 'Cabin Firewood Supply',
    mapId: 'bow_valley',
    kind: 'delivery',
    description: 'Haul warm cedar firewood bundles to 4 cozy Bow Valley mountain lodges before dusk.',
    rewardCash: 650,
    rewardRep: 45,
    timeLimit: 75,
    targetCount: 4,
  },
  {
    id: 'job_valley_drift',
    title: 'Peace Bridge Drift Showcase',
    mapId: 'bow_valley',
    kind: 'drift_trial',
    description: 'Link smooth handbrake drifts through Bow Valley streets to hit 1,800 drift points.',
    rewardCash: 820,
    rewardRep: 60,
    timeLimit: 50,
    targetCount: 1800,
  },
  {
    id: 'job_stampede_courier',
    title: 'Calgary Tower Express',
    mapId: 'downtown_calgary',
    kind: 'courier',
    description: 'Run urgent dispatch satchels through 5 checkpoints across Downtown Calgary and the Saddledome.',
    rewardCash: 980,
    rewardRep: 75,
    timeLimit: 70,
    targetCount: 5,
  },
  {
    id: 'job_frayser_express',
    title: 'Frayser Boulevard Express',
    mapId: 'frayser_memphis',
    kind: 'courier',
    description: 'Run dispatch satchels through 5 checkpoints between Range Line Road and Watkins Street.',
    rewardCash: 1050,
    rewardRep: 80,
    timeLimit: 75,
    targetCount: 5,
  },
  {
    id: 'job_pass_clear',
    title: 'Kananaskis Avalanche Clear',
    mapId: 'kananaskis_pass',
    kind: 'barricade_clear',
    description: 'Blast or ram through 6 ice-rock barricades blocking the Nose Hill and Kananaskis Pass roads.',
    rewardCash: 1150,
    rewardRep: 90,
    timeLimit: 80,
    targetCount: 6,
  },
  {
    id: 'job_chicago_pier_run',
    title: '312 Navy Pier Express',
    mapId: 'chicago_312',
    kind: 'courier',
    description: 'Sprint courier crates through 5 checkpoints across The Loop, the river bridges and the lakefront.',
    rewardCash: 1320,
    rewardRep: 105,
    timeLimit: 78,
    targetCount: 5,
  },
  {
    id: 'job_atlanta_perimeter_drift',
    title: '1017 Perimeter Drift Kings',
    mapId: 'atlanta_1017',
    kind: 'drift_trial',
    description: 'Slide the orange I-285 Perimeter and Peachtree intersections for 3,200 drift points.',
    rewardCash: 1580,
    rewardRep: 120,
    timeLimit: 60,
    targetCount: 3200,
  },
  {
    id: 'job_island_cargo',
    title: '312↔1017 Port-to-Runway Haul',
    mapId: 'island_312_1017',
    kind: 'delivery',
    description: 'Move high-value marketplace containers between Port 312 cranes and the 1017 coastal runway.',
    rewardCash: 1850,
    rewardRep: 145,
    timeLimit: 90,
    targetCount: 5,
  },
  ...GAT_RP_IMPORTED_JOBS,
];

export const OPS: OpSpec[] = [
  {
    id: 'op_foothills_convoy',
    title: 'Foothills Rogue Convoy',
    mapId: 'bow_valley',
    kind: 'convoy',
    difficulty: 'Standard',
    description: 'Intercept and disable 3 armored rogue trucks smuggling parts along the Bow Valley river road.',
    rewardCash: 1100,
    rewardRep: 100,
    repRequired: 0,
    enemyCount: 3,
  },
  {
    id: 'op_signal_jammers',
    title: 'Signal Jammer Sweep',
    mapId: 'bow_valley',
    kind: 'jammers',
    difficulty: 'Elevated',
    description: 'Destroy 4 crimson relay jammer towers guarded by patrol drones across the foothills.',
    rewardCash: 1550,
    rewardRep: 140,
    repRequired: 60,
    enemyCount: 4,
  },
  {
    id: 'op_stampede_siege',
    title: 'Downtown Interceptor Siege',
    mapId: 'downtown_calgary',
    kind: 'siege',
    difficulty: 'High Risk',
    description: 'Neutralize 6 hostile pursuit interceptors and drones swarming the Calgary Tower district.',
    rewardCash: 2300,
    rewardRep: 200,
    repRequired: 150,
    enemyCount: 6,
  },
  {
    id: 'op_frayser_convoy',
    title: 'Boulevard Freight Recovery',
    mapId: 'frayser_memphis',
    kind: 'convoy',
    difficulty: 'Elevated',
    description: 'Stop 4 armored rigs hauling stolen freight around the Frayser loop.',
    rewardCash: 1900,
    rewardRep: 165,
    repRequired: 80,
    enemyCount: 4,
  },
  {
    id: 'op_chicago_loop_lockdown',
    title: '312 Loop Syndicate Raid',
    mapId: 'chicago_312',
    kind: 'convoy',
    difficulty: 'High Risk',
    description: 'Ambush 5 heavily armed syndicate rigs patrolling The Loop and the 312 river bridges.',
    rewardCash: 2650,
    rewardRep: 225,
    repRequired: 120,
    enemyCount: 5,
  },
  {
    id: 'op_atlanta_tarmac_defense',
    title: '1017 Hartsfield Tarmac Strike',
    mapId: 'atlanta_1017',
    kind: 'jammers',
    difficulty: 'High Risk',
    description: 'Take out 5 rogue radar jammers and escort drones disrupting the 1017 airport runways.',
    rewardCash: 2950,
    rewardRep: 250,
    repRequired: 180,
    enemyCount: 5,
  },
  {
    id: 'op_avalanche_boss',
    title: 'Apex Op: Avalanche Dreadnought',
    mapId: 'kananaskis_pass',
    kind: 'boss',
    difficulty: 'Apex',
    description: 'Engage the heavy armored Avalanche Dreadnought and its escort drones on Kananaskis Pass.',
    rewardCash: 3800,
    rewardRep: 320,
    repRequired: 240,
    enemyCount: 1,
  },
  {
    id: 'op_island_titan_boss',
    title: 'Apex Op: 312↔1017 Island Titan',
    mapId: 'island_312_1017',
    kind: 'boss',
    difficulty: 'Apex',
    description: 'Hunt down the armored Port-to-Runway Dreadnought dominating the Island Mountain Ring.',
    rewardCash: 4600,
    rewardRep: 400,
    repRequired: 300,
    enemyCount: 1,
  },
  ...GAT_RP_IMPORTED_OPS,
];

export const DEFAULT_SAVE: SaveData = {
  cash: 850,
  rep: 0,
  bestDriftCombo: 0,
  totalDriftEarned: 0,
  jobsCompleted: 0,
  opsCompleted: 0,
  ownedVehicles: ['chinook_pickup'],
  equippedVehicle: 'chinook_pickup',
  vehiclePaint: {
    chinook_pickup: '#2e5945',
    banff_rally: '#b63b32',
    bow_interceptor: '#28313b',
    stampede_rig: '#d48731',
    kananaskis_snowcat: '#ddd8ce',
    zipzapGT: '#3d6f8e',
    tummyTruck: '#d48731',
    nightRunner: '#28313b',
    grt777: '#b63b32',
  },
  ownedWeapons: ['autocannon'],
  equippedWeapon: 'autocannon',
  ownedOnFootWeapons: ['baretta9', 'glizzy19', 'black_draco_762', 'stampede_3030'],
  equippedOnFootWeapon: 'glizzy19',
  hasTeflonArmour: false,
  upgrades: {
    engine: 1,
    tires: 1,
    nitro: 1,
    armor: 1,
    weapon: 1,
  },
  aftermarketParts: {},
  currentMap: 'downtown_calgary',
  marketInventory: {},
  marketWallet: null,
  marketItems: {},
  luaScriptOverride: null,
  customContentLuaOverride: null,
};

const STORAGE_KEY = 'chinook_drift_calgary_save_v2';

export function loadSaveData(): SaveData {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_SAVE);
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    const existingOnFoot = Array.isArray(parsed.ownedOnFootWeapons)
      ? parsed.ownedOnFootWeapons
      : DEFAULT_SAVE.ownedOnFootWeapons;
    const mergedOnFoot = Array.from(new Set([...existingOnFoot, ...BETA_FREE_ON_FOOT_WEAPONS]));
    return settleEquipped({
      ...structuredClone(DEFAULT_SAVE),
      ...parsed,
      ownedOnFootWeapons: mergedOnFoot,
      vehiclePaint: {
        ...DEFAULT_SAVE.vehiclePaint,
        ...(parsed.vehiclePaint ?? {}),
      },
      upgrades: {
        ...DEFAULT_SAVE.upgrades,
        ...(parsed.upgrades ?? {}),
      },
      aftermarketParts: {
        ...(parsed.aftermarketParts ?? {}),
      },
      marketInventory: {
        ...(parsed.marketInventory ?? {}),
      },
    });
  } catch {
    return structuredClone(DEFAULT_SAVE);
  }
}

export function persistSaveData(data: SaveData): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearSaveData(): SaveData {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore
  }
  return structuredClone(DEFAULT_SAVE);
}

export function getVehicleSpec(id: VehicleId): VehicleSpec {
  return VEHICLES.find((v) => v.id === id) ?? marketCarSpec(id) ?? VEHICLES[0];
}

export function getWeaponSpec(id: WeaponId): WeaponSpec {
  return WEAPONS.find((w) => w.id === id) ?? WEAPONS[0];
}

export function getMapInfo(id: MapId): CalgaryMapInfo {
  return CALGARY_MAPS.find((m) => m.id === id) ?? CALGARY_MAPS[0];
}

export function getUpgradeCost(spec: UpgradeSpec, currentLevel: number): number {
  return spec.baseCost + (currentLevel - 1) * spec.costStep;
}
