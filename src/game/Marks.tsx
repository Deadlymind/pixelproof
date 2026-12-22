"use client";
import type { Ref } from "react";
import type { Area } from "@/engine/areas";
import { height, width } from "@/scenes";

export const factor = 2;
export type Miss = { x: number; y: number; count: number };

/** The box of an area in the units of the screens, with a little air around it. */
const around = ({ x, y, w, h }: Area, air: number) => ({ x: x / factor - air, y: y / factor - air, w: w / factor + air * 2, h: h / factor + air * 2 });

/** What a person marks is a yellow circle. */
function Ring({ area, unit }: { area: Area; unit: number }) {
  const { x, y, w, h } = around(area, 8);
  const shape = { cx: x + w / 2, cy: y + h / 2, rx: Math.max(w / 2, 13 * unit), ry: Math.max(h / 2, 13 * unit), pathLength: 1 };
  return (
    <g className="ring">
      <ellipse {...shape} stroke="#15151a" strokeWidth={6.5 * unit} />
      <ellipse {...shape} stroke="#ffd400" strokeWidth={3.5 * unit} />
    </g>
  );
}

/** What the engine marks is a magenta square with a number. */
function Box({ area, number, unit }: { area: Area; number: number; unit: number }) {
  const { x, y, w, h } = around(area, 4);
  const size = 19 * unit;
  const above = y > size + 2;
  const left = Math.min(Math.max(0, x), width - size);
  const top = above ? y - size + unit : Math.min(height - size, y + h - unit);
  return (
    <g className="find" style={{ animationDelay: `${number * 45}ms` }}>
      <rect x={x} y={y} width={w} height={h} className="find-edge" strokeWidth={2.5 * unit} />
      <rect x={left} y={top} width={size} height={size} className="find-tag" />
      <text x={left + size / 2} y={top + size * 0.74} fontSize={13.5 * unit}>
        {number}
      </text>
    </g>
  );
}

type Props = { areas: readonly Area[]; found: readonly number[]; shown: boolean; miss: Miss | null; unit: number; aim: Ref<SVGGElement> };

export function Marks({ areas, found, shown, miss, unit, aim }: Props) {
  return (
    <svg className="marks" viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
      {shown ? areas.map((area, index) => <Box key={`${area.x}-${area.y}`} area={area} number={index + 1} unit={unit} />) : null}
      {found.map((index) => (areas[index] ? <Ring key={index} area={areas[index]} unit={unit} /> : null))}
      {miss ? (
        <g key={miss.count} className="miss" transform={`translate(${miss.x} ${miss.y}) scale(${unit})`}>
          <path d="M-9-9 9 9M9-9-9 9" stroke="#15151a" strokeWidth="7" />
          <path d="M-9-9 9 9M9-9-9 9" stroke="#ffffff" strokeWidth="3.5" />
          <text x="16" y="6">
            +3
          </text>
        </g>
      ) : null}
      <g ref={aim} className="aim" style={{ display: "none" }}>
        <g transform={`scale(${unit})`}>
          <circle r="13" stroke="#15151a" strokeWidth="6" />
          <circle r="13" stroke="#ffd400" strokeWidth="3" />
          <circle r="2.5" fill="#ffd400" stroke="#15151a" strokeWidth="1.5" />
        </g>
      </g>
    </svg>
  );
}
