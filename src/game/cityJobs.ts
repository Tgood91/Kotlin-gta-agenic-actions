import { CityId, CityPlace, CityVendorSpot, Downtown, VendorKind } from './downtown';

/** Vendors and street jobs in the real cities. Every vendor is made up; stops are real places or street corners. */
export interface CityVendor {
  id: string;
  kind: Exclude<VendorKind, 'garage'>;
  name: string;
  pitch: string;
  icon: string;
  color: number;
  x: number;
  z: number;
  stop: [number, number];
  face: number;
  look?: CityVendorSpot['look'];
  offer?: CityVendorSpot['offer'];
  course?: CityStop[];
  courseTitle?: string;
  courseRate?: [number, number, number];
}

export interface CityStop {
  label: string;
  x: number;
  z: number;
  /** Shown when the player arrives. */
  done: string;
  /** Races count a pass at any speed; everything else needs the car to slow down. */
  rolling?: boolean;
}

export type CityJobId = 'cab' | 'lumber' | 'food_run' | 'parcel' | 'race' | 'tow' | 'hot_run';

export interface CityJobPlan {
  id: CityJobId;
  title: string;
  stops: CityStop[];
  pay: number;
  rep: number;
  seconds: number;
  /** Load that hard hits damage. Pay drops with it. */
  fragile?: string;
  /** Wanted stars once the goods are on board. */
  heat?: number;
  /** Another one starts as soon as this one is done. */
  repeat?: boolean;
}

export interface FoodItem {
  id: string;
  name: string;
  price: number;
  heal: number;
  nitro: number;
}
export interface StreetGood {
  id: string;
  name: string;
  base: number;
}

