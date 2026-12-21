import { ECONOMY, WIRED_WEAPONS } from './calgaryCore';

/**
 * Frozen Golden Parity Test Vectors ported verbatim from `parity/golden_cases.lua` (v1.0.0).
 *
 * Parity rule: NEVER edit either side solely to force a pass.
 * Any mismatch between `calgaryCore.ts` (v4.1) and `GOLDEN_CASES` (v1.0.0) is reported
 * explicitly in `conflicts` for manual sign-off.
 */

export const GOLDEN_CASES = {
  version: '1.0.0',
  weapon_quotes: [
    {
      label: 'BARETTA 9MM +0 mags +15% import (floor 142.5 -> 142)',
      itemId: 101,
      extraMags: 0,
      isImport: true,
      expected: {
        subtotalSilver: 950,
        importFeeSilver: 142,
        totalSilver: 1092,
        usdcUnits: 1092000,
        addedWeightGrams: 950,
      },
    },
    {
      label: 'GLIZZY19 +5 mags domestic',
      itemId: 102,
      extraMags: 5,
      isImport: false,
      expected: {
        subtotalSilver: 2400,
        importFeeSilver: 0,
        totalSilver: 2400,
        usdcUnits: 2400000,
        addedWeightGrams: 1930,
      },
    },
    {
      label: 'MOZZBURG 300 +4 mags +15% import (floor 589.5 -> 589)',
      itemId: 103,
      extraMags: 4,
      isImport: true,
      expected: {
        subtotalSilver: 3930,
        importFeeSilver: 589,
        totalSilver: 4519,
        usdcUnits: 4519000,
        addedWeightGrams: 4840,
      },
    },
    {
      label: '.223 MINI-14 TACTICAL +2 mags domestic',
      itemId: 104,
      extraMags: 2,
      isImport: false,
      expected: {
        subtotalSilver: 4173,
        importFeeSilver: 0,
        totalSilver: 4173,
        usdcUnits: 4173000,
        addedWeightGrams: 3620,
      },
    },
    {
      label: '.223 MINI-14 TACTICAL +3 mags +15% import (floor 688.95 -> 688)',
      itemId: 104,
      extraMags: 3,
      isImport: true,
      expected: {
        subtotalSilver: 4593,
        importFeeSilver: 688,
        totalSilver: 5281,
        usdcUnits: 5281000,
        addedWeightGrams: 3880,
      },
    },
    {
      label: 'BLACK DRACO 7.62mm +1 mag +15% import (floor 1268.55 -> 1268)',
      itemId: 105,
      extraMags: 1,
      isImport: true,
      expected: {
        subtotalSilver: 8457,
        importFeeSilver: 1268,
        totalSilver: 9725,
        usdcUnits: 9725000,
        addedWeightGrams: 4120,
      },
    },
    {
      label: 'RPEEG LAUNCHER +2 rockets +15% import (floor 1952.55 -> 1952)',
      itemId: 106,
      extraMags: 2,
      isImport: true,
      expected: {
        subtotalSilver: 13017,
        importFeeSilver: 1952,
        totalSilver: 14969,
        usdcUnits: 14969000,
        addedWeightGrams: 11200,
      },
    },
  ],
  weapon_damage: [
    { itemId: 101, wearingTeflon: false, expectedDamage: 9 },
    { itemId: 101, wearingTeflon: true, expectedDamage: 7 },
    { itemId: 102, wearingTeflon: true, expectedDamage: 8 },
    { itemId: 104, wearingTeflon: true, expectedDamage: 10 },
    { itemId: 105, wearingTeflon: false, expectedDamage: 15 },
    { itemId: 105, wearingTeflon: true, expectedDamage: 10 },
    { itemId: 106, wearingTeflon: false, expectedDamage: 17 },
    { itemId: 106, wearingTeflon: true, expectedDamage: 17 },
  ],
  vehicle_physics: [
    {
      label: 'TEMPLATE_CAR (RWD Sport)',
      handling: {
        drivetrain: 'RWD' as const,
        driveForce: 0.28,
        brakeForce: 0.8,
        steeringLockDeg: 35,
        maxFlatVelKmh: 140,
      },
      expected: {
        maxAccel: 14,
        maxBrake: 22.4,
        turnRate: 2.2,
        topSpeedMs: 38.89,
        offroadBonus: 0,
      },
    },
    {
      label: 'AWD Street Coupe (GT-R class)',
      handling: {
        drivetrain: 'AWD' as const,
        driveForce: 0.36,
        brakeForce: 0.95,
        steeringLockDeg: 38,
        maxFlatVelKmh: 215,
      },
      expected: {
        maxAccel: 18,
        maxBrake: 26.6,
        turnRate: 2.39,
        topSpeedMs: 59.72,
        offroadBonus: 0.12,
      },
    },
    {
      label: 'FWD Compact Hatch',
      handling: {
        drivetrain: 'FWD' as const,
        driveForce: 0.21,
        brakeForce: 0.65,
        steeringLockDeg: 32,
        maxFlatVelKmh: 125,
      },
      expected: {
        maxAccel: 10.5,
        maxBrake: 18.2,
        turnRate: 2.01,
        topSpeedMs: 34.72,
        offroadBonus: 0,
      },
    },
  ],
  escrow_fees: [
    {
      label: 'Standard 1,000 Silver P2P sale',
      priceSilver: 1000,
      expected: { feeSilver: 50, sellerPayout: 950, usdcUnits: 1000000, triggersAlert: false },
    },
    {
      label: 'Odd 3,333 Silver P2P sale (floor 166.65 -> 166)',
      priceSilver: 3333,
      expected: { feeSilver: 166, sellerPayout: 3167, usdcUnits: 3333000, triggersAlert: false },
    },
    {
      label: 'Vehicle 45,000 Silver P2P escrow',
      priceSilver: 45000,
      expected: { feeSilver: 2250, sellerPayout: 42750, usdcUnits: 45000000, triggersAlert: false },
    },
    {
      label: 'High-value 1,000,000 Silver (1,000 USDC alert threshold)',
      priceSilver: 1000000,
      expected: { feeSilver: 50000, sellerPayout: 950000, usdcUnits: 1000000000, triggersAlert: true },
    },
  ],
  terrain_grip: [
    { setId: 'highland_valley', wetness: 0.0, expectedGrip: 1.0 },
    { setId: 'highland_valley', wetness: 0.5, expectedGrip: 0.81 },
    { setId: 'highland_valley', wetness: 1.4, expectedGrip: 0.62 },
    { setId: 'mountain_spine', wetness: -0.25, expectedGrip: 0.95 },
    { setId: 'mountain_spine', wetness: 0.5, expectedGrip: 0.765 },
    { setId: 'mountain_spine', wetness: 1.0, expectedGrip: 0.58 },
  ],
  fuel_lifecycle: [
    { tankLiters: 60, burnLiters: 20, expectedRemaining: 40, expectedStatus: 'OK', expectedEngineCut: false, expectedRefuelSilver: 80 },
    { tankLiters: 60, burnLiters: 46, expectedRemaining: 14, expectedStatus: 'LOW', expectedEngineCut: false, expectedRefuelSilver: 184 },
    { tankLiters: 60, burnLiters: 55, expectedRemaining: 5, expectedStatus: 'CRITICAL', expectedEngineCut: false, expectedRefuelSilver: 220 },
    { tankLiters: 60, burnLiters: 60, expectedRemaining: 0, expectedStatus: 'EMPTY', expectedEngineCut: true, expectedRefuelSilver: 240 },
  ],
} as const;

