import enginesLua from '../../data/engines.lua?raw';
import vehiclesLua from '../../data/vehicles.lua?raw';
import { readLuaTable } from './luaTable';

/** What the aftermarket marketplace lists, read from data/*.lua so those files stay the only copy. */
interface Motor { code: string; displacementL?: number; factoryOutputPS?: number; factoryOutputHp?: number; factoryTorqueNm?: number; aspiration?: string; swap?: boolean; topSpeedKmh?: number; redlineRpm?: number }
export interface AftermarketCar {
  id: string; name: string; engine?: string; engineRef?: string; engines?: Motor[];
  aspiration?: string; displacementL?: number; compressionRatio?: number;
  factoryOutputPS?: number; factoryOutputHp?: number; factoryTorqueNm?: number; massKg?: number;
  drivetrain?: string; gearbox?: string; redlineRpm?: number; topSpeedKmh?: number; build?: string[];
  buildAspiration?: string; peakBoostBar?: number; buildTargetPS?: number;
}
export interface AftermarketEngine {
  id: string; name: string; fitted: string; displacementL: number; boreMm?: number; strokeMm?: number;
  aspiration: string; head: string; intake?: string; outputPS?: number; outputRpm?: number; torqueNm?: number; torqueRpm?: number;
  features: string[]; image?: string;
}
export const AFTERMARKET_CARS = readLuaTable(vehiclesLua) as unknown as AftermarketCar[];
export const AFTERMARKET_ENGINES = readLuaTable(enginesLua) as unknown as AftermarketEngine[];

const images = import.meta.glob<string>('../assets/marketplace/*.webp', { eager: true, import: 'default', query: '?url' });
export const aftermarketImage = (name: string | undefined): string | undefined => name && images[`../assets/marketplace/${name}.webp`];

export interface PhotoCredit { name: string; by: string; licence: string; source: string; licenceUrl?: string }
export const PHOTO_CREDITS: PhotoCredit[] = [
  { name: 'RB26DETT', by: 'X-Ray91270', licence: 'public domain', source: 'https://commons.wikimedia.org/wiki/File:RB26DETT_R34.jpg' },
  { name: 'RB30DET', by: 'RB30DE', licence: 'public domain', source: 'https://commons.wikimedia.org/wiki/File:RB30DET.jpg' },
  { name: 'RB30ET', by: 'Jeremy from Sydney, Australia', licence: 'CC BY 2.0, resized', source: 'https://www.flickr.com/photos/126433814@N04/17056084680/', licenceUrl: 'https://creativecommons.org/licenses/by/2.0' },
];

/** The same car on the testnet marketplace, where it can be bought to drive. */
export const SHOP_CAR: Record<string, string> = {
  nissan_skyline_r32_gtr: 'skyline-bnr32', lancer_evo_x_ralliart: 'lancer-evo-x-ralliart', subaru_impreza_wrx_sti_gc8: 'impreza-sti-gc8',
  rx7_fd3s: 'rx7-fd3s',
  bmw_e30_m50: 'bmw-e30-m50',
  mercedes_r170: 'mercedes-r170',
  toyota_hilux: 'toyota-hilux',
  nissan_280sx: 'nissan-280sx',
  mazda_rx8_13b_msp: 'mazda-rx8-13b-msp',
};

const ASPIRATION: Record<string, string> = {
  naturally_aspirated: 'Naturally aspirated', sequential_twin_turbo: 'Sequential twin turbo', twin_turbo: 'Twin turbo', single_turbo: 'Single turbo',
  turbo: 'Turbo', turbo_diesel: 'Turbo diesel', supercharged: 'Supercharged',
};
export const aspirationName = (id: string | undefined) => (id ? ASPIRATION[id] ?? id : undefined);
