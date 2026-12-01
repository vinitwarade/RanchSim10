import React, { useRef, useState } from 'react';
import type { MobileInputState } from '../game/types';

interface MobileControlsProps {
  isSprinting: boolean;
  horseMounted: boolean;
  horseFollowing: boolean;
  isDriving: boolean;
  canToggleTrailer: boolean;
  hasTrailer: boolean;
  nearbyPrompt: { title: string; actionLabel: string } | null;
  onMoveChange: (input: Partial<MobileInputState>) => void;
  onLookDelta: (deltaYaw: number, deltaPitch: number) => void;
  onJump: () => void;
  onInteract: () => void;
  onWhistle: () => void;
  onToggleTrailer: () => void;
}

export const MobileControls: React.FC<MobileControlsProps> = ({
  isSprinting,
  horseMounted,
  horseFollowing,
  isDriving,
  canToggleTrailer,
  hasTrailer,
  nearbyPrompt,
  onMoveChange,
  onLookDelta,
  onJump,
  onInteract,
  onWhistle,
  onToggleTrailer,
}) => {
  const [knobOffset, setKnobOffset] = useState({ x: 0, y: 0 });
  const [sprintLocked, setSprintLocked] = useState(false);

  const joyPointerId = useRef<number | null>(null);
  const joyOrigin = useRef({ x: 0, y: 0 });
  const lookPointerId = useRef<number | null>(null);
  const lookLast = useRef({ x: 0, y: 0 });

  const MAX_RADIUS = 46;

  const handleJoyDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    joyPointerId.current = e.pointerId;
    const rect = e.currentTarget.getBoundingClientRect();
    joyOrigin.current = {
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
    };
    updateJoy(e.clientX, e.clientY);
  };

  const updateJoy = (cx: number, cy: number) => {
    let dx = cx - joyOrigin.current.x;
    let dy = cy - joyOrigin.current.y;
    const dist = Math.hypot(dx, dy);
    if (dist > MAX_RADIUS) {
      dx = (dx / dist) * MAX_RADIUS;
      dy = (dy / dist) * MAX_RADIUS;
    }
    setKnobOffset({ x: dx, y: dy });
    onMoveChange({
      moveX: dx / MAX_RADIUS,
      moveY: -dy / MAX_RADIUS,
    });
  };

  const handleJoyMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerId.current !== e.pointerId) return;
    e.stopPropagation();
    updateJoy(e.clientX, e.clientY);
  };

  const handleJoyUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerId.current !== e.pointerId) return;
    e.stopPropagation();
    joyPointerId.current = null;
    setKnobOffset({ x: 0, y: 0 });
    onMoveChange({ moveX: 0, moveY: 0 });
  };

  const handleLookDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (lookPointerId.current !== null) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    lookPointerId.current = e.pointerId;
    lookLast.current = { x: e.clientX, y: e.clientY };
  };

  const handleLookMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (lookPointerId.current !== e.pointerId) return;
    const dx = e.clientX - lookLast.current.x;
    const dy = e.clientY - lookLast.current.y;
    lookLast.current = { x: e.clientX, y: e.clientY };
    onLookDelta(-dx * 0.006, -dy * 0.005);
  };

  const handleLookUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (lookPointerId.current === e.pointerId) {
      lookPointerId.current = null;
    }
  };

  const toggleSprint = () => {
    const next = !sprintLocked;
    setSprintLocked(next);
    onMoveChange({ sprint: next });
  };

  const speedLabel = isDriving ? 'Boost' : horseMounted ? 'Gallop' : 'Run';

  return (
    <div className="pointer-events-none fixed inset-0 z-20">
      {/* Right half touch-look drag surface */}
      <div
        aria-label="Touch camera look area"
        className="pointer-events-auto absolute top-14 right-0 bottom-0 left-1/2"
        onPointerDown={handleLookDown}
        onPointerMove={handleLookMove}
        onPointerUp={handleLookUp}
        onPointerCancel={handleLookUp}
      />

      {/* Left virtual joystick */}
      <div
        role="application"
        aria-label="Virtual movement joystick"
        onPointerDown={handleJoyDown}
        onPointerMove={handleJoyMove}
        onPointerUp={handleJoyUp}
        onPointerCancel={handleJoyUp}
        className="pointer-events-auto absolute bottom-4 left-4 flex h-28 w-28 items-center justify-center rounded-full border border-white/25 bg-[#0d130f]/50 shadow-lg touch-none sm:bottom-5 sm:left-5 sm:h-32 sm:w-32"
      >
        <div
          style={{
            transform: `translate3d(${knobOffset.x}px, ${knobOffset.y}px, 0)`,
          }}
          className="h-11 w-11 rounded-full border border-amber-200/80 bg-amber-400/90 shadow-md sm:h-12 sm:w-12"
        />
      </div>

      {/* Right tactile action buttons */}
      <div className="pointer-events-auto absolute right-4 bottom-4 flex flex-col items-end gap-2 sm:right-5 sm:bottom-5 sm:gap-2.5">
        <div className="flex items-center gap-2">
          {!horseMounted && !isDriving && (
            <button
              type="button"
              onClick={onWhistle}
              className={`min-h-[42px] rounded-xl border px-3 py-1.5 text-xs font-semibold shadow-md active:scale-95 ${
                horseFollowing
                  ? 'border-sky-300/80 bg-sky-400/90 text-stone-950'
                  : 'border-white/20 bg-[#0d130f]/65 text-stone-100'
              }`}
            >
              {horseFollowing ? 'Stay' : 'Whistle'}
            </button>
          )}
          {isDriving && canToggleTrailer && (
            <button
              type="button"
              onClick={onToggleTrailer}
              className={`min-h-[42px] rounded-xl border px-3 py-1.5 text-xs font-semibold shadow-md active:scale-95 ${
                hasTrailer
                  ? 'border-amber-300/80 bg-amber-400/90 text-stone-950'
                  : 'border-white/20 bg-[#0d130f]/65 text-stone-100'
              }`}
            >
              {hasTrailer ? 'Detach' : 'Hitch'}
            </button>
          )}
          {nearbyPrompt && (
            <button
              type="button"
              onClick={onInteract}
              className="max-w-[175px] truncate min-h-[44px] rounded-xl border border-amber-300/60 bg-amber-500/95 px-4 py-2 text-xs font-semibold text-stone-950 shadow-lg active:scale-95 sm:text-sm"
            >
              {nearbyPrompt.actionLabel}
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleSprint}
            className={`min-h-[46px] min-w-[66px] rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors active:scale-95 sm:min-h-[50px] sm:min-w-[72px] ${
              sprintLocked || isSprinting
                ? 'border-amber-300/80 bg-amber-400/90 text-stone-950'
                : 'border-white/20 bg-[#0d130f]/65 text-stone-100'
            }`}
          >
            {sprintLocked ? `${speedLabel}: On` : speedLabel}
          </button>
          {!isDriving && (
            <button
              type="button"
              onClick={onJump}
              className="min-h-[48px] min-w-[66px] rounded-xl border border-emerald-300/50 bg-emerald-600/90 px-3.5 py-2 text-xs font-semibold text-white shadow-lg active:scale-95 sm:min-h-[52px] sm:min-w-[72px] sm:text-sm"
            >
              Jump
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
