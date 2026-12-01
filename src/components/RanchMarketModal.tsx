import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Coins,
  Droplets,
  Hammer,
  Heart,
  ShoppingBag,
  Sparkles,
  Sprout,
  Sunrise,
  Truck,
  Wheat,
  X,
} from 'lucide-react';
import { STRUCTURE_CATALOG, UPGRADE_CATALOG } from '../game/construction';
import { ANIMAL_CATALOG } from '../game/livestock';
import { CROP_CATALOG } from '../game/farming';
import { VEHICLE_CATALOG } from '../game/vehicles';
import type {
  AnimalRecord,
  AnimalSpecies,
  BuildingUpgradeId,
  ConstructableStructureId,
  CropPlotRecord,
  CropType,
  HorseHudState,
  InventoryState,
  RanchConstructionState,
  VehicleKind,
  VehicleRecord,
} from '../game/types';

export type MarketTabId = 'livestock' | 'farming' | 'vehicles' | 'construction';

interface RanchMarketModalProps {
  open: boolean;
  initialTab?: MarketTabId;
  onClose: () => void;
  money: number;
  selectedSeed: CropType;
  inventory: InventoryState;
  animals: AnimalRecord[];
  plots: CropPlotRecord[];
  vehicles: VehicleRecord[];
  activeVehicleId: string | null;
  horse: HorseHudState;
  construction: RanchConstructionState;
  onWhistleHorse: () => void;
  onFeedHorse: () => void;
  onWaterHorse: () => void;
  onSelectSeed: (seed: CropType) => void;
  onBuyAnimal: (species: AnimalSpecies) => void;
  onSellAnimal: (animalId: string) => void;
  onFeedAnimal: (animalId: string) => void;
  onFeedAllAnimals: () => void;
  onCollectProduce: (animalId: string) => void;
  onBreedSpecies: (species: AnimalSpecies) => void;
  onWaterAllPlots: () => void;
  onSellItem: (key: keyof InventoryState, qty?: number) => void;
  onSellAllProduce: () => void;
  onBuyVehicle: (kind: VehicleKind) => void;
  onRecallVehicle: (vehicleId: string) => void;
  onUpgradeBuilding: (id: BuildingUpgradeId) => void;
  onBuildStructure: (id: ConstructableStructureId) => void;
  onRestAtFarmhouse: () => void;
}

const INVENTORY_META: Array<{
  key: keyof InventoryState;
  label: string;
  unitPrice: number;
  category: 'Animal Produce' | 'Harvested Crops';
}> = [
  { key: 'milk', label: 'Fresh Milk', unitPrice: 26, category: 'Animal Produce' },
  { key: 'eggs', label: 'Farm Eggs', unitPrice: 14, category: 'Animal Produce' },
  { key: 'wool', label: 'Sheared Wool', unitPrice: 34, category: 'Animal Produce' },
  { key: 'wheat', label: 'Wheat', unitPrice: CROP_CATALOG.wheat.sellPrice, category: 'Harvested Crops' },
  { key: 'corn', label: 'Sweet Corn', unitPrice: CROP_CATALOG.corn.sellPrice, category: 'Harvested Crops' },
  { key: 'grass', label: 'Pasture Grass', unitPrice: CROP_CATALOG.grass.sellPrice, category: 'Harvested Crops' },
  { key: 'vegetables', label: 'Vegetables', unitPrice: CROP_CATALOG.vegetables.sellPrice, category: 'Harvested Crops' },
];

const SPECIES_ORDER: AnimalSpecies[] = [
  'cow',
  'buffalo',
  'goat',
  'sheep',
  'pig',
  'chicken',
  'duck',
  'dog',
];

const CROP_ORDER: CropType[] = ['wheat', 'corn', 'grass', 'vegetables'];

const VEHICLE_ORDER: VehicleKind[] = ['tractor', 'trailer', 'harvester', 'pickup'];

const UPGRADE_ORDER: BuildingUpgradeId[] = ['farmhouse', 'barn', 'stable'];

