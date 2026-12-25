import React, { useState } from 'react';
import { CircleDot, Crosshair, Flame, Search, Shield, Snowflake, Wind } from 'lucide-react';
import {
  AFTERMARKET_CARS, AFTERMARKET_ENGINES, AftermarketCar, AftermarketEngine, aftermarketImage, aspirationName, PHOTO_CREDITS, SHOP_CAR,
} from '../game/aftermarketCatalog';
import { AFTERMARKET_PARTS, AFTERMARKET_TIER_CAP_OVER_MAX, effectiveUpgradeLevels, getVehicleSpec, UPGRADES } from '../game/catalog';
import { marketCarId, ownsVehicle } from '../game/marketItems';
import { MARKET_URL } from '../game/marketLink';
import { AftermarketPartId, AftermarketPartSpec, SaveData, VehicleId } from '../game/types';
import { Showroom } from './Showroom';

type View = 'parts' | 'engines' | 'cars';
const VIEWS: { id: View; label: string; count: number }[] = [
  { id: 'parts', label: 'Parts', count: AFTERMARKET_PARTS.length },
  { id: 'engines', label: 'Engines', count: AFTERMARKET_ENGINES.length },
  { id: 'cars', label: 'Cars', count: AFTERMARKET_CARS.length },
];
const PART_ICONS: Record<AftermarketPartId, typeof Wind> = {
  sport_intake: Wind, nitro_injector: Flame, competition_tires: CircleDot, rollcage_plate: Shield, turret_brace: Crosshair, turret_coolant: Snowflake,
};
const buy = 'px-4 py-2 rounded-lg text-xs font-semibold bg-[#e89b3c] hover:bg-[#f2aa4e] text-[#11171c] cursor-pointer disabled:bg-white/8 disabled:text-[#9cb0be] disabled:cursor-default';
const num = (n: number) => n.toLocaleString('en-CA');
type Spec = [label: string, value: string | false | undefined];

function Card({ picture, title, subtitle, specs = [], chipsLabel, chips = [], children }: {
  picture: React.ReactNode; title: string; subtitle?: string; specs?: Spec[]; chipsLabel?: string; chips?: string[]; children: React.ReactNode;
}) {
  const shown = specs.filter((s): s is [string, string] => Boolean(s[1]));
  return (
    <li className="rounded-xl border border-white/10 bg-[#182128] overflow-hidden flex flex-col">
      {picture}
      <div className="p-4 flex-1 flex flex-col">
        <h4 className="font-display text-base font-bold text-[#f6f3ed]">{title}</h4>
        {subtitle && <p className="text-xs text-[#b5c2cb] mt-1 leading-relaxed">{subtitle}</p>}
        {shown.length > 0 && (
          <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
            {shown.map(([label, value]) => (
              <div key={label} className="min-w-0">
                <dt className="text-[#9cb0be]">{label}</dt>
                <dd className="text-[#e6edf2] font-mono-num break-words">{value}</dd>
              </div>
            ))}
          </dl>
        )}
        {chips.length > 0 && (
          <div className="mt-3 text-xs">
            <div className="text-[#9cb0be]">{chipsLabel}</div>
            <div className="text-[#e6edf2] mt-0.5 leading-relaxed">{chips.join(' · ')}</div>
          </div>
        )}
        <div className="mt-auto pt-4 flex items-center justify-between gap-3 min-h-[3.25rem]">{children}</div>
      </div>
    </li>
  );
}
const Photo = ({ name, alt }: { name?: string; alt: string }) => {
  const src = aftermarketImage(name);
  return src
    ? <img src={src} alt={alt} loading="lazy" className="w-full h-44 object-cover bg-[#0f151a]" />
    : <div className="h-44 grid place-items-center bg-[#0f151a] text-xs text-[#9cb0be]">No photo yet</div>;
};

