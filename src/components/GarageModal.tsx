import React, { useMemo, useState } from 'react';
import { Code2, Crosshair, Play, RotateCcw, Search, Shield, Wrench, X } from 'lucide-react';
import {
  AFTERMARKET_PARTS,
  AFTERMARKET_TIER_CAP_OVER_MAX,
  effectiveUpgradeLevels,
  getMapInfo,
  getUpgradeCost,
  getVehicleSpec,
  JOBS,
  OPS,
  PAINT_SWATCHES,
  UPGRADES,
  VEHICLES,
  WEAPONS,
} from '../game/catalog';
import {
  executeCustomContentLua,
  GAT_RP_MUSE_CUSTOM_CONTENT_LUA,
} from '../game/gatRpMuseImport';
import {
  ECONOMY,
  JDM_BEHEMOTH_8,
  JDM_CATALOG_6,
  STANDALONE_SHOPS,
  TEFLON_PRICES,
  VEHICLE_SPEEDS_MS,
  WIRED_WEAPONS,
} from '../game/calgaryCore';
import { runGoldenParitySuite } from '../game/goldenParity';
import {
  computeLuaMarketPrice,
  DEFAULT_MARKETPLACE_LUA,
  evaluateLuaMarketplace,
} from '../game/luaMarketplace';
import {
  BASE_SEPOLIA_EXPLORER,
  buildEip712Payload,
  computeManifestSha256,
  DeployedContractRefs,
  isValidEvmAddress,
  loadContractRefs,
  saveContractRefs,
  verifyMarketplaceIntegrity,
} from '../game/marketplaceVerification';
import { ON_FOOT_WEAPONS, TEFLON_ARMOUR_SPEC } from '../game/onFootWeapons';
import {
  AftermarketPartId,
  AftermarketPartSpec,
  GarageTab,
  LuaMarketCategory,
  LuaMarketItem,
  OnFootWeaponId,
  SaveData,
  UpgradeKey,
  VehicleId,
  WeaponId,
} from '../game/types';

import { boughtWeapon, ownsFootWeapon } from '../game/marketItems';
import { MarketItemsPanel } from './MarketItemsPanel';
import { Showroom } from './Showroom';

interface GarageModalProps {
  save: SaveData;
  activeTab: GarageTab;
  onTabChange: (tab: GarageTab) => void;
  onClose: () => void;
  onSelectOrBuyVehicle: (id: VehicleId) => void;
  onSetPaint: (hex: string) => void;
  onBuyUpgrade: (key: UpgradeKey) => void;
  onBuyAftermarketPart: (id: AftermarketPartId) => void;
  onSelectOrBuyWeapon: (id: WeaponId) => void;
  onSelectOrBuyOnFootWeapon: (id: OnFootWeaponId) => void;
  onBuyTeflonArmour: () => void;
  onRepairVehicle: () => void;
  onLinkMarket: (wallet: string | null, items: Record<string, number>) => void;
  onStartJob: (jobId: string) => void;
  onStartOp: (opId: string) => void;
  onBuyLuaItem: (item: LuaMarketItem, buyPrice: number) => void;
  onSellLuaItem: (item: LuaMarketItem, sellPrice: number) => void;
  onUseLuaItem: (item: LuaMarketItem) => void;
  onSaveLuaScript: (script: string | null) => void;
  onSaveCustomContentLua: (script: string | null) => void;
}

const MARKET_CATEGORIES: Array<'All' | LuaMarketCategory> = [
  'All',
  'Cargo',
  'Tuning',
  'Tactical',
  'Cosmetics',
  'Contraband',
  'District',
];

