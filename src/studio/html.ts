// The report as one HTML file: everything is inside it, so it opens anywhere,
// also without a connection, and can be attached to a ticket.
import type { Box } from "../engine/diff";
import { squares } from "./squares";

export type Page = {
  /** The language code and direction of the texts. */
  language: string;
  rtl: boolean;
  /** Names the window. */
  title: string;
  /** What was compared, and a few words on how to read the file. */
  heading: string;
  lead: string;
  /** The one large figure, in western digits, and what it stands for. */
  figure: string;
  result: string;
  /** A style rule with the typeface of the page inside, or nothing. */
  font: string;
  pairs: readonly {
    name: string;
    /** Beside the name: how much changed. Empty when the head of the page says so already. */
    share: string;
    /** The share as a number from 0 to 1, for the bar. */
    part: number;
    /** One line below the name with the result. Empty when the head of the page says it already. */
    figures: string;
    /** Which files these are, how they were laid on each other and what was left out. */
    note: string;
    width: number;
    height: number;
    areas: readonly { box: Box; size: string; more: string }[];
    zones: readonly Box[];
    /** Addresses of the pictures, as data. */
    before: string;
    after: string;
    difference: string;
  }[];
  /** Lists of names under a heading: identical, not compared, without a partner. `lines` gives each of them a line of its own. */
  lists: readonly { title: string; names: readonly string[]; lines?: boolean }[];
  words: { before: string; after: string; split: string; difference: string; view: string; position: string; areas: string; settings: string; settingsText: string; ignored: string; made: string };
};

