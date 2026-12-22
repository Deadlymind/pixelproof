"use client";
// The picture on its two fields. One canvas shows everything that only needs to
// be seen; zones are elements, because they can be moved and have the keyboard.
import { type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode, type RefObject, useCallback, useEffect, useRef, useState } from "react";
import { hit } from "../engine/areas";
import type { Box } from "../engine/diff";
import { t } from "@/i18n";
import { type Point, toPicture } from "./camera";
import { drawStage, edgeOf, type Fields } from "./draw";
import type { Eye } from "./eye";
import type { Shown } from "./useProof";
import { isFound, type View } from "./views";
import type { Zone } from "./work";
import { ZoneBox } from "./ZoneBox";

type Act = { kind: "press"; from: Point } | { kind: "pan"; last: Point } | { kind: "edge"; grip: number } | { kind: "draw"; from: Point } | { kind: "pinch"; gap: number; middle: Point };

type Props = {
  eye: Eye;
  fields: Fields;
  shown: Shown | null;
  view: View;
  /** From 0 to 1, for Split and Blend. */
  share: number;
  onShare: (share: number) => void;
  /** Frames and numbers on the picture. */
  marks: boolean;
  /** Zones can be seen with the marks, and whenever somebody works on them. */
  showZones: boolean;
  chosen: number;
  onChoose: (index: number) => void;
  /** The pixel that was picked, and the one under the pointer. */
  spot: Point | null;
  onSpot: (spot: Point) => void;
  onHover: (spot: Point | null) => void;
  zones: readonly Zone[];
  zone: string | null;
  onZone: (id: string | null) => void;
  onZoneBox: (id: string, box: Box) => void;
  /** The next drag draws a zone. */
  drawing: boolean;
  onDraw: (box: Box) => void;
  /** What can be seen until the canvas has something to show. */
  under?: ReactNode;
  /** Lies over the picture: messages, figures of a pixel. */
  children?: ReactNode;
};

/** Where the picture goes for each key: the other way than the eye. */
const ways: Partial<Record<string, readonly [number, number]>> = { ArrowLeft: [1, 0], ArrowRight: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] };
const boxOf = (a: Point, b: Point): Box => ({ x: Math.floor(Math.min(a.x, b.x)), y: Math.floor(Math.min(a.y, b.y)), w: Math.ceil(Math.abs(a.x - b.x)), h: Math.ceil(Math.abs(a.y - b.y)) });

