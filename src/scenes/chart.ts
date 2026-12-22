// The third screen of Fogbell: the waters around the lighthouse.
import { t } from "../i18n";
import { bar, barChanges, card, type Is, type Scene, tint } from "./fogbell";
import type { Pen } from "./pen";

const sea = "#CBE4E6";
const shallow = "#DFF1ED";
const contour = "#A3CDD2";
const shore = "#C6B27E";

function house(pen: Pen, x: number, y: number): void {
  pen.box(x - 7, y - 6, 14, 10, "#FFFFFF");
  pen.fill(`M${x - 9.5} ${y - 5.5}L${x} ${y - 13}L${x + 9.5} ${y - 5.5}Z`, tint.coral);
  pen.box(x - 2, y - 2, 4, 6, tint.petrol);
}

function tree(pen: Pen, x: number, y: number): void {
  pen.box(x - 1, y, 2, 8, "#7A6540");
  pen.disc(x, y - 3, 7, tint.moss);
  pen.disc(x - 2, y - 5, 2.6, "#5FA587");
}

function waters(pen: Pen, is: Is): void {
  pen.box(0, 44, 640, 416, sea);
  pen.line("M0 164C70 150 120 188 148 222S214 262 236 286 306 308 338 342 386 410 380 460", contour, 1.2);
  pen.at(444, 214, () => pen.line("M-94 0c-8-50 30-82 82-86 46-4 74 20 96 46 24 28 22 72-8 98-26 24-52 22-82 36-34 14-78-40-88-94Z", contour, 1.2));
  pen.fill("M0 196C60 184 96 214 122 244S186 282 204 308 270 330 300 362 344 420 336 460H0Z", shallow);
  pen.at(444, 214, () => pen.fill("M-72 0c-6-38 22-66 62-68 36-3 56 16 74 34 22 22 24 56 0 76-20 18-40 16-62 28-26 12-64-28-74-70Z", shallow));
  const land = "M0 230C40 214 70 236 92 262S150 300 168 330 230 352 262 380 300 430 290 460H0Z";
  pen.fill(land, tint.sand);
  pen.line(land, shore, 1.6);
  pen.at(444, 214, () => {
    const island = "M-50 0c-6-28 16-50 44-52 26-2 40 12 54 26 18 16 20 42 2 58-16 14-30 12-48 22-20 10-46-22-52-54Z";
    pen.fill(island, tint.sand);
    pen.line(island, shore, 1.6);
  });

  // The way of the ferry, from the harbour round the island.
  pen.line("M170 330C214 262 262 256 316 240S362 160 388 96", tint.coral, 2.4, [7, 7]);
  pen.disc(170, 330, 4.5, tint.coral);
  pen.fill("M388 86l7 13h-14Z", tint.coral);

  for (const [x, y, depth] of [[222, 158, 31], [188, 92, 38], [178, 222, 17], [286, 330, 12], [352, 318, 15], [470, 336, 22], [560, 316, 19], [374, 268, 26], [44, 176, 9], [424, 432, 28], [340, 100, 34], [556, 244, 27]]) pen.words(String(depth), x, y, { size: 12, colour: "#4A7F8A", align: "center" });
  pen.words(is("depth") ? "42" : "24", 108, 150, { size: 12, colour: "#4A7F8A", align: "center" });

  for (const [x, y] of [[34, 296], [60, 306], [42, 332], [112, 340]]) house(pen, x, y);
  if (!is("house")) house(pen, 78, 336);
  for (const [x, y] of [[36, 392], [58, 402], [82, 392], [128, 396], [150, 408], [108, 424], [66, 432]]) tree(pen, x, y);
  house(pen, 428, 204);
  house(pen, 456, 196);
  for (const [x, y] of [[470, 226], [488, 214]]) tree(pen, x, y);
  if (!is("tree")) tree(pen, 436, 242);

  // Fogbell itself, on the cape.
  pen.fill("M222 354h12l3 24h-18Z", "#FFFFFF");
  pen.fill("M221.2 362h13.6l1 8h-15.6Z", tint.coral);
  pen.box(223, 346, 10, 8, tint.lamp);
  pen.fill("M221 346.5 228 340 235 346.5Z", tint.coral);

  if (!is("islet")) {
    pen.at(286, 124, () => {
      const islet = "M-19 3C-19-7-7-10 3-9S20-3 18 5 5 13-4 11-19 10-19 3Z";
      pen.fill(islet, tint.sand);
      pen.line(islet, shore, 1.6);
      tree(pen, 1, -2);
    });
  }
  if (!is("anchor")) {
    pen.at(268, 292, () => {
      pen.line("M0-6V9M-4.5-2H4.5M-7.5 3C-7 7-4 9 0 9.5 4 9 7 7 7.5 3", tint.night, 2.2);
      pen.arc(0, -8.5, 2.4, 0, Math.PI * 2, tint.night, 1.8);
    });
  }
  pen.at(326, 208, () => {
    pen.fill("M-6 7-4-7H4L6 7Z", is("buoy") ? tint.moss : tint.coral);
    pen.box(-9, 7, 18, 2.4, "#5C9AA4", 1.2);
  });
  pen.at(336, 274, () => {
    pen.fill("M-7 7 0-8 7 7Z", tint.moss);
    pen.box(-9, 7, 18, 2.4, "#5C9AA4", 1.2);
  });

  pen.at(410, 382, () => {
    if (is("whale")) {
      pen.box(-28, -7, 54, 17, tint.petrol, 8.5);
      pen.box(-8, -17, 16, 12, tint.petrol, 3);
      pen.line("M3-17V-25H9", tint.petrol, 2.4);
      for (const x of [-16, -2, 12]) pen.disc(x, 1.5, 2.6, tint.lamp);
      return;
    }
    pen.fill("M-28 5C-28-8-14-14 2-12 14-10.5 18-3 24-6 22-10 20-13 17-15 23-16 27-14 29-10 32-13 36-14 40-12 38-7 35-5 32-3 30 6 20 12 4 13-12 14-28 14-28 5Z", tint.petrol);
    pen.disc(-18, 1, 1.5, "#FFFFFF");
    pen.line("M-12-15V-20M-12-20C-13-25-17-26-20-24M-12-20C-11-25-7-26-4-24", "#5C9AA4", 2);
  });
}

