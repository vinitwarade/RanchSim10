import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  Clock,
  Coins,
  Compass,
  Droplets,
  Eye,
  EyeOff,
  Fuel,
  Heart,
  Link2,
  MousePointerClick,
  Settings,
  ShoppingBag,
  Truck,
  Wheat,
  Zap,
} from 'lucide-react';
import { ANIMAL_CATALOG } from './game/livestock';
import { createInitialMissions } from './game/missions';
import { createInitialWifeMemory } from './game/wifeCompanion';
import { RanchEngine } from './game/RanchEngine';
import type { ControlPreference, HudSnapshot, InteractableTarget } from './game/types';
import { MobileControls } from './components/MobileControls';
import { GodotSourceModal } from './components/GodotSourceModal';
import { MissionsMapModal } from './components/MissionsMapModal';
import { RanchMarketModal, type MarketTabId } from './components/RanchMarketModal';
import { SettingsModal } from './components/SettingsModal';
import { WifeDialogueModal } from './components/WifeDialogueModal';

const TIME_PRESET_HOURS = [9.25, 13.0, 17.6, 20.2];

const INITIAL_HUD: HudSnapshot = {
  health: 100,
  stamina: 100,
  maxStamina: 100,
  money: 500,
  day: 1,
  timeFormatted: '9:15 AM',
  cameraMode: 'third-person',
  isSprinting: false,
  isGrounded: true,
  isIndoors: false,
  nearbyPrompt: null,
  nearbyAnimal: null,
  wife: createInitialWifeMemory(),
  dialogue: null,
  horse: {
    name: 'Chestnut',
    mounted: false,
    following: false,
    health: 100,
    stamina: 100,
    maxStamina: 100,
    hunger: 88,
    thirst: 86,
    speedKmh: 0,
  },
  driving: {
    activeVehicleId: null,
    vehicleName: '',
    kind: null,
    speedKmh: 0,
    fuel: 100,
    hasTrailer: false,
    canToggleTrailer: false,
    canHarvestCrops: false,
  },
  vehicles: [],
  selectedSeed: 'wheat',
  inventory: {
    milk: 1,
    eggs: 2,
    wool: 0,
    wheat: 1,
    corn: 0,
    grass: 3,
    vegetables: 0,
  },
  animals: [],
  plots: [],
  construction: {
    upgrades: {
      farmhouse: 1,
      barn: 1,
      stable: 1,
    },
    built: {
      animal_shelter: false,
      deluxe_coop: false,
      storage_shed: false,
      water_tank: false,
      pasture_fence: false,
      expanded_fields: false,
    },
    marketBonus: {
      itemKey: 'milk',
      label: 'Fresh Milk',
      multiplier: 1.35,
    },
  },
  openWorld: {
    currentRegion: 'ranch',
    currentRegionLabel: "Grandpa's Ranch",
    discoveredRegions: ['ranch'],
    weather: 'sunny',
    missions: createInitialMissions(),
    totalSalesEarned: 0,
  },
  playerX: 0,
  playerZ: 6,
  pointerLocked: false,
};

