"use client";
import { useEffect, useRef, useState } from "react";
import { ArrowLeftRight } from "lucide-react";
import {
  Work,
  UploadFile,
  Save,
  Field,
  png,
  images,
  imageFile,
  range,
  Tabs,
  describe,
} from "./ui";
import { compare } from "./compare";
function sample(after: boolean) {
  const c = document.createElement("canvas");
  c.width = 1152;
  c.height = 720;
  const g = c.getContext("2d")!;
  function text(
    s: string,
    x: number,
    y: number,
    size = 20,
    col = "#faf7ed",
    bold = 500,
  ) {
    g.fillStyle = col;
    g.font = bold + " " + size + "px Arial";
    g.fillText(s, x, y);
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
  text("▲   N O R T H L I N E", 54, 60, 19, "white", 700);
  text("Destinations         Field notes         About", 735, 60, 17);
  text("02    /    THE ALPINE SERIES", 68, 183, 16, "#ffe3c2", 600);
  text("Above the", 64, 268, 76, "white", 700);
  text(after ? "horizon." : "clouds.", 64, 348, 76, "white", 700);
  g.fillStyle = after ? "#ffd484" : "white";
  g.beginPath();
  g.roundRect(68, after ? 416 : 405, 225, 58, 30);
  g.fill();
  text("Explore the trail    →", 94, after ? 452 : 441, 18, "#1a1a33", 700);
  text("46° 31′ N     12° 03′ E", 60, 669, 16);
  return c;
}
type Source = { canvas: HTMLCanvasElement; name: string };
function samples() {
  return [false, true].map((v, i) => ({
    canvas: sample(v),
    name: i ? "Northline v2" : "Northline v1",
  }));
}
export default function PixelProof() {
  const [src, set] = useState<Source[]>([]),
    [view, show] = useState("Split"),
    [split, slide] = useState(51),
    [tolerance, tune] = useState(12),
    [error, tell] = useState(""),
    [stats, report] = useState({ total: 0, changed: 0, area: "—" }),
    [zoom, scale] = useState(100);
  const out = useRef<HTMLCanvasElement>(null),
    frames = useRef<HTMLCanvasElement[]>([]),
    diff = useRef<HTMLCanvasElement | null>(null);
  function reset() {
    set(samples());
    show("Split");
    slide(51);
    tune(12);
    scale(100);
    tell("");
  }
  useEffect(() => {
    set(samples());
  }, []);
  useEffect(() => {
    if (src.length !== 2) return;
    const w = Math.max(...src.map((s) => s.canvas.width)),
      h = Math.max(...src.map((s) => s.canvas.height));
    frames.current = src.map((s) => {
      const c = document.createElement("canvas");
      c.width = w;
      c.height = h;
      const g = c.getContext("2d")!;
      g.fillStyle = "white";
      g.fillRect(0, 0, w, h);
      g.drawImage(s.canvas, 0, 0);
      return c;
    });
  }, [src]);
  useEffect(() => {
    if (!src.length) return;
    const [a, b] = frames.current,
      { width: w, height: h } = a;
    const { pixels, count, box } = compare(
      a.getContext("2d")!.getImageData(0, 0, w, h).data,
      b.getContext("2d")!.getImageData(0, 0, w, h).data,
      w,
      tolerance,
      view === "Mask",
    );
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    c.getContext("2d")!.putImageData(new ImageData(pixels, w, h), 0, 0);
    diff.current = c;
    report({
      total: w * h,
      changed: count,
      area: box ? box[2] + " × " + box[3] + " px" : "Identical",
    });
  }, [src, tolerance, view]);
  useEffect(() => {
    if (!src.length || !diff.current || !out.current) return;
    const [a, b] = frames.current,
      c = out.current;
    c.width = a.width;
    c.height = a.height;
    const g = c.getContext("2d")!;
    if (view === "Difference" || view === "Mask")
      g.drawImage(diff.current, 0, 0);
    else {
      g.drawImage(a, 0, 0);
      g.save();
      const x = (c.width * split) / 100;
      if (view === "Split") {
        g.beginPath();
        g.rect(x, 0, c.width, c.height);
        g.clip();
      } else g.globalAlpha = split / 100;
      g.drawImage(b, 0, 0);
      g.restore();
      if (view === "Split") {
        g.fillStyle = "white";
        g.fillRect(x - 1, 0, 2, c.height);
      }
    }
  }, [view, split, src, tolerance]);
  async function load(f: File, i: number) {
    try {
      const canvas = await imageFile(f, 3200);
      set((old) => old.map((v, n) => (i === n ? { canvas, name: f.name } : v)));
      tell("");
    } catch (e) {
      tell(describe(e));
    }
  }
  const movable = view === "Split" || view === "Blend";
  return (
    <Work
      title="Compare screenshots"
      subtitle="Inspect a revision down to the pixel."
      error={error}
      reset={reset}
      onFile={(f) => load(f, 0)}
      actions={
        <>
          <UploadFile
            label="Image A"
            accept={images}
            onFile={(f) => load(f, 0)}
          />
          <UploadFile
            label="Image B"
            accept={images}
            onFile={(f) => load(f, 1)}
          />
          <Save
            onClick={() => {
              if (out.current)
                png(out.current, "pixelproof-" + view.toLowerCase());
            }}
          >
            Export PNG
          </Save>
        </>
      }
    >
      <div className="bench-grid">
        <div className="panel stack">
          <div className="row bench-space">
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
              {[100, 150, 200, 400].map((z) => (
                <option key={z} value={z}>
                  {z === 100 ? "Fit to view" : z + "%"}
                </option>
              ))}
            </select>
          </div>
          <div
            style={{ overflow: "auto", maxHeight: "68vh", borderRadius: 10 }}
          >
            <div style={{ position: "relative", width: zoom + "%" }}>
              <canvas
                ref={out}
                aria-label="Comparison of image A and B"
                style={{
                  width: "100%",
                  cursor: movable ? "ew-resize" : "default",
                  touchAction: movable ? "pan-y" : "auto",
                }}
                onPointerDown={(e) => {
                  if (movable) {
                    e.currentTarget.setPointerCapture(e.pointerId);
                    const r = e.currentTarget.getBoundingClientRect();
                    slide(Math.round(((e.clientX - r.left) / r.width) * 100));
                  }
                }}
                onPointerMove={(e) => {
                  if (
                    movable &&
                    e.currentTarget.hasPointerCapture(e.pointerId)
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
              {view === "Split" && (
                <span
                  style={{
                    pointerEvents: "none",
                    position: "absolute",
                    top: "50%",
                    left: split + "%",
                    transform: "translate(-50%,-50%)",
                    padding: 9,
                    borderRadius: 50,
                    color: "#172132",
                    background: "white",
                    boxShadow: "0 1px 12px #0003",
                  }}
                >
                  <ArrowLeftRight size={18} />
                </span>
              )}
            </div>
          </div>
          {movable && (
            <div className="row">
              <b>A</b>
              <input
                aria-label={view + " position"}
                type="range"
                style={{ flex: 1 }}
                value={split}
                onChange={(e) => slide(+e.target.value)}
              />
              <b>B</b>
            </div>
          )}
        </div>
        <aside className="panel stack bench-tools">
          <span className="eyebrow">Change report</span>
          <div>
            <strong
              style={{
                font: "700 44px var(--display)",
                letterSpacing: "-.06em",
              }}
            >
              {((stats.changed / Math.max(1, stats.total)) * 100).toFixed(2)}%
            </strong>
            <p className="muted">
              {stats.changed.toLocaleString("en-US")} changed pixels
            </p>
          </div>
          <div className="row bench-space">
            <span>Changed region</span>
            <code>{stats.area}</code>
          </div>
          <hr />
          <Field label={"Tolerance · " + tolerance + " / 255"}>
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
          {src.map((s, i) => (
            <div className="row" key={i}>
              <img
                alt=""
                width={70}
                style={{ borderRadius: 6 }}
                src={s.canvas.toDataURL("image/jpeg", 0.6)}
              />
              <div style={{ flex: 1, minWidth: 0 }}>
                <b style={{ overflowWrap: "anywhere" }}>
                  {i ? "B" : "A"} · {s.name}
                </b>
                <p className="muted">
                  {s.canvas.width} × {s.canvas.height}
                </p>
              </div>
            </div>
          ))}
          <button
            type="button"
            className="btn"
            onClick={() => set([...src].reverse())}
          >
            <ArrowLeftRight size={15} /> Swap images
          </button>
          <p className="bench-tip">
            Images align at the top left on white. Large files scale to 3,200 px
            on the long edge.
          </p>
        </aside>
      </div>
    </Work>
  );
}
