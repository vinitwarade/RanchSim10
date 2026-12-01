import React, { useState } from 'react';
import {
  CheckCircle2,
  CloudRain,
  Compass,
  Map as MapIcon,
  Navigation,
  ScrollText,
  Sun,
  Wind,
  X,
} from 'lucide-react';
import { WORLD_REGIONS } from '../game/missions';
import type { OpenWorldState, WeatherType } from '../game/types';

interface MissionsMapModalProps {
  open: boolean;
  onClose: () => void;
  openWorld: OpenWorldState;
  playerX: number;
  playerZ: number;
  onClaimMission: (missionId: string) => void;
  onSelectWeather: (weather: WeatherType) => void;
  onFastTravel: (region: 'ranch' | 'willowbrook' | 'windmill' | 'pinecrest') => void;
}

type ModalTab = 'missions' | 'map';

const FAST_TRAVEL_STOPS: Array<{
  id: 'ranch' | 'willowbrook' | 'windmill' | 'pinecrest';
  label: string;
  direction: string;
}> = [
  { id: 'ranch', label: "Grandpa's Ranch", direction: 'Center Valley' },
  { id: 'willowbrook', label: 'Willowbrook Village', direction: 'South Across Bridge' },
  { id: 'windmill', label: 'Old Windmill Hill', direction: 'Northwest Ridge' },
  { id: 'pinecrest', label: 'Pinecrest Lookout', direction: 'Northeast Forest' },
];

