"use client";

import { Moon, Sun, Coffee, BookOpen, Square } from "lucide-react";
import type { LayoutMode, PaperTheme, ReadingMode } from "@/types/library";
import type { ReaderSettings } from "@/hooks/useReaderSettings";
import { PAPER_COLORS } from "@/hooks/useReaderSettings";

interface Props {
  settings: ReaderSettings;
  onChange: (patch: Partial<ReaderSettings>) => void;
  layout?: "compact" | "page";
}

const seg = (active: boolean) =>
  `flex flex-1 items-center justify-center gap-1.5 rounded-md px-2 py-1.5 text-sm ${
    active ? "bg-amber-400 text-stone-900" : "bg-white/10 hover:bg-white/20"
  }`;

export function ReaderSettingsPanel({ settings, onChange, layout = "compact" }: Props) {
  return (
    <div role="group" aria-label="Reader settings" className={`${layout === "page" ? "grid w-full gap-x-8 gap-y-6 rounded-2xl p-6 md:grid-cols-2 xl:grid-cols-3" : "w-72 space-y-4 rounded-xl p-4"} bg-stone-900/95 text-sm text-amber-50 shadow-2xl`}>
      <fieldset>
        <legend className="mb-1.5 text-xs uppercase tracking-wide text-amber-200/60">Layout</legend>
        <div className="flex gap-2">
          {([["single", "Single", Square], ["double", "Double", BookOpen]] as [LayoutMode, string, typeof Square][]).map(([v, label, Icon]) => (
            <button key={v} type="button" aria-pressed={settings.layout === v} className={seg(settings.layout === v)} onClick={() => onChange({ layout: v })}>
              <Icon size={14} /> {label}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="mb-1.5 text-xs uppercase tracking-wide text-amber-200/60">Reading mode</legend>
        <div className="flex gap-2">
          {([["day", "Day", Sun], ["sepia", "Sepia", Coffee], ["night", "Night", Moon]] as [ReadingMode, string, typeof Sun][]).map(([v, label, Icon]) => (
            <button key={v} type="button" aria-pressed={settings.mode === v} className={seg(settings.mode === v)} onClick={() => onChange({ mode: v })}>
              <Icon size={14} /> {label}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset disabled={settings.mode !== "day"} className="disabled:opacity-40">
        <legend className="mb-1.5 text-xs uppercase tracking-wide text-amber-200/60">Paper</legend>
        <div className="flex gap-2">
          {(Object.keys(PAPER_COLORS) as PaperTheme[]).map((p) => (
            <button
              key={p}
              type="button"
              aria-pressed={settings.paper === p}
              aria-label={`${p} paper`}
              onClick={() => onChange({ paper: p })}
              className={`h-9 flex-1 rounded-md border-2 capitalize text-stone-800 ${settings.paper === p ? "border-amber-400" : "border-transparent"}`}
              style={{ background: PAPER_COLORS[p] }}
            >
              {p}
            </button>
          ))}
        </div>
      </fieldset>

      <label className="block">
        <span className="mb-1 flex justify-between text-xs uppercase tracking-wide text-amber-200/60">Brightness <span>{settings.brightness}%</span></span>
        <input type="range" min={60} max={110} value={settings.brightness} onChange={(e) => onChange({ brightness: Number(e.target.value) })} className="w-full accent-amber-400" />
      </label>

      <label className="block">
        <span className="mb-1 flex justify-between text-xs uppercase tracking-wide text-amber-200/60">Page margin <span>{settings.pageMargin}px</span></span>
        <input type="range" min={0} max={48} value={settings.pageMargin} onChange={(e) => onChange({ pageMargin: Number(e.target.value) })} className="w-full accent-amber-400" />
      </label>

      <div className="space-y-2 border-t border-white/10 pt-3">
        <label className="flex items-center justify-between">
          Page-turn sound
          <input type="checkbox" checked={settings.flipSound} onChange={(e) => onChange({ flipSound: e.target.checked })} className="h-4 w-4 accent-amber-400" />
        </label>
        <label className="block">
          <span className="mb-1 flex justify-between text-xs text-amber-200/60">Volume <span>{Math.round(settings.soundVolume * 100)}%</span></span>
          <input type="range" min={0} max={1} step={0.05} value={settings.soundVolume} onChange={(e) => onChange({ soundVolume: Number(e.target.value) })} className="w-full accent-amber-400" />
        </label>
        <label className="flex items-center justify-between">
          Ambient sound
          <select value={settings.ambient} onChange={(e) => onChange({ ambient: e.target.value as ReaderSettings["ambient"] })} className="rounded bg-white/10 px-2 py-1">
            <option value="off" className="text-black">Off</option>
            <option value="rain" className="text-black">Rain</option>
            <option value="library" className="text-black">Quiet library</option>
          </select>
        </label>
        <label className="flex items-center justify-between">
          Focus mode (hide controls)
          <input type="checkbox" checked={settings.focusMode} onChange={(e) => onChange({ focusMode: e.target.checked })} className="h-4 w-4 accent-amber-400" />
        </label>
        <label className="flex items-center justify-between">
          Reduce motion
          <select
            value={settings.reduceMotion === null ? "auto" : settings.reduceMotion ? "on" : "off"}
            onChange={(e) => onChange({ reduceMotion: e.target.value === "auto" ? null : e.target.value === "on" })}
            className="rounded bg-white/10 px-2 py-1"
          >
            <option value="auto" className="text-black">Follow system</option>
            <option value="on" className="text-black">Always</option>
            <option value="off" className="text-black">Never</option>
          </select>
        </label>
      </div>
    </div>
  );
}
