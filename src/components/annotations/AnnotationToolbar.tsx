"use client";

import { Eraser, Highlighter, MousePointer2, Pencil, StickyNote, Strikethrough, Underline, Download } from "lucide-react";
import type { AnnotationTool, HighlightColor } from "@/types/library";
import { HIGHLIGHT_HEX } from "@/types/library";

interface Props {
  tool: AnnotationTool;
  color: HighlightColor;
  onTool: (t: AnnotationTool) => void;
  onColor: (c: HighlightColor) => void;
  onExport?: () => void;
}

const TOOLS: [AnnotationTool, string, typeof Pencil][] = [
  ["select", "Select text", MousePointer2],
  ["highlight", "Highlighter", Highlighter],
  ["underline", "Underline", Underline],
  ["strike", "Strike-through", Strikethrough],
  ["pencil", "Pencil", Pencil],
  ["note", "Sticky note", StickyNote],
  ["eraser", "Eraser", Eraser],
];

const COLOR_HINT: Record<HighlightColor, string> = {
  yellow: "Yellow — important definitions",
  green: "Green",
  blue: "Blue",
  pink: "Pink",
  orange: "Orange",
};

export function AnnotationToolbar({ tool, color, onTool, onColor, onExport }: Props) {
  const showColors = tool === "highlight" || tool === "underline" || tool === "strike";
  return (
    <div role="toolbar" aria-label="Annotation tools" className="inline-flex items-center gap-1 rounded-full bg-stone-900/90 p-1.5 text-amber-50 shadow-xl">
      {TOOLS.map(([id, label, Icon]) => (
        <button
          key={id}
          type="button"
          title={label}
          aria-label={label}
          aria-pressed={tool === id}
          onClick={() => onTool(id)}
          className={`rounded-full p-2 ${tool === id ? "bg-amber-400 text-stone-900" : "hover:bg-white/15"}`}
        >
          <Icon size={18} />
        </button>
      ))}
      {showColors && (
        <div className="ml-1 flex items-center gap-1 border-l border-white/20 pl-2" role="group" aria-label="Colour">
          {(Object.keys(HIGHLIGHT_HEX) as HighlightColor[]).map((c) => (
            <button
              key={c}
              type="button"
              title={COLOR_HINT[c]}
              aria-label={COLOR_HINT[c]}
              aria-pressed={color === c}
              onClick={() => onColor(c)}
              className={`h-5 w-5 rounded-full border-2 ${color === c ? "border-white" : "border-transparent"}`}
              style={{ background: HIGHLIGHT_HEX[c] }}
            />
          ))}
        </div>
      )}
      {onExport && (
        <button type="button" title="Export notes (Markdown)" aria-label="Export notes" onClick={onExport} className="ml-1 rounded-full border-l border-white/20 p-2 hover:bg-white/15">
          <Download size={18} />
        </button>
      )}
    </div>
  );
}
