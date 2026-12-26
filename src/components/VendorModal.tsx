import React from 'react';
import { JOBS, OPS } from '../game/catalog';
import { CityJobId, CityVendor, FoodItem, jobOffers, menuFor, STREET_CARRY_LIMIT, STREET_GOODS, StreetGood, streetPrice, UNDERGROUND_DRACO, undergroundDracoPrice } from '../game/cityJobs';
import { ownsFootWeapon } from '../game/marketItems';
import { getCity } from '../game/downtown';
import { SaveData } from '../game/types';

interface VendorModalProps {
  vendor: CityVendor;
  save: SaveData;
  hp: number;
  maxHp: number;
  onBuyFood: (item: FoodItem) => void;
  onTrade: (vendorId: string, good: StreetGood, buying: boolean) => void;
  onBuyDraco: (vendorId: string) => void;
  onStartCityJob: (id: CityJobId, vendorId: string) => void;
  onStartJob: (id: string) => void;
  onStartOp: (id: string) => void;
  onClose: () => void;
}

const action = 'shrink-0 min-h-10 px-3 rounded-lg text-xs font-bold cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed';

const Row: React.FC<{ title: string; note: string; children: React.ReactNode }> = ({ title, note, children }) => (
  <li className="flex items-center justify-between gap-3 py-2.5 border-t border-white/10">
    <div className="min-w-0">
      <div className="text-sm font-bold text-text">{title}</div>
      <div className="text-xs text-[#a9bac6] leading-snug">{note}</div>
    </div>
    <div className="flex gap-1.5">{children}</div>
  </li>
);

export const VendorModal: React.FC<VendorModalProps> = ({ vendor, save, hp, maxHp, onBuyFood, onTrade, onBuyDraco, onStartCityJob, onStartJob, onStartOp, onClose }) => {
  const color = `#${vendor.color.toString(16).padStart(6, '0')}`;
  const city = getCity(save.currentMap);
  const begin = (start: () => void) => {
    start();
    onClose();
  };
  const carried = STREET_GOODS.reduce((n, g) => n + (save.marketInventory[g.id] ?? 0), 0);

  return (
    <div className="fixed inset-0 z-30 flex items-end sm:items-center justify-center bg-black/45 p-2" onClick={onClose}>
      <div
        role="dialog"
        aria-label={vendor.name}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md max-h-[82vh] overflow-y-auto rounded-2xl border border-white/14 p-4"
        style={{ backgroundColor: 'rgba(13, 18, 23, 0.97)', borderTop: `4px solid ${color}` }}
      >
        <div className="flex items-start justify-between gap-3 pb-3">
          <div>
            <h2 className="text-lg font-extrabold text-text">
              {vendor.icon} {vendor.name}
            </h2>
            <p className="text-xs text-[#c2d1dc]">{vendor.pitch}</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="min-w-10 min-h-10 rounded-lg bg-white/10 text-white cursor-pointer">
            ✕
          </button>
        </div>
        <div className="flex justify-between text-xs font-mono-num text-[#dce4eb] pb-2">
          <span>{save.cash.toLocaleString()} Silver</span>
          {vendor.kind === 'food' && <span>Health {hp}/{maxHp}</span>}
          {vendor.kind === 'market' && <span>Carrying {carried}/{STREET_CARRY_LIMIT}</span>}
        </div>

        <ul>
          {jobOffers(city, vendor.kind, vendor).map((job) => (
            <Row key={job.id} title={job.title} note={job.about}>
              <button type="button" className={`${action} bg-gold text-ink`} onClick={() => begin(() => onStartCityJob(job.id, vendor.id))}>
                Start
              </button>
            </Row>
          ))}

          {vendor.kind === 'food' &&
            menuFor(vendor.id, city).map((item) => (
              <Row key={item.id} title={item.name} note={`+${item.heal} health${item.nitro ? `, +${item.nitro}% nitro` : ''}`}>
                <button type="button" className={`${action} bg-white/12 text-white`} disabled={save.cash < item.price} onClick={() => onBuyFood(item)}>
                  {item.price} Silver
                </button>
              </Row>
            ))}

          {vendor.look === 'underground' &&
            (() => {
              const price = undergroundDracoPrice(vendor.id);
              const owned = ownsFootWeapon(save, UNDERGROUND_DRACO.weapon);
              const off = Math.round((1 - price / UNDERGROUND_DRACO.marketPrice) * 100);
              return (
                <Row title={UNDERGROUND_DRACO.name} note={owned ? 'You already have one.' : `${off}% under the marketplace price of ${UNDERGROUND_DRACO.marketPrice.toLocaleString()}. No resale.`}>
                  <button type="button" className={`${action} bg-gold text-ink`} disabled={owned || save.cash < price} onClick={() => onBuyDraco(vendor.id)}>
                    Buy {price.toLocaleString()}
                  </button>
                </Row>
              );
            })()}

          {vendor.kind === 'market' &&
            STREET_GOODS.map((good) => {
              const price = streetPrice(vendor.id, good);
              const owned = save.marketInventory[good.id] ?? 0;
              return (
                <Row key={good.id} title={good.name} note={`You have ${owned}. Usually about ${good.base}.`}>
                  <button type="button" className={`${action} bg-white/12 text-white`} disabled={save.cash < price.buy || carried >= STREET_CARRY_LIMIT} onClick={() => onTrade(vendor.id, good, true)}>
                    Buy {price.buy}
                  </button>
                  <button type="button" className={`${action} bg-ok text-[#0d1217]`} disabled={!owned} onClick={() => onTrade(vendor.id, good, false)}>
                    Sell {price.sell}
                  </button>
                </Row>
              );
            })}

          {vendor.kind === 'ops' && (
            <>
              {OPS.filter((o) => o.mapId === save.currentMap).map((op) => (
                <Row key={op.id} title={op.title} note={`${op.description} Pays ${op.rewardCash.toLocaleString()} Silver.`}>
                  <button type="button" className={`${action} bg-gold text-ink`} disabled={save.rep < op.repRequired} onClick={() => begin(() => onStartOp(op.id))}>
                    {save.rep < op.repRequired ? `${op.repRequired} Rep` : 'Start'}
                  </button>
                </Row>
              ))}
              {JOBS.filter((j) => j.mapId === save.currentMap).map((job) => (
                <Row key={job.id} title={job.title} note={`${job.targetCount} checkpoints. Pays ${job.rewardCash.toLocaleString()} Silver.`}>
                  <button type="button" className={`${action} bg-white/12 text-white`} onClick={() => begin(() => onStartJob(job.id))}>
                    Start
                  </button>
                </Row>
              ))}
            </>
          )}
        </ul>
        {vendor.kind === 'market' && <p className="pt-2 text-xs text-[#a9bac6]">Every dealer has different prices, and they change every four minutes.</p>}
      </div>
    </div>
  );
};
