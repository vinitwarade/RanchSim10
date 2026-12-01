import React from 'react';
import {
  Camera,
  Code2,
  Droplets,
  Gamepad2,
  Heart,
  Keyboard,
  MousePointerClick,
  RotateCcw,
  Save,
  Settings,
  Sprout,
  Sun,
  Volume2,
  VolumeX,
  Wheat,
  X,
} from 'lucide-react';
import { CROP_CATALOG } from '../game/farming';
import type {
  CameraMode,
  ControlPreference,
  CropType,
  HorseHudState,
  WifeMemoryState,
} from '../game/types';

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  cameraMode: CameraMode;
  onToggleCamera: () => void;
  timePresetIdx: number;
  onSelectTimePreset: (index: number) => void;
  controlPref: ControlPreference;
  isTouchEnv: boolean;
  onSelectControlPref: (pref: ControlPreference) => void;
  audioEnabled: boolean;
  onToggleAudio: () => void;
  showKeyHints: boolean;
  onToggleKeyHints: () => void;
  pointerLocked: boolean;
  onRequestPointerLock: () => void;
  selectedSeed: CropType;
  onSelectSeed: (seed: CropType) => void;
  horse: HorseHudState;
  wife: WifeMemoryState;
  onWhistleHorse: () => void;
  onFeedHorse: () => void;
  onWaterHorse: () => void;
  onSaveGame: () => void;
  onResetSave: () => void;
  onOpenGodot: () => void;
}

const TIME_PRESETS = [
  { label: 'Morning', time: '9:15 AM' },
  { label: 'Midday', time: '1:00 PM' },
  { label: 'Golden Hour', time: '5:35 PM' },
  { label: 'Dusk', time: '8:10 PM' },
];