/** The name under which the file knows its typeface. */
export const family = "Host Grotesk";
const forHtml = (text: string): string => text.replace(/[&<>"']/g, (letter) => `&#${letter.charCodeAt(0)};`);
/** A name keeps the order of its letters, also between Arabic words. */
const nameTag = (name: string): string => `<bdi>${forHtml(name)}</bdi>`;

const style = `
:root{color-scheme:light;--side:clamp(16px,4vw,56px)}
*{box-sizing:border-box}
body{margin:0;background:#eceef1;color:#15151a;font:16px/1.5 "${family}",system-ui,"Segoe UI",sans-serif}
h1,h2,h3,p,ol,ul,figure{margin:0;padding:0}
ol,ul{list-style:none}
.top{display:grid;grid-template-columns:1fr 1fr;color:#fff}
.top>div{display:flex;flex-direction:column;justify-content:space-between;gap:28px;min-width:0;padding:clamp(24px,4vw,52px) var(--side);background:#007fa8}
.top>div+div{background:#d6006c}
h1{font-size:clamp(34px,5.4vw,78px);line-height:1;letter-spacing:-.04em;overflow-wrap:anywhere;text-wrap:balance}
.top p{max-width:32em;font-size:18px;font-weight:550;line-height:1.4;text-wrap:pretty}
.top .result{font-size:clamp(20px,2.3vw,30px);font-weight:700;letter-spacing:-.02em;line-height:1.2;text-wrap:balance}
.figure{display:block;width:auto;max-width:100%;height:clamp(84px,13vw,176px);align-self:start}
nav{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,300px),1fr));gap:0 40px;padding:28px var(--side) 0}
nav a{display:grid;grid-template-columns:minmax(0,1fr) 90px 68px;align-items:center;gap:14px;padding:9px 0;border-bottom:1px solid #b9bfc9;color:inherit;font-weight:600;text-decoration:none}
nav a:hover span{text-decoration:underline;text-underline-offset:3px}
nav span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
nav i{height:8px;background:linear-gradient(#d6006c 0 0) no-repeat 0/calc(100%*var(--part)) #ced2d9}
nav b{color:#c00061;text-align:end;font-variant-numeric:tabular-nums}
:root:lang(ko){word-break:keep-all}
main,footer{padding:32px var(--side)}
article{margin-bottom:64px}
.head{display:flex;flex-wrap:wrap;align-items:end;justify-content:space-between;gap:8px 32px;margin-bottom:14px}
h2{font-size:clamp(24px,2.6vw,36px);line-height:1.15;letter-spacing:-.025em;overflow-wrap:anywhere}
h2 b{margin-inline-start:.4em;color:#c00061;font-variant-numeric:tabular-nums;white-space:nowrap}
.head p{max-width:90ch;color:#565a66;text-wrap:pretty}
fieldset{display:flex;gap:4px 22px;margin:0;padding:0;border:0}
legend{position:absolute;clip-path:inset(50%)}
label{display:flex;align-items:center;gap:9px;min-height:40px;font-weight:600;cursor:pointer}
input[type=radio]{appearance:none;width:20px;height:20px;margin:0;border:2px solid #7c818d;border-radius:50%}
input[type=radio]:checked{border-color:#15151a;background:#ffd400}
input[type=radio]:focus-visible{outline:3px solid #15151a;outline-offset:2px}
.stage{--at:.5;--rim:clamp(12px,2.4vw,30px);position:relative;padding:var(--rim);background:linear-gradient(90deg,#007fa8 calc(var(--rim) + (100% - 2*var(--rim))*var(--at)),#d6006c 0);direction:ltr}
.stage[data-view=difference]{background:#15151a}
.pair{position:relative}
.pair img{display:block;width:100%;height:auto}
.pair img+img{position:absolute;inset:0;height:100%}
.after{clip-path:inset(0 0 0 calc(100%*var(--at)))}
.difference{visibility:hidden}
[data-view=difference] .difference{visibility:visible}
.pair input{appearance:none;position:absolute;z-index:2;inset:calc(-1*var(--rim)) 0;width:100%;height:calc(100% + 2*var(--rim));margin:0;opacity:0;cursor:ew-resize;touch-action:pan-y}
.pair input::-webkit-slider-thumb{appearance:none;width:1px;height:100%}
.pair input::-moz-range-thumb{width:1px;height:100%;border:0}
.edge{position:absolute;z-index:1;inset-block:calc(-1*var(--rim));left:calc(100%*var(--at));display:flex;flex-direction:column;justify-content:center;width:3px;margin-left:-1.5px;background:#15151a;box-shadow:-5px 0 #007fa8,5px 0 #d6006c}
.edge svg{position:sticky;top:80px;bottom:80px;flex:none;width:40px;height:40px;margin-left:-18.5px;border-radius:50%}
input:focus-visible+.edge svg{outline:3px solid #fff;outline-offset:2px}
[data-view=difference] :is(.edge,.pair input){display:none}
.mark{position:absolute}
.mark:before{content:"";position:absolute;inset:-6px;border:4px solid rgb(255 255 255/.85)}
.mark:after{content:"";position:absolute;inset:-5px;border:2px solid #d6006c}
.mark b{position:absolute;z-index:1;left:-6px;bottom:calc(100% + 6px);min-width:20px;padding:0 5px;background:#d6006c;color:#fff;font-size:13px;line-height:20px;text-align:center}
.mark.low b{top:calc(100% + 6px);bottom:auto}
.zone{position:absolute;background:repeating-linear-gradient(-45deg,rgb(21 21 26/.55) 0 2px,rgb(255 255 255/.6) 2px 8px);outline:1px solid #15151a}
.zone b{position:absolute;top:100%;left:-1px;padding:0 6px;background:#15151a;color:#fff;font-size:12px;line-height:19px;white-space:nowrap}
.zone.high b{top:auto;bottom:100%}
details{margin-top:14px}
summary{width:fit-content;padding:4px 0;font-weight:600;cursor:pointer}
.areas{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,330px),1fr));gap:0 40px;margin-top:6px}
.areas li{display:grid;grid-template-columns:auto 1fr;align-items:baseline;gap:0 12px;padding:9px 0;border-top:1px solid #b9bfc9;font-variant-numeric:tabular-nums}
.areas b{min-width:24px;padding:0 6px;background:#d6006c;color:#fff;font-size:14px;line-height:24px;text-align:center}
.areas span{grid-column:2;color:#565a66;font-size:15px}
section{margin-bottom:26px}
h3{font-size:20px;letter-spacing:-.015em}
section p{max-width:75ch;overflow-wrap:anywhere}
footer{border-top:1px solid #b9bfc9;color:#565a66}
footer a{color:inherit}
@media (max-width:759px){.top{grid-template-columns:1fr}}
@media print{*{print-color-adjust:exact;-webkit-print-color-adjust:exact}body{background:#fff}article{break-inside:avoid}.stage{padding:0;background:none}.stage .difference{visibility:visible}.edge,.pair input,fieldset{display:none}}
`;

const script = `
for (const article of document.querySelectorAll("article")) {
  const stage = article.querySelector(".stage");
  article.addEventListener("input", ({ target }) => {
    if (target.type === "range") stage.style.setProperty("--at", target.value / 100);
    else stage.dataset.view = target.value;
  });
}
`;

const handle = '<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="18.5" fill="#ffd400" stroke="#15151a" stroke-width="3"/><path d="M8.5 20l7-5.5v11zM31.5 20l-7-5.5v11z" fill="#15151a"/></svg>';

const percent = (value: number, whole: number): string => `${Math.round((value / whole) * 1e4) / 100}%`;

export function htmlReport({ language, rtl, title, heading, lead, figure, result, font, pairs, lists, words }: Page): string {
  const articles = pairs.map(({ name, share, figures, note, width, height, areas, zones, before, after, difference }, index) => {
    const place = (box: Box) => `left:${percent(box.x, width)};top:${percent(box.y, height)};width:${percent(box.w, width)};height:${percent(box.h, height)}`;
    const picture = (kind: string, address: string, alt: string) => `<img class="${kind}" src="${forHtml(address)}" alt="${forHtml(`${name}, ${alt}`)}" width="${width}" height="${height}">`;
    const radio = (value: string, label: string, on = false) => `<label><input type="radio" name="view-${index + 1}" value="${value}"${on ? " checked" : ""}>${forHtml(label)}</label>`;
    // Above the picture there is no room for the number of an area at its top.
    const marks = areas.map(({ box }, number) => `<div class="mark${box.y / height < 0.05 ? " low" : ""}" style="${place(box)}"><b>${number + 1}</b></div>`);
    const rows = areas.map(({ size, more }, number) => `<li><b>${number + 1}</b>${forHtml(size)}<span>${forHtml(more)}</span></li>`);
    return `<article id="pair-${index + 1}">
<div class="head"><div><h2>${nameTag(name)}${share ? `<b>${forHtml(share)}</b>` : ""}</h2>${[figures, note].filter(Boolean).map((line) => `<p>${forHtml(line)}</p>`).join("")}</div><fieldset><legend>${forHtml(words.view)}</legend>${radio("split", words.split, true)}${radio("difference", words.difference)}</fieldset></div>
<div class="stage" data-view="split"><div class="pair">${picture("before", before, words.before)}${picture("after", after, words.after)}${picture("difference", difference, words.difference)}<input type="range" min="0" max="100" step="0.1" value="50" aria-label="${forHtml(words.position)}"><i class="edge">${handle}</i>${zones.map((zone) => `<div class="zone${(zone.y + zone.h) / height > 0.95 ? " high" : ""}" style="${place(zone)}"><b>${forHtml(words.ignored)}</b></div>`).join("")}${marks.join("")}</div></div>
${rows.length ? `<details${rows.length > 12 ? "" : " open"}><summary>${forHtml(words.areas)}</summary><ol class="areas">${rows.join("")}</ol></details>` : ""}
</article>`;
  });
  const others = lists.filter(({ names }) => names.length).map(({ title: kind, names, lines }) => `<section><h3>${forHtml(kind)}</h3><p>${lines ? names.map(forHtml).join("<br>") : names.map(nameTag).join(", ")}</p></section>`);
  const most = Math.max(...pairs.map(({ part }) => part), 1e-9);
  const index = pairs.length > 1 ? `<nav>${pairs.map(({ name, share, part }, at) => `<a href="#pair-${at + 1}"><span>${nameTag(name)}</span><i style="--part:${(part / most).toFixed(4)}"></i><b>${forHtml(share)}</b></a>`).join("")}</nav>` : "";
  const { path, width: wide } = squares(figure);
  return `<!doctype html>
<html lang="${forHtml(language)}"${rtl ? ' dir="rtl"' : ""}>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>${forHtml(title)}</title>
<style>${font}${style}</style>
</head>
<body>
<header class="top"><div><h1>${forHtml(heading)}</h1><p>${forHtml(lead)}</p></div><div><svg class="figure" viewBox="0 0 ${wide} 7" fill="currentColor" aria-hidden="true"><path d="${path}"/></svg><p class="result">${forHtml(result)}</p></div></header>
${index}
<main>
${[...articles, ...others].join("\n")}
<section><h3>${forHtml(words.settings)}</h3><p>${forHtml(words.settingsText)}</p></section>
</main>
<footer>${forHtml(words.made)} <a href="https://pixelproof.deadlymind.com/?look=new">PixelProof</a></footer>
<script>${script}</script>
</body>
</html>
`;
}
