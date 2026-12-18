import { JobSpec, LuaMarketItem, OpSpec, VehicleSpec, WeaponSpec } from './types';

/**
 * Verbatim Lua registry source imported from:
 * https://github.com/Tgood91/gat-rp-muse/blob/main/resources/custom/custom_content.lua
 *
 * Includes the 5 Gatekeeper registries (CustomVendors, CustomVehicles,
 * CustomArmour, CustomAmmo, CustomFirearms) plus the Calgary GTA ammo/firearm packs.
 */
export const GAT_RP_MUSE_CUSTOM_CONTENT_LUA = `-- ============================================================
-- custom_content.lua — Imported from Tgood91/gat-rp-muse
-- Five Gatekeeper registries:
--   CustomVendors | CustomVehicles | CustomArmour | CustomAmmo | CustomFirearms
-- Edit or append addVendor/addVehicle/addArmour/addAmmo/addFirearm calls
-- and hit "Run Gatekeeper Lua" to register content live in-game!
-- ============================================================

BaseAmmoTypes = { ammo = true, pistolAmmo = true, ammo_9mm = true, ammo_223 = true, ammo_762 = true, ammo_12g = true }

-- Custom vendors (resources/custom/custom_content.lua)
addVendor("glizzysDepot", {
    label = "Glizzys Depot", type = "fuel + snacks",
    place = "glizzysGas", sells = { "fuelcan", "glizzyDog", "water" },
})
addVendor("tummyExpress", {
    label = "Tanaz-tummy Express", type = "food",
    place = "tummy2", sells = { "sandwich", "coffee", "halfhalf" },
})
addVendor("tanazAmmo", {
    label = "Tanaz Ammo", type = "all ammo",
    place = "gunStore", sells = { "ammo" },
})
addVendor("firearm_dealer_blackmarket", {
    label = "312/1017 Blackmarket Armoury", type = "blackmarket",
    place = "backroads", sells = { "blackdraco", "mini223", "ceramicCarrier" },
})

-- Custom vehicles (resources/custom/custom_content.lua + calgary-gta)
addVehicle("zipzapGT", {
    label = "ZipZap GT", class = "electric sports",
    price = 3200, topSpeed = 195, tank = 50, health = 140,
    special = "The ZipZap's big sibling: silent and faster",
})
addVehicle("tummyTruck", {
    label = "Tanaz Tummy Truck", class = "food truck",
    price = 1600, topSpeed = 125, tank = 90, health = 185,
    special = "Food runs pay +25% bonus cash",
})
addVehicle("nightRunner", {
    label = "Night Runner", class = "muscle",
    price = 1800, topSpeed = 165, tank = 70, health = 150,
    special = "Blacked out: built to not be seen",
})
addVehicle("grt777", {
    label = "GRT-777", class = "sports",
    price = 5200, topSpeed = 205, tank = 65, health = 165,
    special = "Calgary-GTA street legend tuned for wide-angle drift",
})

-- Custom armour
addArmour("kevlarVest", {
    label = "Ballistic Vest", price = 350,
    protection = 50, durability = 100, weight = 6,
})
addArmour("ceramicCarrier", {
    label = "Ceramic Plate Carrier", price = 650,
    protection = 80, durability = 140, weight = 11,
})

-- Custom ammo (registered BEFORE firearms so cross-links validate)
addAmmo("rounds556", {
    label = "5.56 Rounds", caliber = "5.56", pricePerRound = 3,
})
addAmmo("shells12", {
    label = "12 Gauge Shells", caliber = "12 gauge", pricePerRound = 5,
})
addAmmo("ammo_762", {
    label = "7.62x39 Draco Box (30rds)", caliber = "7.62x39", pricePerRound = 9,
})

-- Custom firearms (validated against BaseAmmoTypes & CustomAmmo)
addFirearm("bushidoCarbine", {
    label = "Bushido Carbine", price = 900,
    ammoType = "rounds556", damage = 34, fireMode = "burst",
})
addFirearm("harborShotgun", {
    label = "Harbor Shotgun", price = 700,
    ammoType = "shells12", damage = 70, fireMode = "pump",
})
addFirearm("blackdraco", {
    label = "Mythical Black Draco", price = 3600,
    ammoType = "ammo_762", damage = 54, fireMode = "auto",
})
addFirearm("mini223", {
    label = "GeePee 223", price = 4400,
    ammoType = "ammo_223", damage = 66, fireMode = "auto",
})

-- Gatekeeper validation tests (from custom_content.lua)
addVendor("glizzysDepot", {
    label = "Glizzys Depot 2", type = "fuel + snacks",
    place = "g2g5", sells = { "fuel" },
}) -- refused: key already used
addFirearm("laserGun", {
    label = "Laser Gun", price = 9999, damage = 99,
}) -- refused: missing ammoType
addFirearm("railGun", {
    label = "Rail Gun", price = 5000, ammoType = "plasmaCell",
    damage = 120, fireMode = "single",
}) -- refused: plasmaCell is not a real ammo type
`;

