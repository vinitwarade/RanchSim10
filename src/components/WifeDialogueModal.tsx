import React, { useEffect } from 'react';
import { Heart, MessageCircle, Sparkles, X } from 'lucide-react';
import type { DialogueSession } from '../game/types';

interface WifeDialogueModalProps {
  session: DialogueSession | null;
  onSelectChoice: (choiceId: string) => void;
  onClose: () => void;
}

export const WifeDialogueModal: React.FC<WifeDialogueModalProps> = ({
  session,
  onSelectChoice,
  onClose,
}) => {
  useEffect(() => {
    if (!session) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        onClose();
        return;
      }
      const match = /^Digit([1-6])$/.exec(e.code);
      if (match) {
        const idx = Number(match[1]) - 1;
        const choice = session.choices[idx];
        if (choice && !choice.disabled) {
          onSelectChoice(choice.id);
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [session, onSelectChoice, onClose]);

  if (!session) return null;

  return (
    <div className="fixed bottom-4 left-1/2 z-40 w-[min(560px,calc(100vw-24px))] -translate-x-1/2 sm:bottom-5">
      <div className="overflow-hidden rounded-2xl border border-amber-300/30 bg-[#101712]/92 text-stone-100 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <MessageCircle className="h-4 w-4 text-amber-300" />
            <span className="font-display text-sm font-semibold text-stone-50">
              {session.speaker}
            </span>
            <span className="rounded-md border border-rose-400/30 bg-rose-500/15 px-2 py-0.5 text-[11px] font-medium text-rose-200">
              {session.relationshipTier}
            </span>
            <span className="inline-flex items-center gap-1 font-mono-tabular text-[11px] text-rose-300">
              <Heart className="h-3 w-3 fill-rose-400 text-rose-400" />
              {session.affection}%
            </span>
          </div>

          <div className="flex items-center gap-2">
            <span className="hidden items-center gap-1 text-[11px] text-stone-400 sm:inline-flex">
              <Sparkles className="h-3 w-3 text-amber-300" />
              {session.activityLabel}
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Dialogue"
              className="rounded-lg border border-white/15 p-1 text-stone-300 hover:bg-white/10 hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Dialogue Copy */}
        <div className="px-4 py-3">
          <p className="text-xs leading-relaxed text-stone-100 sm:text-sm">
            “{session.text}”
          </p>

          {/* Interactive Choices */}
          <div className="mt-3 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
            {session.choices.map((choice, idx) => (
              <button
                key={choice.id}
                type="button"
                disabled={choice.disabled}
                onClick={() => onSelectChoice(choice.id)}
                className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs font-medium transition-colors ${
                  choice.disabled
                    ? 'cursor-not-allowed border-stone-800 bg-stone-900/60 text-stone-500'
                    : choice.id === 'goodbye'
                    ? 'border-white/10 bg-white/5 text-stone-300 hover:bg-white/10'
                    : 'border-amber-300/25 bg-amber-500/12 text-amber-100 hover:border-amber-300/50 hover:bg-amber-500/25'
                }`}
              >
                <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded bg-black/35 font-mono-tabular text-[10px] text-amber-300">
                  {idx + 1}
                </span>
                <span className="truncate">{choice.label}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
