"use client";

import { useLayoutEffect, useState } from "react";
import { useLocale } from "@/use-locale";
import { t } from "@/i18n";
import { drawSamples } from "../tool/samples";
import { product } from "./product";

function splitPreview(a: HTMLCanvasElement, b: HTMLCanvasElement) {
  const ctx = a.getContext("2d")!;
  const x = Math.round(a.width * 0.51);
  const y = a.height / 2;
  const w = a.width - x;
  ctx.drawImage(b, x, 0, w, a.height, x, 0, w, a.height);
  ctx.fillStyle = "white";
  ctx.fillRect(x - 1, 0, 2, a.height);
  ctx.beginPath();
  ctx.arc(x, y, 19, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#172132";
  ctx.lineWidth = 1.8;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  for (const sign of [-1, 1]) {
    ctx.moveTo(x + sign * 4, y);
    ctx.lineTo(x + sign * 8, y + sign * 4);
    ctx.lineTo(x + sign * 4, y + sign * 8);
    ctx.moveTo(x + sign * 8, y + sign * 4);
    ctx.lineTo(x - sign * 8, y + sign * 4);
  }
  ctx.stroke();
  return a.toDataURL("image/jpeg", 0.93);
}

export function ExamplePreview() {
  const lang = useLocale();
  const [preview, setPreview] = useState({ lang: "en", src: "/example.jpg" });
  useLayoutEffect(() => {
    if (lang === "en") return;
    return drawSamples(lang, (a, b) => {
      setPreview({ lang, src: splitPreview(a, b) });
    });
  }, [lang]);
  return (
    <img
      translate="no"
      src={preview.lang === lang ? preview.src : "/example.jpg"}
      alt={t(product.headline)}
      width="1152"
      height="720"
      fetchPriority="high"
    />
  );
}
