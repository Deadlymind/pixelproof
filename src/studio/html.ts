// The report as one HTML file: everything is inside it, so it opens anywhere,
// also without a connection, and can be attached to a ticket.
import type { Area } from "../engine/areas";
import type { Box } from "../engine/diff";

export type Page = {
  /** The language code and direction of the texts. */
  language: string;
  rtl: boolean;
  title: string;
  /** One or two sentences under the title. */
  lead: string;
  pairs: readonly {
    name: string;
    share: string;
    /** "6 areas, 14,604 pixels" */
    figures: string;
    width: number;
    height: number;
    areas: readonly Area[];
    zones: readonly Box[];
    /** Addresses of the pictures, as data. */
    before: string;
    after: string;
    difference: string;
  }[];
  /** Lists of names under a heading: identical, not compared, without a partner. */
  lists: readonly { title: string; names: readonly string[] }[];
  words: { before: string; after: string; split: string; difference: string; position: string; settings: string; settingsText: string; made: string };
};

export const forHtml = (text: string): string => text.replace(/[&<>"']/g, (letter) => `&#${letter.charCodeAt(0)};`);

const style = `
:root{color-scheme:light}
*{box-sizing:border-box}
body{margin:0;background:#eceef1;color:#15151a;font:16px/1.5 "Host Grotesk","Segoe UI",system-ui,sans-serif}
header,main,footer{max-width:1440px;margin:auto;padding:32px clamp(16px,4vw,56px)}
header{padding-bottom:8px}
h1{margin:0;font-size:clamp(30px,5vw,60px);line-height:1.05;letter-spacing:-.03em;text-wrap:balance}
header p{max-width:44em;margin:14px 0 0;font-size:18px}
h2{margin:0;font-size:24px;line-height:1.2;letter-spacing:-.015em;overflow-wrap:anywhere}
nav{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:0 32px;margin-top:24px}
nav a{display:flex;justify-content:space-between;gap:12px;padding:7px 0;border-bottom:1px solid #ced2d9;color:inherit;text-decoration:none}
nav a:hover{text-decoration:underline}
nav a span,h2+strong{color:#c00061;font-weight:700;font-variant-numeric:tabular-nums}
article{margin-bottom:56px}
.head{display:flex;flex-wrap:wrap;align-items:baseline;gap:2px 16px;margin-bottom:12px}
h2+strong{font-size:24px}
.head p{margin:0;color:#565a66}
.views{display:flex;flex-wrap:wrap;align-items:center;gap:6px 22px;margin-bottom:10px}
.views label{display:flex;align-items:center;gap:8px;min-height:32px;font-weight:600;cursor:pointer}
input{accent-color:#15151a}
input[type=range]{flex:1;min-width:140px;max-width:420px}
.pair{position:relative;overflow:hidden;background:#fff;direction:ltr;--at:50%}
.pair img{display:block;width:100%;height:auto}
.pair img+img{position:absolute;inset:0;height:100%}
.pair .after{clip-path:inset(0 0 0 var(--at))}
.pair .difference{visibility:hidden}
.pair[data-view=difference] .difference{visibility:visible}
.pair i{position:absolute;inset-block:0;left:var(--at);width:3px;margin-left:-1.5px;background:#15151a;box-shadow:-3px 0 #007fa8,3px 0 #d6006c}
.pair[data-view=difference] i{display:none}
.pair b{position:absolute;outline:2px solid #d6006c;outline-offset:3px}
.pair b span{position:absolute;inset-inline-start:-5px;bottom:calc(100% + 3px);min-width:19px;padding:0 5px;background:#d6006c;color:#fff;font:700 12px/19px "Segoe UI",system-ui,sans-serif;text-align:center}
.pair u{position:absolute;background:repeating-linear-gradient(-45deg,rgb(21 21 26/.5) 0 2px,rgb(255 255 255/.6) 2px 8px);outline:1px solid #15151a}
section{margin-bottom:28px}
section h2{margin-bottom:6px}
section p{margin:0;overflow-wrap:anywhere}
footer{color:#565a66;font-size:15px}
footer a{color:inherit}
@media print{body{background:#fff}article{break-inside:avoid}.views{display:none}}
`;

const script = `
for (const article of document.querySelectorAll("article")) {
  const pair = article.querySelector(".pair");
  for (const input of article.querySelectorAll("input")) {
    input.addEventListener("input", () => {
      if (input.type === "range") pair.style.setProperty("--at", (getComputedStyle(input).direction === "rtl" ? 100 - input.value : input.value) + "%");
      pair.dataset.view = article.querySelector("input[type=radio]:checked").value;
      article.querySelector("input[type=range]").disabled = pair.dataset.view === "difference";
    });
  }
}
`;

const percent = (value: number, whole: number): string => `${Math.round((value / whole) * 1e4) / 100}%`;

export function htmlReport({ language, rtl, title, lead, pairs, lists, words }: Page): string {
  const place = (box: Box, width: number, height: number) => `left:${percent(box.x, width)};top:${percent(box.y, height)};width:${percent(box.w, width)};height:${percent(box.h, height)}`;
  const articles = pairs.map(({ name, share, figures, width, height, areas, zones, before, after, difference }, index) => {
    const picture = (kind: string, address: string, alt: string) => `<img class="${kind}" src="${forHtml(address)}" alt="${forHtml(`${name}, ${alt}`)}" width="${width}" height="${height}">`;
    const radio = (value: string, label: string, on = false) => `<label><input type="radio" name="view-${index}" value="${value}"${on ? " checked" : ""}>${forHtml(label)}</label>`;
    return `<article id="pair-${index + 1}">
<div class="head"><h2>${forHtml(name)}</h2><strong>${forHtml(share)}</strong><p>${forHtml(figures)}</p></div>
<div class="views">${radio("split", words.split, true)}${radio("difference", words.difference)}<input type="range" min="0" max="100" value="50" dir="ltr" aria-label="${forHtml(words.position)}"></div>
<div class="pair" data-view="split">${picture("before", before, words.before)}${picture("after", after, words.after)}${picture("difference", difference, words.difference)}<i></i>${zones.map((zone) => `<u style="${place(zone, width, height)}"></u>`).join("")}${areas.map((area, number) => `<b style="${place(area, width, height)}"><span>${number + 1}</span></b>`).join("")}</div>
</article>`;
  });
  const others = lists.filter(({ names }) => names.length).map(({ title: heading, names }) => `<section><h2>${forHtml(heading)}</h2><p>${names.map(forHtml).join(", ")}</p></section>`);
  const index = pairs.length > 1 ? `<nav>${pairs.map(({ name, share }, at) => `<a href="#pair-${at + 1}">${forHtml(name)}<span>${forHtml(share)}</span></a>`).join("")}</nav>` : "";
  return `<!doctype html>
<html lang="${forHtml(language)}"${rtl ? ' dir="rtl"' : ""}>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>${forHtml(title)}</title>
<style>${style}</style>
</head>
<body>
<header><h1>${forHtml(title)}</h1><p>${forHtml(lead)}</p>${index}</header>
<main>
${[...articles, ...others].join("\n")}
<section><h2>${forHtml(words.settings)}</h2><p>${forHtml(words.settingsText)}</p></section>
</main>
<footer>${forHtml(words.made)} <a href="https://pixelproof.deadlymind.com/">PixelProof</a></footer>
<script>${script}</script>
</body>
</html>
`;
}
