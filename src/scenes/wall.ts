// Twenty-four small screens without a word on them, for looking at many pairs
// at once. Eight ways to build a screen, three variations of each.
import { tint } from "./fogbell";
import type { Pen } from "./pen";

export const wallWidth = 320;
export const wallHeight = 230;
/** Pixels of a file for each unit of the drawing. The home page and the editor compare the same files, so both get the same figures. */
export const wallScale = 2.5;

type Kind = "list" | "map" | "gauges" | "tide" | "bars" | "gallery" | "form" | "night";
type Slip = "item" | "shift" | "banner" | "repaint" | "swap";
type Small = { file: string; kind: Kind; look: number; slip?: Slip };

/** File names, as they would come out of a test run. Nine of them changed. */
export const wall: readonly Small[] = [
  { file: "tonight", kind: "night", look: 0 },
  { file: "logbook", kind: "list", look: 0, slip: "item" },
  { file: "chart", kind: "map", look: 0, slip: "item" },
  { file: "tides", kind: "tide", look: 0 },
  { file: "lamp", kind: "form", look: 0, slip: "item" },
  { file: "fog", kind: "gauges", look: 0 },
  { file: "ships", kind: "gallery", look: 0, slip: "item" },
  { file: "storms", kind: "bars", look: 0, slip: "item" },
  { file: "crew", kind: "gallery", look: 1 },
  { file: "biscuits", kind: "bars", look: 1 },
  { file: "letters", kind: "list", look: 1, slip: "banner" },
  { file: "harbour", kind: "map", look: 1 },
  { file: "radio", kind: "gauges", look: 1, slip: "item" },
  { file: "stairs", kind: "tide", look: 1 },
  { file: "settings", kind: "form", look: 1, slip: "shift" },
  { file: "sign-in", kind: "night", look: 1 },
  { file: "wrecks", kind: "map", look: 2 },
  { file: "moons", kind: "gauges", look: 2 },
  { file: "paint", kind: "gallery", look: 2 },
  { file: "keys", kind: "list", look: 2 },
  { file: "sleep", kind: "tide", look: 2 },
  { file: "gulls", kind: "bars", look: 2 },
  { file: "alarm", kind: "form", look: 2 },
  { file: "sign-out", kind: "night", look: 2, slip: "repaint" },
];

const accents = [tint.lamp, tint.coral, tint.moss, tint.teal, tint.petrol];
const accent = (index: number): string => accents[index % accents.length];
/** Lengths and heights that look accidental and never change. */
const some = (index: number, from: number, to: number): number => {
  const wave = Math.sin(index * 127.1 + 11.7) * 43758.5453;
  return from + (wave - Math.floor(wave)) * (to - from);
};
const line = (pen: Pen, x: number, y: number, w: number, colour = "#A9BABF", h = 5): void => pen.box(x, y, w, h, colour, h / 2);
const sheet = (pen: Pen, x: number, y: number, w: number, h: number): void => {
  pen.box(x, y, w, h, tint.line, 6);
  pen.box(x + 1, y + 1, w - 2, h - 2, tint.card, 5);
};
function boat(pen: Pen, x: number, y: number, colour: string, scale = 1, flip = false): void {
  pen.at(x, y, () => {
    pen.fill("M-22 0H26L18 11H-17Z", colour);
    pen.box(-14, -9, 20, 9, "#FFFFFF", 1.5);
    pen.box(-8, -18, 6, 9, tint.night, 1);
  }, { scale, flip });
}

