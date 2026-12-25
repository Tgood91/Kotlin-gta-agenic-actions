import { MARKET_CARS } from './carModels';
import type { MarketCarId, OnFootWeaponId, SaveData, VehicleId, VehicleSpec } from './types';

/**
 * Items bought on the marketplace, by the marketplace's own ids. The marketplace says what a wallet owns; the game
 * only decides what each item does here. They cannot be sold or traded in the game.
 */
export const MARKET_WEAPONS: Record<string, OnFootWeaponId> = {
  'black-draco': 'black_draco_762',
  'rpeeg-rocket-launcher': 'rpeeg',
  'winchesstar-300-magnum': 'winchesstar300',
  'carbine-223': 'carbine223',
  'mini-14-tactical': 'mini14_223',
  'mini-14-tactical-wood': 'mini14_wood',
  'mozzburg-300': 'mozzburg300',
  glizzy19: 'glizzy19',
  'baretta-9mm': 'baretta9',
};

/** Name, factory power (PS) and driven wheels, from the marketplace listings. */
const CARS: Record<string, [name: string, power: number, drive: 'AWD' | 'RWD' | 'FWD']> = {
  'silvia-s13': ["Nissan Silvia K's S13", 205, 'RWD'],
  'celica-st205': ['Toyota Celica GT-Four ST205', 255, 'AWD'],
  'prelude-ba5': ['Honda Prelude Si 4WS BA5', 140, 'FWD'],
  'galant-vr4': ['Mitsubishi Galant VR-4 E39A', 240, 'AWD'],
  '3000gt-vr4': ['Mitsubishi 3000GT VR-4 Z16A', 280, 'AWD'],
  'skyline-bnr32': ['Nissan Skyline GT-R BNR32', 280, 'AWD'],
  'crx-ef8': ['Honda CRX EF8 SiR 1989', 160, 'FWD'],
  'skyline-bnr34': ['Nissan Skyline GT-R BNR34', 280, 'AWD'],
  'lancer-evo-x-ralliart': ['Mitsubishi Lancer Evolution X RALLIART', 300, 'AWD'],
  'eclipse-gsx-d33a': ['Mitsubishi Eclipse GSX 1999', 213, 'AWD'],
  'legacy-rs-ra-bc5': ['Subaru Legacy RS Type RA', 220, 'AWD'],
  'skyline-nismo-bnr32': ['Nissan Skyline GT-R NISMO', 280, 'AWD'],
  'impreza-sti-gc8': ['Subaru Impreza WRX STi', 250, 'AWD'],
  'silvia-270r-s14': ['NISMO 270R', 270, 'RWD'],
  'skyline-400r-bcnr33': ['NISMO 400R', 400, 'AWD'],
  'impreza-22b-gc8': ['Subaru Impreza 22B STi', 280, 'AWD'],
  'impreza-s201-gc8': ['Subaru Impreza S201 STi', 300, 'AWD'],
  'impreza-s202-gdb': ['Subaru Impreza S202 STi', 320, 'AWD'],
  'impreza-s203-gdb': ['Subaru Impreza S203', 320, 'AWD'],
  'impreza-s204-gdb': ['Subaru Impreza S204', 320, 'AWD'],
  'skyline-ztune-bnr34': ['NISMO R34 GT-R Z-tune', 500, 'AWD'],
  'fairlady-380rs-z33': ['Fairlady Z NISMO Type 380RS', 350, 'RWD'],
  'impreza-r205-grb': ['Subaru Impreza R205', 320, 'AWD'],
  'impreza-s206-gvb': ['Subaru Impreza S206', 320, 'AWD'],
  'fairlady-nismo-z34': ['Fairlady Z NISMO', 355, 'RWD'],
  'gtr-nismo-r35': ['Nissan GT-R NISMO', 600, 'AWD'],
  'wrx-s207-vab': ['Subaru WRX STI S207', 328, 'AWD'],
  'wrx-s208-vab': ['Subaru WRX STI S208', 329, 'AWD'],
  'wrx-ej20-final-vab': ['WRX STI EJ20 Final Edition', 308, 'AWD'],
  'gtr-nismo-se-r35': ['Nissan GT-R NISMO Special Edition', 600, 'AWD'],
  'rx7-fd3s': ['Mazda RX-7 FD3S', 280, 'RWD'],
  'bmw-e30-m50': ['BMW E30', 192, 'RWD'],
  'mercedes-r170': ['Mercedes R170', 354, 'RWD'],
  'toyota-hilux': ['Toyota Hilux', 97, 'AWD'],
  'nissan-280sx': ['Nissan 280SX', 182, 'RWD'],
  'mazda-rx8-13b-msp': ['Mazda RX-8', 250, 'RWD'],
};

export const marketCarId = (item: string): MarketCarId => `market:${item}`;
const itemOf = (id: string) => (id.startsWith('market:') ? id.slice(7) : null);

/** How a marketplace car drives: more power is quicker, rear-wheel drive slides more. */
export function marketCarSpec(id: string): VehicleSpec | null {
  const item = itemOf(id);
  const car = item !== null && Object.hasOwn(CARS, item) ? CARS[item] : null;
  if (!item || !car) return null;
  const [name, power, drive] = car;
  const quick = Math.min(1, Math.max(0, (power - 140) / 460));
  const color = `#${MARKET_CARS[item].paint.toString(16).padStart(6, '0')}`;
  return {
    id: marketCarId(item), name, classLabel: `${drive} · ${power} PS`, description: 'Bought on the marketplace.', price: 0, repRequired: 0,
    topSpeed: 35 + quick * 11, accel: 30 + quick * 12, handling: drive === 'AWD' ? 3.2 : 3.05,
    driftControl: { RWD: 1.42, AWD: 1.25, FWD: 1.05 }[drive], maxHp: 130, armorScale: 1, defaultColor: color, accentColor: '#28313b',
  };
}

export const marketItemName = (item: string): string | undefined =>
  Object.hasOwn(CARS, item) ? CARS[item][0] : item === 'mini-14-ammo' ? 'Mini-14 Ammo (21 rounds)' : undefined;

/** Keep only what the game knows, whatever the server or a saved file says. */
export function cleanMarketItems(value: unknown): Record<string, number> {
  if (!value || typeof value !== 'object') return {};
  return Object.fromEntries(Object.entries(value).filter(([item, n]) =>
    (Object.hasOwn(MARKET_WEAPONS, item) || marketItemName(item)) && Number.isSafeInteger(n) && n > 0));
}

export const ownsVehicle = (save: SaveData, id: VehicleId): boolean =>
  itemOf(id) !== null ? marketCarSpec(id) !== null && (save.marketItems[itemOf(id)!] ?? 0) > 0 : save.ownedVehicles.includes(id);

export const boughtWeapon = (save: SaveData, id: OnFootWeaponId): boolean =>
  Object.keys(save.marketItems).some((item) => MARKET_WEAPONS[item] === id);
export const ownsFootWeapon = (save: SaveData, id: OnFootWeaponId): boolean =>
  save.ownedOnFootWeapons.includes(id) || boughtWeapon(save, id);

/** Put away anything equipped that the player no longer owns, such as after disconnecting a wallet. */
export function settleEquipped(save: SaveData): SaveData {
  save.marketItems = cleanMarketItems(save.marketItems);
  if (!ownsVehicle(save, save.equippedVehicle)) save.equippedVehicle = 'chinook_pickup';
  if (!ownsFootWeapon(save, save.equippedOnFootWeapon)) save.equippedOnFootWeapon = 'glizzy19';
  return save;
}
