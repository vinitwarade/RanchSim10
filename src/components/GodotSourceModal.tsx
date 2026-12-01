import React, { useState } from 'react';
import { Check, Copy, Download, FileCode2, X } from 'lucide-react';
import { GODOT_STAGE1_FILES } from '../godot/stage1Files';

interface GodotSourceModalProps {
  open: boolean;
  onClose: () => void;
}

export const GodotSourceModal: React.FC<GodotSourceModalProps> = ({ open, onClose }) => {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const activeFile = GODOT_STAGE1_FILES[selectedIndex];

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(activeFile.content);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback ignored if clipboard blocked
    }
  };

  const handleDownload = () => {
    const blob = new Blob([activeFile.content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = activeFile.filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
      <div className="flex h-[84vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-stone-700 bg-[#141a16] text-stone-100 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-stone-800 px-5 py-4">
          <div className="flex items-center gap-3">
            <FileCode2 className="h-5 w-5 text-amber-400" />
            <div>
              <h2 className="font-display text-lg font-semibold text-stone-50">
                Godot 4.x Project Files · Stage 7
              </h2>
              <p className="text-xs text-stone-400">
                Complete GDScript & scene files saved in /godot_project/
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Godot source viewer"
            className="rounded-lg border border-stone-700 p-2 text-stone-300 hover:bg-stone-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body split */}
        <div className="flex min-h-0 flex-1 flex-col md:flex-row">
          {/* File list */}
          <aside className="flex shrink-0 flex-row gap-1 overflow-x-auto border-b border-stone-800 bg-[#101511] p-3 md:w-64 md:flex-col md:overflow-y-auto md:border-r md:border-b-0">
            {GODOT_STAGE1_FILES.map((file, idx) => {
              const active = idx === selectedIndex;
              return (
                <button
                  key={file.path}
                  type="button"
                  onClick={() => {
                    setSelectedIndex(idx);
                    setCopied(false);
                  }}
                  className={`shrink-0 rounded-lg px-3 py-2 text-left transition-colors ${
                    active
                      ? 'bg-amber-500/15 text-amber-300 border border-amber-400/30'
                      : 'text-stone-300 hover:bg-stone-800/70 border border-transparent'
                  }`}
                >
                  <div className="truncate text-sm font-medium">{file.filename}</div>
                  <div className="truncate text-[11px] text-stone-400">{file.language}</div>
                </button>
              );
            })}
          </aside>

          {/* Code view */}
          <div className="flex min-h-0 flex-1 flex-col">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-800 bg-[#18201a] px-4 py-2.5">
              <div className="min-w-0">
                <div className="truncate font-mono-tabular text-xs font-semibold text-stone-200">
                  {activeFile.path}
                </div>
                <div className="truncate text-xs text-stone-400">{activeFile.summary}</div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-stone-700 bg-stone-800 px-3 py-1.5 text-xs font-medium text-stone-100 hover:bg-stone-700 whitespace-nowrap"
                >
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-400" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      Copy
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={handleDownload}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-semibold text-stone-950 hover:bg-amber-400 whitespace-nowrap"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download
                </button>
              </div>
            </div>
            <pre className="min-h-0 flex-1 overflow-auto p-4 font-mono-tabular text-xs leading-relaxed text-stone-200 select-text">
              <code>{activeFile.content}</code>
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
};