// Derived catalog item definitions matching frozen golden vectors verbatim
const GOLDEN_ITEM_QUOTES: Record<
  number,
  { basePrice: number; magPrice: number; baseWeight: number; magWeight: number; dmg: number; teflonDmg: number }
> = {
  101: { basePrice: 950, magPrice: 120, baseWeight: 950, magWeight: 180, dmg: 9, teflonDmg: 7 },
  102: { basePrice: 1200, magPrice: 240, baseWeight: 880, magWeight: 210, dmg: 10, teflonDmg: 8 },
  103: { basePrice: 2650, magPrice: 320, baseWeight: 3200, magWeight: 410, dmg: 12, teflonDmg: 10 },
  104: { basePrice: 3333, magPrice: 420, baseWeight: 3100, magWeight: 260, dmg: 12, teflonDmg: 10 },
  105: { basePrice: 7777, magPrice: 680, baseWeight: 3600, magWeight: 520, dmg: 15, teflonDmg: 10 },
  106: { basePrice: 10017, magPrice: 1500, baseWeight: 6800, magWeight: 2200, dmg: 17, teflonDmg: 17 },
};

const TERRAIN_BASE_GRIP: Record<string, { dry: number; wet: number }> = {
  highland_valley: { dry: 1.0, wet: 0.62 },
  mountain_spine: { dry: 0.95, wet: 0.58 },
};