export function Stage(props: Props) {
  const { eye, shown, view, drawing } = props;
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const layer = useRef<HTMLDivElement>(null);
  const latest = useRef(props);
  const frame = useRef(0);
  const fingers = useRef(new Map<number, Point>());
  const act = useRef<Act | null>(null);
  const [draft, setDraft] = useState<Box | null>(null);

  const paint = useCallback(() => {
    frame.current = 0;
    const { shown: now, view: look, share, fields, marks, chosen, spot } = latest.current;
    const { room, camera } = eye;
    if (!now || room.width < 2) return;
    layer.current?.style.setProperty("--zoom", String(camera.zoom));
    layer.current?.style.setProperty("--x", `${camera.x}px`);
    layer.current?.style.setProperty("--y", `${camera.y}px`);
    // The engine is still painting this view: the old one stays until it is done.
    if (isFound(look) && now.painted?.view !== look) return;
    // Not before there is something to draw: an opaque canvas starts out black.
    const c = canvas.current?.getContext("2d", { alpha: false });
    if (!c) return;
    const ratio = Math.min(3, window.devicePixelRatio || 1);
    const [wide, tall] = [Math.round(room.width * ratio), Math.round(room.height * ratio)];
    if (c.canvas.width !== wide || c.canvas.height !== tall) {
      c.canvas.width = wide;
      c.canvas.height = tall;
    }
    const { a, b, ruler: size } = now.composed;
    drawStage(c, { room, ratio, camera, view: look, share, fields, layers: { a, b, painted: now.painted?.canvas ?? null, width: size.width, height: size.height }, areas: marks ? now.result.areas : [], chosen: marks ? chosen : -1, spot });
  }, [eye]);
  const request = useCallback(() => {
    if (!frame.current) frame.current = requestAnimationFrame(paint);
  }, [paint]);

  // Every render may have changed something that is drawn.
  useEffect(() => {
    latest.current = props;
    request();
  });
  useEffect(() => eye.subscribe(request), [eye, request]);
  useEffect(
    () => () => {
      cancelAnimationFrame(frame.current);
      frame.current = 0;
    },
    [],
  );
  const size = shown?.composed.ruler;
  useEffect(() => {
    if (size) eye.measure({ picture: { width: size.width, height: size.height } });
  }, [eye, size]);
  useRoom(root, eye);
  useWheel(root, eye);

  const pointOf = (event: PointerEvent): Point => {
    const box = root.current?.getBoundingClientRect();
    return { x: event.clientX - (box?.left ?? 0), y: event.clientY - (box?.top ?? 0) };
  };
  const width = size?.width ?? 1;
  const nearEdge = (at: Point, reach: number) => view === "split" && Math.abs(at.x - edgeOf(eye.camera, width, props.share)) <= reach;
  const over = (name: string) => {
    if (root.current) root.current.dataset.over = name;
  };

  const down = (event: PointerEvent) => {
    if (!shown || (event.target as Element).closest("button, input, a, .over-stage")) return;
    const at = pointOf(event);
    fingers.current.set(event.pointerId, at);
    root.current?.setPointerCapture(event.pointerId);
    const [one, two] = [...fingers.current.values()];
    if (two) {
      setDraft(null);
      act.current = { kind: "pinch", gap: Math.hypot(one.x - two.x, one.y - two.y), middle: { x: (one.x + two.x) / 2, y: (one.y + two.y) / 2 } };
      return;
    }
    if (event.button === 1) act.current = { kind: "pan", last: at };
    else if (event.button) return;
    else if (drawing || event.shiftKey) act.current = { kind: "draw", from: toPicture(eye.camera, at) };
    else if (nearEdge(at, event.pointerType === "mouse" ? 14 : 26)) act.current = { kind: "edge", grip: at.x - edgeOf(eye.camera, width, props.share) };
    else act.current = { kind: "press", from: at };
    over(act.current.kind);
    props.onZone(null);
  };
  const move = (event: PointerEvent) => {
    if (!shown) return;
    const at = pointOf(event);
    const doing = act.current;
    if (!doing) {
      if (event.pointerType !== "mouse" || (event.target as Element).closest(".over-stage")) return;
      const spot = toPicture(eye.camera, at);
      const inside = spot.x >= 0 && spot.y >= 0 && spot.x < width && spot.y < shown.composed.ruler.height;
      props.onHover(inside ? { x: Math.floor(spot.x), y: Math.floor(spot.y) } : null);
      over(drawing || event.shiftKey ? "draw" : nearEdge(at, 14) ? "edge" : props.marks && hit(shown.result.areas, spot.x, spot.y, 5 / eye.camera.zoom) >= 0 ? "area" : eye.larger ? "far" : "");
      return;
    }
    const before = fingers.current.get(event.pointerId);
    if (!before) return;
    fingers.current.set(event.pointerId, at);
    if (doing.kind === "press" && Math.hypot(at.x - doing.from.x, at.y - doing.from.y) > 5) {
      // Without anything to move, a drag in Split takes the edge along.
      act.current = eye.larger ? { kind: "pan", last: doing.from } : view === "split" ? { kind: "edge", grip: 0 } : doing;
      over(act.current.kind);
    }
    const now = act.current;
    if (now?.kind === "pan") {
      eye.move(at.x - now.last.x, at.y - now.last.y);
      now.last = at;
    } else if (now?.kind === "edge") props.onShare(Math.min(1, Math.max(0, toPicture(eye.camera, { x: at.x - now.grip, y: 0 }).x / width)));
    else if (now?.kind === "draw") setDraft(boxOf(now.from, toPicture(eye.camera, at)));
    else if (now?.kind === "pinch") {
      const [one, two] = [...fingers.current.values()];
      if (!two) return;
      const gap = Math.hypot(one.x - two.x, one.y - two.y);
      const middle = { x: (one.x + two.x) / 2, y: (one.y + two.y) / 2 };
      eye.move(middle.x - now.middle.x, middle.y - now.middle.y);
      if (now.gap > 0) eye.zoom((eye.camera.zoom * gap) / now.gap, middle);
      act.current = { kind: "pinch", gap, middle };
    }
  };
  const up = (event: PointerEvent) => {
    const doing = act.current;
    fingers.current.delete(event.pointerId);
    act.current = null;
    over("");
    if (!doing || !shown || event.type === "pointercancel") {
      setDraft(null);
      return;
    }
    const at = pointOf(event);
    const spot = toPicture(eye.camera, at);
    if (doing.kind === "draw") {
      const box = boxOf(doing.from, spot);
      setDraft(null);
      if (box.w >= 3 && box.h >= 3) props.onDraw(box);
    } else if (doing.kind === "press") {
      const reach = (event.pointerType === "mouse" ? 5 : 16) / eye.camera.zoom;
      const index = props.marks ? hit(shown.result.areas, spot.x, spot.y, reach) : -1;
      props.onChoose(index);
      if (index < 0 && spot.x >= 0 && spot.y >= 0 && spot.x < width && spot.y < shown.composed.ruler.height) props.onSpot({ x: Math.floor(spot.x), y: Math.floor(spot.y) });
    }
    // One finger of a pinch stays: it must not jump into a drag.
    if (doing.kind === "pinch") fingers.current.clear();
  };
  const press = (event: KeyboardEvent) => {
    if (event.target !== event.currentTarget || event.ctrlKey || event.metaKey || event.altKey) return;
    const step = event.shiftKey ? 200 : 50;
    const way = ways[event.key];
    if (!way) return;
    event.preventDefault();
    if (eye.larger) eye.move(way[0] * step, way[1] * step, true);
    else if (view === "split" || view === "blend") props.onShare(Math.min(1, Math.max(0, props.share + (way[1] - way[0]) * (event.shiftKey ? 0.1 : 0.01))));
  };

  const place = (box: Box) => ({ "--zx": box.x, "--zy": box.y, "--zw": box.w, "--zh": box.h }) as CSSProperties;
  return (
    // biome-ignore lint/a11y/useSemanticElements: a picture with keys of its own has no element
    <div
      ref={root}
      className="stage"
      role="application"
      // biome-ignore lint/a11y/noNoninteractiveTabindex: the arrow keys move the picture
      tabIndex={0}
      aria-label={t("The picture. Arrow keys move it, or the edge between before and after.")}
      data-drawing={drawing || undefined}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      onPointerLeave={() => props.onHover(null)}
      onKeyDown={press}
    >
      {props.under}
      <canvas ref={canvas} />
      <div className="zones" ref={layer}>
        {props.showZones
          ? props.zones.map((zone, index) => (
              <ZoneBox key={zone.id} box={zone.box} number={index + 1} on={zone.id === props.zone} style={place(zone.box)} zoom={() => eye.camera.zoom} onSelect={() => props.onZone(zone.id)} onBox={(box) => props.onZoneBox(zone.id, box)} />
            ))
          : null}
        {draft ? <div className="zone" data-draft="" style={place(draft)} /> : null}
      </div>
      {props.children}
    </div>
  );
}

