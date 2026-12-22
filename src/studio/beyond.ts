// A browser hands out the first picture of a file, in 8 bits for each colour.
// A file may hold more than that: the other pictures of an animation, or finer
// colours. Two files that differ only there must not be called identical.

export type Beyond = "frames" | "depth";

const textAt = (bytes: Uint8Array, at: number, long = 4): string => String.fromCharCode(...bytes.subarray(at, at + long));
const longAt = (bytes: Uint8Array, at: number): number => new DataView(bytes.buffer, bytes.byteOffset).getUint32(at);

/** A GIF does not say how many pictures it has. They are counted block by block, up to the second one. */
function gifMoves(bytes: Uint8Array): boolean {
  const table = (flags = 0) => (flags & 0x80 ? 3 << ((flags & 7) + 1) : 0);
  let at = 13 + table(bytes[10]);
  let pictures = 0;
  while (pictures < 2 && (bytes[at] === 0x21 || bytes[at] === 0x2c)) {
    if (bytes[at] === 0x2c) {
      pictures += 1;
      at += 11 + table(bytes[at + 9]);
    } else at += 2;
    while (bytes[at]) at += bytes[at] + 1;
    at += 1;
  }
  return pictures > 1;
}

function pngMoves(bytes: Uint8Array): boolean {
  for (let at = 8; at + 12 <= bytes.length; at += 12 + longAt(bytes, at)) {
    const kind = textAt(bytes, at + 4);
    if (kind === "IDAT") return false;
    if (kind === "acTL") return longAt(bytes, at + 8) > 1;
  }
  return false;
}

/** What the start of a file says about it. Of a GIF it takes all of it. */
export function beyondOf(bytes: Uint8Array): Beyond[] {
  const found = (frames: boolean, depth = false): Beyond[] => [...(frames ? ["frames" as const] : []), ...(depth ? ["depth" as const] : [])];
  if (bytes.length < 26) return [];
  if (textAt(bytes, 0, 3) === "GIF") return found(gifMoves(bytes));
  if (textAt(bytes, 1, 3) === "PNG") return found(pngMoves(bytes), bytes[24] > 8);
  if (textAt(bytes, 8) === "WEBP") return found(textAt(bytes, 12) === "VP8X" && (bytes[20] & 2) > 0);
  if (textAt(bytes, 4) === "ftyp") {
    const all = new TextDecoder("latin1").decode(bytes);
    const codec = all.indexOf("av1C");
    return found(all.slice(8, longAt(bytes, 0)).includes("avis"), codec > 0 && (bytes[codec + 6] & 0x40) > 0);
  }
  return [];
}

/** The start of a file is enough for all but one format. */
export async function beyondIn(file: Blob): Promise<Beyond[]> {
  const start = new Uint8Array(await file.slice(0, 65_536).arrayBuffer());
  return beyondOf(textAt(start, 0, 3) === "GIF" && file.size > start.length ? new Uint8Array(await file.arrayBuffer()) : start);
}

/** Whether two files are the same to the last byte. Then nothing in them can differ. */
export async function sameBytes(a: Blob, b: Blob): Promise<boolean> {
  if (a === b) return true;
  if (a.size !== b.size) return false;
  const [one, two] = await Promise.all([a, b].map(async (file) => new Uint8Array(await file.arrayBuffer())));
  return one.every((byte, at) => byte === two[at]);
}