export const MissionsMapModal: React.FC<MissionsMapModalProps> = ({
  open,
  onClose,
  openWorld,
  playerX,
  playerZ,
  onClaimMission,
  onSelectWeather,
  onFastTravel,
}) => {
  const [tab, setTab] = useState<ModalTab>('missions');

  if (!open) return null;

  const claimableCount = openWorld.missions.filter((m) => m.completed && !m.claimed).length;
  const completedCount = openWorld.missions.filter((m) => m.claimed).length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/72 p-3 sm:p-5">
      <div className="flex max-h-[88vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-stone-700 bg-[#141a16] text-stone-100 shadow-2xl">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-800 px-5 py-4">
          <div className="flex items-center gap-3">
            <Compass className="h-5 w-5 text-amber-400" />
            <div>
              <h2 className="font-display text-lg font-semibold text-stone-50">
                Valley Missions & Open-World Map
              </h2>
              <p className="text-xs text-stone-400">
                {openWorld.currentRegionLabel} · {openWorld.discoveredRegions.length}/{WORLD_REGIONS.length} Regions Discovered · {completedCount}/{openWorld.missions.length} Claimed
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Missions and Map"
            className="rounded-lg border border-stone-700 p-2 text-stone-300 hover:bg-stone-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex items-center justify-between gap-3 border-b border-stone-800 bg-[#101511] px-5 py-2.5">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setTab('missions')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold whitespace-nowrap transition-colors ${
                tab === 'missions'
                  ? 'bg-amber-500 text-stone-950'
                  : 'border border-stone-700 bg-stone-800/80 text-stone-300 hover:bg-stone-700'
              }`}
            >
              <ScrollText className="h-3.5 w-3.5" />
              <span>Missions{claimableCount > 0 ? ` (${claimableCount} Ready)` : ''}</span>
            </button>

            <button
              type="button"
              onClick={() => setTab('map')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold whitespace-nowrap transition-colors ${
                tab === 'map'
                  ? 'bg-amber-500 text-stone-950'
                  : 'border border-stone-700 bg-stone-800/80 text-stone-300 hover:bg-stone-700'
              }`}
            >
              <MapIcon className="h-3.5 w-3.5" />
              <span>Countryside Map & Weather</span>
            </button>
          </div>

          <span className="hidden text-xs font-mono-tabular text-stone-400 sm:inline">
            Pos ({playerX}, {playerZ})
          </span>
        </div>

        {/* Body */}
        <div className="min-h-0 flex-1 overflow-y-auto p-5 text-xs">
          {tab === 'missions' && (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {openWorld.missions.map((m) => {
                const pct = Math.min(100, Math.round((m.progress / m.target) * 100));
                return (
                  <div
                    key={m.id}
                    className={`flex flex-col justify-between rounded-xl border p-4 ${
                      m.claimed
                        ? 'border-emerald-700/40 bg-[#152019]'
                        : m.completed
                        ? 'border-amber-400/60 bg-[#1e2418]'
                        : 'border-stone-700/80 bg-[#18201a]'
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-sm font-semibold text-stone-100">{m.title}</div>
                          <div className="mt-0.5 text-[11px] text-stone-400">
                            {m.giver} · Reward ${m.rewardMoney}
                            {m.rewardGrass ? ` + ${m.rewardGrass} Grass` : ''}
                          </div>
                        </div>
                        {m.claimed && (
                          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                        )}
                      </div>

                      <p className="mt-2.5 leading-relaxed text-stone-300">{m.description}</p>
                    </div>

                    <div className="mt-4 space-y-2.5">
                      <div className="flex items-center justify-between font-mono-tabular text-[11px]">
                        <span className="text-stone-400">Progress</span>
                        <span className={m.completed ? 'font-semibold text-emerald-300' : 'text-stone-200'}>
                          {m.progress} / {m.target} ({pct}%)
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-stone-800">
                        <div
                          className={`h-full transition-all ${
                            m.claimed ? 'bg-emerald-500' : m.completed ? 'bg-amber-400' : 'bg-sky-400'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>

                      <div className="pt-1">
                        {m.claimed ? (
                          <div className="rounded-lg border border-emerald-700/40 bg-emerald-950/40 px-3 py-1.5 text-center font-semibold text-emerald-300">
                            Reward Claimed
                          </div>
                        ) : m.completed ? (
                          <button
                            type="button"
                            onClick={() => onClaimMission(m.id)}
                            className="w-full rounded-lg bg-amber-500 px-3 py-2 font-semibold text-stone-950 hover:bg-amber-400"
                          >
                            Claim +${m.rewardMoney}
                            {m.rewardGrass ? ` & +${m.rewardGrass} Grass` : ''}
                          </button>
                        ) : (
                          <div className="rounded-lg border border-stone-700 bg-stone-900/60 px-3 py-1.5 text-center text-stone-400">
                            In Progress
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'map' && (
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
              {/* Interactive Countryside Map SVG */}
              <div className="rounded-xl border border-stone-700/80 bg-[#101612] p-3 lg:col-span-7">
                <div className="mb-2 flex items-center justify-between text-[11px] text-stone-400">
                  <span>Open-World Valley Map (N ↑)</span>
                  <span className="font-semibold text-amber-300">{openWorld.currentRegionLabel}</span>
                </div>

                <svg
                  viewBox="-155 -155 310 310"
                  className="aspect-square w-full rounded-lg border border-stone-800 bg-[#2b5231]"
                >
                  {/* Rolling outer forest border */}
                  <circle cx="0" cy="0" r="148" fill="#3a743b" stroke="#234826" strokeWidth="4" />

                  {/* Winding Countryside River */}
                  <path
                    d="M -150 62 Q -75 53 0 62 T 150 62"
                    fill="none"
                    stroke="#2cb3de"
                    strokeWidth="12"
                    strokeLinecap="round"
                  />

                  {/* Dirt Roads */}
                  <path
                    d="M -14 -6 L 2 -2 L 16 -8 L 88 -34 M 2 -2 L 2 -48 L -56 -86 M 2 -2 L 2 96 M -10 96 L 14 96"
                    fill="none"
                    stroke="#cfa06b"
                    strokeWidth="4.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />

                  {/* Timber River Bridge */}
                  <rect x="-5" y="53" width="10" height="18" rx="1.5" fill="#9e6237" stroke="#f8f6f0" strokeWidth="1.2" />

                  {/* Springwater Pond */}
                  <circle cx="26" cy="16" r="8.5" fill="#2cb3de" stroke="#cfb37e" strokeWidth="2" />

                  {/* Region Landmarks */}
                  {WORLD_REGIONS.map((reg) => {
                    const discovered = openWorld.discoveredRegions.includes(reg.id);
                    const isCurrent = openWorld.currentRegion === reg.id;
                    return (
                      <g key={reg.id} transform={`translate(${reg.x}, ${reg.z})`}>
                        <circle
                          r={isCurrent ? 9 : 6.5}
                          fill={discovered ? '#f59e0b' : '#475569'}
                          stroke="#ffffff"
                          strokeWidth="1.5"
                          opacity={discovered ? 0.95 : 0.7}
                        />
                        <text
                          y="15"
                          textAnchor="middle"
                          fontSize="8.5"
                          fontWeight="600"
                          fill="#f8fafc"
                        >
                          {reg.label}
                        </text>
                      </g>
                    );
                  })}

                  {/* Live Player Position Marker */}
                  <g transform={`translate(${playerX}, ${playerZ})`}>
                    <circle r="5.5" fill="#10b981" stroke="#ffffff" strokeWidth="2" />
                  </g>
                </svg>
              </div>

              {/* Right Column: Weather Control & Trail Fast Travel */}
              <div className="flex flex-col gap-4 lg:col-span-5">
                <div className="rounded-xl border border-stone-700/80 bg-[#18201a] p-4">
                  <div className="font-semibold text-stone-100">Countryside Weather</div>
                  <p className="mt-1 text-[11px] text-stone-400">
                    Weather cycles naturally across the valley. Country Rain waters outdoor crops automatically.
                  </p>
                  <div className="mt-3 grid grid-cols-3 gap-2">
                    {(
                      [
                        { id: 'sunny', label: 'Sunny', Icon: Sun },
                        { id: 'breezy', label: 'Breezy', Icon: Wind },
                        { id: 'rain', label: 'Rain', Icon: CloudRain },
                      ] as const
                    ).map(({ id, label, Icon }) => {
                      const active = openWorld.weather === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => onSelectWeather(id)}
                          className={`flex flex-col items-center gap-1 rounded-lg border px-2 py-2.5 font-semibold transition-colors ${
                            active
                              ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                              : 'border-stone-700 bg-stone-800/80 text-stone-300 hover:bg-stone-700'
                          }`}
                        >
                          <Icon className="h-4 w-4" />
                          <span>{label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="rounded-xl border border-stone-700/80 bg-[#18201a] p-4">
                  <div className="flex items-center gap-2 font-semibold text-stone-100">
                    <Navigation className="h-4 w-4 text-emerald-300" />
                    <span>Valley Destinations</span>
                  </div>
                  <p className="mt-1 text-[11px] text-stone-400">
                    Ride Chestnut, drive south over the Timber Bridge, or quick-travel to key countryside hubs.
                  </p>
                  <div className="mt-3 space-y-2">
                    {FAST_TRAVEL_STOPS.map((stop) => {
                      const isHere = openWorld.currentRegion === stop.id;
                      return (
                        <div
                          key={stop.id}
                          className="flex items-center justify-between gap-2 rounded-lg border border-stone-700/70 bg-[#121814] px-3 py-2"
                        >
                          <div className="min-w-0">
                            <div className="truncate font-semibold text-stone-100">{stop.label}</div>
                            <div className="text-[11px] text-stone-400">{stop.direction}</div>
                          </div>
                          <button
                            type="button"
                            disabled={isHere}
                            onClick={() => {
                              onFastTravel(stop.id);
                              onClose();
                            }}
                            className={`shrink-0 rounded-lg px-3 py-1.5 text-[11px] font-semibold transition-colors ${
                              isHere
                                ? 'border border-emerald-700/40 bg-emerald-950/40 text-emerald-300'
                                : 'bg-amber-500 text-stone-950 hover:bg-amber-400'
                            }`}
                          >
                            {isHere ? 'Here' : 'Travel'}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
