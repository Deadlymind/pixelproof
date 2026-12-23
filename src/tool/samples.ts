import { rtl, t } from "@/i18n";

const scriptFonts = new Set(["ar", "ur", "hi", "bn"]);

// The coordinates describe a fixed screenshot. Keep the landscape and split in
// place for RTL languages, but align text to the right within each text area.
function sample(after: boolean, lang: string) {
  const c = document.createElement("canvas");
  c.width = 1152;
  c.height = 720;
  c.lang = lang;
  const g = c.getContext("2d")!;
  const right = rtl();
  function text(
    s: string,
    x: number,
    y: number,
    size: number,
    width: number,
    col = "#faf7ed",
    weight = 500,
    direction = right,
  ) {
    g.fillStyle = col;
    g.direction = direction ? "rtl" : "ltr";
    g.textAlign = direction ? "right" : "left";
    g.font = weight + " " + size + 'px "Loadout Script", Arial, sans-serif';
    g.fillText(s, direction ? x + width : x, y, width);
  }
  function circle(x: number, y: number, r: number, col: string) {
    g.fillStyle = col;
    g.beginPath();
    g.arc(x, y, r, 0, 7);
    g.fill();
  }
  const sky = g.createLinearGradient(0, 0, 0, 650);
  sky.addColorStop(0, "#101b41");
  sky.addColorStop(0.5, "#71588e");
  sky.addColorStop(1, "#ffab84");
  g.fillStyle = sky;
  g.fillRect(0, 0, 1152, 720);
  for (let i = 0; i < 120; i++)
    circle(
      (i * 619) % 1152,
      (i * i * 43) % 400,
      i % 8 === 0 ? 2 : 1,
      "#ffffffa8",
    );
  circle(840, 288, 132, after ? "#fed49c" : "#fff2ce");
  for (let i = 0; i < 5; i++) {
    g.fillStyle = ["#c17880", "#994f70", "#643967", "#393461", "#131c38"][i];
    g.beginPath();
    g.moveTo(0, 720);
    for (let x = 0; x <= 1152; x += 4) {
      g.lineTo(
        x,
        408 +
          i * 55 +
          Math.sin(x / 97 + i * 4) * 45 +
          Math.sin(x / 19 + i * 59) * 9 +
          Math.sin(x / 8) * 4 -
          100 * Math.exp(-(((x - 970) / 135) ** 2)),
      );
    }
    g.lineTo(1152, 720);
    g.fill();
  }
  for (let x = 0; x < 1152; x += 8) {
    const h = 35 + 25 * Math.sin(x * 9) + 90 * Math.pow(x / 1152, 4);
    g.fillStyle = "#101930";
    g.beginPath();
    g.moveTo(x - 14, 699);
    g.lineTo(x, 652 - h);
    g.lineTo(x + 14, 699);
    g.fill();
  }
  g.fillRect(0, 686, 1152, 34);
  text("▲   N O R T H L I N E", 54, 60, 19, 285, "white", 700, false);
  const menu = [t("Destinations"), t("Field notes"), t("About")];
  const menuStart = lang === "en" ? 735 : 630;
  text(menu.join("         "), menuStart, 60, 17, 1098 - menuStart);
  text(t("02    /    THE ALPINE SERIES"), 68, 183, 16, 449, "#ffe3c2", 600);
  const title = after
    ? t("Above the{br}horizon.", { br: "\n" })
    : t("Above the{br}clouds.", { br: "\n" });
  const [first, second] = title.split("\n");
  const size = scriptFonts.has(lang) ? 62 : 76;
  text(first, 64, 268, size, 453, "white", 700);
  text(second, 64, 348, size, 453, "white", 700);

  const action = t("Explore the trail") + (right ? "    ←" : "    →");
  g.font = '700 18px "Loadout Script", Arial, sans-serif';
  const width = Math.min(
    449,
    Math.max(225, Math.ceil(g.measureText(action).width) + 52),
  );
  const x = right ? 517 - width : 68;
  g.fillStyle = after ? "#ffd484" : "white";
  g.beginPath();
  g.roundRect(x, after ? 416 : 405, width, 58, 30);
  g.fill();
  text(action, x + 26, after ? 452 : 441, 18, width - 52, "#1a1a33", 700);
  const location = t("{lat} N, {lon} E", {
    lat: right ? "\u206646° 31′\u2069" : "46° 31′",
    lon: right ? "\u206612° 03′\u2069" : "12° 03′",
  });
  text(location, 60, 669, 16, 457);
  return c;
}

// A canvas does not repaint itself when the local script font finishes loading.
export function drawSamples(
  lang: string,
  receive: (a: HTMLCanvasElement, b: HTMLCanvasElement) => void,
) {
  let current = true;
  function draw() {
    if (current) receive(sample(false, lang), sample(true, lang));
  }
  draw();
  if (scriptFonts.has(lang) && document.fonts) {
    const font = '700 62px "Loadout Script"';
    const label = t("Destinations");
    if (!document.fonts.check(font, label)) {
      // If loading fails, the initial drawing already uses a fallback font.
      document.fonts.load(font, label).then(draw, () => undefined);
    }
  }
  return () => {
    current = false;
  };
}