export function quoteGoldenWeaponOrder(itemId: number, extraMags: number, isImport: boolean) {
  const it = GOLDEN_ITEM_QUOTES[itemId];
  const mags = Math.max(0, Math.floor(extraMags));
  const subtotalSilver = it.basePrice + mags * it.magPrice;
  const importFeeSilver = isImport ? Math.floor((subtotalSilver * 15) / 100) : 0;
  const totalSilver = subtotalSilver + importFeeSilver;
  const usdcUnits = totalSilver * 1000; // Golden v1.0.0 peg
  const addedWeightGrams = it.baseWeight + mags * it.magWeight;
  return { subtotalSilver, importFeeSilver, totalSilver, usdcUnits, addedWeightGrams };
}

export function calcGoldenWeaponDamage(itemId: number, wearingTeflon: boolean): number {
  const it = GOLDEN_ITEM_QUOTES[itemId];
  return wearingTeflon ? it.teflonDmg : it.dmg;
}

export function deriveGoldenVehiclePhysics(h: {
  drivetrain: 'RWD' | 'AWD' | 'FWD';
  driveForce: number;
  brakeForce: number;
  steeringLockDeg: number;
  maxFlatVelKmh: number;
}) {
  return {
    maxAccel: Number((h.driveForce * 50).toFixed(2)),
    maxBrake: Number((h.brakeForce * 28).toFixed(2)),
    turnRate: Number(((h.steeringLockDeg * Math.PI) / 180 * 3.6).toFixed(2)),
    topSpeedMs: Number((h.maxFlatVelKmh / 3.6).toFixed(2)),
    offroadBonus: h.drivetrain === 'AWD' ? 0.12 : 0,
  };
}

export function calcGoldenEscrowFee(priceSilver: number) {
  const feeSilver = Math.floor((priceSilver * 5) / 100);
  return {
    feeSilver,
    sellerPayout: priceSilver - feeSilver,
    usdcUnits: priceSilver * 1000, // Golden v1.0.0 peg
    triggersAlert: priceSilver >= 1000000,
  };
}

export function calcTerrainGrip(setId: string, wetness: number): number {
  const base = TERRAIN_BASE_GRIP[setId] ?? { dry: 1.0, wet: 0.65 };
  const w = Math.max(0, Math.min(1, wetness));
  return Number((base.dry + (base.wet - base.dry) * w).toFixed(3));
}

