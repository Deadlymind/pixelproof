// Fogbell is an invented app: the console of a lighthouse keeper. This file
// holds what its screens have in common.
import { t } from "../i18n";
import type { Pen } from "./pen";

export const width = 640;
export const height = 460;

export const tint = {
  night: "#0F2A3D",
  deep: "#0A2030",
  petrol: "#17576B",
  teal: "#1F7285",
  foam: "#BFE3E1",
  mist: "#E3F0EE",
  ground: "#EEF3F0",
  card: "#FFFFFF",
  ink: "#17303A",
  soft: "#5B727C",
  line: "#D3DEDB",
  lamp: "#FFB22E",
  coral: "#E9573F",
  moss: "#3E8E6E",
  moon: "#FFF1CC",
  sand: "#F0E4C3",
};

/** Whether a change has been made to the screen that is being drawn. */
export type Is = (change: string) => boolean;
export type Change = {
  id: string;
  /** What happened, as a sentence without a full stop. It is translated where it is shown. */
  says: string;
  /** Where to look for it, roughly. */
  at: readonly [x: number, y: number];
};
export type Scene = {
  id: string;
  title: string;
  changes: readonly Change[];
  draw: (pen: Pen, is: Is) => void;
};

/** Changes that can happen on every screen, in the bar at the top. */
export const barChanges: readonly Change[] = [
  { id: "clock", says: "A minute went by", at: [578, 22] },
  { id: "keeper", says: "The keeper shaved off his moustache", at: [612, 26] },
];

/** Crossed out when it is muted, with a gap in the colour of the `ground` between the bell and the stroke. */
export function bell(pen: Pen, x: number, y: number, colour: string, { scale = 1, muted = false, ground = tint.night } = {}): void {
  pen.at(
    x,
    y,
    () => {
      pen.fill("M0-9c3.6 0 5.9 2.7 5.9 6.2 0 3.8.9 5.7 2.3 7.6H-8.2C-6.8 2.9-5.9 1-5.9-2.8-5.9-6.3-3.6-9 0-9Z", colour);
      pen.fill("M-2.5 6.4h5a2.5 2.5 0 0 1-5 0Z", colour);
      if (muted) {
        pen.line("M-9.5 8.5 9.5-8.5", ground, 6.4);
        pen.line("M-9.5 8.5 9.5-8.5", colour, 2.4);
      }
    },
    { scale },
  );
}

/** A pennant on a short pole, the sign of a ship in every list. */
export function pennant(pen: Pen, x: number, y: number, colour: string): void {
  pen.box(x, y - 7, 1.6, 15, tint.ink, 0.8);
  pen.fill(`M${x + 1.6} ${y - 7}h11.4l-3.6 4.2 3.6 4.2H${x + 1.6}Z`, colour);
}

export function card(pen: Pen, x: number, y: number, w: number, h: number, title?: string, room = w - 28): void {
  pen.box(x, y, w, h, tint.line, 10);
  pen.box(x + 1, y + 1, w - 2, h - 2, tint.card, 9);
  if (title) pen.words(title, x + 14, y + 23, { size: 13, weight: 680, room });
}

function keeper(pen: Pen, x: number, y: number, shaved: boolean): void {
  pen.within(x - 14, y - 14, 28, 28, 14, () => {
    pen.box(x - 14, y - 14, 28, 28, tint.foam);
    pen.box(x - 10, y + 9, 20, 8, tint.petrol, 4);
    pen.box(x - 7, y - 6, 14, 17, "#F0C39B", 7);
    pen.disc(x - 3, y + 0.5, 1.1, tint.ink);
    pen.disc(x + 3, y + 0.5, 1.1, tint.ink);
    // His cap, with the lamp on it.
    pen.fill(`M${x - 8.5} ${y - 3.5}c0-5.5 3.5-8 8.5-8s8.5 2.5 8.5 8Z`, tint.night);
    pen.box(x - 9.5, y - 4, 19, 2.2, tint.coral, 1);
    pen.disc(x, y - 7, 1.6, tint.lamp);
    if (shaved) pen.line(`M${x - 2.2} ${y + 6}q2.2 1.6 4.4 0`, tint.ink, 1);
    else pen.fill(`M${x} ${y + 3.2}c-2-1.6-6-.8-7.2 2.6 2 .9 5.4 1.2 7.2-.6 1.8 1.8 5.2 1.5 7.2.6-1.2-3.4-5.2-4.2-7.2-2.6Z`, "#FFFFFF");
  });
}

/** The bar at the top with the three screens, the time and the keeper. */
export function bar(pen: Pen, active: 0 | 1 | 2, is: Is): void {
  pen.box(0, 0, width, height, tint.ground);
  pen.box(0, 0, width, 44, tint.night);
  bell(pen, 25, 22, tint.lamp);
  pen.words("Fogbell", 41, 27.5, { size: 16, weight: 720, colour: "#FFFFFF" });
  [t("Tonight"), t("Logbook"), t("Chart")].forEach((name, index) => {
    const x = 148 + index * 92;
    const here = index === active;
    const wide = pen.words(name, x, 27, { size: 12.5, weight: here ? 680 : 450, colour: here ? "#FFFFFF" : "#A9C3CD", room: 80 });
    if (here) pen.box(x, 41, wide, 3, tint.lamp);
  });
  pen.words(is("clock") ? "21:47" : "21:46", 586, 27, { size: 13, weight: 620, colour: "#FFFFFF", align: "right" });
  keeper(pen, 612, 22, is("keeper"));
}
