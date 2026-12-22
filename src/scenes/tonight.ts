// The first screen of Fogbell: the bay, the lamp, the fog and what sails past.
import { t } from "../i18n";
import { bar, barChanges, bell, card, type Is, pennant, type Scene, tint } from "./fogbell";
import type { Pen } from "./pen";

const star = "M0-7.5C.7-2 2-.7 7.5 0 2 .7.7 2 0 7.5-.7 2-2 .7-7.5 0-2-.7-.7-2 0-7.5Z";
const gull = "M-13-4C-9-9-3-7 0-1.5 3-7 9-9 13-4 8-5.5 3-3 0 3.5-3-3-8-5.5-13-4Z";

function bay(pen: Pen, is: Is): void {
  // The night comes down in four steps.
  for (const [y, h, colour] of [[58, 72, "#0F2F46"], [130, 50, "#143F58"], [180, 40, "#1B536A"], [220, 30, "#2A6D80"]] as const) pen.box(16, y, 392, h, colour);
  for (const [x, y] of [[40, 76], [126, 74], [150, 118], [212, 72], [244, 122], [262, 82], [284, 142], [388, 72], [376, 104], [116, 152], [32, 140], [206, 150], [60, 176], [232, 176]]) pen.disc(x, y, 1.3, "#CFE5E8");
  // The light falls over the bay, behind everything else.
  pen.fill("M322 119 16 146V214Z", "rgb(255 178 46 / .2)");
  pen.fill("M330 119 408 124V146Z", "rgb(255 178 46 / .2)");
  pen.disc(78, 104, 23, tint.moon);
  if (is("moon")) pen.disc(89, 98, 21, "#0F2F46");
  else {
    pen.disc(70, 96, 4.5, "#F1DDAA");
    pen.disc(86, 112, 6, "#F1DDAA");
    pen.disc(83, 95, 2.5, "#F1DDAA");
  }
  if (!is("star")) pen.at(178, 92, () => pen.fill(star, "#FFFFFF"), { scale: 1.2 });
  if (!is("gull")) pen.at(150, 146, () => pen.fill(gull, "#FFFFFF"), { turn: -6 });
  pen.fill("M16 234q24-9 46-1t44-3q34-2 58 9t72 11H16Z", "#1B536A");

  pen.box(16, 250, 392, 58, "#0C3347");
  for (const [x, y, w] of [[60, 257, 36], [68, 266, 20], [58, 296, 34], [70, 303, 16]]) pen.box(x, y, w, 2, "rgb(255 241 204 / .5)", 1);
  for (const [x, y, w] of [[24, 272, 22], [104, 290, 30], [150, 276, 26], [182, 298, 34], [116, 268, 16], [24, 292, 14], [228, 288, 18]]) pen.box(x, y, w, 2, "#22566B", 1);

  // The rock, the tower and the cottage.
  pen.fill("M238 308 250 280 262 268 274 250 300 243 352 241 392 246 408 252V308Z", tint.deep);
  pen.fill("M313 134h26l7 110h-40Z", "#F7F7F2");
  pen.fill("M313 134h26l1.7 27h-29.4Z", tint.coral);
  pen.fill("M309.6 188h32.8l1.7 28h-36.2Z", is("stripe") ? "#3C8FD1" : tint.coral);
  pen.box(323, 168, 6, 10, tint.lamp, 3);
  pen.fill("M320 244v-9a6 6 0 0 1 12 0v9Z", tint.night);
  pen.box(306, 129, 40, 5, tint.night, 1.5);
  pen.box(316, 111, 20, 18, tint.lamp);
  pen.box(325.2, 111, 1.6, 18, tint.night);
  pen.box(316, 111, 1.8, 18, tint.night);
  pen.box(334.2, 111, 1.8, 18, tint.night);
  pen.fill("M313 111.5c1-8 6-12.5 13-12.5s12 4.5 13 12.5Z", tint.coral);
  pen.line("M326 99v-7", tint.coral, 2.2);
  pen.box(389, 206, 6, 14, "#C6CFCC");
  pen.fill("M358 224 380 208 404 224Z", tint.coral);
  pen.box(362, 223, 38, 22, "#F7F7F2");
  pen.box(382, 229, 10, 9, is("cottage") ? "#33535F" : tint.lamp, 1);
  pen.fill("M367 245v-13h8v13Z", tint.petrol);

  pen.at(
    124,
    250,
    () => {
      pen.fill("M-34-5H38L27 9H-28Z", "#F7F7F2");
      pen.fill("M-31-1.5H35.2L33 1.5H-30Z", tint.coral);
      pen.box(-25, -15, 34, 10, "#CFE5E8", 1.5);
      for (const x of [-21, -14, -7, 0]) pen.box(x, -12, 4, 4, tint.petrol, 1);
      pen.box(-17, -27, 9, 12, tint.lamp, 1);
      pen.box(-17, -27, 9, 3.4, tint.night, 1);
      pen.line("M18-5V-22L30-5", "#CFE5E8", 1.3);
    },
    { flip: is("ferry") },
  );
  pen.at(
    212,
    266,
    () => {
      pen.fill("M-7 4-4-12H4L7 4Z", tint.lamp);
      pen.fill("M-5.7-3-4.7-8H4.7L5.7-3Z", tint.night);
      pen.disc(0, -15, 3, tint.coral);
    },
    { turn: is("buoy") ? 38 : 0 },
  );
  pen.box(200, 269, 24, 2.4, "#7FB2BE", 1.2);
  if (is("fish")) {
    pen.at(76, 283, () => {
      pen.fill("M-13 0C-8-7 3-8 10-1 3 6-8 6-13 0Z", "#F6B49F");
      pen.fill("M-10 0-19-6-17 1-19 7Z", tint.coral);
      pen.disc(5.5, -1.8, 1.3, tint.night);
    }, { turn: -28 });
  }
}