export interface GatekeeperVendor {
  key: string;
  label: string;
  type: string;
  place: string;
  sells: string[];
}

export interface GatekeeperVehicle {
  key: string;
  label: string;
  classLabel: string;
  price: number;
  topSpeed: number;
  health: number;
  special: string;
}

export interface GatekeeperArmour {
  key: string;
  label: string;
  price: number;
  protection: number;
  durability: number;
  weight: number;
}

export interface GatekeeperAmmo {
  key: string;
  label: string;
  caliber: string;
  pricePerRound: number;
}

export interface GatekeeperFirearm {
  key: string;
  label: string;
  price: number;
  ammoType: string;
  damage: number;
  fireMode: string;
}

export interface GatekeeperExecutionResult {
  vendors: GatekeeperVendor[];
  vehicles: GatekeeperVehicle[];
  armour: GatekeeperArmour[];
  ammo: GatekeeperAmmo[];
  firearms: GatekeeperFirearm[];
  logs: Array<{ ok: boolean; text: string }>;
}

function stripComments(src: string): string {
  return src
    .split('\n')
    .map((line) => {
      let inStr = false;
      let q = '';
      for (let i = 0; i < line.length - 1; i++) {
        const ch = line[i];
        if ((ch === '"' || ch === "'") && line[i - 1] !== '\\') {
          if (!inStr) {
            inStr = true;
            q = ch;
          } else if (ch === q) {
            inStr = false;
          }
        }
        if (!inStr && ch === '-' && line[i + 1] === '-') {
          return line.slice(0, i);
        }
      }
      return line;
    })
    .join('\n');
}

function readStr(body: string, field: string): string | null {
  const re = new RegExp(`\\b${field}\\s*=\\s*["']([^"']*)["']`);
  const m = body.match(re);
  return m ? m[1] : null;
}

function readNum(body: string, field: string): number | null {
  const re = new RegExp(`\\b${field}\\s*=\\s*(-?\\d+(?:\\.\\d+)?)`);
  const m = body.match(re);
  return m ? Number(m[1]) : null;
}

function readStrList(body: string, field: string): string[] | null {
  const re = new RegExp(`\\b${field}\\s*=\\s*\\{([^}]*)\\}`);
  const m = body.match(re);
  if (!m) return null;
  const items: string[] = [];
  const itemRe = /["']([^"']+)["']/g;
  let im: RegExpExecArray | null;
  while ((im = itemRe.exec(m[1])) !== null) {
    items.push(im[1]);
  }
  return items;
}

/**
 * Executes Tgood91/gat-rp-muse's `custom_content.lua` Gatekeeper calls
 * (addVendor, addVehicle, addArmour, addAmmo, addFirearm) with exact Lua
 * parity for required fields, duplicate keys, and ammoType cross-links.
 */
