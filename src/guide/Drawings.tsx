// The drawings of the guide, as plain SVG in the page. Their captions say in
// words what they show, so they are not read out.
import type { Area } from "../engine/areas";
import type { Box } from "../engine/diff";
import type { Block, moved, Small } from "./pictures";

/** A picture with every pixel as a square. Stretches of one colour share a path. */
export function Pixels({ picture, areas = [], zone }: { picture: Small; areas?: readonly Area[]; zone?: Box }) {
  const { width, height, data } = picture;
  const paths = new Map<string, string>();
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; ) {
      const colourAt = (column: number) => `#${[0, 1, 2].map((part) => data[(y * width + column) * 4 + part].toString(16).padStart(2, "0")).join("")}`;
      const colour = colourAt(x);
      let end = x + 1;
      while (end < width && colourAt(end) === colour) end += 1;
      paths.set(colour, `${paths.get(colour) ?? ""}M${x} ${y}h${end - x}v1H${x}z`);
      x = end;
    }
  }
  const lines = [...Array.from({ length: height - 1 }, (_, row) => `M0 ${row + 1}h${width}`), ...Array.from({ length: width - 1 }, (_, column) => `M${column + 1} 0v${height}`)].join("");
  return (
    <svg className="pixels" viewBox={`0 0 ${width} ${height}`} aria-hidden="true" shapeRendering="crispEdges">
      {[...paths].map(([colour, d]) => (
        <path key={colour} d={d} fill={colour} />
      ))}
      <path d={lines} stroke="#15151a" strokeOpacity="0.16" strokeWidth="0.05" shapeRendering="auto" />
      {zone ? (
        <g shapeRendering="auto">
          <pattern id="zone" width="1" height="1" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <path d="M0 0h1v1H0z" fill="#ffffff" fillOpacity="0.36" />
            <path d="M0 0h0.26v1H0z" fill="#15151a" fillOpacity="0.62" />
          </pattern>
          <rect x={zone.x} y={zone.y} width={zone.w} height={zone.h} fill="url(#zone)" stroke="#ffd400" strokeWidth="0.42" />
        </g>
      ) : null}
      {areas.map(({ x, y, w, h }, index) => (
        <g key={`${x} ${y}`} shapeRendering="auto">
          <rect x={x - 0.3} y={y - 0.3} width={w + 0.6} height={h + 0.6} fill="none" stroke="#ffffff" strokeWidth="0.5" />
          <rect x={x - 0.3} y={y - 0.3} width={w + 0.6} height={h + 0.6} fill="none" stroke="#d6006c" strokeWidth="0.24" />
          <path d={`M${x - 0.42} ${y - 0.42}v-1.5h1.5v1.5z`} fill="#d6006c" />
          <text x={x + 0.33} y={y - 0.78} fill="#ffffff" fontSize="1.15" fontWeight="750" textAnchor="middle">
            {index + 1}
          </text>
        </g>
      ))}
    </svg>
  );
}

const pageWide = 56;
const between = 40;
const paints: Record<Exclude<Block["kind"], "gap">, string> = { bar: "#1f5e78", banner: "#d6006c", line: "#b9bfc9", picture: "#dfe4ea" };

/** Two pages side by side, and which rows of them the engine takes for the same. */
export function MovedPage({ a, b, bands, rows }: ReturnType<typeof moved>) {
  const right = pageWide + between;
  const sheet = (blocks: readonly Block[], x: number, tall: number, edge: string) => (
    <g>
      <path d={`M${x} 0h${pageWide}v${tall}h${-pageWide}z`} fill="#ffffff" />
      {blocks.map(({ kind, from, rows: high, wide }) => {
        if (kind === "gap") return null;
        const full = kind === "bar" || kind === "banner";
        return <rect key={from} x={x + (full ? 0 : 5)} y={from} width={full ? pageWide : (pageWide - 10) * wide} height={high} fill={paints[kind]} />;
      })}
      {blocks.map(({ kind, from, rows: high }) => (kind === "banner" ? <path key={from} d={`M${x + 5} ${from + high / 2 - 1}h26v2h-26z`} fill="#ffffff" /> : null))}
      <path d={`M${x} ${tall}h${pageWide}v2.4h${-pageWide}z`} fill={edge} />
    </g>
  );
  let from = 0;
  return (
    <svg className="moved" viewBox={`0 0 ${right + pageWide} ${rows.b + 3}`} aria-hidden="true">
      {bands.map((band) => {
        const top = band.a ?? from;
        const bottom = band.a === null ? top : top + band.rows;
        from = bottom;
        const [start, end] = band.b === null ? [0, 0] : [band.b, band.b + band.rows];
        const only = band.a === null;
        return (
          <g key={`${band.a} ${band.b}`}>
            <path d={`M${pageWide} ${top}C${pageWide + between / 2} ${top} ${right - between / 2} ${start} ${right} ${start}V${end}C${right - between / 2} ${end} ${pageWide + between / 2} ${bottom} ${pageWide} ${bottom}z`} fill={only ? "#d6006c" : "#ffffff"} fillOpacity={only ? 0.62 : 0.17} />
          </g>
        );
      })}
      {sheet(a, 0, rows.a, "#007fa8")}
      {sheet(b, right, rows.b, "#d6006c")}
    </svg>
  );
}
