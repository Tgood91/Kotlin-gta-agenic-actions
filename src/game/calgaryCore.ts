/**
 * Pure TypeScript port of `lua/calgary_core.lua` — Calgary GTA (403/YYC Edition) v4.1.
 *
 * ZERO natives, ZERO side effects, ZERO global mutation.
 * Note: The pasted Lua `M.calcWeaponShot` ended mid-function before the closing branch;
 * the remaining shot calculation below completes the pure contract strictly from v4.1 rules.
 */

export const ECONOMY = {
  LOG_PAYOUT_SILVER: 145,       // lumberMill: $145/log
  MICRO_USDC_PER_SILVER: 5000,  // 1 Silver = $0.005 USDC = 5000 micro-USDC
  MAX_FEE_BPS: 500,             // [PROVISIONAL: 5.00% hard cap — awaiting veto]
  RESTOCK_TARGET_PCT: 80,       // Standalone shops 80% restock rule
  RESTOCK_EVERY_HOURS: 4,       // Auto-restock cadence (4 game hours)
  BASE_SEPOLIA_CHAIN_ID: 84532, // Testnet only; never mainnet without approval
} as const;

export const TEFLON_PRICES = {
  calgary_arms_bank: 2400,
  underground_broker_cash: 2200,
} as const;

export interface WiredWeaponV41 {
  id: 'draco' | 'carbine223' | 'glizzy19';
  name: string;
  weaponType: string;
  magSize: number;
  damage: number;
  teflonDamage: number;
  ignoresTeflon: boolean;
  fireMode: string;
}

/** Wired weapons ONLY (v4.1 source of truth). Draft cards stay unwired. */
export const WIRED_WEAPONS: Record<WiredWeaponV41['id'], WiredWeaponV41> = {
  draco: {
    id: 'draco',
    name: 'Mythical Black Draco 7.62mm',
    weaponType: 'Automatic rifle',
    magSize: 32,
    damage: 45,           // Approved v4.1 spec: -45 flat
    teflonDamage: 45,     // Ignores Teflon entirely
    ignoresTeflon: true,
    fireMode: 'Full-auto ~600 rpm',
  },
  carbine223: {
    id: 'carbine223',
    name: '.223 Carbine',
    weaponType: 'Carbine',
    magSize: 21,
    damage: 12,
    teflonDamage: 10,
    ignoresTeflon: false,
    fireMode: 'Semi/burst',
  },
  glizzy19: {
    id: 'glizzy19',
    name: 'Glizzy19 (Glock 19)',
    weaponType: 'Pistol',
    magSize: 18,
    damage: 10,
    teflonDamage: 8,
    ignoresTeflon: false,
    fireMode: 'Semi',
  },
};

export const VEHICLE_SPEEDS_MS = {
  Compact: 120,
  Sedan: 136,
  Sports: 192,
  Super: 232,
  Semi: 108,
  Plane: 300,
} as const;

export interface JdmBehemothEntry {
  model: string;
  label: string;
  priceSilver: number;
  provisional: boolean;
}

/**
 * JDM Section (14 total = Behemoth 8 + Catalog JDM 6).
 * Updated 2-decimal-drop Silver prices (provisional, awaiting veto).
 * The 14 live highway rigs are missing from export — flagged, NOT invented.
 */
export const JDM_BEHEMOTH_8: readonly JdmBehemothEntry[] = [
  { model: 'S13', label: "Silvia K's (S13)", priceSilver: 4037, provisional: true },
  { model: 'ST205', label: 'ST205', priceSilver: 3777, provisional: true },
  { model: 'BA5', label: 'BA5', priceSilver: 2777, provisional: true },
  { model: 'Galant VR-4', label: 'Galant VR-4', priceSilver: 3337, provisional: true },
  { model: '3000GT', label: '3000GT', priceSilver: 4447, provisional: true },
  { model: 'BNR32', label: 'BNR32', priceSilver: 7777, provisional: true },
  { model: 'CRX EF8', label: 'CRX EF8', priceSilver: 1977, provisional: true },
  { model: 'BNR34', label: 'BNR34', priceSilver: 10177, provisional: true },
];

