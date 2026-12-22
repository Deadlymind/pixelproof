"use client";
import { type CSSProperties, type KeyboardEvent, type PointerEvent, useRef } from "react";
import type { Box } from "../engine/diff";
import { t } from "@/i18n";

const corners = [
  { name: "nw", x: 0, y: 0 },
  { name: "ne", x: 1, y: 0 },
  { name: "se", x: 1, y: 1 },
  { name: "sw", x: 0, y: 1 },
] as const;
const ways: Partial<Record<string, readonly [number, number]>> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
const least = 3;

/** The box after a corner or the whole of it was dragged by so many pixels. */
export function pulled(box: Box, corner: { x: 0 | 1; y: 0 | 1 } | null, dx: number, dy: number): Box {
  if (!corner) return { ...box, x: box.x + dx, y: box.y + dy };
  const wide = Math.max(least, box.w + (corner.x ? dx : -dx));
  const tall = Math.max(least, box.h + (corner.y ? dy : -dy));
  return { x: corner.x ? box.x : box.x + box.w - wide, y: corner.y ? box.y : box.y + box.h - tall, w: wide, h: tall };
}

type Props = { box: Box; number: number; on: boolean; style: CSSProperties; zoom: () => number; onSelect: () => void; onBox: (box: Box) => void };

/** An ignored zone on the picture. It moves with the pointer and with the arrow keys. */
export function ZoneBox({ box, number, on, style, zoom, onSelect, onBox }: Props) {
  const grab = useRef<{ x: number; y: number; box: Box; corner: (typeof corners)[number] | null } | null>(null);
  const start = (corner: (typeof corners)[number] | null) => (event: PointerEvent<HTMLElement>) => {
    if (event.button) return;
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    grab.current = { x: event.clientX, y: event.clientY, box, corner };
    onSelect();
  };
  const move = (event: PointerEvent<HTMLElement>) => {
    const held = grab.current;
    if (!held) return;
    event.stopPropagation();
    const by = (from: number, to: number) => Math.round((to - from) / zoom());
    onBox(pulled(held.box, held.corner, by(held.x, event.clientX), by(held.y, event.clientY)));
  };
  const end = () => {
    grab.current = null;
  };
  const press = (event: KeyboardEvent) => {
    const step = event.shiftKey ? 10 : 1;
    const way = ways[event.key];
    if (!way) return;
    event.preventDefault();
    event.stopPropagation();
    onSelect();
    onBox(pulled(box, null, way[0] * step, way[1] * step));
  };
  return (
    <div className="zone" data-on={on || undefined} style={style}>
      <button type="button" aria-label={t("Ignored zone {number}. Arrow keys move it, with Shift by ten pixels.", { number })} aria-pressed={on} onPointerDown={start(null)} onPointerMove={move} onPointerUp={end} onPointerCancel={end} onClick={onSelect} onKeyDown={press} />
      {on ? corners.map((corner) => <span key={corner.name} className="grip" data-corner={corner.name} aria-hidden="true" onPointerDown={start(corner)} onPointerMove={move} onPointerUp={end} onPointerCancel={end} />) : null}
    </div>
  );
}
