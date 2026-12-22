import React, { useState } from 'react';
import { marketCarId, marketCarSpec, marketItemName, MARKET_WEAPONS } from '../game/marketItems';
import { fetchWalletItems, hasWallet, MARKET_URL } from '../game/marketLink';
import { getOnFootWeaponSpec } from '../game/onFootWeapons';
import { OnFootWeaponId, SaveData, VehicleId } from '../game/types';

interface Props {
  save: SaveData;
  onLink: (wallet: string | null, items: Record<string, number>) => void;
  onDrive: (id: VehicleId) => void;
  onEquip: (id: OnFootWeaponId) => void;
}
const primary = 'px-3.5 py-2 rounded-lg bg-[#e89b3c] hover:bg-[#f2aa4e] disabled:opacity-50 text-xs font-semibold text-[#11171c] cursor-pointer disabled:cursor-default';
const quiet = 'px-3.5 py-2 rounded-lg bg-white/8 hover:bg-white/14 disabled:opacity-50 text-xs font-semibold text-[#e6edf2] cursor-pointer disabled:cursor-default';

/** Items the player's wallet bought on the marketplace, ready to use in the game. */
export function MarketItemsPanel({ save, onLink, onDrive, onEquip }: Props) {
  const [note, setNote] = useState<{ text: string; bad?: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const wallet = save.marketWallet;
  const items = Object.entries(save.marketItems);

  const connect = async () => {
    setBusy(true);
    try {
      const found = await fetchWalletItems((text) => setNote({ text }));
      onLink(found.wallet, found.items);
      const n = Object.keys(found.items).length;
      setNote({ text: n ? `Found ${n} ${n === 1 ? 'item' : 'items'}.` : 'This wallet has not bought anything yet.' });
    } catch (e) {
      setNote({ text: (e as Error).message, bad: true });
    }
    setBusy(false);
  };

  return (
    <section aria-label="Your marketplace items" className="mb-4 p-4 rounded-xl border border-[#4fa3d1]/40 bg-[#16222b]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h3 className="font-display text-base font-bold text-[#f6f3ed]">Your marketplace items</h3>
          <p className="text-xs text-[#b5c2cb] mt-1">
            {wallet ? <>Wallet <span className="font-mono-num">{wallet.slice(0, 6)}…{wallet.slice(-4)}</span> · Base Sepolia testnet</> : 'Bought something with test USDC? Connect the same wallet to use it here.'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" disabled={busy} onClick={connect} className={wallet ? quiet : primary}>{wallet ? 'Check for new items' : 'Connect wallet'}</button>
          <a href={`${MARKET_URL}/testnet`} target="_blank" rel="noreferrer" className={quiet}>Shop</a>
          {wallet && <button type="button" disabled={busy} onClick={() => { onLink(null, {}); setNote(null); }} className={quiet}>Disconnect</button>}
        </div>
      </div>
      {!wallet && !hasWallet() && !note && <p className="mt-2 text-xs text-[#f0b254]">No wallet found in this browser. On a phone, open the game in your wallet app's own browser.</p>}
      <p role="status" className={note ? `mt-2 text-xs ${note.bad ? 'text-[#ff9b8a]' : 'text-[#9fd3ea]'}` : 'hidden'}>{note?.text}</p>
      {wallet && !items.length && !note && <p className="mt-2 text-xs text-[#b5c2cb]">No items yet.</p>}
      {items.length > 0 && (
        <ul className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2">
          {items.map(([item, count]) => {
            const car = marketCarSpec(marketCarId(item));
            const weapon = Object.hasOwn(MARKET_WEAPONS, item) ? MARKET_WEAPONS[item] : null;
            const active = car ? save.equippedVehicle === car.id : save.equippedOnFootWeapon === weapon;
            return (
              <li key={item} className="flex items-center justify-between gap-3 px-3 py-2 rounded-lg bg-white/5">
                <div className="min-w-0 text-xs">
                  <div className="font-semibold text-[#f6f3ed]">{weapon ? getOnFootWeaponSpec(weapon).name : marketItemName(item)}{count > 1 && ` × ${count}`}</div>
                  <div className="text-[#9cb0be]">{car ? car.classLabel : weapon ? getOnFootWeaponSpec(weapon).category : 'Safe in your account. Reloads are already free here.'}</div>
                </div>
                {(car || weapon) && (
                  <button type="button" disabled={active} onClick={() => (car ? onDrive(car.id) : onEquip(weapon!))} className={active ? quiet : primary}>
                    {active ? (car ? 'Driving' : 'Equipped') : car ? 'Drive' : 'Equip'}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
