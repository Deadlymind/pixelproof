export function compare(
  a: Uint8ClampedArray,
  b: Uint8ClampedArray,
  w: number,
  threshold: number,
  mask = false,
) {
  if (
    !a.length ||
    a.length !== b.length ||
    !Number.isInteger(w) ||
    w <= 0 ||
    a.length % (w * 4)
  )
    throw Error("Use matching image buffers.");
  if (!Number.isInteger(threshold) || threshold < 0 || threshold > 255)
    throw Error("Use a tolerance from 0 to 255.");
  const pixels = new Uint8ClampedArray(a.length);
  let count = 0,
    sum = 0,
    peak = 0,
    peakIndex = 0,
    left = w,
    right = -1,
    top = Infinity,
    bottom = -1;
  for (let i = 0; i < a.length; i += 4) {
    const d = Math.max(
      Math.abs(a[i] - b[i]),
      Math.abs(a[i + 1] - b[i + 1]),
      Math.abs(a[i + 2] - b[i + 2]),
    );
    sum += d;
    if (d > peak) {
      peak = d;
      peakIndex = i / 4;
    }
    if (d > threshold) {
      const x = (i / 4) % w,
        y = Math.floor(i / 4 / w);
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
      pixels[i] = 255;
      pixels[i + 1] = mask ? 255 : 30;
      pixels[i + 2] = mask ? 255 : 103;
      count++;
    } else if (!mask) {
      const g = Math.round(
        (a[i] * 0.3 + a[i + 1] * 0.59 + a[i + 2] * 0.11) * 0.45 + 131,
      );
      pixels[i] = g;
      pixels[i + 1] = g;
      pixels[i + 2] = g + 7;
    }
    pixels[i + 3] = 255;
  }
  return {
    pixels,
    count,
    peak,
    peakAt: { x: peakIndex % w, y: Math.floor(peakIndex / w) },
    mean: sum / (a.length / 4),
    box: count ? [left, top, right - left + 1, bottom - top + 1] : null,
  };
}

export function percent(changed: number, total: number, lang = "en") {
  const value = (100 * changed) / Math.max(1, total);
  const format = (n: number) =>
    lang === "en"
      ? n.toFixed(2) + "%"
      : (n / 100).toLocaleString(lang, {
          style: "percent",
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        });
  if (changed && value < 0.01) return "<" + format(0.01);
  if (changed < total && value > 99.99) return ">" + format(99.99);
  return format(value);
}

export function offset(frame: number, image: number, center: boolean) {
  return center ? Math.floor((frame - image) / 2) : 0;
}