type Names = Record<CityVendor['kind'], Array<{ name: string; pitch: string }>>;
const CALGARY_NAMES: Names = {
  food: [
    { name: 'Smokestack Beef', pitch: 'Brisket off the truck. Hot until it runs out.' },
    { name: 'Golden Dumpling Cart', pitch: 'Twelve to a box, no substitutions.' },
    { name: 'Prairie Poutine Co.', pitch: 'Curds squeak or your money back.' },
    { name: 'Lil Donut Wagon', pitch: 'Bag of a dozen, cinnamon sugar.' },
    { name: 'Chinook Chai & Samosa', pitch: 'Warms you up faster than the wind does.' },
  ],
  market: [
    { name: 'Uncle Fingers', pitch: 'You did not see me, I did not see you.' },
    { name: 'The Loading Dock', pitch: 'It fell off a truck. Several trucks.' },
    { name: 'Midnight Marge', pitch: 'Cash first. Questions never.' },
  ],
  cab: [
    { name: 'Checker Flag Cabs', pitch: 'Keys are in it. Keep the tips.' },
    { name: 'Beltline Taxi Stand', pitch: 'Fares are lined up around the block.' },
  ],
  mill: [{ name: 'Old Bow Lumber Mill', pitch: 'Strap it down and take the corners easy.' }],
  ops: [{ name: 'Dispatch Van 403', pitch: 'We have targets. You have a car.' }],
  race: [{ name: 'Red Mile Racers', pitch: 'Five checkpoints. No rules worth mentioning.' }],
  parcel: [{ name: 'Speedy Loon Parcels', pitch: 'Four doors, one clock.' }],
  tow: [{ name: "Hank's Hook & Tow", pitch: 'Somebody stopped paying for these.' }],
};
const FRAYSER_NAMES: Names = {
  food: [
    { name: 'Hickory Halo BBQ', pitch: 'Dry rub, slow smoke. The line moves when it moves.' },
    { name: 'Hot Tamale Wagon', pitch: 'Tied in threes and hotter than July.' },
    { name: 'Catfish & Crumbs', pitch: 'Fried to order. Slaw comes with it.' },
    { name: 'Peach Cobbler Cart', pitch: 'Still warm. Take a spoon.' },
    { name: 'Sweet Tea Junction', pitch: 'Wings by the dozen, tea by the gallon.' },
  ],
  market: [
    { name: 'Cousin Quarters', pitch: 'You did not see me, I did not see you.' },
    { name: 'The Back Porch', pitch: 'It fell off a barge. Several barges.' },
    { name: 'Miss Midnight', pitch: 'Cash first. Questions never.' },
  ],
  cab: [
    { name: 'Bluff Hopper Cabs', pitch: 'Keys are in it. Keep the tips.' },
    { name: 'Nine-O-One Rides', pitch: 'Fares are lined up around the block.' },
  ],
  mill: [{ name: 'Hardwood Hollow Mill', pitch: 'Strap it down and take the corners easy.' }],
  ops: [{ name: 'Dispatch Van 901', pitch: 'We have targets. You have a car.' }],
  race: [{ name: 'Boulevard Burners', pitch: 'Five checkpoints. No rules worth mentioning.' }],
  parcel: [{ name: 'Paddlewheel Parcels', pitch: 'Four doors, one clock.' }],
  tow: [{ name: "Big Lou's Tow", pitch: 'Somebody stopped paying for these.' }],
};
const CHICAGO_NAMES: Names = {
  food: [
    { name: 'Dipped & Dripping', pitch: 'Italian beef, wet, peppers on. Bring napkins.' },
    { name: 'Dragged Thru Dogs', pitch: 'Seven toppings. Do not ask for ketchup.' },
    { name: 'Two-Inch Slice Co.', pitch: 'Deep dish takes time. We started yesterday.' },
    { name: 'Cheddar Caramel Corn', pitch: 'Both kinds, one bag, orange fingers.' },
    { name: 'Babcia Pierogi Truck', pitch: 'Potato, cheese, onions. Sit down, eat.' },
  ],
  market: [
    { name: 'Lower Level Lou', pitch: 'You did not see me, I did not see you.' },
    { name: 'The Alley Annex', pitch: 'It fell off a train. Several trains.' },
    { name: 'Velvet Vera', pitch: 'Cash first. Questions never.' },
  ],
  cab: [
    { name: 'Windbreaker Cabs', pitch: 'Keys are in it. Keep the tips.' },
    { name: 'Three-One-Two Taxi', pitch: 'Fares are lined up around the block.' },
  ],
  mill: [{ name: 'Canal Side Lumber Mill', pitch: 'Strap it down and take the corners easy.' }],
  ops: [{ name: 'Dispatch Van 312', pitch: 'We have targets. You have a car.' }],
  race: [{ name: 'Grid Runners', pitch: 'Five checkpoints. No rules worth mentioning.' }],
  parcel: [{ name: 'Second City Parcels', pitch: 'Four doors, one clock.' }],
  tow: [{ name: "Stan's Lakefront Tow", pitch: 'Somebody stopped paying for these.' }],
};
const NAMES: Record<CityId, Names> = { downtown_calgary: CALGARY_NAMES, chicago_312: CHICAGO_NAMES, frayser_memphis: FRAYSER_NAMES };
const RACES: Record<CityId, { offer: string; title: string }> = {
  downtown_calgary: { offer: 'Race the Red Mile', title: 'Red Mile race' },
  chicago_312: { offer: 'Race the Loop', title: 'Loop race' },
  frayser_memphis: { offer: 'Race the Boulevard', title: 'Boulevard race' },
};
const LOOK: Record<CityVendor['kind'], { icon: string; color: number }> = {
  food: { icon: '🌭', color: 0xe8703a },
  market: { icon: '🕶️', color: 0x6d4a8f },
  cab: { icon: '🚕', color: 0xf2c230 },
  mill: { icon: '🪵', color: 0x8a5a34 },
  ops: { icon: '🎯', color: 0x3f7fae },
  race: { icon: '🏁', color: 0xd8434a },
  parcel: { icon: '📦', color: 0x3f9a70 },
  tow: { icon: '🪝', color: 0xc98a2b },
};

export function cityVendors(city: Downtown): CityVendor[] {
  const names = NAMES[city.id];
  const count: Partial<Record<string, number>> = {};
  return city.vendors.flatMap((v) => {
    if (v.kind === 'garage') return [];
    const n = (count[v.kind] = (count[v.kind] ?? -1) + 1);
    const { name, pitch, look, offer, course, courseTitle, courseRate } = v;
    const own = name && pitch ? { name, pitch } : names[v.kind][n % names[v.kind].length];
    return [{ id: `${v.kind}_${n}`, kind: v.kind, ...own, ...LOOK[v.kind], x: v.x, z: v.z, stop: v.stop, face: v.face, look, offer, course, courseTitle, courseRate }];
  });
}

