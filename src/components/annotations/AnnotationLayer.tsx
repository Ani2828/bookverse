"use client";

import { useRef, useState } from "react";
import type { Annotation, AnnotationTool, HighlightColor } from "@/types/library";
import { HIGHLIGHT_HEX } from "@/types/library";
import type { NewAnnotation } from "@/hooks/useAnnotations";

interface Props {
  page: number;
  annotations: Annotation[]; // all of the book's annotations; filtered here
  tool: AnnotationTool;
  onAdd: (a: NewAnnotation) => Promise<Annotation | null>;
  onUpdate: (id: string, patch: Partial<Annotation>) => void;
  onRemove: (id: string) => void;
}

const hex = (c: string) => HIGHLIGHT_HEX[c as HighlightColor] ?? c;

/**
 * Overlay for ONE PDF page. Place it as the last child of a `position: relative`
 * element that also carries `data-bv-page={page}` and contains the PDF.js canvas + text layer.
 *
 * Pointer events pass straight through to the text layer for select / highlight / underline /
 * strike, so text selection keeps working. The layer only captures the pointer for
 * pencil, note and eraser.
 */
export function AnnotationLayer({ page, annotations, tool, onAdd, onUpdate, onRemove }: Props) {
  const layerRef = useRef<HTMLDivElement>(null);
  const drawing = useRef<number[][] | null>(null);
  const [livePath, setLivePath] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);

  const mine = annotations.filter((a) => a.page === page);
  const captures = tool === "pencil" || tool === "note";
  const erasing = tool === "eraser";

  const toNorm = (e: React.PointerEvent) => {
    const r = layerRef.current!.getBoundingClientRect();
    return [
      Math.round(Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)) * 10000) / 10000,
      Math.round(Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)) * 10000) / 10000,
    ];
  };
  const toPath = (pts: number[][]) => pts.map((p, i) => `${i === 0 ? "M" : "L"}${p[0]} ${p[1]}`).join(" ");

  function down(e: React.PointerEvent) {
    if (tool === "pencil") {
      e.currentTarget.setPointerCapture(e.pointerId);
      drawing.current = [toNorm(e)];
      setLivePath(toPath(drawing.current));
    } else if (tool === "note") {
      const [x, y] = toNorm(e);
      void onAdd({ page, kind: "note", color: "yellow", point: { x, y }, note: "" }).then((a) => a && setEditing(a.id));
    }
  }
  function move(e: React.PointerEvent) {
    if (!drawing.current) return;
    drawing.current.push(toNorm(e));
    setLivePath(toPath(drawing.current));
  }
  function up() {
    const pts = drawing.current;
    drawing.current = null;
    setLivePath(null);
    if (pts && pts.length > 1) void onAdd({ page, kind: "pencil", color: "#1d4ed8", path: toPath(pts) });
  }

  const hit = erasing ? "auto" : "none";

  return (
    <div
      ref={layerRef}
      className={`absolute inset-0 ${tool === "pencil" ? "cursor-crosshair" : tool === "note" ? "cursor-copy" : ""}`}
      style={{ pointerEvents: captures ? "auto" : "none", touchAction: tool === "pencil" ? "none" : undefined }}
      onPointerDown={captures ? down : undefined}
      onPointerMove={captures ? move : undefined}
      onPointerUp={captures ? up : undefined}
      onPointerCancel={captures ? up : undefined}
    >
      {/* text marks: rectangles in page-relative percentages, so they track zoom and layout */}
      {mine
        .filter((a) => a.rects && (a.kind === "highlight" || a.kind === "underline" || a.kind === "strike"))
        .flatMap((a) =>
          a.rects!.map((r, i) => (
            <div
              key={`${a.id}-${i}`}
              onClick={erasing ? () => onRemove(a.id) : undefined}
              title={erasing ? "Click to erase" : a.text}
              className={erasing ? "cursor-pointer hover:outline hover:outline-2 hover:outline-red-500" : ""}
              style={{
                position: "absolute",
                left: `${r.x * 100}%`,
                top: `${r.y * 100}%`,
                width: `${r.w * 100}%`,
                height: `${r.h * 100}%`,
                pointerEvents: hit,
                ...(a.kind === "highlight"
                  ? { background: hex(a.color), mixBlendMode: "multiply", opacity: 0.55 }
                  : a.kind === "underline"
                    ? { borderBottom: `2px solid ${hex(a.color)}` }
                    : { background: `linear-gradient(transparent 46%, ${hex(a.color)} 46%, ${hex(a.color)} 54%, transparent 54%)` }),
              }}
            />
          )),
        )}

      {/* pencil strokes: one SVG in 0..1 space; non-scaling stroke keeps line width constant */}
      <svg className="absolute inset-0 h-full w-full" viewBox="0 0 1 1" preserveAspectRatio="none" style={{ pointerEvents: "none" }}>
        {mine
          .filter((a) => a.kind === "pencil" && a.path)
          .map((a) => (
            <path
              key={a.id}
              d={a.path}
              fill="none"
              stroke={hex(a.color)}
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
              style={{ pointerEvents: erasing ? "stroke" : "none", cursor: erasing ? "pointer" : undefined }}
              onClick={erasing ? () => onRemove(a.id) : undefined}
            />
          ))}
        {livePath && (
          <path d={livePath} fill="none" stroke="#1d4ed8" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
        )}
      </svg>

      {/* sticky notes */}
      {mine
        .filter((a) => a.kind === "note" && a.point)
        .map((a) => (
          <div key={a.id} className="absolute" style={{ left: `${a.point!.x * 100}%`, top: `${a.point!.y * 100}%`, pointerEvents: "auto" }}>
            {editing === a.id ? (
              <textarea
                autoFocus
                defaultValue={a.note}
                aria-label="Sticky note"
                placeholder="Write a note…"
                className="h-24 w-44 resize rounded bg-yellow-200 p-2 text-sm text-stone-900 shadow-lg outline-none"
                onBlur={(e) => {
                  const text = e.target.value.trim();
                  if (text) onUpdate(a.id, { note: text });
                  else onRemove(a.id);
                  setEditing(null);
                }}
                onKeyDown={(e) => e.key === "Escape" && (e.target as HTMLTextAreaElement).blur()}
              />
            ) : (
              <button
                type="button"
                onClick={() => (erasing ? onRemove(a.id) : setEditing(a.id))}
                aria-label={erasing ? "Delete note" : `Note: ${a.note}`}
                title={a.note}
                className="max-w-40 -translate-x-1 -translate-y-1 rounded-sm bg-yellow-200 px-2 py-1 text-left text-xs text-stone-900 shadow-md"
              >
                <span className="line-clamp-2">📝 {a.note}</span>
              </button>
            )}
          </div>
        ))}
    </div>
  );
}
