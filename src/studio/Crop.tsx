"use client";
import { useEffect, useRef, useState } from "react";
import type { Box } from "../engine/diff";
import { onCopy } from "../engine/ruler";
import type { Composed } from "./compose";
import { cropOf } from "./framing";

/** One area before and after, side by side. It is drawn when it comes into view and dropped when it leaves. */
export function Crop({ composed, area }: { composed: Composed; area: Box }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [near, setNear] = useState(false);
  const [size, setSize] = useState({ width: 0, height: 0 });
  useEffect(() => {
    const element = canvas.current;
    if (!element) return;
    const watcher = new IntersectionObserver((entries) => setNear((now) => entries.at(-1)?.isIntersecting ?? now), { rootMargin: "300px" });
    const ruler = new ResizeObserver(() => setSize({ width: element.clientWidth, height: element.clientHeight }));
    watcher.observe(element);
    ruler.observe(element);
    return () => {
      watcher.disconnect();
      ruler.disconnect();
    };
  }, []);
  useEffect(() => {
    const element = canvas.current;
    if (!element) return;
    const { width, height } = size;
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    const on = near && width > 8 && height > 8;
    element.width = on ? Math.round(width * ratio) : 1;
    element.height = on ? Math.round(height * ratio) : 1;
    const c = on ? element.getContext("2d") : null;
    if (!c) return;
    c.scale(ratio, ratio);
    const gap = 4;
    const foot = 4;
    const half = (width - gap) / 2;
    const tall = height - foot;
    const crop = onCopy(cropOf(area, half / tall, composed.ruler), composed.ruler.scale);
    const scale = half / crop.w;
    [composed.a, composed.b].forEach((picture, side) => {
      const x = side * (half + gap);
      c.save();
      c.beginPath();
      c.rect(x, 0, half, tall);
      c.clip();
      c.imageSmoothingEnabled = scale * ratio < 2;
      c.imageSmoothingQuality = "high";
      c.drawImage(picture, crop.x, crop.y, crop.w, crop.h, x, 0, half, tall);
      c.restore();
      c.fillStyle = side ? "#d6006c" : "#007fa8";
      c.fillRect(x, tall, half, foot);
    });
  }, [near, size, composed, area]);
  return <canvas ref={canvas} className="crop" />;
}