export function executeCustomContentLua(luaSource: string): GatekeeperExecutionResult {
  const clean = stripComments(luaSource);
  const baseAmmo = new Set<string>(['ammo', 'pistolAmmo', 'ammo_9mm', 'ammo_223', 'ammo_762', 'ammo_12g']);

  const baseMatch = clean.match(/BaseAmmoTypes\s*=\s*\{([^}]*)\}/);
  if (baseMatch) {
    const keyRe = /([a-zA-Z0-9_]+)\s*=\s*true/g;
    let km: RegExpExecArray | null;
    while ((km = keyRe.exec(baseMatch[1])) !== null) {
      baseAmmo.add(km[1]);
    }
  }

  const vendorKeys = new Set<string>();
  const vehicleKeys = new Set<string>();
  const armourKeys = new Set<string>();
  const ammoKeys = new Set<string>();
  const firearmKeys = new Set<string>();

  const vendors: GatekeeperVendor[] = [];
  const vehicles: GatekeeperVehicle[] = [];
  const armour: GatekeeperArmour[] = [];
  const ammo: GatekeeperAmmo[] = [];
  const firearms: GatekeeperFirearm[] = [];
  const logs: Array<{ ok: boolean; text: string }> = [];

  // Match every gatekeeper function call in source order
  const callRe = /\b(addVendor|addVehicle|addArmour|addAmmo|addFirearm)\s*\(\s*["']([^"']+)["']\s*,\s*\{/g;
  let match: RegExpExecArray | null;

  while ((match = callRe.exec(clean)) !== null) {
    const fn = match[1];
    const key = match[2];
    // Find matching closing brace for the data table
    const openIdx = clean.indexOf('{', match.index);
    let depth = 0;
    let endIdx = -1;
    for (let i = openIdx; i < clean.length; i++) {
      if (clean[i] === '{') depth++;
      else if (clean[i] === '}') {
        depth--;
        if (depth === 0) {
          endIdx = i;
          break;
        }
      }
    }
    if (endIdx === -1) continue;
    const body = clean.slice(openIdx + 1, endIdx);
    const label = readStr(body, 'label');

    if (fn === 'addVendor') {
      const sells = readStrList(body, 'sells');
      if (!label) {
        logs.push({ ok: false, text: `Custom vendor ${key} needs a label.` });
      } else if (!sells) {
        logs.push({ ok: false, text: `Custom vendor ${key} is missing: sells` });
      } else if (vendorKeys.has(key)) {
        logs.push({ ok: false, text: `Custom vendor key already used: ${key}` });
      } else {
        vendorKeys.add(key);
        vendors.push({
          key,
          label,
          type: readStr(body, 'type') ?? 'general',
          place: readStr(body, 'place') ?? 'calgary',
          sells,
        });
        logs.push({ ok: true, text: `Added vendor: ${label} [${key}]` });
      }
    } else if (fn === 'addVehicle') {
      const price = readNum(body, 'price');
      if (!label) {
        logs.push({ ok: false, text: `Custom vehicle ${key} needs a label.` });
      } else if (price === null) {
        logs.push({ ok: false, text: `Custom vehicle ${key} is missing: price` });
      } else if (vehicleKeys.has(key)) {
        logs.push({ ok: false, text: `Custom vehicle key already used: ${key}` });
      } else {
        vehicleKeys.add(key);
        vehicles.push({
          key,
          label,
          classLabel: readStr(body, 'class') ?? 'custom',
          price,
          topSpeed: readNum(body, 'topSpeed') ?? 140,
          health: readNum(body, 'health') ?? 120,
          special: readStr(body, 'special') ?? 'Imported via gat-rp-muse Lua Gatekeeper',
        });
        logs.push({ ok: true, text: `Added vehicle: ${label} [${key}]` });
      }
    } else if (fn === 'addArmour') {
      const protection = readNum(body, 'protection');
      if (!label) {
        logs.push({ ok: false, text: `Custom armour ${key} needs a label.` });
      } else if (protection === null) {
        logs.push({ ok: false, text: `Custom armour ${key} is missing: protection` });
      } else if (armourKeys.has(key)) {
        logs.push({ ok: false, text: `Custom armour key already used: ${key}` });
      } else {
        armourKeys.add(key);
        armour.push({
          key,
          label,
          price: readNum(body, 'price') ?? 400,
          protection,
          durability: readNum(body, 'durability') ?? 100,
          weight: readNum(body, 'weight') ?? 5,
        });
        logs.push({ ok: true, text: `Added armour: ${label} [${key}]` });
      }
    } else if (fn === 'addAmmo') {
      const pricePerRound = readNum(body, 'pricePerRound');
      if (!label) {
        logs.push({ ok: false, text: `Custom ammo ${key} needs a label.` });
      } else if (pricePerRound === null) {
        logs.push({ ok: false, text: `Custom ammo ${key} is missing: pricePerRound` });
      } else if (ammoKeys.has(key)) {
        logs.push({ ok: false, text: `Custom ammo key already used: ${key}` });
      } else {
        ammoKeys.add(key);
        ammo.push({
          key,
          label,
          caliber: readStr(body, 'caliber') ?? 'standard',
          pricePerRound,
        });
        logs.push({ ok: true, text: `Added ammo: ${label} [${key}]` });
      }
    } else if (fn === 'addFirearm') {
      const ammoType = readStr(body, 'ammoType');
      const damage = readNum(body, 'damage');
      if (!ammoType) {
        logs.push({ ok: false, text: `Custom firearm ${key} is missing: ammoType` });
      } else if (!ammoKeys.has(ammoType) && !baseAmmo.has(ammoType)) {
        logs.push({ ok: false, text: `Custom firearm ${key} wants unknown ammo: ${ammoType}` });
      } else if (!label) {
        logs.push({ ok: false, text: `Custom firearm ${key} needs a label.` });
      } else if (damage === null) {
        logs.push({ ok: false, text: `Custom firearm ${key} is missing: damage` });
      } else if (firearmKeys.has(key)) {
        logs.push({ ok: false, text: `Custom firearm key already used: ${key}` });
      } else {
        firearmKeys.add(key);
        firearms.push({
          key,
          label,
          price: readNum(body, 'price') ?? 800,
          ammoType,
          damage,
          fireMode: readStr(body, 'fireMode') ?? 'auto',
        });
        logs.push({ ok: true, text: `Added firearm: ${label} [${key}]` });
      }
    }
  }

  logs.push({
    ok: true,
    text: `Summary: ${vendors.length} vendors, ${vehicles.length} vehicles, ${armour.length} armour, ${ammo.length} ammo, ${firearms.length} firearms`,
  });

  return { vendors, vehicles, armour, ammo, firearms, logs };
}

/**
 * Playable 3D Vehicles imported from Tgood91/gat-rp-muse
 * (resources/custom/custom_content.lua + calgary-gta/data/vehicles-weapons.lua)
 */
export const GAT_RP_IMPORTED_VEHICLES: VehicleSpec[] = [
  {
    id: 'zipzapGT',
    name: 'ZipZap GT',
    classLabel: 'Electric Sports · gat-rp-muse',
    description:
      "The ZipZap's big sibling from custom_content.lua: whisper-quiet instant torque and blazing corner exit.",
    price: 3200,
    repRequired: 60,
    topSpeed: 44,
    accel: 40,
    handling: 3.25,
    driftControl: 1.38,
    maxHp: 140,
    armorScale: 1.05,
    defaultColor: '#3d6f8e',
    accentColor: '#eef4f8',
  },
  {
    id: 'tummyTruck',
    name: 'Tanaz Tummy Truck',
    classLabel: 'Food Truck · gat-rp-muse',
    description:
      'Imported Tanaz-tummy Express mobile kitchen rig from custom_content.lua. Sturdy chassis built for delivery runs.',
    price: 1600,
    repRequired: 0,
    topSpeed: 32,
    accel: 26,
    handling: 2.5,
    driftControl: 1.05,
    maxHp: 195,
    armorScale: 1.35,
    defaultColor: '#d48731',
    accentColor: '#f6f0e4',
  },
  {
    id: 'nightRunner',
    name: 'Night Runner',
    classLabel: 'Stealth Muscle · gat-rp-muse',
    description:
      'Blacked out custom muscle coupe from custom_content.lua: built to slide unseen down The Backroads.',
    price: 1800,
    repRequired: 20,
    topSpeed: 39,
    accel: 34,
    handling: 3.0,
    driftControl: 1.3,
    maxHp: 155,
    armorScale: 1.15,
    defaultColor: '#28313b',
    accentColor: '#b63b32',
  },
  {
    id: 'grt777',
    name: 'GRT-777',
    classLabel: 'Calgary-GTA Sports',
    description:
      'Flagship street tuner imported from calgary-gta/data/vehicles-weapons.lua with relentless drift stability.',
    price: 5200,
    repRequired: 260,
    topSpeed: 46,
    accel: 42,
    handling: 3.3,
    driftControl: 1.45,
    maxHp: 170,
    armorScale: 1.22,
    defaultColor: '#b63b32',
    accentColor: '#1f252b',
  },
];

/**
 * Playable 3D Mounted Weapons imported from Tgood91/gat-rp-muse
 * (resources/custom/custom_content.lua + calgary-gta/packages/calgary-gta/src/registry.ts)
 */
export const GAT_RP_IMPORTED_WEAPONS: WeaponSpec[] = [
  {
    id: 'bushidoCarbine',
    name: 'Bushido Carbine (5.56)',
    typeLabel: 'Burst Rifle · gat-rp-muse',
    description:
      'Imported from custom_content.lua. Fires crisp 5.56 Rounds in tight high-velocity bursts.',
    price: 900,
    repRequired: 0,
    damage: 34,
    fireInterval: 0.22,
    projectileSpeed: 118,
    range: 84,
    splashRadius: 0,
    slowDuration: 0,
    color: '#ffd166',
  },
  {
    id: 'harborShotgun',
    name: 'Harbor Shotgun (12G)',
    typeLabel: 'Heavy Pump · gat-rp-muse',
    description:
      'Imported from custom_content.lua. Blasts 12 Gauge Shells with devastating close-range concussive punch.',
    price: 700,
    repRequired: 0,
    damage: 70,
    fireInterval: 0.56,
    projectileSpeed: 84,
    range: 56,
    splashRadius: 6,
    slowDuration: 0,
    color: '#ff924c',
  },
  {
    id: 'blackdraco',
    name: 'Mythical Black Draco (7.62)',
    typeLabel: 'Compact Rifle · calgary-gta',
    description:
      'Short rifle wrapped in myth and matte black from calgary-gta registry. Shreds convoys with 7.62x39 rounds.',
    price: 3600,
    repRequired: 180,
    damage: 54,
    fireInterval: 0.19,
    projectileSpeed: 114,
    range: 82,
    splashRadius: 3,
    slowDuration: 0,
    color: '#e63946',
  },
  {
    id: 'mini223',
    name: 'GeePee 223',
    typeLabel: 'Tactical .223 · calgary-gta',
    description:
      'Compact precision rifle chambered in .223 from calgary-gta. High armor penetration across GeePee & 1017.',
    price: 4400,
    repRequired: 240,
    damage: 66,
    fireInterval: 0.24,
    projectileSpeed: 136,
    range: 92,
    splashRadius: 0,
    slowDuration: 0,
    color: '#a8dadc',
  },
];

/**
 * Authentic Jobs & Ops imported from calgary-gta/packages/calgary-gta/src/data.ts & zones.ts
 */
export const GAT_RP_IMPORTED_JOBS: JobSpec[] = [
  {
    id: 'job_calgary_cab',
    title: 'Calgary Metro Cab Co. Shift',
    mapId: 'downtown_calgary',
    kind: 'courier',
    description: 'Imported from calgary-gta/data.ts — ferry fares across Jasper Ave and Downtown Calgary checkpoints.',
    rewardCash: 920,
    rewardRep: 65,
    timeLimit: 72,
    targetCount: 5,
  },
  {
    id: 'job_hollow_creek_lumber',
    title: 'Hollow Creek & Copper Hills Logging',
    mapId: 'bow_valley',
    kind: 'delivery',
    description: 'Imported from MOUNT Lumber Dispatch — haul fresh timber loads across mountain lodges.',
    rewardCash: 1080,
    rewardRep: 80,
    timeLimit: 78,
    targetCount: 4,
  },
  {
    id: 'job_freight_corridor',
    title: 'Freight Way Interstate Hauling (1017 ↔ 312)',
    mapId: 'island_312_1017',
    kind: 'delivery',
    description: 'Imported from calgary-gta OPS_HUBS — run heavy interstate cargo from Port 312 to District 1017.',
    rewardCash: 2150,
    rewardRep: 165,
    timeLimit: 92,
    targetCount: 5,
  },
];

export const GAT_RP_IMPORTED_OPS: OpSpec[] = [
  {
    id: 'op_247_safe_job',
    title: '24/7 Safe Job (Street)',
    mapId: 'atlanta_1017',
    kind: 'siege',
    difficulty: 'Elevated',
    description: 'Imported from calgary-gta/zones.ts — break through responding street units along Peachtree & I-285.',
    rewardCash: 2200,
    rewardRep: 185,
    repRequired: 80,
    enemyCount: 5,
  },
  {
    id: 'op_mount_contraband',
    title: 'Mt. Fuugee & Copper Hills Contraband Drop',
    mapId: 'chicago_312',
    kind: 'jammers',
    difficulty: 'High Risk',
    description: 'Imported from calgary-gta/data.ts — clear rival signal relays around Mt. Fuugee & GeePee woods.',
    rewardCash: 3400,
    rewardRep: 270,
    repRequired: 160,
    enemyCount: 5,
  },
];

/**
 * Authentic items imported from calgary-gta/packages/game-data/src/items.ts
 * & resources/custom/custom_content.lua for the Vast Lua Marketplace
 */
export const GAT_RP_MARKET_ITEMS: LuaMarketItem[] = [
  {
    id: 'glizzy_dog',
    name: 'Glizzys Depot Combo',
    category: 'Cargo',
    rarity: 'Common',
    basePrice: 95,
    stock: 45,
    districtTag: 'Glizzys Depot',
    bonusType: 'repair_kit',
    bonusValue: 40,
    description: 'Fuel + snacks signature combo from Glizzys Depot (custom_content.lua).',
  },
  {
    id: 'guccilucci_halfhalf',
    name: 'Guccilucci (Half & Half)',
    category: 'District',
    rarity: 'Rare',
    basePrice: 280,
    stock: 26,
    districtTag: 'Tanaz-tummy',
    bonusType: 'nitro_pack',
    bonusValue: 100,
    description: 'Half and half, Guccilucci style (calgary-gta items.ts). Good anywhere, any time.',
  },
  {
    id: 'right_turbo',
    name: 'Right Turbo',
    category: 'Tuning',
    rarity: 'Epic',
    basePrice: 1240,
    stock: 10,
    districtTag: 'Calgary-GTA',
    bonusType: 'rep_boost',
    bonusValue: 125,
    description: 'A turbocharger. The right one. Imported from calgary-gta/game-data/items.ts (+125 Rep).',
  },
  {
    id: 'kevlar_vest_muse',
    name: 'Ballistic Kevlar Vest (50 Prot)',
    category: 'Tactical',
    rarity: 'Rare',
    basePrice: 350,
    stock: 20,
    districtTag: 'custom_content.lua',
    bonusType: 'repair_kit',
    bonusValue: 100,
    description: 'Imported custom armour: 50 protection, 100 durability. Restores hull armor to 100%.',
  },
  {
    id: 'ceramic_carrier_muse',
    name: 'Ceramic Plate Carrier (80 Prot)',
    category: 'Tactical',
    rarity: 'Epic',
    basePrice: 650,
    stock: 12,
    districtTag: 'custom_content.lua',
    bonusType: 'weapon_overclock',
    bonusValue: 90,
    description: 'Heavy 80-protection plate carrier from custom_content.lua. Repairs & grants +90 Rep.',
  },
  {
    id: 'rounds_556_box',
    name: '5.56 Rounds Crate (Tanaz Ammo)',
    category: 'Tactical',
    rarity: 'Common',
    basePrice: 180,
    stock: 50,
    districtTag: 'Tanaz Ammo',
    bonusType: 'trade_good',
    bonusValue: 1,
    description: '5.56 caliber rounds from Tanaz Ammo for the Bushido Carbine.',
  },
  {
    id: 'shells_12g_box',
    name: '12 Gauge Shells Box (Tanaz Ammo)',
    category: 'Tactical',
    rarity: 'Common',
    basePrice: 150,
    stock: 42,
    districtTag: 'Tanaz Ammo',
    bonusType: 'trade_good',
    bonusValue: 1,
    description: '12-gauge shells from Tanaz Ammo for the Harbor Shotgun.',
  },
  {
    id: 'bearspray_calgary',
    name: 'Bear Spray (Mountain Strength)',
    category: 'Tactical',
    rarity: 'Common',
    basePrice: 250,
    stock: 30,
    districtTag: 'Shady Plug',
    bonusType: 'rep_boost',
    bonusValue: 35,
    description: 'Pepper spray, bear strength from calgary-gta/items.ts. One good blast per can.',
  },
  {
    id: 'lockpick_street',
    name: 'Street Lockpick Kit',
    category: 'Contraband',
    rarity: 'Common',
    basePrice: 220,
    stock: 28,
    districtTag: 'Calgary-GTA',
    bonusType: 'cash_boost',
    bonusValue: 390,
    description: 'A bent piece of metal with ambitions (calgary-gta items.ts). Crack for $390 street score.',
  },
  {
    id: 'high_times_grape',
    name: 'High Times (Grape Kush)',
    category: 'Contraband',
    rarity: 'Rare',
    basePrice: 420,
    stock: 20,
    districtTag: 'GeePee',
    bonusType: 'cash_boost',
    bonusValue: 640,
    description: 'Imported from calgary-gta/items.ts. Flip along The Backroads for $640.',
  },
];