const MENUS: FoodItem[][] = [
  [
    { id: 'brisket', name: 'Brisket on a bun', price: 60, heal: 45, nitro: 0 },
    { id: 'burnt_ends', name: 'Burnt ends, large', price: 120, heal: 100, nitro: 0 },
    { id: 'cola', name: 'Ice-cold cola', price: 25, heal: 8, nitro: 50 },
  ],
  [
    { id: 'dumplings', name: 'Box of dumplings', price: 55, heal: 42, nitro: 0 },
    { id: 'chili_oil', name: 'Extra chili oil', price: 35, heal: 5, nitro: 80 },
  ],
  [
    { id: 'poutine', name: 'Classic poutine', price: 70, heal: 55, nitro: 0 },
    { id: 'loaded', name: 'Loaded poutine', price: 130, heal: 110, nitro: 0 },
  ],
  [
    { id: 'donuts', name: 'Dozen mini donuts', price: 40, heal: 28, nitro: 30 },
    { id: 'coffee', name: 'Double-double', price: 20, heal: 5, nitro: 60 },
  ],
  [
    { id: 'samosas', name: 'Three samosas', price: 45, heal: 35, nitro: 0 },
    { id: 'chai', name: 'Masala chai', price: 25, heal: 10, nitro: 55 },
  ],
];
export function menuFor(vendorId: string, city?: Downtown | null): FoodItem[] {
  const menu = MENUS[(Number(vendorId.split('_')[1]) || 0) % MENUS.length];
  const local = city ? LOCAL_FOOD[city.id] : undefined;
  return local ? menu.map((f) => ({ ...f, name: local[f.id] ?? f.name })) : menu;
}

export const STREET_GOODS: StreetGood[] = [
  { id: 'street_vinyl', name: 'Bootleg records', base: 60 },
  { id: 'street_sneakers', name: 'Knock-off sneakers', base: 140 },
  { id: 'street_parts', name: 'Unmarked car parts', base: 260 },
  { id: 'street_crate', name: 'Mystery crate', base: 420 },
];
export const STREET_CARRY_LIMIT = 10;

function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  h ^= h >>> 13;
  h = Math.imul(h, 0x5bd1e995);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}
/** Each dealer has their own price, and it changes every four minutes. Selling always pays less than buying there. */
export function streetPrice(vendorId: string, good: StreetGood, now = Date.now()): { buy: number; sell: number } {
  const swing = 0.7 + hash(`${vendorId}|${good.id}|${Math.floor(now / 240_000)}`) * 0.6;
  const buy = Math.round(good.base * swing);
  return { buy, sell: Math.round(buy * 0.9) };
}

/**
 * Under the counter at the two underground markets: the Mythical Black Draco, 15-25% under the marketplace's listing
 * price (10,017 Silver, `black-draco` in the marketplace's weapons list). Each dealer's cut changes every four minutes.
 * It can't be sold back, like everything else bought in the game.
 */
export const UNDERGROUND_DRACO = { weapon: 'black_draco_762' as const, name: 'Mythical Black Draco 7.62mm', marketPrice: 10_017 };
export function undergroundDracoPrice(vendorId: string, now = Date.now()): number {
  const off = 0.15 + hash(`${vendorId}|draco|${Math.floor(now / 240_000)}`) * 0.1;
  return Math.round(UNDERGROUND_DRACO.marketPrice * (1 - off));
}

export interface JobOffer {
  id: CityJobId;
  title: string;
  about: string;
}
const JOB_OFFERS: Partial<Record<CityVendor['kind'], JobOffer[]>> = {
  cab: [{ id: 'cab', title: 'Drive a cab shift', about: 'Pick up fares and drop them where they ask. Fast, smooth rides tip better. Runs until you cancel.' }],
  mill: [{ id: 'lumber', title: 'Haul a lumber load', about: 'Take fresh-cut boards to a building site. Hard hits cost you boards and pay.' }],
  food: [{ id: 'food_run', title: 'Run food orders', about: 'Pick up from a real kitchen, then make three drops while it is hot.' }],
  parcel: [{ id: 'parcel', title: 'Deliver four parcels', about: 'Four addresses around town, any speed you like.' }],
  race: [{ id: 'race', title: 'Street race', about: 'Five checkpoints on real streets against the clock. No need to stop.' }],
  tow: [{ id: 'tow', title: 'Repo a car', about: 'Find the car, hook it up and bring it back to the yard in one piece.' }],
  market: [{ id: 'hot_run', title: 'Make a hot run', about: 'Collect a package and lose the police on the way. Two stars once it is on board.' }],
};

