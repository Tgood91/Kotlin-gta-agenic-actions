export type MapId =
  | 'bow_valley'
  | 'downtown_calgary'
  | 'frayser_memphis'
  | 'kananaskis_pass'
  | 'chicago_312'
  | 'atlanta_1017'
  | 'island_312_1017';

/** A car bought on the marketplace: "market:" and its marketplace id. */
export type MarketCarId = `market:${string}`;

export type VehicleId =
  | MarketCarId
  | 'chinook_pickup'
  | 'banff_rally'
  | 'bow_interceptor'
  | 'stampede_rig'
  | 'kananaskis_snowcat'
  | 'zipzapGT'
  | 'tummyTruck'
  | 'nightRunner'
  | 'grt777';

export type WeaponId =
  | 'autocannon'
  | 'rail_slug'
  | 'mortar_rockets'
  | 'emp_arc'
  | 'bushidoCarbine'
  | 'harborShotgun'
  | 'blackdraco'
  | 'mini223';

export type OnFootWeaponId =
  | 'baretta9'
  | 'glizzy19'
  | 'mozzburg300'
  | 'mini14_223'
  | 'black_draco_762'
  | 'stampede_3030'
  | 'winchesstar300'
  | 'rpeeg'
  | 'carbine223'
  | 'mini14_wood';

export interface OnFootWeaponSpec {
  id: OnFootWeaponId;
  name: string;
  category: string;
  magSize: number;
  damage: number;
  vsTeflon: number;
  ignoresArmour: boolean;
  fireMode: string;
  fireInterval: number;
  reloadTime: number;
  projectileSpeed: number;
  range: number;
  pellets: number;
  splashRadius: number;
  price: number;
  color: string;
  notes: string;
  stars?: number;
  betaFree?: boolean;
  /** Only from the marketplace, never for in-game Silver. */
  marketOnly?: boolean;
}

export type UpgradeKey = 'engine' | 'tires' | 'nitro' | 'armor' | 'weapon';

export type GameMode = 'title' | 'playing';

export type ModalType = 'none' | 'garage' | 'map' | 'pause' | 'photo' | 'vendor' | 'controls';

export type GarageTab = 'vehicles' | 'upgrades' | 'aftermarket' | 'weapons' | 'jobs' | 'ops' | 'marketplace';

export type PhotoFilterId =
  | 'none'
  | 'cinematic'
  | 'chinook_gold'
  | 'alpine_noir'
  | 'vintage_film'
  | 'cyber_403'
  | 'warm_sepia'
  | 'frost_blue';

export interface PhotoSettings {
  filter: PhotoFilterId;
  dofEnabled: boolean;
  focusDistance: number; // meters
  aperture: number; // 0..100 blur strength
  fov: number; // 18..75 deg
  exposure: number; // 0.6..1.5
  vignette: number; // 0..100
  grain: number; // 0..60
  letterbox: boolean;
  showGrid: boolean;
  frozen: boolean;
  showUi: boolean;
}

export interface VehicleSpec {
  id: VehicleId;
  name: string;
  classLabel: string;
  description: string;
  price: number;
  repRequired: number;
  topSpeed: number; // world units/sec
  accel: number;
  handling: number;
  driftControl: number;
  maxHp: number;
  armorScale: number;
  defaultColor: string;
  accentColor: string;
}

export interface WeaponSpec {
  id: WeaponId;
  name: string;
  typeLabel: string;
  description: string;
  price: number;
  repRequired: number;
  damage: number;
  fireInterval: number; // seconds
  projectileSpeed: number;
  range: number;
  splashRadius: number;
  slowDuration: number;
  color: string;
}

export interface UpgradeSpec {
  key: UpgradeKey;
  name: string;
  description: string;
  maxLevel: number;
  baseCost: number;
  costStep: number;
  bonusPerLevelLabel: string;
}

export type AftermarketPartId =
  | 'sport_intake'
  | 'nitro_injector'
  | 'competition_tires'
  | 'rollcage_plate'
  | 'turret_brace'
  | 'turret_coolant';

export type AftermarketCategory = 'drivetrain' | 'chassis' | 'weapon';

/** A bolt-on part. Each installed part adds one tier to the stat it names, on the vehicle it is fitted to. */
export interface AftermarketPartSpec {
  id: AftermarketPartId;
  name: string;
  description: string;
  category: AftermarketCategory;
  stat: UpgradeKey;
  price: number;
  bonusLabel: string;
}

export interface PaintSwatch {
  id: string;
  name: string;
  hex: string;
}

