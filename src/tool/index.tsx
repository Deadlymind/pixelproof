"use client";
import {
  type CSSProperties,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { ArrowLeftRight, Download, Crosshair } from "lucide-react";
import { plural, t } from "@/i18n";
import { useLocale } from "@/use-locale";
import { drawSamples } from "./samples";
import {
  Work,
  UploadFile,
  Save,
  Field,
  png,
  save,
  images,
  imageFile,
  range,
  Tabs,
  describe,
} from "./ui";
import { compare, offset, percent } from "./compare";

type Decoded = Awaited<ReturnType<typeof imageFile>>;
type Source = Decoded & { name: string; thumbnail: string };
function source(name: string, image: Decoded): Source {
  const thumb = document.createElement("canvas");
  const { canvas } = image;
  const ratio = Math.min(140 / canvas.width, 100 / canvas.height);
  thumb.width = Math.max(1, Math.round(canvas.width * ratio));
  thumb.height = Math.max(1, Math.round(canvas.height * ratio));
  thumb.getContext("2d")!.drawImage(canvas, 0, 0, thumb.width, thumb.height);
  return { ...image, name, thumbnail: thumb.toDataURL() };
}
function example(canvas: HTMLCanvasElement, version: string) {
  return source(t("Northline v{version}", { version }), {
    canvas,
    originalWidth: canvas.width,
    originalHeight: canvas.height,
  });
}
type Point = { x: number; y: number };
function framePair(src: Source[], center: boolean, background: string) {
  const width = Math.max(...src.map((s) => s.canvas.width)),
    height = Math.max(...src.map((s) => s.canvas.height));
  const frames = src.map(({ canvas }) => {
    const frame = document.createElement("canvas");
    frame.width = width;
    frame.height = height;
    const ctx = frame.getContext("2d", { willReadFrequently: true });
    if (!ctx) throw Error("Unable to open this file.");
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(
      canvas,
      offset(width, canvas.width, center),
      offset(height, canvas.height, center),
    );
    return ctx;
  });
  return { width, height, frames };
}
function pixelAt(frames: CanvasRenderingContext2D[], { x, y }: Point) {
  const [a, b] = frames.map((ctx) => ctx.getImageData(x, y, 1, 1).data);
  const hex = (rgb: Uint8ClampedArray) =>
    "#" +
    Array.from(rgb.slice(0, 3), (n) => n.toString(16).padStart(2, "0"))
      .join("")
      .toUpperCase();
  return {
    a: hex(a),
    b: hex(b),
    delta: Math.max(...[0, 1, 2].map((i) => Math.abs(a[i] - b[i]))),
  };
}
export default function PixelProof() {
  const lang = useLocale();
  const { number, ratio } = useMemo(
    () => ({
      number: new Intl.NumberFormat(lang, { useGrouping: false }).format,
      ratio: new Intl.NumberFormat(lang, { style: "percent" }).format,
    }),
    [lang],
  );
  // Only numbered slots refer to the demo. Files keep their original pixels
  // and names even if a user uploads a file named exactly like a sample.
  const [slots, setSlots] = useState<(Source | 0 | 1)[]>([0, 1]),
    [examples, setExamples] = useState<Source[]>([]),
    [view, show] = useState("Split"),
    [split, slide] = useState(51),
    [tolerance, tune] = useState(12),
    [error, tell] = useState(""),
    [zoom, scale] = useState(0),
    [center, align] = useState(false),
    [background, paint] = useState("white"),
    [probe, inspect] = useState<Point | null>(null),
    [busy, setBusy] = useState(false);
  const out = useRef<HTMLCanvasElement>(null),
    viewport = useRef<HTMLElement>(null),
    requests = useRef<(symbol | null)[]>([null, null]),
    nextSlot = useRef(0);
  function reset() {
    requests.current = [null, null];
    nextSlot.current = 0;
    setBusy(false);
    setSlots([0, 1]);
    show("Split");
    slide(51);
    tune(12);
    scale(0);
    paint("white");
    align(false);
    inspect(null);
    tell("");
  }
  const needsSamples = slots.some((slot) => typeof slot === "number");
  useLayoutEffect(() => {
    if (!needsSamples) return;
    return drawSamples(lang, (a, b) => {
      setExamples([example(a, number(1)), example(b, number(2))]);
    });
  }, [lang, needsSamples, number]);
  const src = useMemo(() => {
    if (needsSamples && !examples.length) return [];
    return slots.map((slot) =>
      typeof slot === "number" ? examples[slot] : slot,
    );
  }, [slots, examples, needsSamples]);
  async function load(files: File[], index = nextSlot.current) {
    if (!files.length) return;
    if (files.length > 2) {
      tell("Choose one or two images.");
      return;
    }
    const targets = files.length === 2 ? [0, 1] : [index],
      token = Symbol();
    for (const slot of targets) requests.current[slot] = token;
    nextSlot.current = files.length === 2 ? 0 : 1 - index;
    const current = () =>
      targets.every((slot) => requests.current[slot] === token);
    setBusy(true);
    tell("");
    try {
      const loaded = await Promise.all(
        files.map(async (file) =>
          source(file.name, await imageFile(file, 3200)),
        ),
      );
      if (!current()) return;
      setSlots((old) => old.map((s, i) => loaded[targets.indexOf(i)] ?? s));
      scale(0);
      inspect(null);
    } catch (e) {
      if (current()) {
        nextSlot.current = index;
        tell(describe(e));
      }
    } finally {
      for (const slot of targets)
        if (requests.current[slot] === token) requests.current[slot] = null;
      setBusy(requests.current.some(Boolean));
    }
  }
  const movable = view === "Split" || view === "Blend",
    isMask = view === "Mask";
  const pair = useMemo(() => {
    if (!src.length) return null;
    try {
      return framePair(src, center, background);
    } catch {
      return null;
    }
  }, [src, center, background]);
  const result = useMemo(() => {
    if (!pair) return null;
    const { frames, width, height } = pair;
    try {
      const [a, b] = frames.map(
        (ctx) => ctx.getImageData(0, 0, width, height).data,
      );
      return compare(a, b, width, tolerance, isMask);
    } catch {
      return null;
    }
  }, [pair, tolerance, isMask]);
  const { width = 1152, height = 720 } = pair ?? {};
  const { box, count = 0, peak = 0 } = result ?? {};
  const point = probe ?? result?.peakAt;
  const pixel = useMemo(
    () => (point && pair && result ? pixelAt(pair.frames, point) : null),
    [point, pair, result],
  );
  const disabled = busy || !result;
  useLayoutEffect(() => {
    const c = out.current;
    if (!c || !pair || !result) return;
    const [a, b] = pair.frames;
    if (c.width !== width) c.width = width;
    if (c.height !== height) c.height = height;
    const ctx = c.getContext("2d");
    if (!ctx) {
      tell("Unable to open this file.");
      return;
    }
    if (!movable) {
      ctx.putImageData(new ImageData(result.pixels, width, height), 0, 0);
      return;
    }
    ctx.drawImage(a.canvas, 0, 0);
    ctx.save();
    if (view === "Split") {
      const x = Math.round((width * split) / 100);
      ctx.beginPath();
      ctx.rect(x, 0, width - x, height);
      ctx.clip();
    } else ctx.globalAlpha = 1 - split / 100;
    ctx.drawImage(b.canvas, 0, 0);
    ctx.restore();
  }, [pair, result, width, height, movable, view, split]);

  function downloadName(label: string) {
    const name = t(label).toLocaleLowerCase(lang).replace(/\s+/g, "-");
    return "pixelproof-" + name;
  }

  function exportReport() {
    if (!result) return;
    const report = {
      images: src.map(({ name, canvas, originalWidth, originalHeight }, i) => ({
        slot: i ? "B" : "A",
        name,
        originalWidth,
        originalHeight,
        width: canvas.width,
        height: canvas.height,
        x: offset(width, canvas.width, center),
        y: offset(height, canvas.height, center),
      })),
      width,
      height,
      alignment: center ? "center" : "top-left",
      background,
      tolerance,
      totalPixels: width * height,
      changedPixels: count,
      changedPercent: (100 * count) / (width * height),
      changedBounds: box
        ? { x: box[0], y: box[1], width: box[2], height: box[3] }
        : null,
      maxChannelDelta: peak,
      meanMaxChannelDelta: result.mean,
      peakAt: result.peakAt,
    };
    try {
      save(
        JSON.stringify(report, null, 2),
        lang === "en"
          ? "pixelproof-report.json"
          : downloadName("Change report") + ".json",
        "application/json",
      );
      tell("");
    } catch {
      tell("Could not export JSON. Please try again.");
    }
  }
  function focusPeak() {
    if (!result) return;
    inspect(null);
    const el = viewport.current;
    if (el && out.current) {
      el.scrollLeft =
        ((result.peakAt.x + 0.5) * out.current.clientWidth) / width -
        el.clientWidth / 2;
      el.scrollTop =
        ((result.peakAt.y + 0.5) * out.current.clientHeight) / height -
        el.clientHeight / 2;
    }
  }
  return (
    <Work
      title="Compare screenshots"
      subtitle="Check the changes pixel by pixel."
      error={
        error || (src.length && !result ? "Unable to open this file." : "")
      }
      reset={reset}
      onFiles={(files) => load(files)}
      actions={
        <>
          <UploadFile
            label="Image A"
            accept={images}
            onFiles={(files) => load(files, 0)}
          />
          <UploadFile
            label="Image B"
            accept={images}
            onFiles={(files) => load(files, 1)}
          />
          <Save
            disabled={disabled}
            onClick={async () => {
              if (!out.current) return;
              try {
                await png(out.current, downloadName(view));
                tell("");
              } catch {
                tell("Could not export PNG. Try a smaller image.");
              }
            }}
          >
            Export PNG
          </Save>
        </>
      }
    >
      <div className="bench-grid">
        <div className="panel stack" aria-busy={busy}>
          <div className="row bench-space proof-toolbar">
            <Tabs
              active={view}
              choose={show}
              items={["Split", "Blend", "Difference", "Mask"]}
            />
            <select
              aria-label="Zoom"
              className="btn"
              value={zoom}
              onChange={(e) => scale(+e.target.value)}
            >
              {[0, 100, 150, 200, 400, 800].map((z) => (
                <option key={z} value={z} translate="no">
                  {z ? ratio(z / 100) : t("Fit to view")}
                </option>
              ))}
            </select>
          </div>
          <section
            ref={viewport}
            tabIndex={0}
            aria-label="Comparison of images A and B"
            dir="ltr"
            className="proof-viewport"
            data-zoom={zoom}
            style={{ "--proof-ratio": width / height } as CSSProperties}
          >
            <div
              className="proof-image"
              style={{ width: zoom ? (width * zoom) / 100 : "100%" }}
            >
              <canvas
                ref={out}
                translate="no"
                aria-label={t("Comparison of images A and B")}
                style={{
                  cursor: movable ? "ew-resize" : "crosshair",
                  touchAction: movable && !zoom ? "pan-y" : "auto",
                  imageRendering: zoom >= 200 ? "pixelated" : "auto",
                }}
                onPointerDown={(e) => {
                  if (e.button !== 0 || !e.isPrimary) return;
                  const r = e.currentTarget.getBoundingClientRect();
                  const pos = range((e.clientX - r.left) / r.width, 0, 1);
                  if (movable) {
                    if (zoom && e.pointerType === "touch") return;
                    e.currentTarget.setPointerCapture(e.pointerId);
                    slide(Math.round(pos * 100));
                  } else {
                    inspect({
                      x: range(Math.floor(pos * width), 0, width - 1),
                      y: range(
                        Math.floor(((e.clientY - r.top) * height) / r.height),
                        0,
                        height - 1,
                      ),
                    });
                  }
                }}
                onPointerMove={(e) => {
                  if (
                    movable &&
                    e.currentTarget.hasPointerCapture(e.pointerId) &&
                    !(zoom && e.pointerType === "touch")
                  ) {
                    const r = e.currentTarget.getBoundingClientRect();
                    slide(
                      range(
                        Math.round(((e.clientX - r.left) / r.width) * 100),
                        0,
                        100,
                      ),
                    );
                  }
                }}
              />
              {view === "Split" && split > 0 && split < 100 && (
                <span
                  aria-hidden="true"
                  className="proof-guide"
                  style={{
                    position: "absolute",
                    left: split + "%",
                    top: 0,
                    bottom: 0,
                    width: 2,
                    transform: "translateX(-50%)",
                    background: "white",
                    pointerEvents: "none",
                  }}
                >
                  <span className="proof-handle">
                    <ArrowLeftRight size={18} />
                  </span>
                </span>
              )}
              {!movable && point && (
                <span
                  aria-hidden="true"
                  style={{
                    position: "absolute",
                    pointerEvents: "none",
                    left: (100 * (point.x + 0.5)) / width + "%",
                    top: (100 * (point.y + 0.5)) / height + "%",
                    transform: "translate(-50%,-50%)",
                    width: 14,
                    height: 14,
                    border: "2px solid white",
                    borderRadius: "50%",
                    boxShadow: "0 0 0 1px black, inset 0 0 0 1px black",
                  }}
                />
              )}
            </div>
          </section>
          {movable ? (
            <div className="row proof-slider" dir="ltr">
              <b>A</b>
              <input
                translate="no"
                aria-label={
                  view === "Split" ? t("Split position") : t("Blend position")
                }
                aria-valuetext={t("{a} A, {b} B", {
                  a: ratio(split / 100),
                  b: ratio((100 - split) / 100),
                })}
                type="range"
                style={{ flex: 1 }}
                value={split}
                onChange={(e) => slide(+e.target.value)}
              />
              <b>B</b>
            </div>
          ) : (
            point &&
            pixel && (
              <div className="row proof-probe">
                <button type="button" className="btn" onClick={focusPeak}>
                  <Crosshair size={16} />
                  <span translate="no">
                    {t("Peak Δ")} {number(peak)}
                  </span>
                </button>
                <output dir="ltr">
                  X {number(point.x)} · Y {number(point.y)} · Δ{" "}
                  {number(pixel.delta)}
                </output>
                <code>A {pixel.a}</code>
                <code>B {pixel.b}</code>
                <span className="muted">Tap a pixel to inspect it.</span>
              </div>
            )
          )}
        </div>
        <aside className="panel stack bench-tools">
          <span className="eyebrow">Change report</span>
          <div aria-live="polite">
            <strong className="proof-percent" translate="no">
              {percent(count, width * height, lang)}
            </strong>
            <p className="muted">
              <span translate="no">
                {plural(
                  count,
                  "{total} changed pixel",
                  "{total} changed pixels",
                  { total: count.toLocaleString(lang) },
                )}
              </span>
            </p>
          </div>
          <div className="row bench-space">
            <span>Changed region</span>
            {box ? (
              <code dir="ltr">
                {t("{width} × {height} px", {
                  width: number(box[2]),
                  height: number(box[3]),
                })}
              </code>
            ) : (
              <span translate="no">
                {peak ? t("Within tolerance") : t("Identical")}
              </span>
            )}
          </div>
          {box && (
            <div className="row bench-space">
              <span>Top left</span>
              <code dir="ltr">
                X {number(box[0])} · Y {number(box[1])}
              </code>
            </div>
          )}
          <hr />
          <Field
            label={
              <span translate="no">
                {t("Tolerance ·")}{" "}
                <bdi dir="ltr">
                  {number(tolerance)} / {number(255)}
                </bdi>
              </span>
            }
          >
            <input
              type="range"
              max="255"
              value={tolerance}
              onChange={(e) => tune(+e.target.value)}
            />
          </Field>
          <p className="muted">
            Ignore colour differences at or below this level in each RGB
            channel.
          </p>
          <div className="bench-duo proof-options">
            <Field label="Alignment">
              <select
                className="field"
                value={center ? "center" : "top-left"}
                onChange={(e) => {
                  align(e.target.value === "center");
                  inspect(null);
                }}
              >
                <option value="top-left">Top left</option>
                <option value="center">Center</option>
              </select>
            </Field>
            <Field label="Background">
              <select
                className="field"
                value={background}
                onChange={(e) => paint(e.target.value)}
              >
                <option value="white">White</option>
                <option value="black">Black</option>
              </select>
            </Field>
          </div>
          {src.map((s, i) => (
            <div className="row proof-source" key={i}>
              <img alt="" width={70} style={{ background }} src={s.thumbnail} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <b style={{ overflowWrap: "anywhere" }}>
                  {i ? "B" : "A"} · <bdi translate="no">{s.name}</bdi>
                </b>
                <p className="muted" dir="ltr">
                  {(s.originalWidth !== s.canvas.width ||
                    s.originalHeight !== s.canvas.height) &&
                    number(s.originalWidth) +
                      " × " +
                      number(s.originalHeight) +
                      " → "}
                  {number(s.canvas.width)} × {number(s.canvas.height)}
                </p>
              </div>
            </div>
          ))}
          <button
            type="button"
            className="btn"
            disabled={disabled}
            onClick={() => {
              setSlots((old) => [...old].reverse());
              nextSlot.current = 1 - nextSlot.current;
            }}
          >
            <ArrowLeftRight size={15} /> Swap images
          </button>
          <button
            type="button"
            className="btn"
            disabled={disabled}
            onClick={exportReport}
          >
            <Download size={15} /> Export JSON
          </button>
          <p className="bench-tip">
            Drop or paste two images here. Large images are scaled down to
            3,200 px on the longer side.
          </p>
        </aside>
      </div>
    </Work>
  );
}