const CROP_ORDER: CropType[] = ['wheat', 'corn', 'grass', 'vegetables'];

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  onClose,
  cameraMode,
  onToggleCamera,
  timePresetIdx,
  onSelectTimePreset,
  controlPref,
  isTouchEnv,
  onSelectControlPref,
  audioEnabled,
  onToggleAudio,
  showKeyHints,
  onToggleKeyHints,
  pointerLocked,
  onRequestPointerLock,
  selectedSeed,
  onSelectSeed,
  horse,
  wife,
  onWhistleHorse,
  onFeedHorse,
  onWaterHorse,
  onSaveGame,
  onResetSave,
  onOpenGodot,
}) => {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3 sm:p-5">
      <div className="flex max-h-[88vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-stone-700 bg-[#141a16] text-stone-100 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-stone-800 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <Settings className="h-5 w-5 text-amber-400" />
            <div>
              <h2 className="font-display text-lg font-semibold text-stone-50">
                Ranch Menu & Settings
              </h2>
              <p className="text-xs text-stone-400">
                Camera, sunlight, controls, seed pouch, and horse care
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Settings Menu"
            className="rounded-lg border border-stone-700 p-2 text-stone-300 hover:bg-stone-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-5 text-xs">
          {/* Camera & Audio */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-stone-700/80 bg-[#18201a] p-3.5">
              <div className="flex items-center gap-2 text-stone-300 font-semibold">
                <Camera className="h-4 w-4 text-amber-300" />
                <span>Camera View (V)</span>
              </div>
              <div className="mt-2.5 flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (cameraMode !== 'third-person') onToggleCamera();
                  }}
                  className={`flex-1 rounded-lg px-2.5 py-2 font-semibold transition-colors ${
                    cameraMode === 'third-person'
                      ? 'bg-amber-500 text-stone-950'
                      : 'border border-stone-700 bg-stone-800 text-stone-200 hover:bg-stone-700'
                  }`}
                >
                  3rd Person
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (cameraMode !== 'first-person') onToggleCamera();
                  }}
                  className={`flex-1 rounded-lg px-2.5 py-2 font-semibold transition-colors ${
                    cameraMode === 'first-person'
                      ? 'bg-amber-500 text-stone-950'
                      : 'border border-stone-700 bg-stone-800 text-stone-200 hover:bg-stone-700'
                  }`}
                >
                  1st Person
                </button>
              </div>
            </div>

            <div className="rounded-xl border border-stone-700/80 bg-[#18201a] p-3.5">
              <div className="flex items-center gap-2 text-stone-300 font-semibold">
                {audioEnabled ? (
                  <Volume2 className="h-4 w-4 text-emerald-300" />
                ) : (
                  <VolumeX className="h-4 w-4 text-stone-400" />
                )}
                <span>Sound & Ambience</span>
              </div>
              <div className="mt-2.5 flex gap-2">
                <button
                  type="button"
                  onClick={onToggleAudio}
                  className={`flex-1 rounded-lg px-3 py-2 font-semibold transition-colors ${
                    audioEnabled
                      ? 'bg-emerald-600 text-white hover:bg-emerald-500'
                      : 'border border-stone-700 bg-stone-800 text-stone-300 hover:bg-stone-700'
                  }`}
                >
                  {audioEnabled ? 'Audio: On' : 'Audio: Muted'}
                </button>
              </div>
            </div>
          </div>

          {/* Sunlight Presets */}
          <div className="rounded-xl border border-stone-700/80 bg-[#18201a] p-3.5">
            <div className="flex items-center gap-2 font-semibold text-stone-200">
              <Sun className="h-4 w-4 text-amber-300" />
              <span>Time of Day & Sunlight</span>
            </div>
            <div className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {TIME_PRESETS.map((preset, idx) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => onSelectTimePreset(idx)}
                  className={`rounded-lg border px-2.5 py-2 text-center transition-colors ${
                    timePresetIdx === idx
                      ? 'border-amber-400 bg-amber-500/20 font-semibold text-amber-200'
                      : 'border-stone-700 bg-stone-800/80 text-stone-300 hover:bg-stone-700'
                  }`}
                >
                  <div>{preset.label}</div>
                  <div className="text-[10px] text-stone-400 font-mono-tabular">{preset.time}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Controls Mode */}
          <div className="rounded-xl border border-stone-700/80 bg-[#18201a] p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-semibold text-stone-200">
                <Gamepad2 className="h-4 w-4 text-emerald-300" />
                <span>Controls Mode</span>
              </div>
              <span className="text-[11px] text-stone-400">
                Detected: {isTouchEnv ? 'Touch Device' : 'Desktop PC'}
              </span>
            </div>

            <div className="mt-2.5 grid grid-cols-3 gap-2">
              {(['auto', 'pc', 'mobile'] as ControlPreference[]).map((pref) => (
                <button
                  key={pref}
                  type="button"
                  onClick={() => onSelectControlPref(pref)}
                  className={`rounded-lg border px-2.5 py-2 font-semibold capitalize transition-colors ${
                    controlPref === pref
                      ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200'
                      : 'border-stone-700 bg-stone-800/80 text-stone-300 hover:bg-stone-700'
                  }`}
                >
                  {pref === 'mobile' ? 'Mobile Touch' : pref === 'pc' ? 'PC Keyboard' : 'Auto'}
                </button>
              ))}
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onToggleKeyHints}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 font-medium ${
                  showKeyHints
                    ? 'border-amber-400/50 bg-amber-500/20 text-amber-200'
                    : 'border-stone-700 bg-stone-800 text-stone-300 hover:bg-stone-700'
                }`}
              >
                <Keyboard className="h-3.5 w-3.5" />
                <span>On-Screen Key Hints (H): {showKeyHints ? 'On' : 'Off'}</span>
              </button>

              {!isTouchEnv && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onRequestPointerLock();
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-stone-700 bg-stone-800 px-3 py-1.5 font-medium text-stone-200 hover:bg-stone-700"
                >
                  <MousePointerClick className="h-3.5 w-3.5 text-amber-300" />
                  <span>{pointerLocked ? 'Mouse Locked' : 'Lock Mouse Aim'}</span>
                </button>
              )}
            </div>

            <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1 border-t border-stone-800 pt-2.5 text-[11px] text-stone-400 sm:grid-cols-3">
              <span><strong className="text-stone-200">WASD</strong> Move / Drive</span>
              <span><strong className="text-stone-200">Shift</strong> Run / Gallop</span>
              <span><strong className="text-stone-200">E</strong> Interact / Ride</span>
              <span><strong className="text-stone-200">F / G / R</strong> Horse Care</span>
              <span><strong className="text-stone-200">T / R</strong> Hitch / Refuel</span>
              <span><strong className="text-stone-200">B / C</strong> Market / Build</span>
              <span><strong className="text-stone-200">M / V / O</strong> Map / Cam / HUD</span>
            </div>
          </div>

          {/* Active Planting Seed & Horse Quick Care */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-stone-700/80 bg-[#18201a] p-3.5">
              <div className="flex items-center gap-2 font-semibold text-stone-200">
                <Sprout className="h-4 w-4 text-lime-300" />
                <span>Active Seed Pouch</span>
              </div>
              <div className="mt-2.5 grid grid-cols-2 gap-1.5">
                {CROP_ORDER.map((crop) => {
                  const info = CROP_CATALOG[crop];
                  return (
                    <button
                      key={crop}
                      type="button"
                      onClick={() => onSelectSeed(crop)}
                      className={`rounded-lg border px-2 py-1.5 text-left transition-colors ${
                        selectedSeed === crop
                          ? 'border-lime-400 bg-lime-500/20 font-semibold text-lime-200'
                          : 'border-stone-700 bg-stone-800/80 text-stone-300 hover:bg-stone-700'
                      }`}
                    >
                      <div>{info.label}</div>
                      <div className="text-[10px] text-stone-400 font-mono-tabular">${info.seedCost}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="rounded-xl border border-stone-700/80 bg-[#18201a] p-3.5">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-amber-300">{horse.name} Status</span>
                <span className="text-[11px] text-stone-400 font-mono-tabular">
                  HP {horse.health}% · Feed {horse.hunger}%
                </span>
              </div>
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {!horse.mounted && (
                  <button
                    type="button"
                    onClick={onWhistleHorse}
                    className={`flex-1 rounded-lg border px-2.5 py-2 font-semibold ${
                      horse.following
                        ? 'border-sky-300 bg-sky-500 text-stone-950'
                        : 'border-stone-700 bg-stone-800 text-stone-200 hover:bg-stone-700'
                    }`}
                  >
                    {horse.following ? 'Stay (F)' : 'Whistle (F)'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={onFeedHorse}
                  className="inline-flex items-center gap-1 rounded-lg border border-stone-700 bg-stone-800 px-2.5 py-2 font-medium text-stone-100 hover:bg-stone-700"
                >
                  <Wheat className="h-3.5 w-3.5 text-amber-300" />
                  <span>Feed</span>
                </button>
                <button
                  type="button"
                  onClick={onWaterHorse}
                  className="inline-flex items-center gap-1 rounded-lg border border-stone-700 bg-stone-800 px-2.5 py-2 font-medium text-stone-100 hover:bg-stone-700"
                >
                  <Droplets className="h-3.5 w-3.5 text-sky-300" />
                  <span>Water</span>
                </button>
              </div>
            </div>
          </div>

          {/* Wife Companion Status & Ranch Save System */}
          <div className="rounded-xl border border-stone-700/80 bg-[#18201a] p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-semibold text-stone-100">
                <Heart className="h-4 w-4 fill-rose-400 text-rose-400" />
                <span>
                  {wife.name} ({wife.relationshipTier} · {wife.affection}%)
                </span>
              </div>
              <span className="text-[11px] text-stone-400">
                {wife.activityLabel} · {wife.conversationsCount} talks
              </span>
            </div>
            <p className="mt-1 text-[11px] text-stone-300">{wife.lastMoodNote}</p>

            <div className="mt-3 flex flex-wrap gap-2 border-t border-stone-800 pt-3">
              <button
                type="button"
                onClick={() => {
                  onSaveGame();
                  onClose();
                }}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 font-semibold text-white hover:bg-emerald-500"
              >
                <Save className="h-3.5 w-3.5" />
                <span>Save Ranch Progress</span>
              </button>
              <button
                type="button"
                onClick={onResetSave}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-500/15 px-3 py-2 font-semibold text-rose-200 hover:bg-rose-500/25"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Reset Save</span>
              </button>
            </div>
          </div>

          {/* Godot 4.x Source Export */}
          <div className="flex items-center justify-between gap-3 rounded-xl border border-stone-700/80 bg-[#18201a] px-4 py-3">
            <div>
              <div className="font-semibold text-stone-100">Godot 4.x Project Source</div>
              <div className="text-[11px] text-stone-400">
                View & copy GDScript files for Windows PC & Android export
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenGodot();
              }}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-amber-500 px-3.5 py-2 font-semibold text-stone-950 hover:bg-amber-400"
            >
              <Code2 className="h-3.5 w-3.5" />
              <span>Open Files</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