export function jobOffers(city: Downtown | null, kind: CityVendor['kind'], vendor?: CityVendor): JobOffer[] {
  const offers = JOB_OFFERS[kind] ?? [];
  // A vendor with its own course offers that instead
  if (vendor?.offer && vendor.course) return offers.slice(0, 1).map((o) => ({ ...o, ...vendor.offer! }));
  return city ? offers.map((o) => (o.id === 'race' ? { ...o, title: RACES[city.id].offer } : o)) : offers;
}

/** Street food named for the city it is sold in: same prices, same effects. */
const LOCAL_FOOD: Partial<Record<CityId, Record<string, string>>> = {
  chicago_312: {
    brisket: 'Italian beef, dipped', burnt_ends: 'Beef and sausage combo', dumplings: 'Char dog, all the way', chili_oil: 'Extra sport peppers',
    poutine: 'Slice of deep dish', loaded: 'Whole deep dish pie', donuts: 'Cheese and caramel popcorn', coffee: 'Black coffee', samosas: 'Plate of pierogi', chai: 'Hot tea with lemon',
  },
  frayser_memphis: {
    brisket: 'Pulled pork sandwich', burnt_ends: 'Dry-rub ribs, full rack', dumplings: 'Half-dozen hot tamales', chili_oil: 'Extra hot sauce',
    poutine: 'Catfish basket', loaded: 'Catfish and shrimp platter', donuts: 'Peach cobbler', coffee: 'Black coffee', samosas: 'Six honey-gold wings', chai: 'Sweet tea',
  },
};

const pick = <T,>(list: T[]): T => list[Math.floor(Math.random() * list.length)];
const apart = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.abs(a.x - b.x) + Math.abs(a.z - b.z);

/** A real place of one of these kinds, within a street-distance band of a point. */
function place(city: Downtown, kinds: string[], near: { x: number; z: number }, min: number, max: number, not: CityPlace[] = []): CityPlace {
  const fits = (lo: number, hi: number) => city.places.filter((p) => kinds.includes(p.kind) && !not.includes(p) && apart(p, near) >= lo && apart(p, near) <= hi);
  for (const list of [fits(min, max), fits(min * 0.5, max * 1.8), fits(0, Infinity), city.places.filter((p) => !not.includes(p))]) if (list.length) return pick(list);
  throw new Error('No places on the map');
}
const stop = (p: CityPlace, label: string, done: string): CityStop => ({ label: `${label} ${p.name}`, x: p.x, z: p.z, done });

const FARE_TO = ['hotel', 'theatre', 'restaurant', 'casino', 'light_rail_station', 'museum', 'shopping_mall', 'hospital', 'library', 'nightclub', 'art_gallery', 'cinema', 'office', 'park', 'house', 'street_corner'];
const FARE_FROM = ['hotel', 'office', 'apartment_or_condo', 'light_rail_station', 'bar', 'restaurant', 'house'];