function tide(pen: Pen, is: Is): void {
  card(pen, 16, 320, 392, 124, t("Tide"), 150);
  pen.words(t("High water {time}", { time: "02:04" }), 394, 343, { size: 12, colour: tint.soft, align: "right", room: 190 });
  // Two tides and a bit.
  const level = (x: number) => 393 - 19 * Math.sin(((x - 60) / 200) * Math.PI * 2);
  let curve = `M30 ${level(30)}`;
  for (let x = 34; x <= 394; x += 4) curve += `L${x} ${level(x)}`;
  pen.fill(`${curve}L394 422H30Z`, tint.mist);
  for (const y of [374, 412]) pen.line(`M30 ${y}H394`, tint.line, 1, [2, 5]);
  pen.line(curve, tint.teal, 2.5);
  ["18:00", "20:00", "22:00", "00:00", "02:00", "04:00"].forEach((hour, index) => { pen.words(hour, 30 + index * 66.8, 437, { size: 10.5, colour: tint.soft }); });
  const now = is("tide") ? 172 : 156;
  pen.disc(now, level(now), 8, "#FFFFFF");
  pen.disc(now, level(now), 6, tint.night);
}

const ships = [
  { name: "Marigold", time: "21:52", colour: tint.coral },
  { name: "Old Barnacle", time: "22:10", colour: tint.lamp },
  { name: "Sea Biscuit", time: "22:34", colour: tint.teal },
  { name: "Knot Today", time: "23:05", colour: tint.moss },
];