/** Tells the eye how much room there is. */
function useRoom(root: RefObject<HTMLElement | null>, eye: Eye): void {
  useEffect(() => {
    const element = root.current;
    if (!element) return;
    const watcher = new ResizeObserver(() => eye.measure({ room: { width: element.clientWidth, height: element.clientHeight } }));
    watcher.observe(element);
    return () => watcher.disconnect();
  }, [root, eye]);
}

/** The wheel moves the picture, and zooms with Ctrl or a pinch. At the end of the picture the page scrolls on. */
function useWheel(root: RefObject<HTMLElement | null>, eye: Eye): void {
  useEffect(() => {
    const element = root.current;
    if (!element) return;
    const turn = (event: WheelEvent) => {
      const unit = event.deltaMode === 1 ? 32 : event.deltaMode === 2 ? eye.room.height : 1;
      const [x, y] = [event.deltaX * unit, event.deltaY * unit];
      if (event.ctrlKey || event.metaKey) {
        event.preventDefault();
        const box = element.getBoundingClientRect();
        // A pinch on a trackpad comes in much smaller steps than a wheel.
        eye.zoom(eye.camera.zoom * Math.exp(-y * (Math.abs(y) < 40 ? 0.01 : 0.0025)), { x: event.clientX - box.left, y: event.clientY - box.top });
      } else if (event.shiftKey && !x ? eye.move(-y, 0) : eye.move(-x, -y)) event.preventDefault();
    };
    element.addEventListener("wheel", turn, { passive: false });
    return () => element.removeEventListener("wheel", turn);
  }, [root, eye]);
}