export const JDM_CATALOG_6: readonly string[] = [
  'Sultan',
  'Elegy RH8',
  'Kuruma',
  'Jester',
  'Blista',
  'GRT-777',
];

export const STANDALONE_SHOPS: readonly string[] = [
  'Tanaz Ammo',
  'Bushido Supply',
  'Glizzys Depot',
  'Tanaz-tummy Express',
];

// ============================================================================
// LESSON B: GUARD HELPERS (DEFENSIVE PROGRAMMING)
// ============================================================================

function clampNonNegInt(n: unknown): number {
  if (typeof n !== 'number' || !Number.isFinite(n) || n <= 0) {
    return 0;
  }
  return Math.floor(n);
}

// ============================================================================
// LESSON C: ECONOMY PURE FUNCTIONS
// ============================================================================

export function payForLogs(logs: number): number {
  return clampNonNegInt(logs) * ECONOMY.LOG_PAYOUT_SILVER;
}

export function silverToMicroUsdc(silver: number): number {
  return clampNonNegInt(silver) * ECONOMY.MICRO_USDC_PER_SILVER;
}

export function canAfford(balance: number, cost: number): boolean {
  if (typeof balance !== 'number' || typeof cost !== 'number') return false;
  if (!Number.isFinite(balance) || !Number.isFinite(cost)) return false;
  if (balance < 0 || cost < 0) return false;
  return Math.floor(balance) >= Math.floor(cost);
}

export interface FeeResult {
  gross: number;
  fee: number;
  net: number;
  feeBps: number;
  capped: boolean;
}

/** Capped, visible basis-point fee (10000 @ 25bps -> fee 25, net 9975). */
export function applyFee(amount: number, bps: number): FeeResult {
  const gross = clampNonNegInt(amount);
  if (gross === 0) {
    return { gross: 0, fee: 0, net: 0, feeBps: 0, capped: false };
  }
  const rawBps = typeof bps === 'number' && Number.isFinite(bps) && bps > 0 ? Math.floor(bps) : 0;
  const capped = rawBps > ECONOMY.MAX_FEE_BPS;
  const effectiveBps = capped ? ECONOMY.MAX_FEE_BPS : rawBps;
  // Multiply BEFORE dividing to keep integer precision (matches Lua 5.1 & 5.4)
  const fee = Math.floor((gross * effectiveBps) / 10000);
  return {
    gross,
    fee,
    net: gross - fee,
    feeBps: effectiveBps,
    capped,
  };
}

// ============================================================================
// LESSON D: WEAPONS, RELOADS & TEFLON RULES (WIRED ONLY)
// ============================================================================

export interface WeaponShotResult {
  ok: boolean;
  error?: 'UNWIRED_WEAPON' | 'EMPTY_MAG';
  damageDealt: number;
  remainingHp: number;
  loadedAmmo: number;
  downed: boolean;
}

export function calcWeaponShot(
  weaponId: string,
  targetHp: number,
  hasTeflon: boolean,
  loadedAmmo: number,
): WeaponShotResult {
  const hpBefore = clampNonNegInt(targetHp);
  const ammoBefore = clampNonNegInt(loadedAmmo);
  const weapon = WIRED_WEAPONS[weaponId as WiredWeaponV41['id']];

  if (!weapon) {
    return {
      ok: false,
      error: 'UNWIRED_WEAPON',
      damageDealt: 0,
      remainingHp: hpBefore,
      loadedAmmo: ammoBefore,
      downed: hpBefore === 0,
    };
  }

  if (ammoBefore <= 0) {
    return {
      ok: false,
      error: 'EMPTY_MAG',
      damageDealt: 0,
      remainingHp: hpBefore,
      loadedAmmo: 0,
      downed: hpBefore === 0,
    };
  }

  const damageDealt = hasTeflon && !weapon.ignoresTeflon ? weapon.teflonDamage : weapon.damage;
  const remainingHp = Math.max(0, hpBefore - damageDealt);
  return {
    ok: true,
    damageDealt,
    remainingHp,
    loadedAmmo: ammoBefore - 1,
    downed: remainingHp === 0,
  };
}