function instruments(pen: Pen, is: Is): void {
  card(pen, 16, 58, 130, 52);
  pen.disc(42, 84, 16, tint.mist);
  pen.at(42, 84, () => pen.fill("M0-11 6.5 8 0 4-6.5 8Z", tint.night), { turn: is("wind") ? 148 : 40 });
  pen.words(t("Wind"), 66, 80, { size: 11, colour: tint.soft, room: 72 });
  pen.words("14 kn", 66, 97, { size: 14, weight: 680 });

  card(pen, 480, 58, 144, 104);
  const rows = [
    [t("Deep water"), "#A9D3D7"],
    [t("Shallows"), shallow],
    [t("Land"), is("legend") ? "#F2A08F" : tint.sand],
  ];
  rows.forEach(([name, colour], index) => {
    const y = 78 + index * 22;
    pen.box(494, y - 6, 18, 13, tint.line, 2);
    pen.box(495, y - 5, 16, 11, colour, 1.5);
    pen.words(name, 522, y + 5, { size: 12, room: 94 });
  });
  pen.line("M494 144h18", tint.coral, 2.6, [5, 5]);
  pen.words(t("Ferry"), 522, 149, { size: 12, room: 94 });

  card(pen, 592, 176, 32, 62);
  pen.box(598, 206.5, 20, 1, tint.line);
  pen.line(is("zoom") ? "M602 192h12" : "M602 192h12M608 186v12", tint.ink, 2.2);
  pen.line("M602 222h12", tint.ink, 2.2);

  pen.at(
    574,
    388,
    () => {
      pen.disc(0, 0, 37, "#FFFFFF");
      pen.arc(0, 0, 36.5, 0, Math.PI * 2, tint.night, 1.6);
      for (let step = 0; step < 24; step += 1) pen.at(0, 0, () => pen.box(-0.6, -34, 1.2, step % 6 ? 3 : 6, tint.night), { turn: step * 15 });
      pen.fill("M0-15 5 0H-5Z", tint.coral);
      pen.fill("M0 24 5 0H-5Z", tint.night);
      pen.fill("M-22 0 0-4V4Z", "#93A7AE");
      pen.fill("M22 0 0-4V4Z", "#93A7AE");
      pen.disc(0, 0, 2.2, "#FFFFFF");
      pen.words("N", 0, -17, { size: 11, weight: 760, align: "center" });
    },
    { turn: is("compass") ? 52 : 0 },
  );

  pen.box(456, 436, 60, 4, tint.night);
  pen.box(456, 432, 2, 8, tint.night);
  pen.box(485, 432, 2, 8, tint.night);
  pen.box(514, 432, 2, 8, tint.night);
  pen.words(is("scale") ? "2 km" : "1 km", 486, 426, { size: 11.5, weight: 620, align: "center" });
}

export const chart: Scene = {
  id: "chart",
  title: "Chart",
  changes: [
    { id: "depth", says: "24 metres became 42", at: [108, 146] },
    { id: "house", says: "A house disappeared", at: [78, 332] },
    { id: "tree", says: "A tree on the island was felled", at: [436, 242] },
    { id: "islet", says: "An islet sank", at: [286, 124] },
    { id: "anchor", says: "The anchorage is gone", at: [268, 292] },
    { id: "buoy", says: "The red buoy turned green", at: [326, 208] },
    { id: "whale", says: "The whale is a submarine now", at: [410, 380] },
    { id: "wind", says: "The wind turned", at: [42, 84] },
    { id: "legend", says: "A colour in the legend changed", at: [503, 122] },
    { id: "zoom", says: "The plus became a minus", at: [608, 192] },
    { id: "compass", says: "The compass lost its north", at: [574, 388] },
    { id: "scale", says: "One kilometre became two", at: [478, 422] },
    ...barChanges,
  ],
  draw(pen, is) {
    bar(pen, 2, is);
    pen.within(0, 44, 640, 416, 0, () => waters(pen, is));
    instruments(pen, is);
  },
};
