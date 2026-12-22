import { GAT_RP_MARKET_ITEMS } from './gatRpMuseImport';
import { LuaMarketCategory, LuaMarketItem, MapId } from './types';

/**
 * Vast Marketplace defined directly in editable Lua source code.
 * The in-browser Lua table & formula interpreter below parses and evaluates
 * this script at runtime so players can trade across Calgary, Chicago 312,
 * Atlanta 1017, and the 312-1017 Island Corridor — or live-edit the Lua code!
 */
export const DEFAULT_MARKETPLACE_LUA = `-- ============================================================================
-- CHINOOK / 312 / 1017 VAST MARKETPLACE ENGINE (LUA 5.4)
-- Edit district multipliers, tax rates, or add/rebalance items below and hit
-- "Run Lua Script" to hot-reload the live in-game economy.
-- ============================================================================

Marketplace = {
  version = "4.2-LUA",
  tradeTaxRate = 0.05,
  sellReturnRatio = 0.86,
  volatility = 0.14,

  -- Regional demand multipliers by active 3D map sector
  districtMultipliers = {
    bow_valley       = { Cargo = 0.85, Tuning = 1.00, Tactical = 1.05, Contraband = 1.18, Cosmetics = 1.00, District = 0.90 },
    downtown_calgary = { Cargo = 1.12, Tuning = 0.92, Tactical = 1.00, Contraband = 1.10, Cosmetics = 0.95, District = 1.05 },
    frayser_memphis  = { Cargo = 0.95, Tuning = 0.90, Tactical = 0.98, Contraband = 0.96, Cosmetics = 0.92, District = 1.12 },
    kananaskis_pass  = { Cargo = 1.24, Tuning = 1.08, Tactical = 0.90, Contraband = 1.28, Cosmetics = 1.15, District = 1.20 },
    chicago_312      = { Cargo = 1.05, Tuning = 0.88, Tactical = 0.95, Contraband = 0.84, Cosmetics = 0.90, District = 1.15 },
    atlanta_1017     = { Cargo = 0.92, Tuning = 0.85, Tactical = 0.92, Contraband = 0.82, Cosmetics = 0.88, District = 1.18 },
    island_312_1017  = { Cargo = 0.78, Tuning = 1.10, Tactical = 1.06, Contraband = 1.32, Cosmetics = 1.08, District = 1.26 },
  },

  -- Vast multi-region item registry (24 tradeable goods, kits, tuning parts & relics)
  items = {
    { id = "cedar_timber",      name = "Kiln-Dried Cedar Load",       category = "Cargo",      rarity = "Common",    basePrice = 240,  stock = 32, districtTag = "Calgary",  bonusType = "trade_good",       bonusValue = 1,   description = "Buy cheap in Bow Valley foothills and flip in Kananaskis or Downtown." },
    { id = "glacial_ice_core",  name = "Bow Glacial Coolant",         category = "Cargo",      rarity = "Rare",      basePrice = 520,  stock = 18, districtTag = "Calgary",  bonusType = "trade_good",       bonusValue = 1,   description = "High-purity mountain meltwater prized by 312 & 1017 tuning bays." },
    { id = "stampede_leather",  name = "Stampede Saddle Leather",     category = "Cosmetics",  rarity = "Rare",      basePrice = 640,  stock = 14, districtTag = "Calgary",  bonusType = "rep_boost",        bonusValue = 55,  description = "Hand-stitched Calgary cabin trim. Consume to earn +55 Street Rep." },
    { id = "chinook_turbo_kit", name = "Chinook Twin-Scroll Spool",   category = "Tuning",     rarity = "Epic",      basePrice = 1180, stock = 9,  districtTag = "Calgary",  bonusType = "nitro_pack",       bonusValue = 100, description = "Competition turbo cartridge. Consume to top off 100% Nitro & +80 Rep." },
    { id = "field_weld_kit",    name = "Alpine Rapid Weld Kit",       category = "Tactical",   rarity = "Common",    basePrice = 210,  stock = 40, districtTag = "All",      bonusType = "repair_kit",       bonusValue = 100, description = "Instant field chassis restoration to 100% integrity anywhere on the map." },
    { id = "loop_ecu_flash",    name = "312 Loop ECU Drift Chip",     category = "Tuning",     rarity = "Rare",      basePrice = 760,  stock = 16, districtTag = "312",      bonusType = "rep_boost",        bonusValue = 70,  description = "Chicago underground rev-limiter remap granting +70 Rep on install." },
    { id = "lake_michigan_ore", name = "Lake Michigan Steel Billets", category = "Cargo",      rarity = "Common",    basePrice = 340,  stock = 28, districtTag = "312",      bonusType = "trade_good",       bonusValue = 1,   description = "Heavy port steel freight shipped out of Navy Pier & Port 312." },
    { id = "bean_chrome_coat",  name = "Cloud Gate Mirror Polish",    category = "Cosmetics",  rarity = "Epic",      basePrice = 1350, stock = 7,  districtTag = "312",      bonusType = "rep_boost",        bonusValue = 130, description = "Liquid chrome finish inspired by The Bean. Grants +130 Prestige Rep." },
    { id = "fuugee_pine_resin", name = "Mt. Fuugee Tire Grip Resin",  category = "Tuning",     rarity = "Common",    basePrice = 310,  stock = 24, districtTag = "312",      bonusType = "nitro_pack",       bonusValue = 100, description = "High-friction compound harvested from Mt. Fuugee ridges." },
    { id = "peachtree_nitros",  name = "Peachtree 1017 Nitro Flask",  category = "Tuning",     rarity = "Rare",      basePrice = 590,  stock = 20, districtTag = "1017",     bonusType = "nitro_pack",       bonusValue = 100, description = "Atlanta highway-spec boost canister built for I-285 perimeter sprints." },
    { id = "hartsfield_jetfuel",name = "Hartsfield AvGas Drum",       category = "Cargo",      rarity = "Epic",      basePrice = 940,  stock = 12, districtTag = "1017",     bonusType = "trade_good",       bonusValue = 1,   description = "High-octane tarmac fuel traded between Atlanta 1017 and Island runways." },
    { id = "capitol_gold_seal", name = "404 Capitol Gold Medallion",  category = "District",   rarity = "Legendary", basePrice = 2400, stock = 4,  districtTag = "1017",     bonusType = "rep_boost",        bonusValue = 260, description = "Collector syndicate token from Downtown Atlanta. Grants +260 Rep." },
    { id = "geepee_wood_crate", name = "Geepee Backroads Crate",      category = "Contraband", rarity = "Rare",      basePrice = 680,  stock = 15, districtTag = "Geepee",   bonusType = "cash_boost",       bonusValue = 980, description = "Sealed smuggler manifest from The Backroads. Crack open for $980 payout." },
    { id = "port_312_manifest", name = "Port 312 Container Lot",      category = "Cargo",      rarity = "Epic",      basePrice = 1480, stock = 10, districtTag = "Island",   bonusType = "trade_good",       bonusValue = 1,   description = "Buy at Port 312 wholesale prices and haul to Kananaskis or Calgary for big margins." },
    { id = "runway_avionics",   name = "1017 Runway Radar Pod",       category = "Tactical",   rarity = "Epic",      basePrice = 1620, stock = 8,  districtTag = "Island",   bonusType = "weapon_overclock", bonusValue = 120, description = "Military-grade target lock optics. Consume for +120 Rep & full repair." },
    { id = "cryo_rail_cells",   name = "Frostbite Capacitor Pack",    category = "Tactical",   rarity = "Rare",      basePrice = 790,  stock = 14, districtTag = "Calgary",  bonusType = "weapon_overclock", bonusValue = 65,  description = "Overclocked glacier battery pack for roof-mounted rail & EMP turrets." },
    { id = "syndicate_cipher",  name = "Black-Market Ops Cipher",     category = "Contraband", rarity = "Epic",      basePrice = 1550, stock = 6,  districtTag = "312/1017", bonusType = "rep_boost",        bonusValue = 190, description = "Encrypted tactical dispatch unlocking +190 Rep immediately." },
    { id = "kananaskis_quartz", name = "Kananaskis Alpine Quartz",    category = "District",   rarity = "Rare",      basePrice = 860,  stock = 11, districtTag = "Calgary",  bonusType = "trade_good",       bonusValue = 1,   description = "Rare mountain mineral prized across coastal 312 & 1017 luxury markets." },
    { id = "drift_carbon_wing", name = "Carbon Aero Downforce Wing",  category = "Cosmetics",  rarity = "Rare",      basePrice = 890,  stock = 12, districtTag = "All",      bonusType = "rep_boost",        bonusValue = 85,  description = "Wind-tunnel rear wing forged for high-angle drift stability (+85 Rep)." },
    { id = "armored_skidplate", name = "Titanium Belly Skidplate",    category = "Tactical",   rarity = "Common",    basePrice = 430,  stock = 22, districtTag = "All",      bonusType = "repair_kit",       bonusValue = 100, description = "Bolted underbody armor plating that restores 100% hull integrity." },
    { id = "navy_pier_lantern", name = "Navy Pier Vintage Beacon",    category = "Cosmetics",  rarity = "Common",    basePrice = 470,  stock = 19, districtTag = "312",      bonusType = "rep_boost",        bonusValue = 45,  description = "Warm brass lakefront foglamp collectible (+45 Rep)." },
    { id = "perimeter_slicks",  name = "I-285 Semi-Slick Set",        category = "Tuning",     rarity = "Epic",      basePrice = 1290, stock = 9,  districtTag = "1017",     bonusType = "rep_boost",        bonusValue = 115, description = "Wide-shoulder Atlanta tarmac slicks built for 180 km/h drifts (+115 Rep)." },
    { id = "dreadnought_core",  name = "Avalanche Reactor Core",      category = "Contraband", rarity = "Legendary", basePrice = 3200, stock = 3,  districtTag = "Island",   bonusType = "cash_boost",       bonusValue = 4150,description = "Salvaged apex boss core. Broker instantly for a massive $4,150 bounty." },
    { id = "calgary_flame_pin", name = "Calgary Tower Crown Crest",   category = "District",   rarity = "Legendary", basePrice = 2150, stock = 5,  districtTag = "Calgary",  bonusType = "rep_boost",        bonusValue = 235, description = "Iconic red-rim tower insignia granting +235 elite reputation." },
  }
}

-- Pricing function specification:
-- finalPrice = floor(item.basePrice * districtMult[mapId][item.category] * waveFactor * (1 + tradeTaxRate))
`;