const STRUCTURE_ORDER: ConstructableStructureId[] = [
  'animal_shelter',
  'deluxe_coop',
  'storage_shed',
  'water_tank',
  'pasture_fence',
  'expanded_fields',
];

export const RanchMarketModal: React.FC<RanchMarketModalProps> = ({
  open,
  initialTab = 'livestock',
  onClose,
  money,
  selectedSeed,
  inventory,
  animals,
  plots,
  vehicles,
  activeVehicleId,
  horse,
  construction,
  onWhistleHorse,
  onFeedHorse,
  onWaterHorse,
  onSelectSeed,
  onBuyAnimal,
  onSellAnimal,
  onFeedAnimal,
  onFeedAllAnimals,
  onCollectProduce,
  onBreedSpecies,
  onWaterAllPlots,
  onSellItem,
  onSellAllProduce,
  onBuyVehicle,
  onRecallVehicle,
  onUpgradeBuilding,
  onBuildStructure,
  onRestAtFarmhouse,
}) => {
  const [tab, setTab] = useState<MarketTabId>(initialTab);

  useEffect(() => {
    if (open) {
      setTab(initialTab);
    }
  }, [open, initialTab]);

  if (!open) return null;

  const getEffectiveUnitPrice = (key: keyof InventoryState, basePrice: number): number => {
    const granaryMult = construction.built.storage_shed ? 1.2 : 1.0;
    const demandMult =
      construction.marketBonus.itemKey === key ? construction.marketBonus.multiplier : 1.0;
    return Math.round(basePrice * granaryMult * demandMult);
  };

  const animalSellMult =
    1 + (construction.upgrades.barn >= 3 ? 0.15 : 0) + (construction.built.pasture_fence ? 0.1 : 0);

  const totalInventoryValue = INVENTORY_META.reduce(
    (sum, item) => sum + inventory[item.key] * getEffectiveUnitPrice(item.key, item.unitPrice),
    0
  );

  const readyProduceCount = animals.filter((a) => a.produceReady).length;
  const hungryCount = animals.filter((a) => !a.fed).length;
  const unwateredCount = plots.filter(
    (p) => p.crop && p.stage !== 'empty' && p.stage !== 'ready' && !p.watered
  ).length;
  const builtCount = STRUCTURE_ORDER.filter((id) => construction.built[id]).length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 sm:p-5">
      <div className="flex h-[86vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-stone-700 bg-[#141a16] text-stone-100 shadow-2xl">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-800 px-5 py-4">
          <div className="flex items-center gap-3">
            <ShoppingBag className="h-5 w-5 text-amber-400" />
            <div>
              <h2 className="font-display text-lg font-semibold text-stone-50">
                Ranch Barn, Construction & Market
              </h2>
              <p className="text-xs text-stone-400">
                Today&apos;s Market Boom (+35%):{' '}
                <strong className="text-amber-300">{construction.marketBonus.label}</strong>
                {construction.built.storage_shed && ' · Storage Granary (+20% All)'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onRestAtFarmhouse}
              title="Rest until morning, restore stamina, and refresh daily market demand"
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/35 bg-amber-500/15 px-3 py-1.5 text-xs font-semibold text-amber-200 hover:bg-amber-500/25 whitespace-nowrap"
            >
              <Sunrise className="h-3.5 w-3.5" />
              <span>Next Day</span>
            </button>
            <div className="flex items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-950/50 px-3 py-1.5 text-sm font-semibold text-emerald-300 font-mono-tabular">
              <Coins className="h-4 w-4 text-amber-300" />
              <span>${money}</span>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Barn and Market"
              className="rounded-lg border border-stone-700 p-2 text-stone-300 hover:bg-stone-800 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto border-b border-stone-800 bg-[#101511] px-5 py-2.5">
          <button
            type="button"
            onClick={() => setTab('livestock')}
            className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
              tab === 'livestock'
                ? 'bg-amber-500 text-stone-950'
                : 'border border-stone-700/80 bg-stone-800/80 text-stone-200 hover:bg-stone-700'
            }`}
          >
            <Heart className="h-3.5 w-3.5" />
            <span>Livestock & Shop ({animals.length})</span>
            {readyProduceCount > 0 && (
              <span className="rounded bg-emerald-600 px-1.5 py-0.5 text-[10px] font-bold text-white font-mono-tabular">
                {readyProduceCount} Ready
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setTab('farming')}
            className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
              tab === 'farming'
                ? 'bg-amber-500 text-stone-950'
                : 'border border-stone-700/80 bg-stone-800/80 text-stone-200 hover:bg-stone-700'
            }`}
          >
            <Sprout className="h-3.5 w-3.5" />
            <span>Farming & Barn Stock</span>
            {totalInventoryValue > 0 && (
              <span className="rounded bg-stone-900/80 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300 font-mono-tabular">
                ${totalInventoryValue}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setTab('vehicles')}
            className={`inline-flex shrink-0 items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
              tab === 'vehicles'
                ? 'bg-amber-500 text-stone-950'
                : 'border border-stone-700/80 bg-stone-800/80 text-stone-200 hover:bg-stone-700'
            }`}
          >
            <Truck className="h-3.5 w-3.5" />
            <span>Vehicles ({vehicles.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setTab('construction')}
            className={`inline-flex shrink-0 items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
              tab === 'construction'
                ? 'bg-amber-500 text-stone-950'
                : 'border border-stone-700/80 bg-stone-800/80 text-stone-200 hover:bg-stone-700'
            }`}
          >
            <Hammer className="h-3.5 w-3.5" />
            <span>Build & Upgrade ({builtCount}/{STRUCTURE_ORDER.length})</span>
          </button>
        </div>

        {/* Tab Content */}
        <div className="min-h-0 flex-1 overflow-y-auto p-5">
          {tab === 'livestock' ? (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              {/* Left: Owned Ranch Animals */}
              <div className="lg:col-span-7 flex flex-col gap-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display text-sm font-semibold text-stone-100">
                      Your Herd & Flock
                    </h3>
                    <p className="text-xs text-stone-400">
                      Walk up to any animal and press E, or manage directly below.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={hungryCount === 0}
                    onClick={onFeedAllAnimals}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-lime-400/35 bg-lime-500/15 px-3 py-1.5 text-xs font-semibold text-lime-300 hover:bg-lime-500/25 disabled:opacity-40"
                  >
                    <Wheat className="h-3.5 w-3.5" />
                    <span>Feed Hungry ({hungryCount})</span>
                  </button>
                </div>

                {/* Horse Companion Summary Card */}
                <div className="rounded-xl border border-amber-500/30 bg-[#1a221b] p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-amber-300">{horse.name}</span>
                        <span className="rounded bg-stone-800 px-1.5 py-0.5 text-[10px] text-stone-300">
                          {horse.mounted ? 'Mounted' : horse.following ? 'Following' : 'Waiting at Yard'}
                        </span>
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-3 text-[11px] text-stone-300 font-mono-tabular">
                        <span>HP {horse.health}%</span>
                        <span>Stamina {horse.stamina}%</span>
                        <span>Feed {horse.hunger}%</span>
                        <span>Water {horse.thirst}%</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {!horse.mounted && (
                        <button
                          type="button"
                          onClick={onWhistleHorse}
                          className={`rounded-md border px-2.5 py-1 text-[11px] font-semibold ${
                            horse.following
                              ? 'border-sky-300 bg-sky-500 text-stone-950'
                              : 'border-stone-600 bg-stone-800 text-stone-100 hover:bg-stone-700'
                          }`}
                        >
                          {horse.following ? 'Stay' : 'Whistle'}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={onFeedHorse}
                        className="inline-flex items-center gap-1 rounded-md border border-stone-600 bg-stone-800 px-2.5 py-1 text-[11px] font-medium text-stone-100 hover:bg-stone-700"
                      >
                        <Wheat className="h-3 w-3 text-amber-300" />
                        Feed
                      </button>
                      <button
                        type="button"
                        onClick={onWaterHorse}
                        className="inline-flex items-center gap-1 rounded-md border border-stone-600 bg-stone-800 px-2.5 py-1 text-[11px] font-medium text-stone-100 hover:bg-stone-700"
                      >
                        <Droplets className="h-3 w-3 text-sky-300" />
                        Water
                      </button>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {animals.map((animal) => {
                    const cat = ANIMAL_CATALOG[animal.species];
                    return (
                      <div
                        key={animal.id}
                        className="flex flex-col justify-between gap-2 rounded-xl border border-stone-700/80 bg-[#18201a] p-3"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="flex items-center gap-1.5">
                              <span className="text-sm font-semibold text-stone-100">
                                {animal.name}
                              </span>
                              {animal.isBaby && (
                                <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-amber-300">
                                  Baby
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-stone-400">{cat.label}</div>
                          </div>
                          <span
                            className={`text-[11px] font-semibold font-mono-tabular ${
                              animal.produceReady
                                ? 'text-emerald-300'
                                : animal.fed
                                ? 'text-lime-300'
                                : 'text-amber-300'
                            }`}
                          >
                            {animal.produceReady
                              ? `${cat.produceLabel} Ready`
                              : animal.fed
                              ? animal.produceType
                                ? `${Math.round(animal.produceProgress)}%`
                                : 'Well Fed'
                              : 'Hungry'}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5 pt-1">
                          {animal.produceReady && (
                            <button
                              type="button"
                              onClick={() => onCollectProduce(animal.id)}
                              className="rounded-md bg-emerald-500 px-2.5 py-1 text-[11px] font-semibold text-stone-950 hover:bg-emerald-400"
                            >
                              Collect {animal.produceType}
                            </button>
                          )}
                          {!animal.fed && (
                            <button
                              type="button"
                              onClick={() => onFeedAnimal(animal.id)}
                              className="rounded-md border border-lime-400/40 bg-lime-500/15 px-2.5 py-1 text-[11px] font-semibold text-lime-200 hover:bg-lime-500/25"
                            >
                              Feed
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onSellAnimal(animal.id)}
                            className="ml-auto rounded-md border border-stone-600 bg-stone-800 px-2.5 py-1 text-[11px] font-medium text-stone-200 hover:bg-rose-950/60 hover:border-rose-500/40 hover:text-rose-200 font-mono-tabular"
                          >
                            Sell ${Math.round(animal.sellPrice * animalSellMult)}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Right: Animal Shop & Breeding */}
              <div className="lg:col-span-5 flex flex-col gap-3">
                <div>
                  <h3 className="font-display text-sm font-semibold text-stone-100">
                    Livestock Market & Breeding
                  </h3>
                  <p className="text-xs text-stone-400">
                    Buy new animals or breed pairs ($25) when you own 2+ adults.
                  </p>
                </div>

                <div className="flex flex-col gap-2">
                  {SPECIES_ORDER.map((species) => {
                    const cat = ANIMAL_CATALOG[species];
                    const adultCount = animals.filter(
                      (a) => a.species === species && !a.isBaby
                    ).length;
                    const canBreed = adultCount >= 2 && money >= 25;

                    return (
                      <div
                        key={species}
                        className="flex items-center justify-between gap-3 rounded-xl border border-stone-700/80 bg-[#18201a] px-3.5 py-2.5"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-semibold text-stone-100">
                              {cat.label}
                            </span>
                            <span className="text-[11px] text-stone-400 font-mono-tabular">
                              ({adultCount} adult{adultCount === 1 ? '' : 's'})
                            </span>
                          </div>
                          <div className="text-[11px] text-stone-400">
                            Yields: {cat.produceLabel}
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-1.5">
                          <button
                            type="button"
                            disabled={!canBreed}
                            onClick={() => onBreedSpecies(species)}
                            title={
                              adultCount < 2
                                ? 'Requires 2 adults of this species'
                                : 'Breed a baby animal ($25)'
                            }
                            className="inline-flex items-center gap-1 rounded-lg border border-amber-400/35 bg-amber-500/15 px-2.5 py-1.5 text-[11px] font-semibold text-amber-200 hover:bg-amber-500/25 disabled:opacity-35"
                          >
                            <Sparkles className="h-3 w-3" />
                            <span>Breed $25</span>
                          </button>

                          <button
                            type="button"
                            disabled={money < cat.buyPrice}
                            onClick={() => onBuyAnimal(species)}
                            className="rounded-lg bg-amber-500 px-3 py-1.5 text-[11px] font-semibold text-stone-950 hover:bg-amber-400 disabled:opacity-40 font-mono-tabular"
                          >
                            Buy ${cat.buyPrice}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : tab === 'farming' ? (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              {/* Left: Seeds & Field Plots Status */}
              <div className="lg:col-span-6 flex flex-col gap-4">
                <div>
                  <h3 className="font-display text-sm font-semibold text-stone-100">
                    Active Seed Selection
                  </h3>
                  <p className="text-xs text-stone-400">
                    Pick which seed to plant when pressing E on empty field plots south of the road.
                  </p>
                  <div className="mt-2.5 grid grid-cols-2 gap-2">
                    {CROP_ORDER.map((cropKey) => {
                      const info = CROP_CATALOG[cropKey];
                      const active = selectedSeed === cropKey;
                      return (
                        <button
                          key={cropKey}
                          type="button"
                          onClick={() => onSelectSeed(cropKey)}
                          className={`flex flex-col items-start rounded-xl border p-3 text-left transition-colors ${
                            active
                              ? 'border-amber-400 bg-amber-500/15 text-amber-200'
                              : 'border-stone-700/80 bg-[#18201a] text-stone-200 hover:bg-[#1f2922]'
                          }`}
                        >
                          <div className="flex w-full items-center justify-between">
                            <span className="text-sm font-semibold">{info.label}</span>
                            <span className="text-xs font-mono-tabular text-amber-300">
                              ${info.seedCost}
                            </span>
                          </div>
                          <span className="mt-1 text-[11px] text-stone-400 font-mono-tabular">
                            Harvest sells ${info.sellPrice} each (+2)
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display text-sm font-semibold text-stone-100">
                      {plots.length} Crop Field Plots
                    </h3>
                    <button
                      type="button"
                      disabled={unwateredCount === 0}
                      onClick={onWaterAllPlots}
                      className="inline-flex items-center gap-1 rounded-lg border border-sky-400/35 bg-sky-500/15 px-2.5 py-1 text-[11px] font-semibold text-sky-200 hover:bg-sky-500/25 disabled:opacity-40"
                    >
                      <Droplets className="h-3 w-3" />
                      <span>Water Dry Plots ({unwateredCount})</span>
                    </button>
                  </div>
                  <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {plots.map((plot) => (
                      <div
                        key={plot.id}
                        className="rounded-lg border border-stone-700/80 bg-[#18201a] p-2.5 text-xs"
                      >
                        <div className="flex items-center justify-between text-[11px] text-stone-400 font-mono-tabular">
                          <span>Plot #{plot.index + 1}</span>
                          {plot.watered && <span className="text-sky-300">Wet</span>}
                        </div>
                        <div className="mt-1 font-semibold text-stone-100">
                          {plot.crop ? CROP_CATALOG[plot.crop].label : 'Empty Soil'}
                        </div>
                        <div className="mt-0.5 text-[11px] font-mono-tabular text-emerald-300">
                          {plot.stage === 'empty'
                            ? 'Ready to plant'
                            : plot.stage === 'ready'
                            ? 'Ready to harvest!'
                            : `${Math.round(plot.progress)}% grown`}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Right: Barn Produce & Crop Inventory */}
              <div className="lg:col-span-6 flex flex-col gap-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display text-sm font-semibold text-stone-100">
                      Barn Storage & Produce Market
                    </h3>
                    <p className="text-xs text-stone-400">
                      Sell fresh milk, eggs, wool, and harvested crops for coins.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={totalInventoryValue === 0}
                    onClick={onSellAllProduce}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-stone-950 hover:bg-emerald-400 disabled:opacity-40 font-mono-tabular"
                  >
                    <Coins className="h-3.5 w-3.5" />
                    <span>Sell All (+${totalInventoryValue})</span>
                  </button>
                </div>

                <div className="flex flex-col gap-2">
                  {INVENTORY_META.map((item) => {
                    const count = inventory[item.key];
                    const effPrice = getEffectiveUnitPrice(item.key, item.unitPrice);
                    const isBoom = construction.marketBonus.itemKey === item.key;
                    return (
                      <div
                        key={item.key}
                        className="flex items-center justify-between gap-3 rounded-xl border border-stone-700/80 bg-[#18201a] px-3.5 py-2.5"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-semibold text-stone-100">
                              {item.label}
                            </span>
                            <span className="text-[11px] text-stone-400">
                              · {item.category}
                            </span>
                            {isBoom && (
                              <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-amber-300">
                                +35% Boom
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-stone-400 font-mono-tabular">
                            Owned: <strong className="text-stone-200">{count}</strong> · Price ${effPrice}
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={count === 0}
                            onClick={() => onSellItem(item.key, 1)}
                            className="rounded-lg border border-stone-600 bg-stone-800 px-2.5 py-1.5 text-[11px] font-semibold text-stone-100 hover:bg-stone-700 disabled:opacity-35 font-mono-tabular"
                          >
                            Sell 1
                          </button>
                          <button
                            type="button"
                            disabled={count === 0}
                            onClick={() => onSellItem(item.key)}
                            className="rounded-lg bg-amber-500 px-2.5 py-1.5 text-[11px] font-semibold text-stone-950 hover:bg-amber-400 disabled:opacity-35 font-mono-tabular"
                          >
                            Sell All (${count * effPrice})
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : tab === 'vehicles' ? (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              {/* Left: Owned Vehicles & Fleet */}
              <div className="lg:col-span-6 flex flex-col gap-3">
                <div>
                  <h3 className="font-display text-sm font-semibold text-stone-100">
                    Owned Ranch Fleet
                  </h3>
                  <p className="text-xs text-stone-400">
                    Walk near any vehicle and press E to drive. Press T in Pickup or Tractor to hitch Utility Trailers.
                  </p>
                </div>

                <div className="flex flex-col gap-2.5">
                  {vehicles.map((veh) => {
                    const cat = VEHICLE_CATALOG[veh.kind];
                    const isDriving = activeVehicleId === veh.id;
                    return (
                      <div
                        key={veh.id}
                        className="flex items-center justify-between gap-3 rounded-xl border border-stone-700/80 bg-[#18201a] px-4 py-3"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-semibold text-stone-100">
                              {veh.name}
                            </span>
                            {isDriving && (
                              <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300">
                                Driving
                              </span>
                            )}
                            {veh.attachedTrailerId && (
                              <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-amber-300">
                                Trailer Hitched
                              </span>
                            )}
                          </div>
                          <div className="mt-0.5 text-[11px] text-stone-400 font-mono-tabular">
                            {cat.canDrive
                              ? `Top ${cat.maxSpeedKmh} km/h · Fuel ${Math.round(veh.fuel)}%`
                              : 'Towable Trailer · Hitch with T'}
                          </div>
                        </div>

                        <button
                          type="button"
                          disabled={isDriving}
                          onClick={() => onRecallVehicle(veh.id)}
                          className="rounded-lg border border-stone-600 bg-stone-800 px-3 py-1.5 text-[11px] font-semibold text-stone-100 hover:bg-stone-700 disabled:opacity-35"
                        >
                          Recall to Yard
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Right: Vehicle & Machinery Dealership */}
              <div className="lg:col-span-6 flex flex-col gap-3">
                <div>
                  <h3 className="font-display text-sm font-semibold text-stone-100">
                    Machinery & Vehicle Shop
                  </h3>
                  <p className="text-xs text-stone-400">
                    Expand operations with tractors, utility trailers, and combine harvesters.
                  </p>
                </div>

                <div className="flex flex-col gap-2.5">
                  {VEHICLE_ORDER.map((kind) => {
                    const cat = VEHICLE_CATALOG[kind];
                    return (
                      <div
                        key={kind}
                        className="flex items-center justify-between gap-3 rounded-xl border border-stone-700/80 bg-[#18201a] px-4 py-3"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-semibold text-stone-100">
                              {cat.label}
                            </span>
                            {cat.canHarvest && (
                              <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-amber-300">
                                Auto-Harvest
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 text-[11px] text-stone-400">{cat.description}</p>
                        </div>

                        <button
                          type="button"
                          disabled={money < cat.buyPrice}
                          onClick={() => onBuyVehicle(kind)}
                          className="shrink-0 rounded-lg bg-amber-500 px-3.5 py-2 text-xs font-semibold text-stone-950 hover:bg-amber-400 disabled:opacity-40 font-mono-tabular"
                        >
                          Buy ${cat.buyPrice}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              {/* Left: Core Building Upgrades */}
              <div className="lg:col-span-5 flex flex-col gap-3">
                <div>
                  <h3 className="font-display text-sm font-semibold text-stone-100">
                    Core Building Upgrades
                  </h3>
                  <p className="text-xs text-stone-400">
                    Upgrade Grandpa&apos;s Farmhouse, Barn, and Stable to expand 3D architecture and boost ranch efficiency.
                  </p>
                </div>

                <div className="flex flex-col gap-2.5">
                  {UPGRADE_ORDER.map((id) => {
                    const info = UPGRADE_CATALOG[id];
                    const lv = construction.upgrades[id];
                    const isMax = lv >= info.maxLevel;
                    const nextCost = lv === 1 ? info.lv2Cost : info.lv3Cost;
                    const nextBenefit = lv === 1 ? info.lv2Summary : lv === 2 ? info.lv3Summary : 'Maximum level reached!';
                    return (
                      <div
                        key={id}
                        className="flex flex-col gap-2.5 rounded-xl border border-stone-700/80 bg-[#18201a] p-3.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <div className="text-sm font-semibold text-stone-100">{info.label}</div>
                            <div className="text-[11px] text-amber-300 font-mono-tabular">
                              Level {lv} / {info.maxLevel}
                            </div>
                          </div>
                          {isMax ? (
                            <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/20 px-2.5 py-1 text-[11px] font-semibold text-emerald-300">
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Maxed
                            </span>
                          ) : (
                            <button
                              type="button"
                              disabled={money < nextCost}
                              onClick={() => onUpgradeBuilding(id)}
                              className="rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-semibold text-stone-950 hover:bg-amber-400 disabled:opacity-40 font-mono-tabular"
                            >
                              Upgrade Lv {lv + 1} · ${nextCost}
                            </button>
                          )}
                        </div>
                        <p className="text-[11px] text-stone-300">{nextBenefit}</p>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Right: New Ranch Structures & Expansions */}
              <div className="lg:col-span-7 flex flex-col gap-3">
                <div>
                  <h3 className="font-display text-sm font-semibold text-stone-100">
                    Construct New Ranch Buildings & Fields
                  </h3>
                  <p className="text-xs text-stone-400">
                    Each constructed building spawns immediately on your ranch with real economy or automation perks.
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {STRUCTURE_ORDER.map((id) => {
                    const info = STRUCTURE_CATALOG[id];
                    const isBuilt = construction.built[id];
                    return (
                      <div
                        key={id}
                        className="flex flex-col justify-between gap-2.5 rounded-xl border border-stone-700/80 bg-[#18201a] p-3.5"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-semibold text-stone-100">
                              {info.label}
                            </span>
                            {isBuilt && (
                              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                            )}
                          </div>
                          <div className="mt-0.5 text-[11px] font-semibold text-emerald-300">
                            {info.effectSummary}
                          </div>
                          <p className="mt-1 text-[11px] leading-relaxed text-stone-400">
                            {info.description}
                          </p>
                        </div>

                        {isBuilt ? (
                          <div className="rounded-lg border border-emerald-500/30 bg-emerald-950/40 px-3 py-1.5 text-center text-[11px] font-semibold text-emerald-300">
                            Built on Ranch
                          </div>
                        ) : (
                          <button
                            type="button"
                            disabled={money < info.cost}
                            onClick={() => onBuildStructure(id)}
                            className="rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-semibold text-stone-950 hover:bg-amber-400 disabled:opacity-40 font-mono-tabular"
                          >
                            Build ${info.cost}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