export function PartCard({ part, save, onBuy }: { part: AftermarketPartSpec; save: SaveData; onBuy: (id: AftermarketPartId) => void }) {
  const fitted = (save.aftermarketParts[save.equippedVehicle] ?? []).includes(part.id);
  const max = (UPGRADES.find((u) => u.key === part.stat)?.maxLevel ?? 0) + AFTERMARKET_TIER_CAP_OVER_MAX;
  const maxed = effectiveUpgradeLevels(save, save.equippedVehicle)[part.stat] >= max;
  const short = part.price - save.cash;
  const Icon = PART_ICONS[part.id];
  return (
    <Card picture={<div className="h-20 grid place-items-center bg-[#0f151a]"><Icon aria-hidden className="w-9 h-9 text-[#e89b3c]" strokeWidth={1.5} /></div>}
      title={part.name} subtitle={part.description} specs={[['Effect', part.bonusLabel]]}>
      <span className="text-sm font-mono-num text-[#f6f3ed]">{num(part.price)} Silver</span>
      <button type="button" disabled={fitted || maxed || short > 0} onClick={() => onBuy(part.id)} className={buy}>
        {fitted ? 'Fitted' : maxed ? 'Maxed' : short > 0 ? `Need ${num(short)} more` : 'Buy and fit'}
      </button>
    </Card>
  );
}

function EngineCard({ e }: { e: AftermarketEngine }) {
  return (
    <Card picture={<Photo name={e.image} alt={`${e.name} engine`} />} title={e.name} subtitle={e.fitted} chipsLabel="Hardware" chips={e.features}
      specs={[
        ['Power', e.outputPS && `${e.outputPS} PS @ ${num(e.outputRpm!)}`],
        ['Torque', e.torqueNm && `${e.torqueNm} Nm${e.torqueRpm ? ` @ ${num(e.torqueRpm)}` : ''}`],
        ['Displacement', `${num(Math.round(e.displacementL * 1000))} cc`],
        ['Bore × stroke', e.boreMm && e.strokeMm && `${e.boreMm} × ${e.strokeMm} mm`],
        ['Induction', aspirationName(e.aspiration)],
        ['Head', e.head],
      ].map(([a, b]) => [a, b || undefined] as Spec)}>
      <span className="text-xs text-[#b5c2cb]">Not for sale yet</span>
    </Card>
  );
}

const power = (c: { factoryOutputPS?: number; factoryOutputHp?: number }) => (c.factoryOutputPS ? `${c.factoryOutputPS} PS` : c.factoryOutputHp ? `${c.factoryOutputHp} hp` : undefined);
function CarCard({ car, save, onDrive }: { car: AftermarketCar; save: SaveData; onDrive: (id: VehicleId) => void }) {
  const shop = SHOP_CAR[car.id] && marketCarId(SHOP_CAR[car.id]);
  const owned = shop && ownsVehicle(save, shop);
  const driving = shop && save.equippedVehicle === shop;
  const custom = [car.buildAspiration && aspirationName(car.buildAspiration), car.peakBoostBar && `${car.peakBoostBar} bar boost`, car.buildTargetPS && `${car.buildTargetPS} PS target`, ...(car.build ?? [])].filter(Boolean) as string[];
  const specs: Spec[] = car.engines
    ? car.engines.map((m) => [m.swap ? `${m.code} swap` : m.code, [power(m), m.factoryTorqueNm && `${m.factoryTorqueNm} Nm`, m.topSpeedKmh && `${m.topSpeedKmh} km/h`].filter(Boolean).join(', ')])
    : [
        ['Engine', car.engine], ['Induction', aspirationName(car.aspiration)], ['Factory power', power(car)],
        ['Torque', car.factoryTorqueNm !== undefined && `${car.factoryTorqueNm} Nm`], ['Redline', car.redlineRpm !== undefined && `${num(car.redlineRpm)} rpm`],
        ['Top speed', car.topSpeedKmh !== undefined && `${car.topSpeedKmh} km/h`], ['Drive', car.drivetrain], ['Gearbox', car.gearbox],
        ['Compression', car.compressionRatio !== undefined && `${car.compressionRatio}:1`], ['Weight', car.massKg !== undefined && `${num(car.massKg)} kg`],
      ];
  return (
    <Card picture={<Photo name={car.id} alt={`${car.name}, side and front`} />} title={car.name} specs={specs} chipsLabel="Custom build" chips={custom}>
      {!shop ? <span className="text-xs text-[#b5c2cb]">Not for sale yet</span> : owned ? (
        <><span className="text-xs text-[#b5c2cb]">You own this</span><button type="button" disabled={Boolean(driving)} onClick={() => onDrive(shop)} className={buy}>{driving ? 'Driving' : 'Drive'}</button></>
      ) : (
        <><span className="text-xs text-[#b5c2cb]">Sold in the testnet shop</span><a href={`${MARKET_URL}/testnet`} target="_blank" rel="noreferrer" className={buy}>Open shop</a></>
      )}
    </Card>
  );
}