export interface ParsedLuaMarketplace {
  version: string;
  tradeTaxRate: number;
  sellReturnRatio: number;
  volatility: number;
  districtMultipliers: Record<string, Record<string, number>>;
  items: LuaMarketItem[];
  error: string | null;
  lineCount: number;
}

function stripLuaComments(src: string): string {
  return src
    .split('\n')
    .map((line) => {
      let inStr = false;
      let quoteChar = '';
      for (let i = 0; i < line.length - 1; i++) {
        const ch = line[i];
        if ((ch === '"' || ch === "'") && line[i - 1] !== '\\') {
          if (!inStr) {
            inStr = true;
            quoteChar = ch;
          } else if (ch === quoteChar) {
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

function parseNumberField(block: string, key: string, fallback: number): number {
  const re = new RegExp(`\\b${key}\\s*=\\s*(-?\\d+(?:\\.\\d+)?)`);
  const m = block.match(re);
  return m ? Number(m[1]) : fallback;
}

function parseStringField(block: string, key: string, fallback: string): string {
  const re = new RegExp(`\\b${key}\\s*=\\s*["']([^"']*)["']`);
  const m = block.match(re);
  return m ? m[1] : fallback;
}

function extractBraceBlock(src: string, anchorPattern: RegExp): string | null {
  const match = anchorPattern.exec(src);
  if (!match) return null;
  const startBrace = src.indexOf('{', match.index);
  if (startBrace === -1) return null;
  let depth = 0;
  let inStr = false;
  let quote = '';
  for (let i = startBrace; i < src.length; i++) {
    const ch = src[i];
    if ((ch === '"' || ch === "'") && src[i - 1] !== '\\') {
      if (!inStr) {
        inStr = true;
        quote = ch;
      } else if (ch === quote) {
        inStr = false;
      }
    }
    if (!inStr) {
      if (ch === '{') depth++;
      else if (ch === '}') {
        depth--;
        if (depth === 0) {
          return src.slice(startBrace + 1, i);
        }
      }
    }
  }
  return null;
}

/**
 * Parses and executes the Lua Marketplace table definitions cleanly in TypeScript
 * without eval/new Function (safe, deterministic, supports live player edits).
 */
export function evaluateLuaMarketplace(luaSource: string): ParsedLuaMarketplace {
  const lineCount = luaSource.split('\n').length;
  const clean = stripLuaComments(luaSource);

  const version = parseStringField(clean, 'version', '4.2-LUA');
  const tradeTaxRate = Math.max(0, Math.min(0.5, parseNumberField(clean, 'tradeTaxRate', 0.05)));
  const sellReturnRatio = Math.max(0.2, Math.min(1.2, parseNumberField(clean, 'sellReturnRatio', 0.86)));
  const volatility = Math.max(0, Math.min(0.45, parseNumberField(clean, 'volatility', 0.14)));

  const districtMultipliers: Record<string, Record<string, number>> = {};
  const dmBlock = extractBraceBlock(clean, /districtMultipliers\s*=/);
  if (dmBlock) {
    const mapRowRegex = /([a-zA-Z0-9_]+)\s*=\s*\{([^}]*)\}/g;
    let rowMatch: RegExpExecArray | null;
    while ((rowMatch = mapRowRegex.exec(dmBlock)) !== null) {
      const mapKey = rowMatch[1];
      const inner = rowMatch[2];
      const catMap: Record<string, number> = {};
      const pairRegex = /([a-zA-Z0-9_]+)\s*=\s*(\d+(?:\.\d+)?)/g;
      let pair: RegExpExecArray | null;
      while ((pair = pairRegex.exec(inner)) !== null) {
        catMap[pair[1]] = Number(pair[2]);
      }
      districtMultipliers[mapKey] = catMap;
    }
  }

  const items: LuaMarketItem[] = [];
  const itemsBlock = extractBraceBlock(clean, /items\s*=/);
  if (!itemsBlock) {
    return {
      version,
      tradeTaxRate,
      sellReturnRatio,
      volatility,
      districtMultipliers,
      items: [],
      error: 'Lua syntax error: Could not locate `items = { ... }` table.',
      lineCount,
    };
  }

  const entryRegex = /\{([^{}]+)\}/g;
  let itemMatch: RegExpExecArray | null;
  const validCategories: LuaMarketCategory[] = [
    'Tuning',
    'Cargo',
    'Tactical',
    'Cosmetics',
    'Contraband',
    'District',
  ];

  while ((itemMatch = entryRegex.exec(itemsBlock)) !== null) {
    const entry = itemMatch[1];
    const id = parseStringField(entry, 'id', '');
    const name = parseStringField(entry, 'name', '');
    if (!id || !name) continue;

    const rawCat = parseStringField(entry, 'category', 'Cargo') as LuaMarketCategory;
    const category: LuaMarketCategory = validCategories.includes(rawCat) ? rawCat : 'Cargo';
    const rawRarity = parseStringField(entry, 'rarity', 'Common');
    const rarity = (
      ['Common', 'Rare', 'Epic', 'Legendary'].includes(rawRarity) ? rawRarity : 'Common'
    ) as LuaMarketItem['rarity'];
    const rawBonus = parseStringField(entry, 'bonusType', 'trade_good');
    const bonusType = (
      ['cash_boost', 'rep_boost', 'repair_kit', 'nitro_pack', 'trade_good', 'weapon_overclock'].includes(rawBonus)
        ? rawBonus
        : 'trade_good'
    ) as LuaMarketItem['bonusType'];

    items.push({
      id,
      name,
      category,
      rarity,
      basePrice: Math.max(10, Math.round(parseNumberField(entry, 'basePrice', 200))),
      stock: Math.max(1, Math.round(parseNumberField(entry, 'stock', 10))),
      districtTag: parseStringField(entry, 'districtTag', 'All'),
      bonusType,
      bonusValue: Math.max(1, Math.round(parseNumberField(entry, 'bonusValue', 1))),
      description: parseStringField(entry, 'description', 'Marketplace trade item.'),
    });
  }

  if (items.length === 0) {
    return {
      version,
      tradeTaxRate,
      sellReturnRatio,
      volatility,
      districtMultipliers,
      items: [],
      error: 'Lua parser found 0 valid item entries inside `Marketplace.items`.',
      lineCount,
    };
  }

  const existingIds = new Set(items.map((x) => x.id));
  for (const importedItem of GAT_RP_MARKET_ITEMS) {
    if (!existingIds.has(importedItem.id)) {
      items.push(importedItem);
    }
  }

  return {
    version,
    tradeTaxRate,
    sellReturnRatio,
    volatility,
    districtMultipliers,
    items,
    error: null,
    lineCount,
  };
}

export function computeLuaMarketPrice(
  market: ParsedLuaMarketplace,
  item: LuaMarketItem,
  mapId: MapId,
  tickSeed: number,
): { buyPrice: number; sellPrice: number; trendPct: number } {
  const districtMult = market.districtMultipliers[mapId]?.[item.category] ?? 1.0;
  // Deterministic sinusoidal wave per item & market tick
  let hash = 0;
  for (let i = 0; i < item.id.length; i++) {
    hash = (hash * 31 + item.id.charCodeAt(i)) % 997;
  }
  const wave = Math.sin(tickSeed * 0.7 + hash * 0.13) * market.volatility;
  const rawPrice = item.basePrice * districtMult * (1 + wave);
  const buyPrice = Math.max(15, Math.floor(rawPrice * (1 + market.tradeTaxRate)));
  const sellPrice = Math.max(10, Math.floor(rawPrice * market.sellReturnRatio));
  const trendPct = Math.round((districtMult * (1 + wave) - 1) * 100);
  return { buyPrice, sellPrice, trendPct };
}