export const GarageModal: React.FC<GarageModalProps> = ({
  save,
  activeTab,
  onTabChange,
  onClose,
  onSelectOrBuyVehicle,
  onSetPaint,
  onBuyUpgrade,
  onBuyAftermarketPart,
  onSelectOrBuyWeapon,
  onSelectOrBuyOnFootWeapon,
  onBuyTeflonArmour,
  onRepairVehicle,
  onLinkMarket,
  onStartJob,
  onStartOp,
  onBuyLuaItem,
  onSellLuaItem,
  onUseLuaItem,
  onSaveLuaScript,
  onSaveCustomContentLua,
}) => {
  const [weaponSubTab, setWeaponSubTab] = useState<'onfoot' | 'turrets'>('onfoot');
  const [marketCategory, setMarketCategory] = useState<'All' | LuaMarketCategory>('All');
  const [marketSearch, setMarketSearch] = useState('');
  const [luaView, setLuaView] = useState<'none' | 'market_lua' | 'gatekeeper_lua' | 'core_parity' | 'contracts'>('none');
  const [luaDraft, setLuaDraft] = useState(save.luaScriptOverride ?? DEFAULT_MARKETPLACE_LUA);
  const [gatekeeperDraft, setGatekeeperDraft] = useState(
    save.customContentLuaOverride ?? GAT_RP_MUSE_CUSTOM_CONTENT_LUA,
  );
  const [marketTick, setMarketTick] = useState(1);
  const [contractRefs, setContractRefs] = useState<DeployedContractRefs>(() => loadContractRefs());
  const [manifestHash, setManifestHash] = useState<string | null>(null);
  const [copiedNote, setCopiedNote] = useState<string | null>(null);

  const activeLuaSource = save.luaScriptOverride ?? DEFAULT_MARKETPLACE_LUA;
  const parsedMarket = useMemo(() => evaluateLuaMarketplace(activeLuaSource), [activeLuaSource]);
  const draftCheck = useMemo(() => evaluateLuaMarketplace(luaDraft), [luaDraft]);
  const gatekeeperResult = useMemo(() => executeCustomContentLua(gatekeeperDraft), [gatekeeperDraft]);
  const parityReport = useMemo(() => runGoldenParitySuite(), []);
  const verificationReport = useMemo(
    () => verifyMarketplaceIntegrity(parsedMarket.items, contractRefs),
    [parsedMarket.items, contractRefs],
  );

  const updateContractRef = (key: keyof DeployedContractRefs, value: string) => {
    setContractRefs((prev) => {
      const next = { ...prev, [key]: value };
      saveContractRefs(next);
      return next;
    });
    setManifestHash(null);
  };

  const handleComputeDigest = async () => {
    const hash = await computeManifestSha256(parsedMarket.items, contractRefs);
    setManifestHash(hash);
  };

  const handleDownloadManifest = () => {
    const eip712 = buildEip712Payload(contractRefs);
    const body = JSON.stringify(
      {
        ...verificationReport,
        manifestSha256: manifestHash,
        contracts: contractRefs,
        eip712TypedData: eip712,
      },
      null,
      2,
    );
    const blob = new Blob([body], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'calgary-gta-base-sepolia-manifest.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCopyEip712 = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(buildEip712Payload(contractRefs), null, 2));
      setCopiedNote('Copied EIP-712 JSON');
      window.setTimeout(() => setCopiedNote(null), 1800);
    } catch {
      setCopiedNote('Copy blocked');
      window.setTimeout(() => setCopiedNote(null), 1800);
    }
  };

  const currentMapInfo = getMapInfo(save.currentMap);

  const filteredMarketItems = useMemo(() => {
    const q = marketSearch.trim().toLowerCase();
    return parsedMarket.items.filter((item) => {
      if (marketCategory !== 'All' && item.category !== marketCategory) return false;
      if (q && !item.name.toLowerCase().includes(q) && !item.districtTag.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [parsedMarket.items, marketCategory, marketSearch]);

  const tabs: Array<{ id: GarageTab; label: string }> = [
    { id: 'vehicles', label: 'Vehicles' },
    { id: 'upgrades', label: 'Upgrades' },
    { id: 'aftermarket', label: 'Aftermarket' },
    { id: 'weapons', label: 'Weapons' },
    { id: 'jobs', label: 'Jobs' },
    { id: 'ops', label: 'Tactical Ops' },
    { id: 'marketplace', label: 'Lua Marketplace' },
  ];

  const fittedHere = save.aftermarketParts[save.equippedVehicle] ?? [];
  const equippedVehicleName = getVehicleSpec(save.equippedVehicle).name;
  const chassisParts = AFTERMARKET_PARTS.filter((p) => p.category !== 'weapon');
  const turretParts = AFTERMARKET_PARTS.filter((p) => p.category === 'weapon');

  const renderPartCard = (part: AftermarketPartSpec) => {
    const installed = fittedHere.includes(part.id);
    const shopSpec = UPGRADES.find((u) => u.key === part.stat);
    const cap = (shopSpec?.maxLevel ?? 0) + AFTERMARKET_TIER_CAP_OVER_MAX;
    const atCap = effectiveUpgradeLevels(save, save.equippedVehicle)[part.stat] >= cap;
    const canAfford = save.cash >= part.price;
    return (
      <div
        key={part.id}
        className="p-4 rounded-xl border border-white/10 bg-[#182128] flex flex-col justify-between"
      >
        <div>
          <div className="flex items-baseline justify-between gap-2">
            <h4 className="font-display text-base font-bold text-[#f6f3ed]">{part.name}</h4>
            <span className="text-[11px] uppercase tracking-wide text-[#9cb0be]">{part.category}</span>
          </div>
          <p className="text-xs text-[#b5c2cb] mt-1.5 leading-relaxed">{part.description}</p>
          <div className="mt-2 text-[11px] text-[#9cb0be]">{part.bonusLabel}</div>
        </div>

        <div className="mt-4 pt-3 border-t border-white/8 flex items-center justify-between gap-2">
          <span className="text-xs font-mono-num text-[#d8e1e7]">
            {installed ? `Fitted to ${equippedVehicleName}` : `${part.price.toLocaleString()} Silver`}
          </span>
          <button
            type="button"
            disabled={installed || atCap || !canAfford}
            onClick={() => onBuyAftermarketPart(part.id)}
            className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              installed || atCap
                ? 'bg-white/8 text-[#9cb0be] cursor-default'
                : canAfford
                  ? 'bg-[#e89b3c] hover:bg-[#f2aa4e] text-[#11171c] cursor-pointer'
                  : 'bg-white/6 text-white/35 cursor-not-allowed'
            }`}
          >
            {installed ? 'Fitted' : atCap ? 'Maxed' : 'Fit'}
          </button>
        </div>
      </div>
    );
  };

  const handleRunLua = () => {
    if (draftCheck.error) return;
    onSaveLuaScript(luaDraft);
    setMarketTick((t) => t + 1);
  };

  const handleResetLua = () => {
    setLuaDraft(DEFAULT_MARKETPLACE_LUA);
    onSaveLuaScript(null);
    setMarketTick((t) => t + 1);
  };

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-4 md:p-6"
      style={{ backgroundColor: 'rgba(8, 12, 16, 0.78)' }}
    >
      <div
        className="w-full max-w-5xl max-h-[88vh] rounded-xl border border-white/14 flex flex-col overflow-hidden"
        style={{ backgroundColor: '#131a20' }}
      >
        {/* Top Modal Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-4 border-b border-white/10">
          <div className="flex items-center gap-3">
            <Wrench className="w-5 h-5 text-[#e89b3c]" />
            <div>
              <h2 className="font-display text-lg font-bold text-[#f6f3ed] leading-tight">
                Alpine Garage &amp; Trade Hub
              </h2>
              <p className="text-xs text-[#9ab0be] mt-0.5 font-mono-num">
                {save.cash.toLocaleString()} Silver · {save.rep} Rep · Active Sector: {currentMapInfo.name}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onRepairVehicle}
              className="px-3.5 py-2 rounded-lg bg-white/8 hover:bg-white/14 text-xs font-semibold text-[#e6edf2] transition-colors cursor-pointer whitespace-nowrap"
            >
              Pay &apos;n&apos; Spray · Repair &amp; Clear Stars
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg bg-white/8 hover:bg-white/14 text-[#c7d3dc] hover:text-white transition-colors cursor-pointer"
              aria-label="Close Garage"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Segmented Navigation Bar */}
        <div className="px-6 py-3 border-b border-white/8 flex items-center gap-1.5 overflow-x-auto">
          {tabs.map((t) => {
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => onTabChange(t.id)}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#e89b3c] text-[#11171c]'
                    : 'bg-white/5 text-[#b8c6d0] hover:bg-white/10 hover:text-white'
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto alpine-scroll p-6">
          {activeTab === 'marketplace' && <MarketItemsPanel save={save} onLink={onLinkMarket} onDrive={onSelectOrBuyVehicle} onEquip={onSelectOrBuyOnFootWeapon} />}
          {(activeTab === 'vehicles' || activeTab === 'weapons' || activeTab === 'marketplace') && (
            <Showroom set={activeTab === 'vehicles' ? 'garage' : activeTab === 'weapons' ? 'weapons' : 'market'} save={save} />
          )}

          {/* TAB 1: VEHICLES & PAINT */}
          {activeTab === 'vehicles' && (
            <div className="space-y-6">
              <div>
                <h3 className="text-xs font-semibold text-[#9fb2bf] mb-2.5">
                  Equipped Vehicle Paint Finish
                </h3>
                <div className="flex flex-wrap items-center gap-2.5">
                  {PAINT_SWATCHES.map((sw) => {
                    const isCurrent = save.vehiclePaint[save.equippedVehicle] === sw.hex;
                    return (
                      <button
                        key={sw.id}
                        type="button"
                        onClick={() => onSetPaint(sw.hex)}
                        className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-medium cursor-pointer transition-colors ${
                          isCurrent
                            ? 'border-[#e89b3c] bg-white/10 text-white'
                            : 'border-white/10 bg-white/4 text-[#b8c5ce] hover:bg-white/8'
                        }`}
                      >
                        <span
                          className="w-3.5 h-3.5 rounded-sm border border-white/25"
                          style={{ backgroundColor: sw.hex }}
                        />
                        <span>{sw.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {VEHICLES.map((v) => {
                  const owned = save.ownedVehicles.includes(v.id);
                  const equipped = save.equippedVehicle === v.id;
                  const canAfford = save.cash >= v.price && save.rep >= v.repRequired;
                  return (
                    <div
                      key={v.id}
                      className={`p-4 rounded-xl border flex flex-col justify-between ${
                        equipped
                          ? 'border-[#e89b3c]/70 bg-[#1a242c]'
                          : 'border-white/10 bg-[#182128]'
                      }`}
                    >
                      <div>
                        <div className="flex items-baseline justify-between gap-2">
                          <h4 className="font-display text-base font-bold text-[#f6f3ed]">{v.name}</h4>
                          <span className="text-xs text-[#9cb0be]">{v.classLabel}</span>
                        </div>
                        <p className="text-xs text-[#b5c2cb] mt-1.5 leading-relaxed">{v.description}</p>
                        <div className="mt-3 grid grid-cols-4 gap-2 text-[11px] font-mono-num text-[#d5dee4]">
                          <div>
                            <div className="text-[#8ba0ae]">Speed</div>
                            <div>{Math.round(v.topSpeed * 3.8)} km/h</div>
                          </div>
                          <div>
                            <div className="text-[#8ba0ae]">Accel</div>
                            <div>{v.accel}</div>
                          </div>
                          <div>
                            <div className="text-[#8ba0ae]">Drift</div>
                            <div>{Math.round(v.driftControl * 100)}%</div>
                          </div>
                          <div>
                            <div className="text-[#8ba0ae]">Hull</div>
                            <div>{v.maxHp} HP</div>
                          </div>
                        </div>
                      </div>

                      <div className="mt-4 pt-3 border-t border-white/8 flex items-center justify-between gap-2">
                        <span className="text-xs font-mono-num text-[#d7e0e6]">
                          {owned
                            ? equipped
                              ? 'Currently Equipped'
                              : 'Owned in Garage'
                            : `${v.price.toLocaleString()} Silver${v.repRequired > 0 ? ` · ${v.repRequired} Rep` : ''}`}
                        </span>
                        <button
                          type="button"
                          disabled={equipped || (!owned && !canAfford)}
                          onClick={() => onSelectOrBuyVehicle(v.id)}
                          className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                            equipped
                              ? 'bg-white/10 text-[#9cb0be] cursor-default'
                              : owned
                                ? 'bg-[#e89b3c] hover:bg-[#f2aa4e] text-[#11171c] cursor-pointer'
                                : canAfford
                                  ? 'bg-[#e89b3c] hover:bg-[#f2aa4e] text-[#11171c] cursor-pointer'
                                  : 'bg-white/6 text-white/35 cursor-not-allowed'
                          }`}
                        >
                          {equipped ? 'Active' : owned ? 'Equip' : 'Purchase'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 2: SHOP UPGRADES */}
          {activeTab === 'upgrades' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {UPGRADES.map((u) => {
                const level = save.upgrades[u.key];
                const isMax = level >= u.maxLevel;
                const cost = getUpgradeCost(u, level);
                const canAfford = save.cash >= cost;
                return (
                  <div
                    key={u.key}
                    className="p-4 rounded-xl border border-white/10 bg-[#182128] flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-baseline justify-between gap-2">
                        <h4 className="font-display text-base font-bold text-[#f6f3ed]">{u.name}</h4>
                        <span className="text-xs font-mono-num text-[#e89b3c]">
                          Lv.{level}/{u.maxLevel}
                        </span>
                      </div>
                      <p className="text-xs text-[#b5c2cb] mt-1.5 leading-relaxed">{u.description}</p>
                      <div className="mt-3 flex gap-1.5">
                        {Array.from({ length: u.maxLevel }).map((_, i) => (
                          <div
                            key={i}
                            className={`h-1.5 flex-1 rounded-sm ${
                              i < level ? 'bg-[#e89b3c]' : 'bg-white/10'
                            }`}
                          />
                        ))}
                      </div>
                      <div className="mt-2 text-[11px] text-[#9cb0be]">{u.bonusPerLevelLabel} per tier</div>
                    </div>

                    <div className="mt-4 pt-3 border-t border-white/8 flex items-center justify-between">
                      <span className="text-xs font-mono-num text-[#d8e1e7]">
                        {isMax ? 'Max Level' : `${cost.toLocaleString()} Silver`}
                      </span>
                      <button
                        type="button"
                        disabled={isMax || !canAfford}
                        onClick={() => onBuyUpgrade(u.key)}
                        className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                          isMax
                            ? 'bg-white/8 text-[#9cb0be] cursor-default'
                            : canAfford
                              ? 'bg-[#e89b3c] hover:bg-[#f2aa4e] text-[#11171c] cursor-pointer'
                              : 'bg-white/6 text-white/35 cursor-not-allowed'
                        }`}
                      >
                        {isMax ? 'Maxed' : 'Upgrade'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* TAB: AFTERMARKET BOLT-ON PARTS (fitted to the equipped vehicle) */}
          {activeTab === 'aftermarket' && (
            <div className="space-y-4">
              <p className="text-xs text-[#b5c2cb] leading-relaxed">
                Parts are fitted to <span className="text-[#f6f3ed] font-semibold">{equippedVehicleName}</span>, the
                vehicle you are driving. Each part adds one tier to its stat on that vehicle only.
              </p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">{chassisParts.map(renderPartCard)}</div>
            </div>
          )}

          {/* TAB 3: WEAPONS (ON-FOOT FIREARMS + MOUNTED TURRETS) */}
          {activeTab === 'weapons' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/10">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setWeaponSubTab('onfoot')}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
                      weaponSubTab === 'onfoot'
                        ? 'bg-[#e89b3c] text-[#11171c]'
                        : 'bg-white/6 text-[#b8c6d0] hover:bg-white/12 hover:text-white'
                    }`}
                  >
                    <Crosshair className="w-3.5 h-3.5" />
                    <span>On-Foot Firearms · WEAPONS-SPECS.md ({ON_FOOT_WEAPONS.length})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setWeaponSubTab('turrets')}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                      weaponSubTab === 'turrets'
                        ? 'bg-[#e89b3c] text-[#11171c]'
                        : 'bg-white/6 text-[#b8c6d0] hover:bg-white/12 hover:text-white'
                    }`}
                  >
                    Vehicle Turrets ({WEAPONS.length})
                  </button>
                </div>
                <span className="text-[11px] font-mono-num text-[#9cb0be]">
                  Press V to step out · 1–8 to switch · R to reload
                </span>
              </div>

              {weaponSubTab === 'onfoot' ? (
                <div className="space-y-4">
                  {/* Teflon Armour Vest Card */}
                  <div
                    className={`p-4 rounded-xl border flex flex-wrap items-center justify-between gap-4 ${
                      save.hasTeflonArmour
                        ? 'border-[#5ec8f2]/65 bg-[#16232d]'
                        : 'border-white/12 bg-[#182128]'
                    }`}
                  >
                    <div className="flex items-start gap-3 max-w-2xl">
                      <Shield className="w-5 h-5 text-[#7cc6e8] shrink-0 mt-0.5" />
                      <div>
                        <div className="flex items-center gap-2.5 flex-wrap">
                          <h4 className="font-display text-base font-bold text-[#f6f3ed]">
                            {TEFLON_ARMOUR_SPEC.name}
                          </h4>
                          <span className="text-xs font-mono-num text-[#7cc6e8]">
                            -{TEFLON_ARMOUR_SPEC.damageReductionPct}% Incoming Damage
                          </span>
                        </div>
                        <p className="text-xs text-[#b5c2cb] mt-1 leading-relaxed">
                          {TEFLON_ARMOUR_SPEC.description}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <span className="text-xs font-mono-num text-[#f0b254] font-bold">
                        {save.hasTeflonArmour
                          ? 'Equipped'
                          : `${TEFLON_ARMOUR_SPEC.cashPrice.toLocaleString()} Silver`}
                      </span>
                      <button
                        type="button"
                        disabled={save.hasTeflonArmour || save.cash < TEFLON_ARMOUR_SPEC.cashPrice}
                        onClick={onBuyTeflonArmour}
                        className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                          save.hasTeflonArmour
                            ? 'bg-white/10 text-[#9cb0be] cursor-default'
                            : save.cash >= TEFLON_ARMOUR_SPEC.cashPrice
                              ? 'bg-[#e89b3c] hover:bg-[#f2aa4e] text-[#11171c] cursor-pointer'
                              : 'bg-white/6 text-white/35 cursor-not-allowed'
                        }`}
                      >
                        {save.hasTeflonArmour ? 'Active Vest' : 'Buy Teflon Vest'}
                      </button>
                    </div>
                  </div>

                  {/* All On-Foot Firearms */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {ON_FOOT_WEAPONS.map((fw, idx) => {
                      const owned = ownsFootWeapon(save, fw.id);
                      if (fw.marketOnly && !owned) return null;
                      const equipped = save.equippedOnFootWeapon === fw.id;
                      const canAfford = save.cash >= fw.price;
                      return (
                        <div
                          key={fw.id}
                          className={`p-4 rounded-xl border flex flex-col justify-between ${
                            equipped
                              ? 'border-[#e89b3c]/70 bg-[#1a242c]'
                              : fw.betaFree
                                ? 'border-[#a855f7]/55 bg-[#19202a]'
                                : 'border-white/10 bg-[#182128]'
                          }`}
                        >
                          <div>
                            <div className="flex items-start justify-between gap-2">
                              <h4 className="font-display text-base font-bold text-[#f6f3ed]">
                                {idx < 8 && <span className="text-[#9cb0be] font-mono-num mr-1.5">[{idx + 1}]</span>}
                                {fw.name}
                              </h4>
                              <div className="flex flex-col items-end gap-1 shrink-0">
                                {fw.betaFree && (
                                  <span className="px-2 py-0.5 rounded bg-[#a855f7] text-[#11171c] text-[10px] font-extrabold tracking-wide uppercase">
                                    FREE · BETA
                                  </span>
                                )}
                                <span className="text-[11px] text-[#9cb0be]">{fw.category}</span>
                              </div>
                            </div>
                            {fw.stars ? (
                              <div className="mt-1 text-xs tracking-wider text-[#f0b254]" aria-label={`${fw.stars} stars`}>
                                {'★'.repeat(fw.stars)}
                              </div>
                            ) : null}
                            <p className="text-xs text-[#b5c2cb] mt-1.5 leading-relaxed">{fw.notes}</p>
                            <div className="mt-3 grid grid-cols-4 gap-2 text-[11px] font-mono-num text-[#d5dee4]">
                              <div>
                                <div className="text-[#8ba0ae]">Mag</div>
                                <div>{fw.magSize} rds</div>
                              </div>
                              <div>
                                <div className="text-[#8ba0ae]">Damage</div>
                                <div>{fw.pellets > 1 ? `${fw.damage}×${fw.pellets}` : `-${fw.damage}`}</div>
                              </div>
                              <div>
                                <div className="text-[#8ba0ae]">vs Teflon</div>
                                <div className={fw.ignoresArmour ? 'text-[#f0b254]' : ''}>
                                  {fw.ignoresArmour ? 'Ignores' : `-${fw.vsTeflon}`}
                                </div>
                              </div>
                              <div>
                                <div className="text-[#8ba0ae]">Mode</div>
                                <div className="truncate">{fw.fireMode}</div>
                              </div>
                            </div>
                          </div>

                          <div className="mt-4 pt-3 border-t border-white/8 flex items-center justify-between">
                            <span className="text-xs font-mono-num text-[#d8e1e7]">
                              {owned
                                ? equipped
                                  ? 'Equipped On-Foot'
                                  : boughtWeapon(save, fw.id)
                                    ? 'Yours from the marketplace'
                                  : fw.betaFree
                                    ? 'Unlocked · Beta Free'
                                    : 'Owned in Holster'
                                : fw.betaFree
                                  ? 'FREE · Beta'
                                  : fw.price === 0
                                    ? 'Starter Sidearm'
                                    : `${fw.price.toLocaleString()} Silver`}
                            </span>
                            <button
                              type="button"
                              disabled={equipped || (!owned && !canAfford)}
                              onClick={() => onSelectOrBuyOnFootWeapon(fw.id)}
                              className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                                equipped
                                  ? 'bg-white/10 text-[#9cb0be] cursor-default'
                                  : owned || canAfford
                                    ? 'bg-[#e89b3c] hover:bg-[#f2aa4e] text-[#11171c] cursor-pointer'
                                    : 'bg-white/6 text-white/35 cursor-not-allowed'
                              }`}
                            >
                              {equipped ? 'Equipped' : owned ? 'Equip' : fw.betaFree ? 'Claim Free' : 'Buy & Equip'}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {WEAPONS.map((w) => {
                    const owned = save.ownedWeapons.includes(w.id);
                    const equipped = save.equippedWeapon === w.id;
                    const canAfford = save.cash >= w.price && save.rep >= w.repRequired;
                    return (
                      <div
                        key={w.id}
                        className={`p-4 rounded-xl border flex flex-col justify-between ${
                          equipped ? 'border-[#e89b3c]/70 bg-[#1a242c]' : 'border-white/10 bg-[#182128]'
                        }`}
                      >
                        <div>
                          <div className="flex items-baseline justify-between gap-2">
                            <h4 className="font-display text-base font-bold text-[#f6f3ed]">{w.name}</h4>
                            <span className="text-xs text-[#9cb0be]">{w.typeLabel}</span>
                          </div>
                          <p className="text-xs text-[#b5c2cb] mt-1.5 leading-relaxed">{w.description}</p>
                          <div className="mt-3 grid grid-cols-3 gap-2 text-[11px] font-mono-num text-[#d5dee4]">
                            <div>
                              <div className="text-[#8ba0ae]">Damage</div>
                              <div>{w.damage}</div>
                            </div>
                            <div>
                              <div className="text-[#8ba0ae]">Fire Rate</div>
                              <div>{(1 / w.fireInterval).toFixed(1)}/s</div>
                            </div>
                            <div>
                              <div className="text-[#8ba0ae]">Special</div>
                              <div>
                                {w.slowDuration > 0
                                  ? 'EMP Slow'
                                  : w.splashRadius > 0
                                    ? `Blast ${w.splashRadius}m`
                                    : 'Direct'}
                              </div>
                            </div>
                          </div>
                        </div>

                        <div className="mt-4 pt-3 border-t border-white/8 flex items-center justify-between">
                          <span className="text-xs font-mono-num text-[#d8e1e7]">
                            {owned
                              ? equipped
                                ? 'Mounted on Roof'
                                : 'Owned'
                              : `${w.price.toLocaleString()} Silver${w.repRequired > 0 ? ` · ${w.repRequired} Rep` : ''}`}
                          </span>
                          <button
                            type="button"
                            disabled={equipped || (!owned && !canAfford)}
                            onClick={() => onSelectOrBuyWeapon(w.id)}
                            className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                              equipped
                                ? 'bg-white/10 text-[#9cb0be] cursor-default'
                                : owned || canAfford
                                  ? 'bg-[#e89b3c] hover:bg-[#f2aa4e] text-[#11171c] cursor-pointer'
                                  : 'bg-white/6 text-white/35 cursor-not-allowed'
                            }`}
                          >
                            {equipped ? 'Mounted' : owned ? 'Mount' : 'Buy & Mount'}
                          </button>
                        </div>
                      </div>
                    );
                  })}

                  <div className="pt-4 border-t border-white/10 space-y-3">
                    <h4 className="font-display text-sm font-bold text-[#f6f3ed]">
                      Turret Mods · fitted to {equippedVehicleName}
                    </h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">{turretParts.map(renderPartCard)}</div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 4: FREE-ROAM JOBS */}
          {activeTab === 'jobs' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {JOBS.map((j) => {
                const mInfo = getMapInfo(j.mapId);
                return (
                  <div
                    key={j.id}
                    className="p-4 rounded-xl border border-white/10 bg-[#182128] flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-baseline justify-between gap-2">
                        <h4 className="font-display text-base font-bold text-[#f6f3ed]">{j.title}</h4>
                        <span className="text-xs text-[#9cb0be]">{mInfo.name}</span>
                      </div>
                      <p className="text-xs text-[#b5c2cb] mt-1.5 leading-relaxed">{j.description}</p>
                      <div className="mt-3 text-xs font-mono-num text-[#d5dee4]">
                        Payout: <span className="text-[#f0b254]">{j.rewardCash.toLocaleString()} Silver</span> · +{j.rewardRep} Rep · {j.timeLimit}s
                      </div>
                    </div>
                    <div className="mt-4 pt-3 border-t border-white/8 flex justify-end">
                      <button
                        type="button"
                        onClick={() => {
                          onStartJob(j.id);
                          onClose();
                        }}
                        className="px-4 py-1.5 rounded-lg bg-[#e89b3c] hover:bg-[#f2aa4e] text-[#11171c] text-xs font-semibold cursor-pointer transition-colors"
                      >
                        Start Job
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* TAB 5: TACTICAL OPS */}
          {activeTab === 'ops' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {OPS.map((op) => {
                const mInfo = getMapInfo(op.mapId);
                const unlocked = save.rep >= op.repRequired;
                return (
                  <div
                    key={op.id}
                    className="p-4 rounded-xl border border-white/10 bg-[#182128] flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-baseline justify-between gap-2">
                        <h4 className="font-display text-base font-bold text-[#f6f3ed]">{op.title}</h4>
                        <span className="text-xs font-medium text-[#e07a5f]">{op.difficulty}</span>
                      </div>
                      <div className="text-[11px] text-[#9cb0be] mt-0.5">{mInfo.name}</div>
                      <p className="text-xs text-[#b5c2cb] mt-2 leading-relaxed">{op.description}</p>
                      <div className="mt-3 text-xs font-mono-num text-[#d5dee4]">
                        Bounty: <span className="text-[#f0b254]">{op.rewardCash.toLocaleString()} Silver</span> · +{op.rewardRep} Rep
                        {op.repRequired > 0 && ` · Req ${op.repRequired} Rep`}
                      </div>
                    </div>
                    <div className="mt-4 pt-3 border-t border-white/8 flex justify-end">
                      <button
                        type="button"
                        disabled={!unlocked}
                        onClick={() => {
                          onStartOp(op.id);
                          onClose();
                        }}
                        className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                          unlocked
                            ? 'bg-[#e89b3c] hover:bg-[#f2aa4e] text-[#11171c] cursor-pointer'
                            : 'bg-white/6 text-white/35 cursor-not-allowed'
                        }`}
                      >
                        {unlocked ? 'Launch Op' : `Requires ${op.repRequired} Rep`}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* TAB 6: VAST LUA MARKETPLACE */}
          {activeTab === 'marketplace' && (
            <div className="space-y-4">
              {/* Marketplace Toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/10">
                <div>
                  <div className="text-sm font-display font-bold text-[#f6f3ed]">
                    Multi-Region Lua Marketplace · {parsedMarket.items.length} Listings
                  </div>
                  <div className="text-xs text-[#9cb0be] mt-0.5 font-mono-num">
                    Engine {parsedMarket.version} · Tax {Math.round(parsedMarket.tradeTaxRate * 100)}% · Local Pricing: {currentMapInfo.name}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setMarketTick((t) => t + 1)}
                    className="px-3 py-1.5 rounded-lg bg-white/8 hover:bg-white/14 text-xs font-medium text-[#e4ecf2] cursor-pointer transition-colors"
                  >
                    Refresh Quotes
                  </button>
                  <button
                    type="button"
                    onClick={() => setLuaView((v) => (v === 'gatekeeper_lua' ? 'none' : 'gatekeeper_lua'))}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors ${
                      luaView === 'gatekeeper_lua'
                        ? 'bg-[#e89b3c] text-[#11171c]'
                        : 'bg-white/8 hover:bg-white/14 text-[#e4ecf2]'
                    }`}
                  >
                    <Code2 className="w-3.5 h-3.5" />
                    <span>gat-rp-muse custom_content.lua</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setLuaView((v) => (v === 'market_lua' ? 'none' : 'market_lua'))}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors ${
                      luaView === 'market_lua'
                        ? 'bg-[#e89b3c] text-[#11171c]'
                        : 'bg-white/8 hover:bg-white/14 text-[#e4ecf2]'
                    }`}
                  >
                    <Code2 className="w-3.5 h-3.5" />
                    <span>Edit marketplace.lua</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setLuaView((v) => (v === 'core_parity' ? 'none' : 'core_parity'))}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors ${
                      luaView === 'core_parity'
                        ? 'bg-[#e89b3c] text-[#11171c]'
                        : 'bg-white/8 hover:bg-white/14 text-[#e4ecf2]'
                    }`}
                  >
                    <Shield className="w-3.5 h-3.5" />
                    <span>Core v4.1 &amp; Parity ({parityReport.passed}/{parityReport.total})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setLuaView((v) => (v === 'contracts' ? 'none' : 'contracts'))}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors ${
                      luaView === 'contracts'
                        ? 'bg-[#e89b3c] text-[#11171c]'
                        : 'bg-white/8 hover:bg-white/14 text-[#e4ecf2]'
                    }`}
                  >
                    <span>🔐 Verify Contracts ({verificationReport.passedCount}/{verificationReport.totalCount})</span>
                  </button>
                </div>
              </div>

              {/* Base Sepolia (84532) Marketplace Contract Verification Console */}
              {luaView === 'contracts' && (
                <div className="p-4 rounded-xl border border-[#e89b3c]/40 bg-[#0e1419] space-y-3 text-xs">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="font-semibold text-[#f5f2eb]">
                        Marketplace Verification · Base Sepolia ({verificationReport.chainId})
                      </div>
                      <div className="text-[11px] text-[#9ab0be] mt-0.5">
                        Spec: <span className="font-mono-num">contracts/CalgaryMarketplace.sol</span> · No mainnet broadcast or private keys in client.
                      </div>
                    </div>
                    <span
                      className={`px-2.5 py-1 rounded-md font-mono-num text-[11px] font-bold border ${
                        verificationReport.deploymentStatus === 'NOT_DEPLOYED'
                          ? 'bg-[#2e2018] text-[#f5d29c] border-[#e89b3c]/45'
                          : 'bg-[#162833] text-[#7cc6e8] border-[#5ec8f2]/45'
                      }`}
                    >
                      {verificationReport.deploymentStatus === 'NOT_DEPLOYED'
                        ? 'NOT DEPLOYED — AWAITING WALLET'
                        : 'ADDRESSES SET — VERIFY ON BASESCAN'}
                    </span>
                  </div>

                  {/* Live Structural Invariant Checks */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                    {verificationReport.checks.map((chk) => (
                      <div
                        key={chk.id}
                        className="p-2.5 rounded-lg bg-white/5 border border-white/10 flex items-start gap-2"
                      >
                        <span className="text-sm leading-none shrink-0 mt-0.5">
                          {chk.passed ? '✅' : '⚠️'}
                        </span>
                        <div className="min-w-0">
                          <div className="font-semibold text-[#f5f2eb] text-[11px]">{chk.label}</div>
                          <div className="text-[10px] font-mono-num text-[#9ab0be] break-words mt-0.5">
                            {chk.detail}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Optional Base Sepolia Contract Addresses (User-Supplied After Real Deployment) */}
                  <div className="p-3 rounded-lg bg-black/25 border border-white/10 space-y-2">
                    <div className="text-[11px] font-semibold text-[#f5f2eb]">
                      Deployed Base Sepolia Addresses (leave blank until deployed)
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                      {(
                        [
                          { key: 'marketplaceAddress', label: 'CalgaryMarketplace (0x...)' },
                          { key: 'silverPegAddress', label: 'SilverPeg / USDC Mock (0x...)' },
                          { key: 'jobClaimsAddress', label: 'JobClaims Verifier (0x...)' },
                        ] as const
                      ).map((field) => {
                        const val = contractRefs[field.key];
                        const trimmed = val.trim();
                        const valid = isValidEvmAddress(trimmed);
                        return (
                          <div key={field.key} className="space-y-1">
                            <label className="text-[10px] text-[#9ab0be] block">{field.label}</label>
                            <input
                              type="text"
                              value={val}
                              onChange={(e) => updateContractRef(field.key, e.target.value)}
                              placeholder="0x..."
                              className="w-full px-2.5 py-1.5 rounded bg-[#0c1116] border border-white/15 text-[11px] font-mono-num text-[#f5f2eb] placeholder:text-white/25 focus:outline-none focus:border-[#e89b3c]"
                            />
                            {trimmed.length > 0 && valid && (
                              <a
                                href={`${BASE_SEPOLIA_EXPLORER}/address/${trimmed}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-[10px] text-[#7cc6e8] hover:underline inline-block"
                              >
                                Inspect on BaseScan Sepolia ↗
                              </a>
                            )}
                            {trimmed.length > 0 && !valid && (
                              <div className="text-[10px] text-[#f08b54]">Invalid 0x address</div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Real SHA-256 Digest + EIP-712 Export Actions */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={handleComputeDigest}
                        className="px-3 py-1.5 rounded-lg bg-[#e89b3c] hover:bg-[#f2aa4e] text-[#11171c] font-semibold text-[11px] cursor-pointer"
                      >
                        Compute SHA-256 Digest
                      </button>
                      <button
                        type="button"
                        onClick={handleCopyEip712}
                        className="px-3 py-1.5 rounded-lg bg-white/8 hover:bg-white/15 text-[#e4ecf2] font-medium text-[11px] cursor-pointer"
                      >
                        {copiedNote ?? 'Copy EIP-712 JobClaim'}
                      </button>
                      <button
                        type="button"
                        onClick={handleDownloadManifest}
                        className="px-3 py-1.5 rounded-lg bg-white/8 hover:bg-white/15 text-[#e4ecf2] font-medium text-[11px] cursor-pointer"
                      >
                        Download Manifest JSON
                      </button>
                    </div>
                    {manifestHash && (
                      <div className="text-[10px] font-mono-num text-[#6ee7a8] break-all">
                        SHA-256: {manifestHash.slice(0, 20)}…{manifestHash.slice(-12)}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Calgary Core v4.1 + Golden Cases Parity Console */}
              {luaView === 'core_parity' && (
                <div className="p-4 rounded-xl border border-[#5ec8f2]/35 bg-[#0e1419] space-y-3 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="font-semibold text-[#f5f2eb]">
                        lua/calgary_core.lua v4.1 · parity/golden_cases.lua v{parityReport.version}
                      </div>
                      <div className="text-[11px] font-mono-num text-[#9ab0be] mt-0.5">
                        Chain: Base Sepolia ({ECONOMY.BASE_SEPOLIA_CHAIN_ID}) · Lumber: {ECONOMY.LOG_PAYOUT_SILVER} Silver/log · Restock: {ECONOMY.RESTOCK_TARGET_PCT}% / {ECONOMY.RESTOCK_EVERY_HOURS}h · Max Fee Cap: {ECONOMY.MAX_FEE_BPS} bps
                      </div>
                    </div>
                    <span className="px-2.5 py-1 rounded-md font-mono-num font-bold bg-[#1c3329] text-[#6ee7a8] border border-[#3a6b52]">
                      {parityReport.passed}/{parityReport.total} GOLDEN PASS
                    </span>
                  </div>

                  {parityReport.conflicts.length > 0 && (
                    <div className="p-2.5 rounded-lg bg-[#2e2018] border border-[#e89b3c]/40 text-[11px] text-[#f5d29c] space-y-1">
                      <div className="font-semibold">Flagged Spec Drifts (Awaiting Sign-off — neither side modified):</div>
                      {parityReport.conflicts.map((c) => (
                        <div key={c} className="font-mono-num">• {c}</div>
                      ))}
                    </div>
                  )}

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-[11px]">
                    <div className="p-2.5 rounded-lg bg-white/5 border border-white/10 space-y-1">
                      <div className="font-semibold text-[#f5f2eb]">JDM Behemoth 8 (Provisional Silver)</div>
                      <div className="grid grid-cols-2 gap-x-3 gap-y-0.5 font-mono-num text-[#c7d6e0]">
                        {JDM_BEHEMOTH_8.map((car) => (
                          <div key={car.model} className="flex justify-between">
                            <span className="truncate">{car.label}</span>
                            <span className="text-[#f0b254]">{car.priceSilver.toLocaleString()}</span>
                          </div>
                        ))}
                      </div>
                      <div className="pt-1 border-t border-white/10 text-[#9ab0be]">
                        Catalog JDM 6: {JDM_CATALOG_6.join(', ')}
                      </div>
                    </div>

                    <div className="p-2.5 rounded-lg bg-white/5 border border-white/10 space-y-1.5">
                      <div className="font-semibold text-[#f5f2eb]">Wired v4.1 Weapons &amp; Vehicle Speeds</div>
                      <div className="space-y-0.5 font-mono-num text-[#c7d6e0]">
                        {Object.values(WIRED_WEAPONS).map((w) => (
                          <div key={w.id}>
                            {w.name}: -{w.damage} ({w.ignoresTeflon ? 'ignores Teflon' : `-${w.teflonDamage} vs Teflon`}, mag {w.magSize})
                          </div>
                        ))}
                      </div>
                      <div className="pt-1 border-t border-white/10 font-mono-num text-[#9ab0be]">
                        Teflon: {TEFLON_PRICES.calgary_arms_bank} bank / {TEFLON_PRICES.underground_broker_cash} cash · Speeds (m/s): Compact {VEHICLE_SPEEDS_MS.Compact}, Sedan {VEHICLE_SPEEDS_MS.Sedan}, Sports {VEHICLE_SPEEDS_MS.Sports}, Super {VEHICLE_SPEEDS_MS.Super}, Semi {VEHICLE_SPEEDS_MS.Semi}, Plane {VEHICLE_SPEEDS_MS.Plane}
                      </div>
                      <div className="text-[#9ab0be]">
                        Shops: {STANDALONE_SHOPS.join(' · ')}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Imported Tgood91/gat-rp-muse custom_content.lua Gatekeeper Registry Console */}
              {luaView === 'gatekeeper_lua' && (
                <div className="p-4 rounded-xl border border-[#e89b3c]/35 bg-[#0e1419] space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-semibold text-[#f5f2eb]">
                        Tgood91/gat-rp-muse · resources/custom/custom_content.lua
                      </div>
                      <div className="text-[11px] font-mono-num text-[#9ab0be] mt-0.5">
                        {gatekeeperResult.vendors.length} Vendors · {gatekeeperResult.vehicles.length} Vehicles ·{' '}
                        {gatekeeperResult.armour.length} Armour · {gatekeeperResult.ammo.length} Ammo ·{' '}
                        {gatekeeperResult.firearms.length} Firearms
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setGatekeeperDraft(GAT_RP_MUSE_CUSTOM_CONTENT_LUA);
                          onSaveCustomContentLua(null);
                        }}
                        className="px-3 py-1.5 rounded-lg bg-white/8 hover:bg-white/14 text-xs font-medium text-[#d5dee4] flex items-center gap-1.5 cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Reset Repo Script</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onSaveCustomContentLua(gatekeeperDraft)}
                        className="px-3.5 py-1.5 rounded-lg bg-[#e89b3c] hover:bg-[#f2aa4e] text-[#11171c] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                      >
                        <Play className="w-3.5 h-3.5" />
                        <span>Run Gatekeeper Lua</span>
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                    <textarea
                      value={gatekeeperDraft}
                      onChange={(e) => setGatekeeperDraft(e.target.value)}
                      spellCheck={false}
                      className="w-full h-56 p-3 rounded-lg bg-[#090d11] border border-white/12 text-xs font-mono-num text-[#d9e7f0] focus:outline-none focus:border-[#e89b3c] alpine-scroll leading-relaxed"
                    />
                    <div className="h-56 p-3 rounded-lg bg-[#090d11] border border-white/12 overflow-y-auto alpine-scroll font-mono-num text-[11px] space-y-1">
                      <div className="text-[#9fb3c0] mb-1.5">Lua Gatekeeper Console Output</div>
                      {gatekeeperResult.logs.map((entry, idx) => (
                        <div
                          key={idx}
                          className={entry.ok ? 'text-[#6fd19c]' : 'text-[#f07b6e]'}
                        >
                          {entry.ok ? 'OK  ' : 'DENY'} · {entry.text}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* Optional Live marketplace.lua Code Editor Drawer */}
              {luaView === 'market_lua' && (
                <div className="p-4 rounded-xl border border-[#e89b3c]/35 bg-[#0e1419] space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs font-mono-num text-[#d8e2ea]">
                      marketplace.lua · {draftCheck.lineCount} lines · {draftCheck.items.length} parsed items
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleResetLua}
                        className="px-3 py-1.5 rounded-lg bg-white/8 hover:bg-white/14 text-xs font-medium text-[#d5dee4] flex items-center gap-1.5 cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Reset Default</span>
                      </button>
                      <button
                        type="button"
                        disabled={Boolean(draftCheck.error)}
                        onClick={handleRunLua}
                        className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 ${
                          draftCheck.error
                            ? 'bg-white/8 text-white/35 cursor-not-allowed'
                            : 'bg-[#e89b3c] hover:bg-[#f2aa4e] text-[#11171c] cursor-pointer'
                        }`}
                      >
                        <Play className="w-3.5 h-3.5" />
                        <span>Run Lua Script</span>
                      </button>
                    </div>
                  </div>

                  {draftCheck.error && (
                    <div className="text-xs text-[#f07167] font-mono-num">{draftCheck.error}</div>
                  )}

                  <textarea
                    value={luaDraft}
                    onChange={(e) => setLuaDraft(e.target.value)}
                    spellCheck={false}
                    className="w-full h-56 p-3 rounded-lg bg-[#090d11] border border-white/12 text-xs font-mono-num text-[#d9e7f0] focus:outline-none focus:border-[#e89b3c] alpine-scroll leading-relaxed"
                  />
                </div>
              )}

              {/* Category Filter Tabs & Search */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  {MARKET_CATEGORIES.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setMarketCategory(cat)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                        marketCategory === cat
                          ? 'bg-white/18 text-white'
                          : 'bg-white/5 text-[#a7b6c2] hover:bg-white/10 hover:text-white'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>

                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-[#8ea2b0] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={marketSearch}
                    onChange={(e) => setMarketSearch(e.target.value)}
                    placeholder="Search item or district..."
                    className="pl-8 pr-3 py-1.5 rounded-lg bg-[#0f151b] border border-white/12 text-xs text-white placeholder-[#7f93a1] focus:outline-none focus:border-[#e89b3c] w-52"
                  />
                </div>
              </div>

              {/* Vast Marketplace Item Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {filteredMarketItems.map((item) => {
                  const { buyPrice, sellPrice, trendPct } = computeLuaMarketPrice(
                    parsedMarket,
                    item,
                    save.currentMap,
                    marketTick,
                  );
                  const ownedQty = save.marketInventory[item.id] ?? 0;
                  const canBuy = save.cash >= buyPrice;
                  const canUse = ownedQty > 0 && item.bonusType !== 'trade_good';

                  return (
                    <div
                      key={item.id}
                      className="p-3.5 rounded-xl border border-white/10 bg-[#182128] flex flex-col justify-between"
                    >
                      <div>
                        <div className="flex items-baseline justify-between gap-2">
                          <h4 className="font-display text-sm font-bold text-[#f6f3ed] leading-snug">
                            {item.name}
                          </h4>
                          <span className="text-[11px] font-mono-num text-[#e89b3c] shrink-0">
                            {item.rarity}
                          </span>
                        </div>
                        <div className="text-[11px] text-[#95a8b6] mt-0.5">
                          {item.category} · {item.districtTag} · Owned: {ownedQty}
                        </div>
                        <p className="text-xs text-[#b5c2cb] mt-2 leading-relaxed">{item.description}</p>
                      </div>

                      <div className="mt-3 pt-2.5 border-t border-white/8">
                        <div className="flex items-center justify-between text-xs font-mono-num mb-2">
                          <span className="text-[#f0b254] font-bold">Buy {buyPrice.toLocaleString()} Silver</span>
                          <span
                            className={
                              trendPct <= -5
                                ? 'text-[#5cc28e]'
                                : trendPct >= 8
                                  ? 'text-[#f08b54]'
                                  : 'text-[#9eb1be]'
                            }
                          >
                            {trendPct > 0 ? `+${trendPct}%` : `${trendPct}%`} Local
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={!canBuy}
                            onClick={() => onBuyLuaItem(item, buyPrice)}
                            className={`flex-1 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                              canBuy
                                ? 'bg-[#e89b3c] hover:bg-[#f2aa4e] text-[#11171c] cursor-pointer'
                                : 'bg-white/6 text-white/30 cursor-not-allowed'
                            }`}
                          >
                            Buy
                          </button>
                          <button
                            type="button"
                            disabled={ownedQty <= 0}
                            onClick={() => onSellLuaItem(item, sellPrice)}
                            className={`flex-1 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                              ownedQty > 0
                                ? 'bg-white/12 hover:bg-white/20 text-white cursor-pointer'
                                : 'bg-white/5 text-white/25 cursor-not-allowed'
                            }`}
                          >
                            Sell {sellPrice} Silver
                          </button>
                          {canUse && (
                            <button
                              type="button"
                              onClick={() => onUseLuaItem(item)}
                              className="px-2.5 py-1.5 rounded-md bg-[#3c8d67] hover:bg-[#49a379] text-white text-xs font-semibold cursor-pointer transition-colors"
                            >
                              Use
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