function detectTouchDevice(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(pointer: coarse)').matches ||
    navigator.maxTouchPoints > 0
  );
}

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<RanchEngine | null>(null);

  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [webglError, setWebglError] = useState<string | null>(null);
  const [audioEnabled, setAudioEnabled] = useState(true);
  const [controlPref, setControlPref] = useState<ControlPreference>('auto');
  const [isTouchEnv, setIsTouchEnv] = useState<boolean>(() => detectTouchDevice());
  const [hudVisible, setHudVisible] = useState(true);
  const [showKeyHints, setShowKeyHints] = useState(false);
  const [godotModalOpen, setGodotModalOpen] = useState(false);
  const [marketModalOpen, setMarketModalOpen] = useState(false);
  const [marketTab, setMarketTab] = useState<MarketTabId>('livestock');
  const [missionsModalOpen, setMissionsModalOpen] = useState(false);
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [inspectionToast, setInspectionToast] = useState<InteractableTarget | null>(null);
  const [timePresetIdx, setTimePresetIdx] = useState(0);

  const toastTimerRef = useRef<number | null>(null);

  const showMobileControls =
    controlPref === 'mobile' || (controlPref === 'auto' && isTouchEnv);

  const handleInteractMessage = useCallback((target: InteractableTarget) => {
    setInspectionToast(target);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setInspectionToast(null);
    }, 3200);
  }, []);

  useEffect(() => {
    const mq = window.matchMedia('(pointer: coarse)');
    const updateTouch = () => setIsTouchEnv(detectTouchDevice());
    mq.addEventListener?.('change', updateTouch);
    return () => mq.removeEventListener?.('change', updateTouch);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (['INPUT', 'TEXTAREA'].includes((e.target as HTMLElement)?.tagName)) return;
      if (e.code === 'KeyO') {
        setHudVisible((prev) => !prev);
      } else if (e.code === 'KeyH') {
        setShowKeyHints((prev) => !prev);
      } else if (e.code === 'KeyB') {
        if (document.pointerLockElement) {
          document.exitPointerLock?.();
        }
        setGodotModalOpen(false);
        setSettingsModalOpen(false);
        setMissionsModalOpen(false);
        setMarketTab('livestock');
        setMarketModalOpen((prev) => !prev);
      } else if (e.code === 'KeyC') {
        if (document.pointerLockElement) {
          document.exitPointerLock?.();
        }
        setGodotModalOpen(false);
        setSettingsModalOpen(false);
        setMissionsModalOpen(false);
        setMarketTab('construction');
        setMarketModalOpen(true);
      } else if (e.code === 'KeyM') {
        if (document.pointerLockElement) {
          document.exitPointerLock?.();
        }
        setGodotModalOpen(false);
        setSettingsModalOpen(false);
        setMarketModalOpen(false);
        setMissionsModalOpen((prev) => !prev);
      } else if (e.code === 'Escape') {
        if (godotModalOpen) setGodotModalOpen(false);
        if (marketModalOpen) setMarketModalOpen(false);
        if (missionsModalOpen) setMissionsModalOpen(false);
        if (settingsModalOpen) setSettingsModalOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [godotModalOpen, marketModalOpen, missionsModalOpen, settingsModalOpen]);

  useEffect(() => {
    if (!canvasMountRef.current) return;

    const engine = new RanchEngine(canvasMountRef.current, {
      onHudUpdate: (snapshot) => setHud(snapshot),
      onInteractMessage: handleInteractMessage,
      onOpenMarketTab: (tab) => {
        if (document.pointerLockElement) {
          document.exitPointerLock?.();
        }
        setGodotModalOpen(false);
        setSettingsModalOpen(false);
        setMissionsModalOpen(false);
        setMarketTab(tab);
        setMarketModalOpen(true);
      },
      onOpenMissions: () => {
        if (document.pointerLockElement) {
          document.exitPointerLock?.();
        }
        setGodotModalOpen(false);
        setSettingsModalOpen(false);
        setMarketModalOpen(false);
        setMissionsModalOpen(true);
      },
      onWebglError: (err) => setWebglError(err),
    });
    engineRef.current = engine;

    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      engine.dispose();
      engineRef.current = null;
    };
  }, [handleInteractMessage]);

  const handleToggleAudio = () => {
    const next = !audioEnabled;
    setAudioEnabled(next);
    engineRef.current?.setAudioEnabled(next);
  };

  const handleSelectTimePreset = (idx: number) => {
    setTimePresetIdx(idx);
    engineRef.current?.setTimeOfDay(TIME_PRESET_HOURS[idx]);
  };

  const releasePointerAndOpen = (setter: (open: boolean) => void) => {
    if (document.pointerLockElement) {
      document.exitPointerLock?.();
    }
    setMarketModalOpen(false);
    setMissionsModalOpen(false);
    setSettingsModalOpen(false);
    setGodotModalOpen(false);
    setter(true);
  };

  const activeStamina = hud.horse.mounted ? hud.horse.stamina : hud.stamina;
  const activeMaxStamina = hud.horse.mounted ? hud.horse.maxStamina : hud.maxStamina;
  const staminaPct = Math.max(0, Math.min(100, Math.round((activeStamina / activeMaxStamina) * 100)));

  const readyAlertsCount =
    hud.animals.filter((a) => a.produceReady).length +
    hud.plots.filter((p) => p.stage === 'ready').length;
  const missionReadyCount = hud.openWorld.missions.filter((m) => m.completed && !m.claimed).length;

  const isNearChestnut = hud.nearbyPrompt?.id === 'horse_chestnut' || hud.horse.mounted;
  const isDriving = Boolean(hud.driving.activeVehicleId);
  const nearbyAnimal = hud.nearbyAnimal;

  // Contextual card vertical placement avoids mobile joystick/buttons completely
  const contextualBottomClass = showMobileControls
    ? 'bottom-36 sm:bottom-5'
    : showKeyHints
    ? 'bottom-16'
    : 'bottom-5';

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#17211a] text-stone-100 select-none">
      {/* Isolated WebGL Viewport Container */}
      <div
        ref={canvasMountRef}
        className="h-full w-full cursor-grab active:cursor-grabbing"
      />

      {/* WebGL Error Fallback */}
      {webglError && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#141a16] p-6">
          <div className="max-w-md rounded-2xl border border-stone-700 bg-[#1b241e] p-6 text-center">
            <h1 className="font-display text-xl font-semibold text-stone-50">
              3D Viewport Unavailable
            </h1>
            <p className="mt-2 text-sm text-stone-300">{webglError}</p>
            <button
              type="button"
              onClick={() => setGodotModalOpen(true)}
              className="mt-4 rounded-lg bg-amber-500 px-4 py-2 text-sm font-semibold text-stone-950 hover:bg-amber-400"
            >
              Open Godot 4.x Project Files
            </button>
          </div>
        </div>
      )}

      {/* Minimal Top-Left Status HUD: Health, Stamina, Money, Time */}
      {hudVisible && (
        <div className="pointer-events-none fixed top-3 left-3 z-30 max-w-[calc(100vw-180px)] sm:top-4 sm:left-4 sm:max-w-none">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-xl border border-white/15 bg-[#0d130f]/58 px-3 py-1.5 text-xs shadow-lg sm:flex-nowrap sm:gap-4 sm:px-3.5 sm:py-2">
            {/* Health */}
            <div className="flex items-center gap-1.5" title="Player Health">
              <Heart className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
              <div className="h-1.5 w-11 overflow-hidden rounded-full bg-white/15 sm:w-14">
                <div
                  className="h-full bg-emerald-400 transition-all duration-150"
                  style={{ width: `${hud.health}%` }}
                />
              </div>
              <span className="font-mono-tabular text-[11px] font-semibold text-stone-100">
                {hud.health}
              </span>
            </div>

            {/* Stamina */}
            <div
              className="flex items-center gap-1.5"
              title={hud.horse.mounted ? 'Horse Stamina' : 'Player Stamina'}
            >
              <Zap
                className={`h-3.5 w-3.5 shrink-0 ${
                  staminaPct < 25 ? 'text-rose-400' : 'text-amber-300'
                }`}
              />
              <div className="h-1.5 w-11 overflow-hidden rounded-full bg-white/15 sm:w-14">
                <div
                  className={`h-full transition-colors duration-150 ${
                    staminaPct < 25 ? 'bg-rose-400' : 'bg-amber-400'
                  }`}
                  style={{ width: `${staminaPct}%` }}
                />
              </div>
              <span className="font-mono-tabular text-[11px] font-semibold text-stone-100">
                {staminaPct}
              </span>
            </div>

            <span className="hidden h-3.5 w-px bg-white/15 sm:inline-block" />

            {/* Money */}
            <div className="flex items-center gap-1 font-mono-tabular text-xs font-semibold text-emerald-300">
              <Coins className="h-3.5 w-3.5 shrink-0 text-amber-300" />
              <span>${hud.money}</span>
            </div>

            {/* Time & Day */}
            <div className="flex items-center gap-1 font-mono-tabular text-[11px] font-medium text-stone-200">
              <Clock className="h-3 w-3 shrink-0 text-amber-200/80" />
              <span>{hud.timeFormatted}</span>
              <span className="text-stone-400">· D{hud.day}</span>
            </div>
          </div>
        </div>
      )}

      {/* Minimal Top-Right Compact Icon Bar + Hide/Show HUD Toggle */}
      <div className="fixed top-3 right-3 z-30 flex items-center gap-1.5 sm:top-4 sm:right-4 sm:gap-2">
        {hudVisible && (
          <>
            <button
              type="button"
              onClick={() => releasePointerAndOpen(setMarketModalOpen)}
              title="Barn, Animals, Farming & Market (B)"
              aria-label="Open Barn and Market"
              className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-[#0d130f]/58 text-stone-100 shadow-md transition-colors hover:bg-[#19241c]/80 sm:h-10 sm:w-10"
            >
              <ShoppingBag className="h-4 w-4 text-emerald-300" />
              {readyAlertsCount > 0 && (
                <span className="absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-amber-400 px-1 font-mono-tabular text-[10px] font-bold text-stone-950">
                  {readyAlertsCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => releasePointerAndOpen(setMissionsModalOpen)}
              title="Valley Missions & Countryside Map (M)"
              aria-label="Open Missions and Map"
              className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-[#0d130f]/58 text-stone-100 shadow-md transition-colors hover:bg-[#19241c]/80 sm:h-10 sm:w-10"
            >
              <Compass className="h-4 w-4 text-sky-300" />
              {missionReadyCount > 0 && (
                <span className="absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-emerald-400 px-1 font-mono-tabular text-[10px] font-bold text-stone-950">
                  {missionReadyCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => engineRef.current?.toggleCameraMode()}
              title={`Switch Camera (${hud.cameraMode === 'third-person' ? '3rd' : '1st'} Person · V)`}
              aria-label="Toggle Camera View"
              className={`flex h-9 w-9 items-center justify-center rounded-xl border shadow-md transition-colors sm:h-10 sm:w-10 ${
                hud.cameraMode === 'first-person'
                  ? 'border-amber-400/50 bg-amber-500/25 text-amber-200'
                  : 'border-white/15 bg-[#0d130f]/58 text-stone-100 hover:bg-[#19241c]/80'
              }`}
            >
              <Camera className="h-4 w-4 text-amber-300" />
            </button>

            <button
              type="button"
              onClick={() => releasePointerAndOpen(setSettingsModalOpen)}
              title="Ranch Menu & Settings"
              aria-label="Open Settings Menu"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-[#0d130f]/58 text-stone-100 shadow-md transition-colors hover:bg-[#19241c]/80 sm:h-10 sm:w-10"
            >
              <Settings className="h-4 w-4 text-stone-200" />
            </button>
          </>
        )}

        <button
          type="button"
          onClick={() => setHudVisible((v) => !v)}
          title={hudVisible ? 'Hide HUD (O)' : 'Show HUD (O)'}
          aria-label={hudVisible ? 'Hide HUD' : 'Show HUD'}
          className={`flex h-9 w-9 items-center justify-center rounded-xl border shadow-md transition-all sm:h-10 sm:w-10 ${
            hudVisible
              ? 'border-white/15 bg-[#0d130f]/58 text-stone-200 hover:bg-[#19241c]/80'
              : 'border-white/15 bg-[#0d130f]/35 text-stone-200/80 opacity-65 hover:opacity-100'
          }`}
        >
          {hudVisible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4 text-amber-300" />}
        </button>
      </div>

      {/* Temporary Auto-Hiding Interaction Message */}
      {hudVisible && inspectionToast && (
        <div className="pointer-events-none fixed top-[70px] left-1/2 z-30 w-[min(360px,calc(100vw-24px))] -translate-x-1/2 sm:top-16">
          <div className="rounded-xl border border-amber-300/30 bg-[#0d130f]/75 px-3.5 py-2 text-center shadow-lg">
            <div className="flex items-center justify-center gap-2">
              <span className="font-display text-xs font-semibold text-amber-300 sm:text-sm">
                {inspectionToast.title}
              </span>
              {inspectionToast.subtitle && (
                <span className="text-[10px] text-stone-400">· {inspectionToast.subtitle}</span>
              )}
            </div>
            {inspectionToast.description && (
              <p className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-stone-200">
                {inspectionToast.description}
              </p>
            )}
          </div>
        </div>
      )}

      {/* Contextual Overlay 1: Nearby Farm Animal Info (ONLY shown near an animal) */}
      {hudVisible && nearbyAnimal && (
        <div
          className={`pointer-events-none fixed left-1/2 z-30 w-[min(340px,calc(100vw-24px))] -translate-x-1/2 ${contextualBottomClass}`}
        >
          <div className="pointer-events-auto flex items-center justify-between gap-3 rounded-xl border border-white/15 bg-[#0d130f]/72 px-3.5 py-2.5 shadow-xl">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="truncate text-xs font-semibold text-stone-50 sm:text-sm">
                  {nearbyAnimal.name}
                </span>
                <span className="text-[11px] text-stone-400">
                  · {ANIMAL_CATALOG[nearbyAnimal.species].label}
                </span>
                {nearbyAnimal.isBaby && (
                  <span className="rounded bg-amber-400/20 px-1 py-0.5 text-[10px] font-semibold text-amber-300">
                    Baby
                  </span>
                )}
              </div>
              <div className="mt-0.5 flex items-center gap-2 text-[11px] font-mono-tabular">
                <span className={nearbyAnimal.fed ? 'text-lime-300' : 'text-amber-300'}>
                  {nearbyAnimal.fed ? 'Fed' : 'Hungry'}
                </span>
                {nearbyAnimal.produceType && (
                  <>
                    <span className="text-stone-600">·</span>
                    <span
                      className={
                        nearbyAnimal.produceReady ? 'font-semibold text-emerald-300' : 'text-stone-300'
                      }
                    >
                      {nearbyAnimal.produceReady
                        ? `${ANIMAL_CATALOG[nearbyAnimal.species].produceLabel} Ready`
                        : `${Math.round(nearbyAnimal.produceProgress)}%`}
                    </span>
                  </>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={() => engineRef.current?.triggerInteract()}
              className="shrink-0 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-semibold text-stone-950 hover:bg-amber-400"
            >
              {!showMobileControls ? 'E · ' : ''}
              {nearbyAnimal.produceReady ? 'Collect' : !nearbyAnimal.fed ? 'Feed' : 'Greet'}
            </button>
          </div>
        </div>
      )}

      {/* Contextual Overlay 2: Horse Companion (ONLY shown when near or riding Chestnut) */}
      {hudVisible && !isDriving && !nearbyAnimal && isNearChestnut && (
        <div
          className={`pointer-events-none fixed left-1/2 z-30 w-[min(360px,calc(100vw-24px))] -translate-x-1/2 ${contextualBottomClass}`}
        >
          <div className="pointer-events-auto flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-300/25 bg-[#0d130f]/72 px-3.5 py-2 shadow-xl">
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs">
                <span className="font-semibold text-amber-300">{hud.horse.name}</span>
                <span className="font-mono-tabular text-[11px] text-stone-300">
                  {hud.horse.mounted ? `${hud.horse.speedKmh} km/h` : 'HP ' + hud.horse.health + '%'}
                </span>
                <span className="font-mono-tabular text-[11px] text-stone-400">
                  Feed {hud.horse.hunger}% · Water {hud.horse.thirst}%
                </span>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => engineRef.current?.feedHorse()}
                title="Feed Hay (G)"
                className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/10 px-2 py-1 text-[11px] font-medium text-stone-100 hover:bg-white/20"
              >
                <Wheat className="h-3 w-3 text-amber-300" />
                <span>Feed</span>
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.waterHorse()}
                title="Give Water (R)"
                className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/10 px-2 py-1 text-[11px] font-medium text-stone-100 hover:bg-white/20"
              >
                <Droplets className="h-3 w-3 text-sky-300" />
                <span>Water</span>
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.triggerInteract()}
                className="rounded-lg bg-amber-500 px-2.5 py-1 text-[11px] font-semibold text-stone-950 hover:bg-amber-400"
              >
                {!showMobileControls ? 'E · ' : ''}
                {hud.horse.mounted ? 'Dismount' : 'Mount'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Contextual Overlay 3: Active Driving Telemetry (ONLY shown while driving) */}
      {hudVisible && isDriving && (
        <div
          className={`pointer-events-none fixed left-1/2 z-30 w-[min(380px,calc(100vw-24px))] -translate-x-1/2 ${contextualBottomClass}`}
        >
          <div className="pointer-events-auto flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-400/30 bg-[#0d130f]/75 px-3.5 py-2 shadow-xl">
            <div className="flex items-center gap-2.5 text-xs">
              <Truck className="h-4 w-4 text-emerald-300" />
              <span className="font-semibold text-stone-100">{hud.driving.vehicleName}</span>
              <span className="font-mono-tabular font-semibold text-amber-300">
                {hud.driving.speedKmh} km/h
              </span>
              <span
                className={`font-mono-tabular text-[11px] ${
                  hud.driving.fuel < 20 ? 'text-rose-300' : 'text-stone-300'
                }`}
              >
                Fuel {hud.driving.fuel}%
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              {hud.driving.canToggleTrailer && (
                <button
                  type="button"
                  onClick={() => engineRef.current?.toggleTrailerHitch()}
                  className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-semibold ${
                    hud.driving.hasTrailer
                      ? 'border-sky-300/60 bg-sky-500 text-stone-950'
                      : 'border-white/15 bg-white/10 text-stone-100 hover:bg-white/20'
                  }`}
                >
                  <Link2 className="h-3 w-3" />
                  <span>{hud.driving.hasTrailer ? 'Detach' : 'Hitch'}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => engineRef.current?.refuelActiveVehicle()}
                title="Refuel $15 (R)"
                className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/10 px-2 py-1 text-[11px] font-medium text-stone-100 hover:bg-white/20"
              >
                <Fuel className="h-3 w-3 text-amber-300" />
                <span>$15</span>
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.exitVehicle()}
                className="rounded-lg bg-amber-500 px-2.5 py-1 text-[11px] font-semibold text-stone-950 hover:bg-amber-400"
              >
                {!showMobileControls ? 'E · ' : ''}Exit
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Contextual PC Prompt for Plots, Vehicles on Foot, Farmhouse, Wife, and Ranch Buildings */}
      {hudVisible &&
        !showMobileControls &&
        !hud.dialogue &&
        hud.nearbyPrompt &&
        !nearbyAnimal &&
        !isNearChestnut &&
        !isDriving && (
          <div
            className={`pointer-events-none fixed left-1/2 z-30 -translate-x-1/2 ${
              showKeyHints ? 'bottom-16' : 'bottom-5'
            }`}
          >
            <button
              type="button"
              onClick={() => engineRef.current?.triggerInteract()}
              className="pointer-events-auto rounded-xl border border-amber-300/40 bg-[#0d130f]/75 px-4 py-2 text-xs font-semibold text-amber-200 shadow-lg hover:bg-[#19241c]"
            >
              Press E · {hud.nearbyPrompt.actionLabel}
            </button>
          </div>
        )}

      {/* Optional On-Screen PC Key Hints (Hidden by default; toggle with H or Settings) */}
      {hudVisible && !showMobileControls && !hud.dialogue && showKeyHints && (
        <div className="fixed bottom-3 left-1/2 z-30 -translate-x-1/2">
          <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 rounded-xl border border-white/15 bg-[#0d130f]/70 px-3.5 py-1.5 text-[11px] text-stone-200 shadow-lg">
            <span><strong className="text-amber-300">WASD</strong> Move</span>
            <span><strong className="text-amber-300">Shift</strong> Run</span>
            <span><strong className="text-amber-300">E</strong> Use</span>
            <span><strong className="text-amber-300">F</strong> Whistle</span>
            <span><strong className="text-amber-300">B</strong> Market</span>
            <span><strong className="text-amber-300">M</strong> Map</span>
            <span><strong className="text-amber-300">V</strong> Camera</span>
            <span><strong className="text-amber-300">O</strong> HUD</span>
            <button
              type="button"
              onClick={() => engineRef.current?.requestPointerLock()}
              className="inline-flex items-center gap-1 rounded border border-white/15 bg-white/10 px-2 py-0.5 text-[10px] font-medium text-stone-100 hover:bg-white/20"
            >
              <MousePointerClick className="h-3 w-3 text-amber-300" />
              {hud.pointerLocked ? 'Locked' : 'Lock Mouse'}
            </button>
          </div>
        </div>
      )}

      {/* Mobile Touch Controls (Joystick Bottom-Left, Actions Bottom-Right) */}
      {hudVisible && showMobileControls && !hud.dialogue && (
        <MobileControls
          isSprinting={hud.isSprinting}
          horseMounted={hud.horse.mounted}
          horseFollowing={hud.horse.following}
          isDriving={isDriving}
          canToggleTrailer={hud.driving.canToggleTrailer}
          hasTrailer={hud.driving.hasTrailer}
          nearbyPrompt={hud.nearbyPrompt}
          onMoveChange={(input) => engineRef.current?.setMobileInput(input)}
          onLookDelta={(dyaw, dpitch) => engineRef.current?.rotateCamera(dyaw, dpitch)}
          onJump={() => engineRef.current?.triggerJump()}
          onInteract={() => engineRef.current?.triggerInteract()}
          onWhistle={() => engineRef.current?.toggleHorseFollow()}
          onToggleTrailer={() => engineRef.current?.toggleTrailerHitch()}
        />
      )}

      {/* Interactive Dialogue with Claire inside the Farmhouse */}
      <WifeDialogueModal
        session={hud.dialogue}
        onSelectChoice={(choiceId) => engineRef.current?.selectDialogueChoice(choiceId)}
        onClose={() => engineRef.current?.closeWifeDialogue()}
      />

      {/* Separate Barn, Livestock, Farming & Vehicles Menu */}
      <RanchMarketModal
        open={marketModalOpen}
        initialTab={marketTab}
        onClose={() => setMarketModalOpen(false)}
        money={hud.money}
        selectedSeed={hud.selectedSeed}
        inventory={hud.inventory}
        animals={hud.animals}
        plots={hud.plots}
        vehicles={hud.vehicles}
        activeVehicleId={hud.driving.activeVehicleId}
        horse={hud.horse}
        construction={hud.construction}
        onWhistleHorse={() => engineRef.current?.toggleHorseFollow()}
        onFeedHorse={() => engineRef.current?.feedHorse()}
        onWaterHorse={() => engineRef.current?.waterHorse()}
        onSelectSeed={(seed) => engineRef.current?.setSelectedSeed(seed)}
        onBuyAnimal={(species) => engineRef.current?.buyAnimal(species)}
        onSellAnimal={(id) => engineRef.current?.sellAnimal(id)}
        onFeedAnimal={(id) => engineRef.current?.feedAnimal(id)}
        onFeedAllAnimals={() => engineRef.current?.feedAllAnimals()}
        onCollectProduce={(id) => engineRef.current?.collectAnimalProduce(id)}
        onBreedSpecies={(species) => engineRef.current?.breedAnimalSpecies(species)}
        onWaterAllPlots={() => engineRef.current?.waterAllPlots()}
        onSellItem={(key, qty) => engineRef.current?.sellInventoryItem(key, qty)}
        onSellAllProduce={() => engineRef.current?.sellAllProduce()}
        onBuyVehicle={(kind) => engineRef.current?.buyVehicle(kind)}
        onRecallVehicle={(id) => engineRef.current?.recallVehicle(id)}
        onUpgradeBuilding={(id) => engineRef.current?.upgradeBuilding(id)}
        onBuildStructure={(id) => engineRef.current?.buildStructure(id)}
        onRestAtFarmhouse={() => engineRef.current?.restAtFarmhouse()}
      />

      {/* Separate Settings & Ranch Options Menu */}
      <SettingsModal
        open={settingsModalOpen}
        onClose={() => setSettingsModalOpen(false)}
        cameraMode={hud.cameraMode}
        onToggleCamera={() => engineRef.current?.toggleCameraMode()}
        timePresetIdx={timePresetIdx}
        onSelectTimePreset={handleSelectTimePreset}
        controlPref={controlPref}
        isTouchEnv={isTouchEnv}
        onSelectControlPref={setControlPref}
        audioEnabled={audioEnabled}
        onToggleAudio={handleToggleAudio}
        showKeyHints={showKeyHints}
        onToggleKeyHints={() => setShowKeyHints((v) => !v)}
        pointerLocked={hud.pointerLocked}
        onRequestPointerLock={() => engineRef.current?.requestPointerLock()}
        selectedSeed={hud.selectedSeed}
        onSelectSeed={(seed) => engineRef.current?.setSelectedSeed(seed)}
        horse={hud.horse}
        wife={hud.wife}
        onWhistleHorse={() => engineRef.current?.toggleHorseFollow()}
        onFeedHorse={() => engineRef.current?.feedHorse()}
        onWaterHorse={() => engineRef.current?.waterHorse()}
        onSaveGame={() => engineRef.current?.saveGame(true)}
        onResetSave={() => engineRef.current?.resetSave()}
        onOpenGodot={() => setGodotModalOpen(true)}
      />

      {/* Separate Missions & Open-World Map Menu */}
      <MissionsMapModal
        open={missionsModalOpen}
        onClose={() => setMissionsModalOpen(false)}
        openWorld={hud.openWorld}
        playerX={hud.playerX}
        playerZ={hud.playerZ}
        onClaimMission={(id) => engineRef.current?.claimMissionReward(id)}
        onSelectWeather={(w) => engineRef.current?.setWeather(w)}
        onFastTravel={(dest) => engineRef.current?.fastTravelTo(dest)}
      />

      {/* Godot 4.x Project Source Modal */}
      <GodotSourceModal
        open={godotModalOpen}
        onClose={() => setGodotModalOpen(false)}
      />
    </div>
  );
}