/** Parts to buy with Silver, and the engines and cars behind them. */
export function AftermarketMarket({ save, onBuy, onDrive }: { save: SaveData; onBuy: (id: AftermarketPartId) => void; onDrive: (id: VehicleId) => void }) {
  const [view, setView] = useState<View>('parts');
  const [search, setSearch] = useState('');
  const q = search.trim().toLowerCase();
  const match = (...words: unknown[]) => !q || JSON.stringify(words).toLowerCase().includes(q);
  const cards = view === 'parts'
    ? AFTERMARKET_PARTS.filter((p) => match(p.name, p.description, p.category)).map((p) => <PartCard key={p.id} part={p} save={save} onBuy={onBuy} />)
    : view === 'engines'
      ? AFTERMARKET_ENGINES.filter((e) => match(e.name, e.fitted, e.features, e.head, aspirationName(e.aspiration))).map((e) => <EngineCard key={e.id} e={e} />)
      : AFTERMARKET_CARS.filter((c) => match(c.name, c.engine, c.engines?.map((m) => m.code), c.build, c.drivetrain, aspirationName(c.aspiration))).map((c) => <CarCard key={c.id} car={c} save={save} onDrive={onDrive} />);
  return (
    <section aria-label="Aftermarket marketplace" className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {VIEWS.map((v) => (
          <button key={v.id} type="button" aria-pressed={view === v.id} onClick={() => setView(v.id)}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${view === v.id ? 'bg-[#e89b3c] text-[#11171c]' : 'bg-white/6 text-[#d3dee6] hover:bg-white/12'}`}>
            {v.label} ({v.count})
          </button>
        ))}
        <label className="flex items-center gap-2 px-3 py-2 rounded-lg bg-white/6 text-xs text-[#d3dee6] flex-1 min-w-[10rem]">
          <Search aria-hidden className="w-3.5 h-3.5 shrink-0" />
          <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} onKeyDown={(e) => e.stopPropagation()} placeholder="Search the marketplace" aria-label="Search the marketplace"
            className="bg-transparent outline-none w-full placeholder:text-[#9cb0be]" />
        </label>
      </div>
      {view === 'parts' && (
        <p className="text-xs text-[#b5c2cb]">Parts are fitted to the <span className="text-[#f6f3ed] font-semibold">{getVehicleSpec(save.equippedVehicle).name}</span> you are driving, and stay on it. You have {num(save.cash)} Silver.</p>
      )}
      {view === 'cars' && <Showroom set="aftermarket" save={save} />}
      {cards.length ? <ul className="grid grid-cols-1 md:grid-cols-2 gap-4">{cards}</ul> : <p className="py-10 text-center text-sm text-[#b5c2cb]">Nothing here matches “{search.trim()}”.</p>}
      {view === 'engines' && (
        <p className="text-[11px] text-[#9cb0be] leading-relaxed">
          Specs: Wikipedia, “Nissan RB engine”. Photos:{' '}
          {PHOTO_CREDITS.map((c, i) => (
            <React.Fragment key={c.name}>{i > 0 && '; '}<a className="underline" href={c.source} target="_blank" rel="noreferrer">{c.name}</a> by {c.by} ({c.licenceUrl ? <a className="underline" href={c.licenceUrl} target="_blank" rel="noreferrer">{c.licence}</a> : c.licence})</React.Fragment>
          ))}.
        </p>
      )}
    </section>
  );
}
