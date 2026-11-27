import { useState } from 'react';
import { ArrowLeft, Check, Coins, Gem, ShoppingBag } from 'lucide-react';
import { CHARACTERS, SHOP_ITEMS } from '../game/gameConfig';
import { soundEngine } from '../game/soundEngine';
import {
  FighterCustomization,
  FighterId,
  GameSettings,
  SaveDataV2,
  ShopCategory,
  ShopItemDef,
} from '../game/types';

interface ShopScreenProps {
  saveData: SaveDataV2;
  onPurchaseItem: (itemId: string) => void;
  onEquipCustomization: (id: FighterId, patch: Partial<FighterCustomization>) => void;
  onUpdateSettings: (patch: Partial<GameSettings>) => void;
  onBack: () => void;
}

const CATEGORIES: { id: 'all' | ShopCategory; label: string }[] = [
  { id: 'all', label: 'All Items' },
  { id: 'skin', label: 'Outfits' },
  { id: 'hair', label: 'Hairstyles' },
  { id: 'weapon', label: 'Weapons' },
  { id: 'accessory', label: 'Accessories' },
  { id: 'companion', label: 'Companions' },
  { id: 'arena', label: 'Arenas' },
];

export function ShopScreen({
  saveData,
  onPurchaseItem,
  onEquipCustomization,
  onUpdateSettings,
  onBack,
}: ShopScreenProps) {
  const [filter, setFilter] = useState<'all' | ShopCategory>('all');
  const [confirmItem, setConfirmItem] = useState<ShopItemDef | null>(null);

  const items = SHOP_ITEMS.filter(
    (item) => filter === 'all' || item.category === filter,
  );

  const equipOwnedItem = (item: ShopItemDef) => {
    soundEngine.playUiClick();
    if (item.applyCompanionId) {
      onUpdateSettings({ selectedCompanion: item.applyCompanionId });
      return;
    }
    if (item.applyArenaId) {
      onUpdateSettings({ selectedArena: item.applyArenaId });
      return;
    }
    const target = item.targetFighterId ?? saveData.settings.selectedP1;
    const patch: Partial<FighterCustomization> = {};
    if (item.applySkinColor) patch.outfitColorOverride = item.applySkinColor;
    if (item.applyAccentColor) patch.accentColorOverride = item.applyAccentColor;
    if (item.applyHairVariant) patch.hairVariant = item.applyHairVariant;
    if (item.applyHairColor) patch.hairColorOverride = item.applyHairColor;
    if (item.applyWeapon) patch.weaponOverride = item.applyWeapon;
    if (item.applyAccessory) patch.accessory = item.applyAccessory;
    onEquipCustomization(target, patch);
  };

  return (
    <div className="relative z-10 flex h-full w-full flex-col bg-[#05070D]/95 p-4 sm:p-8">
      <div className="mx-auto flex w-full max-w-5xl items-center justify-between border-b border-white/10 pb-4">
        <button
          type="button"
          onClick={() => {
            soundEngine.playUiClick();
            onBack();
          }}
          className="flex h-9 items-center gap-2 rounded-lg border border-white/15 bg-slate-900 px-3 text-xs font-semibold text-slate-200 hover:bg-slate-800 whitespace-nowrap"
        >
          <ArrowLeft size={15} />
          <span>Menu</span>
        </button>

        <h1 className="font-display text-lg sm:text-2xl font-bold tracking-wider text-white">
          ARMORY & SHOP
        </h1>

        <div className="flex items-center gap-3 text-xs sm:text-sm font-bold">
          <span className="font-mono-num flex items-center gap-1 text-amber-300">
            <Coins size={15} /> {saveData.coins}
          </span>
          <span className="font-mono-num flex items-center gap-1 text-fuchsia-300">
            <Gem size={15} /> {saveData.gems}
          </span>
        </div>
      </div>

      <div className="mx-auto mt-4 flex w-full max-w-5xl flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {CATEGORIES.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setFilter(c.id)}
              className={`rounded-lg border px-3 py-1.5 text-xs font-semibold whitespace-nowrap ${
                filter === c.id
                  ? 'border-amber-400 bg-amber-400 text-slate-950'
                  : 'border-white/10 bg-slate-900 text-slate-300 hover:text-white'
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>
        <div className="text-xs text-slate-400">
          Active P1: <span className="text-cyan-300 font-semibold">{CHARACTERS[saveData.settings.selectedP1].name}</span>
        </div>
      </div>

      <div className="arena-scroll mx-auto mt-4 grid w-full max-w-5xl flex-1 grid-cols-1 gap-3.5 overflow-y-auto pb-8 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((item) => {
          const owned = saveData.inventory.includes(item.id);
          const canAfford =
            saveData.coins >= item.costCoins && saveData.gems >= item.costGems;

          return (
            <div
              key={item.id}
              className="flex flex-col justify-between rounded-xl border border-white/10 bg-[#0A0F1E] p-4"
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="rounded bg-slate-900 px-2 py-0.5 text-[10px] font-bold uppercase text-cyan-300">
                    {item.category}
                  </span>
                  <span
                    className="h-3.5 w-3.5 rounded-sm border border-white/25"
                    style={{ backgroundColor: item.previewColor }}
                  />
                </div>
                <h2 className="mt-2 font-display text-base font-bold text-white">
                  {item.name}
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-slate-300">
                  {item.description}
                </p>
              </div>

              <div className="mt-4 border-t border-white/10 pt-3">
                {owned ? (
                  <button
                    type="button"
                    onClick={() => equipOwnedItem(item)}
                    className="flex h-9 w-full items-center justify-center gap-1.5 rounded-lg border border-emerald-400/40 bg-emerald-950/60 font-display text-xs font-bold text-emerald-300 hover:bg-emerald-900/60"
                  >
                    <Check size={14} />
                    <span>OWNED · EQUIP TO ACTIVE</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={!canAfford}
                    onClick={() => {
                      soundEngine.playUiClick();
                      setConfirmItem(item);
                    }}
                    className={`flex h-9 w-full items-center justify-center gap-2 rounded-lg font-display text-xs font-bold ${
                      canAfford
                        ? 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                        : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    <ShoppingBag size={13} />
                    {item.costCoins > 0 && <span>{item.costCoins} COINS</span>}
                    {item.costGems > 0 && <span>{item.costGems} GEMS</span>}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Purchase Confirmation Modal */}
      {confirmItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div className="w-full max-w-sm rounded-xl border border-amber-400/35 bg-[#0A0F1E] p-5 text-center shadow-2xl">
            <h2 className="font-display text-lg font-bold text-white">
              CONFIRM PURCHASE
            </h2>
            <p className="mt-2 text-sm text-cyan-300 font-semibold">
              {confirmItem.name}
            </p>
            <p className="mt-1 text-xs text-slate-300">{confirmItem.description}</p>
            <div className="mt-3 font-mono-num text-sm font-bold text-amber-300">
              {confirmItem.costCoins > 0 ? `${confirmItem.costCoins} Coins` : `${confirmItem.costGems} Gems`}
            </div>
            <div className="mt-5 flex gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmItem(null)}
                className="h-10 flex-1 rounded-lg border border-white/15 bg-slate-900 text-xs font-semibold text-slate-300"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onPurchaseItem(confirmItem.id);
                  setConfirmItem(null);
                }}
                className="h-10 flex-1 rounded-lg bg-amber-400 text-xs font-bold text-slate-950 hover:bg-amber-300"
              >
                Confirm & Equip
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