export function planCityJob(city: Downtown, id: CityJobId, from: { x: number; z: number }, vendor?: CityVendor): CityJobPlan {
  const finish = (plan: Omit<CityJobPlan, 'id' | 'pay' | 'seconds'> & { rate: number; base: number; pace: number }): CityJobPlan => {
    let far = 0;
    let at = from;
    for (const s of plan.stops) {
      far += apart(at, s);
      at = s;
    }
    const { rate, base, pace, ...rest } = plan;
    return { id, ...rest, pay: Math.round(base + far * rate), seconds: Math.round(20 + plan.stops.length * 8 + far / pace) };
  };
  if (vendor?.course?.length && vendor.courseRate && JOB_OFFERS[vendor.kind]?.[0]?.id === id) {
    const [base, rate, pace] = vendor.courseRate;
    return finish({ title: vendor.courseTitle ?? vendor.name, stops: vendor.course, base, rate, pace, rep: Math.round(30 + vendor.course.length * 8) });
  }
  switch (id) {
    case 'cab': {
      const a = place(city, FARE_FROM, from, 80, 600);
      const b = place(city, FARE_TO, a, 500, 1600, [a]);
      return finish({ title: 'Cab shift', stops: [stop(a, 'Pick up at', `"${b.name}, please."`), stop(b, 'Drop off at', 'Fare paid')], base: 70, rate: 0.16, pace: 11, rep: 12, fragile: 'Ride', repeat: true });
    }
    case 'lumber': {
      const site = place(city, ['apartment_or_condo', 'office', 'hardware_store', 'house'], from, 900, 2400);
      return finish({ title: 'Lumber haul', stops: [stop(site, 'Unload at', 'Boards signed for')], base: 260, rate: 0.26, pace: 10, rep: 40, fragile: 'Load' });
    }
    case 'food_run': {
      const kitchen = place(city, ['restaurant', 'fast_food', 'cafe', 'bakery'], from, 60, 500);
      const drops: CityPlace[] = [];
      for (let i = 0; i < 3; i++) drops.push(place(city, ['apartment_or_condo', 'office', 'hotel', 'house'], drops.at(-1) ?? kitchen, 250, 800, drops));
      return finish({ title: 'Food run', stops: [stop(kitchen, 'Collect at', 'Orders in the bag'), ...drops.map((d) => stop(d, 'Drop at', 'Still hot'))], base: 160, rate: 0.17, pace: 12, rep: 30 });
    }
    case 'parcel': {
      const drops: CityPlace[] = [];
      for (let i = 0; i < 4; i++) drops.push(place(city, ['office', 'bank', 'post_office', 'apartment_or_condo', 'school', 'library', 'pharmacy', 'house'], drops.at(-1) ?? from, 350, 1100, drops));
      return finish({ title: 'Parcel route', stops: drops.map((d) => stop(d, 'Deliver to', 'Signed for')), base: 200, rate: 0.17, pace: 12, rep: 38 });
    }
    case 'race': {
      const stops: CityStop[] = [];
      let at = from;
      for (let i = 0; i < 5; i++) {
        const list = city.spots.filter((s) => apart({ x: s[0], z: s[1] }, at) > 300 && !stops.some((t) => t.x === s[0] && t.z === s[1]));
        const s = pick(list.length ? list : city.spots);
        at = { x: s[0], z: s[1] };
        stops.push({ label: `Checkpoint on ${city.streetAt(s[0], s[1]) || 'the street'}`, x: s[0], z: s[1], done: `Checkpoint ${i + 1} of 5`, rolling: true });
      }
      return finish({ title: RACES[city.id].title, stops, base: 300, rate: 0.12, pace: 17, rep: 60 });
    }
    case 'tow': {
      const car = place(city, ['apartment_or_condo', 'hotel', 'bar', 'supermarket', 'house'], from, 500, 1500);
      const yard = vendor?.stop ?? [from.x, from.z];
      return finish({ title: 'Repo job', stops: [stop(car, 'Hook the car at', 'Hooked. Bring it in gently.'), { label: 'Back to the tow yard', x: yard[0], z: yard[1], done: 'Car in the yard' }], base: 240, rate: 0.16, pace: 10, rep: 35, fragile: 'Towed car' });
    }
    case 'hot_run': {
      // Outside Calgary these only ever use street corners, never someone's home, school or church
      const corners = city.places.some((p) => p.kind === 'street_corner') ? ['street_corner'] : null;
      const a = place(city, corners ?? ['bar', 'nightclub', 'convenience_store'], from, 300, 1000);
      const b = place(city, corners ?? ['light_rail_station', 'gas_station', 'park', 'supermarket'], a, 700, 1800, [a]);
      return finish({ title: 'Hot run', stops: [stop(a, 'Collect near', 'Got it. Police are on to you!'), stop(b, 'Lose it near', 'Package gone')], base: 420, rate: 0.28, pace: 12, rep: 70, heat: 2 });
    }
  }
}