function side(pen: Pen, is: Is): void {
  card(pen, 420, 58, 204, 78, t("Lamp"), 120);
  const off = is("lamp");
  pen.box(580, 69, 30, 18, off ? "#B9C7C4" : tint.lamp, 9);
  pen.disc(off ? 589 : 601, 78, 7, "#FFFFFF");
  pen.words(t("Brightness"), 434, 105, { size: 11.5, colour: tint.soft, room: 120 });
  pen.words("70%", 610, 105, { size: 11.5, weight: 620, align: "right" });
  pen.box(434, 114, 176, 8, tint.line, 4);
  pen.box(434, 114, is("brightness") ? 96 : 123, 8, tint.lamp, 4);

  card(pen, 420, 146, 204, 104, t("Fog"), 90);
  pen.words("2.4 km", 610, 169, { size: 12, weight: 620, align: "right" });
  const step = Math.PI / 3;
  pen.arc(522, 232, 40, Math.PI, Math.PI + step - 0.05, tint.moss, 10);
  pen.arc(522, 232, 40, Math.PI + step + 0.02, Math.PI + 2 * step - 0.02, tint.lamp, 10);
  pen.arc(522, 232, 40, Math.PI + 2 * step + 0.05, Math.PI * 2, tint.coral, 10);
  pen.at(522, 232, () => pen.fill("M-3.5 0-1 -30H1L3.5 0Z", tint.night), { turn: is("fog") ? 46 : -14 });
  pen.disc(522, 232, 5.5, tint.night);
  pen.words(t("Clear"), 470, 236, { size: 10.5, colour: tint.soft, align: "right", room: 38 });
  pen.words(t("Thick"), 574, 236, { size: 10.5, colour: tint.soft, room: 40 });

  card(pen, 420, 260, 204, 136, t("Passing"));
  ships.forEach(({ name, time, colour }, index) => {
    const y = 308 + index * 23;
    if (index) pen.box(434, y - 16.5, 176, 1, tint.mist);
    pennant(pen, 435, y - 4, index === 1 && is("pennant") ? tint.moss : colour);
    pen.words(name, 456, y, { size: 12.5, weight: 560 });
    pen.words(index === 2 && is("time") ? "22:43" : time, 610, y, { size: 12.5, colour: tint.soft, align: "right" });
  });

  pen.box(420, 406, 204, 38, tint.lamp, 8);
  bell(pen, 446, 425, tint.night, { scale: 0.95, muted: is("bell"), ground: tint.lamp });
  pen.words(t("Sound the bell"), 464, 429.5, { size: 13.5, weight: 680, colour: tint.night, room: 150 });
}

export const tonight: Scene = {
  id: "tonight",
  title: "Tonight",
  changes: [
    { id: "moon", says: "The full moon became a crescent", at: [84, 102] },
    { id: "star", says: "The brightest star went out", at: [178, 92] },
    { id: "gull", says: "The gull flew off", at: [150, 146] },
    { id: "stripe", says: "One red stripe turned blue", at: [326, 202] },
    { id: "cottage", says: "The cottage light went out", at: [387, 233] },
    { id: "ferry", says: "The ferry turned round", at: [124, 242] },
    { id: "buoy", says: "The buoy tipped over", at: [214, 260] },
    { id: "fish", says: "A fish turned up", at: [74, 283] },
    { id: "tide", says: "The tide moved on", at: [164, 398] },
    { id: "lamp", says: "The lamp was switched off", at: [595, 78] },
    { id: "brightness", says: "The brightness dropped, its number did not", at: [544, 118] },
    { id: "fog", says: "The fog got thicker", at: [524, 214] },
    { id: "pennant", says: "A yellow pennant turned green", at: [442, 327] },
    { id: "time", says: "22:34 became 22:43", at: [600, 350] },
    { id: "bell", says: "The bell was muted", at: [446, 425] },
    ...barChanges,
  ],
  draw(pen, is) {
    bar(pen, 0, is);
    pen.within(16, 58, 392, 250, 10, () => bay(pen, is));
    tide(pen, is);
    side(pen, is);
  },
};

/** What the example in the editor changed on this screen. The clock is among it, under a zone that ignores it. */
export const exampleChanges = ["clock", "stripe", "buoy", "fog", "time", "bell"];