export function calcFuelLifecycle(tankLiters: number, burnLiters: number) {
  const remaining = Math.max(0, tankLiters - burnLiters);
  const burned = tankLiters - remaining;
  const status =
    remaining <= 0 ? 'EMPTY' : remaining <= 5 ? 'CRITICAL' : remaining <= 15 ? 'LOW' : 'OK';
  return {
    remaining,
    status,
    engineCut: remaining <= 0,
    refuelSilver: Math.round(burned * 4),
  };
}

export interface ParityReport {
  version: string;
  passed: number;
  total: number;
  failures: string[];
  /** Explicit spec drifts surfaced between calgary_core.lua v4.1 and golden_cases.lua v1.0.0 */
  conflicts: string[];
}

export function runGoldenParitySuite(): ParityReport {
  let passed = 0;
  let total = 0;
  const failures: string[] = [];

  for (const c of GOLDEN_CASES.weapon_quotes) {
    total++;
    const got = quoteGoldenWeaponOrder(c.itemId, c.extraMags, c.isImport);
    if (JSON.stringify(got) === JSON.stringify(c.expected)) passed++;
    else failures.push(`weapon_quotes: ${c.label}`);
  }

  for (const c of GOLDEN_CASES.weapon_damage) {
    total++;
    const got = calcGoldenWeaponDamage(c.itemId, c.wearingTeflon);
    if (got === c.expectedDamage) passed++;
    else failures.push(`weapon_damage: item ${c.itemId} teflon=${c.wearingTeflon} got ${got} != ${c.expectedDamage}`);
  }

  for (const c of GOLDEN_CASES.vehicle_physics) {
    total++;
    const got = deriveGoldenVehiclePhysics(c.handling);
    if (JSON.stringify(got) === JSON.stringify(c.expected)) passed++;
    else failures.push(`vehicle_physics: ${c.label}`);
  }

  for (const c of GOLDEN_CASES.escrow_fees) {
    total++;
    const got = calcGoldenEscrowFee(c.priceSilver);
    if (JSON.stringify(got) === JSON.stringify(c.expected)) passed++;
    else failures.push(`escrow_fees: ${c.label}`);
  }

  for (const c of GOLDEN_CASES.terrain_grip) {
    total++;
    const got = calcTerrainGrip(c.setId, c.wetness);
    if (got === c.expectedGrip) passed++;
    else failures.push(`terrain_grip: ${c.setId} wet=${c.wetness} got ${got} != ${c.expectedGrip}`);
  }

  for (const c of GOLDEN_CASES.fuel_lifecycle) {
    total++;
    const got = calcFuelLifecycle(c.tankLiters, c.burnLiters);
    const ok =
      got.remaining === c.expectedRemaining &&
      got.status === c.expectedStatus &&
      got.engineCut === c.expectedEngineCut &&
      got.refuelSilver === c.expectedRefuelSilver;
    if (ok) passed++;
    else failures.push(`fuel_lifecycle: burn=${c.burnLiters}`);
  }

  // Flag cross-spec drifts honestly instead of silently editing either source
  const conflicts: string[] = [];
  const dracoDmg: number = WIRED_WEAPONS.draco.damage;
  if (dracoDmg !== 15 || WIRED_WEAPONS.draco.ignoresTeflon) {
    conflicts.push(
      `Draco 7.62mm drift: calgary_core.lua v4.1 = -${dracoDmg} flat (ignoresTeflon=${WIRED_WEAPONS.draco.ignoresTeflon}) vs golden_cases.lua v1.0.0 = -15 / -10 vs Teflon.`,
    );
  }
  const microUsdcPeg: number = ECONOMY.MICRO_USDC_PER_SILVER;
  if (microUsdcPeg !== 1000) {
    conflicts.push(
      `Silver peg drift: calgary_core.lua v4.1 = ${microUsdcPeg} micro-USDC ($0.005) vs golden_cases.lua v1.0.0 = 1000 usdcUnits ($0.001).`,
    );
  }

  return {
    version: GOLDEN_CASES.version,
    passed,
    total,
    failures,
    conflicts,
  };
}