const kinds: Record<Kind, (pen: Pen, look: number, changed: boolean) => void> = {
  list(pen, look, changed) {
    line(pen, 14, 38, 74, tint.ink, 9);
    sheet(pen, 14, 58, 292, 158);
    for (let row = 0; row < 6; row += 1) {
      const y = 74 + row * 25;
      if (row) pen.box(24, y - 13, 272, 1, tint.mist);
      pen.disc(32, y, 6, accent(row + look));
      line(pen, 48, y - 3, some(row + look * 9, 50, 96), tint.ink, 6);
      line(pen, 160, y - 2.5, some(row * 3 + look * 5, 40, 88));
      const ticked = !(changed && row === 3);
      if (ticked) pen.disc(284, y, 6, tint.moss);
      else pen.arc(284, y, 5.2, 0, Math.PI * 2, "#A9BABF", 1.6);
    }
  },
  map(pen, look, changed) {
    pen.box(0, 26, 320, 204, "#CBE4E6");
    pen.fill(look === 1 ? "M320 60C260 70 250 120 206 140S150 196 160 230H320Z" : "M0 120C40 110 60 136 92 150S160 180 168 230H0Z", tint.sand);
    pen.at(220 - look * 70, 90 + look * 6, () => pen.fill("M-34 0C-38-20-10-30 10-26S42-8 36 10 4 28-12 24-32 14-34 0Z", tint.sand));
    if (!(changed && look === 0)) pen.at(116, 70, () => pen.fill("M-10 1C-10-6 0-8 7-5S11 6 2 7-10 7-10 1Z", tint.sand));
    pen.line(look === 1 ? "M40 60C80 120 110 110 150 170" : "M110 160C160 130 190 160 260 170S290 100 280 60", tint.coral, 2.4, [6, 6]);
    for (let spot = 0; spot < 5; spot += 1) pen.disc(some(spot + look * 7, 30, 290), some(spot * 5 + look, 44, 210), 3.2, accent(spot));
    sheet(pen, 250, 36, 58, 44);
    line(pen, 258, 46, 40);
    line(pen, 258, 57, 30);
    line(pen, 258, 68, 36);
  },
  gauges(pen, look, changed) {
    for (let index = 0; index < 4; index += 1) {
      const x = 14 + (index % 2) * 150;
      const y = 38 + Math.floor(index / 2) * 92;
      sheet(pen, x, y, 142, 84);
      line(pen, x + 10, y + 10, some(index + look, 34, 60), tint.ink, 6);
      const share = changed && index === 2 ? 0.86 : some(index * 2 + look * 3, 0.25, 0.8);
      if (look === 2) {
        pen.disc(x + 71, y + 50, 22, tint.night);
        pen.at(x + 71, y + 50, () => pen.fill(`M0-22A22 22 0 0 1 0 22 ${22 - share * 40} 22 0 0 0 0-22Z`, tint.moon));
      } else {
        pen.arc(x + 71, y + 66, 32, Math.PI, Math.PI * 2, tint.mist, 9);
        pen.arc(x + 71, y + 66, 32, Math.PI, Math.PI + Math.PI * share, accent(index + look), 9);
      }
    }
  },
  tide(pen, look, changed) {
    line(pen, 14, 38, 96, tint.ink, 9);
    sheet(pen, 14, 58, 292, 110);
    const level = (x: number) => 116 - (24 + look * 5) * Math.sin(x / (22 + look * 9) + look * 2);
    let curve = `M22 ${level(22)}`;
    for (let x = 25; x <= 298; x += 3) curve += `L${x} ${level(x)}`;
    pen.fill(`${curve}V160H22Z`, look === 1 ? "#FBE3DE" : tint.mist);
    pen.line(curve, accent(3 + look * 3), 3);
    pen.disc(150, level(150), 6, changed ? tint.coral : tint.night);
    for (let index = 0; index < 3; index += 1) {
      sheet(pen, 14 + index * 100, 178, 92, 38);
      line(pen, 24 + index * 100, 187, some(index + look, 30, 60));
      line(pen, 24 + index * 100, 199, some(index + look * 4, 24, 50), tint.ink, 8);
    }
  },
  bars(pen, look, changed) {
    line(pen, 14, 38, 60, tint.ink, 9);
    sheet(pen, 14, 58, 292, 158);
    for (const y of [92, 122, 152, 182]) pen.box(26, y, 268, 1, tint.mist);
    for (let index = 0; index < 9; index += 1) {
      const tall = changed && index === 6 ? 116 : some(index + look * 11, 24, 112);
      pen.box(32 + index * 29, 204 - tall, 18, tall, index === 6 ? tint.coral : accent(3 + look), 3);
    }
  },
  gallery(pen, look, changed) {
    for (let index = 0; index < 6; index += 1) {
      const x = 14 + (index % 3) * 100;
      const y = 38 + Math.floor(index / 3) * 92;
      const colour = changed && index === 4 ? "#F7C9BE" : ["#CBE4E6", "#F6E3BC", "#D5EADF"][(index + look) % 3];
      pen.box(x, y, 92, 62, colour, 6);
      if (look === 0) boat(pen, x + 44, y + 38, accent(index + 1));
      else if (look === 1) {
        pen.box(x + 34, y + 42, 26, 26, accent(index), 10);
        pen.disc(x + 47, y + 30, 13, "#F0C39B");
        pen.fill(`M${x + 33} ${y + 26}c0-10 6-14 14-14s14 4 14 14Z`, tint.night);
      } else {
        // A coat of paint, still wet.
        pen.box(x + 20, y + 12, 52, 20, accent(index + 2), 3);
        for (let drip = 0; drip < 5; drip += 1) pen.box(x + 20 + drip * 10.4, y + 20, 10.4, some(drip + index * 5, 14, 34), accent(index + 2), 5.2);
      }
      line(pen, x, y + 69, some(index + look * 3, 40, 80), tint.ink, 6);
    }
  },
  form(pen, look, changed) {
    line(pen, 14, 38, 80, tint.ink, 9);
    for (let row = 0; row < 4; row += 1) {
      const y = 58 + row * 40;
      sheet(pen, 14, y, 292, 34);
      line(pen, 26, y + 14, some(row + look * 5, 60, 120), tint.ink, 6);
      const on = (row + look) % 3 !== 1 && !(changed && row === 0);
      if (row % 2) {
        pen.box(200, y + 14, 92, 6, tint.line, 3);
        const reach = some(row + look, 20, 80);
        pen.box(200, y + 14, reach, 6, tint.teal, 3);
        pen.disc(200 + reach, y + 17, 7, tint.night);
      } else {
        pen.box(264, y + 9, 28, 16, on ? tint.moss : "#B9C7C4", 8);
        pen.disc(on ? 284 : 272, y + 17, 6, "#FFFFFF");
      }
    }
  },
  night(pen, look, changed) {
    pen.box(0, 26, 320, 204, changed ? "#5B3A5E" : ["#143F58", "#17576B", "#0F2F46"][look]);
    for (let spot = 0; spot < 12; spot += 1) pen.disc(some(spot + look * 3, 10, 310), some(spot * 7 + look, 36, 130), 1.4, "#FFFFFF");
    pen.disc(70 + look * 60, 74, 20, tint.moon);
    pen.box(0, 178, 320, 52, changed ? "#3B2A47" : tint.deep);
    pen.fill("M214 178l6-70h20l6 70Z", "#F7F7F2");
    pen.fill("M217.4 138h25.2l2 20h-29.2Z", tint.coral);
    pen.box(221, 92, 18, 16, tint.lamp, 2);
    pen.fill("M218 92.5c2-8 6-11 12-11s10 3 12 11Z", tint.coral);
    if (look !== 0) {
      sheet(pen, 24, 116, 130, 84);
      line(pen, 36, 130, 70, tint.ink, 7);
      pen.box(36, 146, 106, 16, tint.mist, 4);
      pen.box(36, 172, 60, 16, tint.lamp, 5);
    } else boat(pen, 96, 176, tint.coral, 1.2);
  },
};

export function drawSmall(pen: Pen, index: number, after: boolean): void {
  const { kind, look, slip } = wall[index];
  const changed = after && slip === "item";
  pen.box(0, 0, wallWidth, wallHeight, tint.ground);
  pen.at(0, after && slip === "shift" ? 1 : after && slip === "banner" ? 24 : 0, () => kinds[kind](pen, look, changed || (after && slip === "repaint")));
  if (after && slip === "banner") {
    pen.box(0, 26, wallWidth, 24, tint.lamp);
    line(pen, 14, 35, 150, tint.night, 6);
  }
  pen.box(0, 0, wallWidth, 26, tint.night);
  pen.disc(18, 13, 5, tint.lamp);
  line(pen, 32, 10, 48, "#FFFFFF", 6);
  for (let item = 0; item < 3; item += 1) line(pen, 104 + item * 38, 10.5, 26, item === index % 3 ? tint.lamp : "#5E8290");
  pen.disc(302, 13, 6, tint.foam);
}
