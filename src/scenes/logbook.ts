// The second screen of Fogbell: who sailed past, and what the keeper thought of it.
import { t } from "../i18n";
import { bar, barChanges, card, type Is, pennant, type Scene, tint } from "./fogbell";
import type { Pen } from "./pen";

function calendar(pen: Pen, is: Is): void {
  card(pen, 16, 104, 160, 148, t("November"), 84);
  pen.line("M139 118l-4 4 4 4", tint.soft, 1.8);
  pen.line("M156 118l4 4-4 4", tint.soft, 1.8);
  const chosen = is("day") ? 14 : 13;
  for (let day = 1; day <= 30; day += 1) {
    // The first of the month is a Saturday here, which leaves the first row almost empty.
    const cell = day + 4;
    const x = 34 + (cell % 7) * 20.7;
    const y = 150 + Math.floor(cell / 7) * 21.5;
    if (day === chosen) pen.disc(x, y - 3.8, 9.5, tint.lamp);
    pen.words(String(day), x, y, { size: 10.5, weight: day === chosen ? 720 : 450, colour: day > 23 ? "#93A7AE" : tint.ink, align: "center" });
  }
}

function moons(pen: Pen, is: Is): void {
  card(pen, 16, 262, 160, 76, t("Moon"), 130);
  [0, 1, 2, 3].forEach((phase) => {
    const x = 42 + phase * 36;
    pen.disc(x, 312, 12.5, tint.night);
    if (phase === 2 && !is("phase")) pen.disc(x, 312, 10.5, tint.moon);
    if (phase === 1 || (phase === 2 && is("phase"))) pen.fill(`M${x} 301.5a10.5 10.5 0 0 1 0 21Z`, tint.moon);
    if (phase === 3) pen.fill(`M${x} 301.5a10.5 10.5 0 0 0 0 21Z`, tint.moon);
  });
}

function biscuits(pen: Pen, is: Is): void {
  card(pen, 16, 348, 160, 96, t("Biscuits"), 130);
  for (let index = 0; index < 10; index += 1) {
    const x = 41 + (index % 5) * 27.4;
    const y = 392 + Math.floor(index / 5) * 29;
    const eaten = index > 7 || (index === 7 && is("biscuit"));
    if (eaten) {
      pen.arc(x, y, 9.5, 0, Math.PI * 2, tint.line, 1.6);
      continue;
    }
    pen.disc(x, y, 11.5, "#D79A4E");
    pen.disc(x, y, 9.3, "#E9B66C");
    for (const [dx, dy] of [[-3.5, -3], [3.2, -3.6], [0, 1.2], [-3.6, 4.4], [4, 3.8]]) pen.disc(x + dx, y + dy, 1.1, "#A8682A");
  }
}

const rows = [
  { time: "04:12", name: "Marigold", note: "Waved. We waved back.", colour: tint.coral },
  { time: "05:40", name: "Old Barnacle", note: "Late, as ever.", colour: tint.lamp },
  { time: "06:05", name: "Sea Biscuit", note: "Smelled of toast.", colour: tint.teal },
  { time: "07:31", name: "Knot Today", note: "Would not say where to.", colour: tint.moss },
  { time: "09:02", name: "Unsinkable II", note: "Asked about the first one.", colour: tint.coral },
  { time: "11:45", name: "Marigold", note: "Came back for a hat.", colour: tint.coral },
  { time: "13:20", name: "Miss Fortune", note: "Under a small cloud.", colour: tint.night },
  { time: "15:08", name: "Old Barnacle", note: "Early. Something is wrong.", colour: tint.lamp },
];

function table(pen: Pen, is: Is): void {
  card(pen, 188, 104, 436, 340);
  pen.box(189, 105, 434, 30, tint.mist, [9, 9, 0, 0]);
  const head = { size: 11.5, weight: 620, colour: tint.soft };
  pen.words(t("Passed"), 206, 124, { ...head, room: 50 });
  pen.fill(is("sort") ? "M262 117l5 6h-10Z" : "M257 117h10l-5 6Z", tint.soft);
  pen.words(t("Ship"), 284, 124, { ...head, room: 110 });
  pen.words(t("Remarks"), 404, 124, { ...head, room: 140 });
  pen.words(t("Seen"), 597, 124, { ...head, align: "right", room: 60 });
  rows.forEach(({ time, name, note, colour }, index) => {
    const y = 160 + index * 38;
    if (index) pen.box(202, y - 24, 402, 1, tint.mist);
    pen.words(index === 1 && is("passed") ? "05:46" : time, 206, y, { size: 12.5, colour: tint.soft });
    pennant(pen, 262, y - 4, index === 4 && is("pennant") ? "#3C8FD1" : colour);
    pen.words(index === 2 && is("name") ? "Sea Bisquit" : name, 284, y, { size: 13, weight: 620 });
    pen.words(index === 3 && is("note") ? t("Told us everything.") : t(note), 404, y, { size: 12.5, room: 164 });
    const seen = !(index === 5 && is("tick"));
    if (seen) {
      pen.disc(587, y - 4, 8, tint.moss);
      pen.line(`M583.2 ${y - 3.8}l2.6 2.7 4.8-5.3`, "#FFFFFF", 1.8);
    } else pen.arc(587, y - 4, 7.2, 0, Math.PI * 2, "#93A7AE", 1.6);
  });
  pen.box(612, 144, 5, 290, tint.mist, 2.5);
  pen.box(612, is("scroll") ? 196 : 146, 5, 50, "#93A7AE", 2.5);
}

export const logbook: Scene = {
  id: "logbook",
  title: "Logbook",
  changes: [
    { id: "day", says: "The chosen day moved on by one", at: [106, 189] },
    { id: "phase", says: "One phase of the moon is wrong", at: [114, 312] },
    { id: "biscuit", says: "Somebody ate a biscuit", at: [96, 421] },
    { id: "passed", says: "05:40 became 05:46", at: [232, 194] },
    { id: "pennant", says: "A red pennant turned blue", at: [270, 308] },
    { id: "name", says: "A letter changed in the name of a ship", at: [340, 232] },
    { id: "note", says: "One of the remarks was rewritten", at: [460, 270] },
    { id: "tick", says: "One ship was never seen after all", at: [587, 346] },
    { id: "sort", says: "The list is sorted the other way round", at: [262, 120] },
    { id: "scroll", says: "The scroll bar slid down", at: [614, 196] },
    { id: "lens", says: "The magnifier flipped", at: [440, 76] },
    ...barChanges,
  ],
  draw(pen, is) {
    bar(pen, 1, is);
    pen.words(t("Logbook"), 16, 84, { size: 23, weight: 720, room: 380 });
    pen.box(420, 60, 204, 32, tint.line, 16);
    pen.box(421, 61, 202, 30, tint.card, 15);
    pen.at(
      440,
      76,
      () => {
        pen.arc(-1.2, -1.2, 5, 0, Math.PI * 2, tint.soft, 2);
        pen.line("M2.8 2.8l3.8 3.8", tint.soft, 2.4);
      },
      { flip: is("lens") },
    );
    pen.words(t("Find a ship"), 456, 80, { size: 12.5, colour: tint.soft, room: 150 });
    calendar(pen, is);
    moons(pen, is);
    biscuits(pen, is);
    table(pen, is);
  },
};