export interface CalgaryMapInfo {
  id: MapId;
  name: string;
  region: string;
  elevation: string;
  description: string;
  highlights: string[];
  worldRadius: number;
  skyColor: number;
  fogColor: number;
  fogDensity: number;
  sunColor: number;
  hemiSky: number;
  hemiGround: number;
  spawnPos: [number, number];
  garagePos: [number, number];
}

export type JobKind = 'delivery' | 'courier' | 'drift_trial' | 'barricade_clear';

export interface JobSpec {
  id: string;
  title: string;
  mapId: MapId;
  kind: JobKind;
  description: string;
  rewardCash: number;
  rewardRep: number;
  timeLimit: number; // seconds
  targetCount: number; // checkpoints, barricades, or drift points
}

export type OpKind = 'convoy' | 'jammers' | 'siege' | 'boss';

export interface OpSpec {
  id: string;
  title: string;
  mapId: MapId;
  kind: OpKind;
  difficulty: 'Standard' | 'Elevated' | 'High Risk' | 'Apex';
  description: string;
  rewardCash: number;
  rewardRep: number;
  repRequired: number;
  enemyCount: number;
}

export type LuaMarketCategory = 'Tuning' | 'Cargo' | 'Tactical' | 'Cosmetics' | 'Contraband' | 'District';

export interface LuaMarketItem {
  id: string;
  name: string;
  category: LuaMarketCategory;
  rarity: 'Common' | 'Rare' | 'Epic' | 'Legendary';
  basePrice: number;
  stock: number;
  districtTag: string;
  bonusType: 'cash_boost' | 'rep_boost' | 'repair_kit' | 'nitro_pack' | 'trade_good' | 'weapon_overclock';
  bonusValue: number;
  description: string;
}

export interface SaveData {
  cash: number;
  rep: number;
  bestDriftCombo: number;
  totalDriftEarned: number;
  jobsCompleted: number;
  opsCompleted: number;
  ownedVehicles: VehicleId[];
  equippedVehicle: VehicleId;
  vehiclePaint: Record<VehicleId, string>;
  ownedWeapons: WeaponId[];
  equippedWeapon: WeaponId;
  ownedOnFootWeapons: OnFootWeaponId[];
  equippedOnFootWeapon: OnFootWeaponId;
  hasTeflonArmour: boolean;
  upgrades: Record<UpgradeKey, number>;
  /** Bolt-on parts fitted to each vehicle, keyed by vehicle id. */
  aftermarketParts: Record<string, AftermarketPartId[]>;
  currentMap: MapId;
  marketInventory: Record<string, number>;
  /** The wallet signed in to the marketplace, and what it owned at the last check. */
  marketWallet: string | null;
  marketItems: Record<string, number>;
  luaScriptOverride: string | null;
  customContentLuaOverride: string | null;
}

export interface ActiveMissionSnapshot {
  kind: 'job' | 'op';
  id: string;
  title: string;
  objective: string;
  progress: number;
  target: number;
  timeRemaining: number | null; // null if untimed
  targetX: number | null;
  targetZ: number | null;
}

export interface MiniMapEntity {
  x: number;
  z: number;
  kind: 'garage' | 'objective' | 'enemy' | 'boss' | 'landmark';
  label?: string;
}

export type CameraViewMode = 'chase' | 'hood' | 'iso';

export interface HudSnapshot {
  speedKmh: number;
  hp: number;
  maxHp: number;
  nitro: number; // 0..100
  isDrifting: boolean;
  driftScore: number;
  driftMultiplier: number;
  driftAngleDeg: number;
  driftDurationSec: number;
  driftTimerRatio: number; // 0..1
  cash: number;
  rep: number;
  equippedWeapon: WeaponId;
  weaponCooldownRatio: number; // 0..1 ready=1
  isOnFoot: boolean;
  nearVehicle: boolean;
  nearStealableCar: boolean;
  equippedOnFootWeapon: OnFootWeaponId;
  onFootAmmo: number;
  onFootMagSize: number;
  isReloading: boolean;
  hasTeflonArmour: boolean;
  wantedLevel: number; // 0..5 GTA stars
  cameraMode: CameraViewMode;
  nearGarage: boolean;
  /** Real-street maps only */
  nearVendor: { id: string; name: string; icon: string } | null;
  street: string;
  quadrant: string;
  route: Array<[number, number]> | null;
  playerX: number;
  playerZ: number;
  playerHeading: number;
  worldRadius: number;
  mapId: MapId;
  activeMission: ActiveMissionSnapshot | null;
  entities: MiniMapEntity[];
  toast: { text: string; tone: 'cash' | 'warn' | 'info' | 'op'; id: number } | null;
  muted: boolean;
  isWrecked: boolean;
}
