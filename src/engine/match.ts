// Finds the partner of every picture by its name: from two folders, or from one
// heap in which "home.before.png" goes with "home.after.png".

export type Side = "a" | "b";
export type Named = {
  id: string;
  /** The name with its folders: "before/settings/home.png". */
  path: string;
  /** Known from the start when a whole folder was chosen for one side. */
  side?: Side;
};
export type Matched = {
  /** Sorted by name. */
  pairs: { name: string; a: string; b: string }[];
  /** Pictures without a partner, with the side they seem to be on and the name they would share. */
  loose: { id: string; side: Side | null; name: string }[];
  /** Pictures of differences that a test tool left next to the real ones. */
  skipped: string[];
};

const earlier = new Set("before old older a v1 baseline base expected reference ref original orig previous prev golden approved control main master stable live prod production".split(" "));
const later = new Set("after new newer b v2 current actual test candidate latest next received changed head update updated staging preview dev local".split(" "));
const results = new Set("diff diffs difference delta comparison".split(" "));

const separator = /[\s._\-()[\]@+,~=]+/;
const wordsOf = (text: string): string[] => text.split(separator).filter(Boolean);
const foldersOf = (path: string): string[] => path.split(/[\\/]+/).filter(Boolean);
const stemOf = (file: string): string => file.replace(/\.[a-z0-9]{2,5}$/i, "") || file;
export const byName = (a: string, b: string): number => a.localeCompare(b, "en", { numeric: true, sensitivity: "base" });

type Read = { side: Side | null; name: string };

/** What two names have in common when they mean the same picture. */
export const keyOf = (name: string): string => wordsOf(name.replace(/\//g, " / ")).join(" ").toLowerCase();

/** The same text without the word at its start or end. */
function without(text: string, word: string): string {
  const quoted = word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const gap = "[\\s._\\-()[\\]@+,~=]";
  return text.replace(new RegExp(`^${gap}*${quoted}(?:${gap}+|$)|(?:^|${gap}+)${quoted}${gap}*$`, "i"), "");
}

const sideOf = (word: string | undefined): Side | null => (word === undefined ? null : earlier.has(word.toLowerCase()) ? "a" : later.has(word.toLowerCase()) ? "b" : null);

/**
 * Looks for words like "before" or "actual" at the start or end of the file
 * name, then in its folders. A file that is only called "a.png" may mean the
 * side or the picture: either its folders are asked first, or its own name.
 */
const readWords = (foldersFirst: boolean) => ({ path }: Named): Read => {
  const parts = foldersOf(path);
  const stem = stemOf(parts.pop() ?? "");
  const words = wordsOf(stem);
  const alone = words.length === 1 && sideOf(words[0]);
  // "before.png" on its own is named by its folder.
  const own: Read | null = alone ? { side: alone, name: parts.join("/") } : null;
  if (own && !foldersFirst) return own;
  for (const word of words.length > 1 ? [words.at(-1), words[0]] : []) {
    const side = sideOf(word);
    if (side && word !== undefined) return { side, name: [...parts, without(stem, word)].filter(Boolean).join("/") };
  }
  for (let index = parts.length - 1; index >= 0; index -= 1) {
    const inside = wordsOf(parts[index]);
    const word = inside.length > 1 ? (sideOf(inside.at(-1)) ? inside.at(-1) : inside[0]) : inside[0];
    const side = sideOf(word);
    if (side && word !== undefined) return { side, name: [...parts.slice(0, index), without(parts[index], word), ...parts.slice(index + 1), stem].filter(Boolean).join("/") };
  }
  return own ?? { side: null, name: [...parts, stem].join("/") };
};

/** Two folders at the top: one holds the earlier pictures, the other the later ones. */
function readRoots(files: readonly Named[]): ((file: Named) => Read) | null {
  const roots = [...new Set(files.map(({ path }) => (foldersOf(path).length > 1 ? foldersOf(path)[0] : "")))];
  if (roots.length !== 2 || roots.includes("")) return null;
  const known = roots.map((root) => wordsOf(root).map(sideOf).find(Boolean));
  const [first] = known[0] === "b" || known[1] === "a" ? [roots[1]] : known[0] === "a" || known[1] === "b" ? [roots[0]] : [...roots].sort(byName);
  return ({ path }) => {
    const [root, ...rest] = foldersOf(path);
    return { side: root === first ? "a" : "b", name: rest.map((part, index) => (index === rest.length - 1 ? stemOf(part) : part)).join("/") };
  };
}

/** Any other pair of words that splits the names in two equal halves, such as "home-1.4" and "home-1.5". */
function readHalves(files: readonly Named[]): ((file: Named) => Read) | null {
  const plain = (path: string) => stemOf(path.replace(/\\/g, "/"));
  for (const end of [true, false]) {
    const ends = new Map<string, Set<string>>();
    const split = (path: string): [rest: string, mark: string] => {
      const name = plain(path);
      const cut = end ? name.search(/[\s_\-@][^\s_\-@/]+$/) : -1;
      if (end) return cut < 1 ? [name, ""] : [name.slice(0, cut), name.slice(cut + 1)];
      const from = name.lastIndexOf("/") + 1;
      const found = /^([^\s_\-@/]+)[\s_\-@]+(.+)$/.exec(name.slice(from));
      return found ? [name.slice(0, from) + found[2], found[1]] : [name, ""];
    };
    for (const { path } of files) {
      const [rest, mark] = split(path);
      if (!mark) {
        ends.clear();
        break;
      }
      const known = ends.get(mark) ?? new Set<string>();
      ends.set(mark, known.add(rest.toLowerCase()));
    }
    if (ends.size !== 2) continue;
    const [first] = [...ends.keys()].sort(byName);
    return ({ path }) => {
      const [name, mark] = split(path);
      return { side: mark === first ? "a" : "b", name };
    };
  }
  return null;
}

/** With whole folders chosen for each side, only the top folder is taken off the name. */
const readGiven = ({ path, side }: Named): Read => {
  const parts = foldersOf(path);
  const inner = parts.length > 1 ? parts.slice(1) : parts;
  const stem = stemOf(inner.at(-1) ?? "");
  const word = wordsOf(stem).at(-1);
  const name = [...inner.slice(0, -1), sideOf(word) === side && word !== undefined ? without(stem, word) || stem : stem].join("/");
  return { side: side ?? null, name };
};

function join(files: readonly Named[], read: (file: Named) => Read): Matched {
  const groups = new Map<string, { name: string; a: string[]; b: string[]; none: string[] }>();
  const skipped: string[] = [];
  for (const file of files) {
    const found = read(file);
    const key = keyOf(found.name);
    const group = groups.get(key) ?? { name: found.name, a: [], b: [], none: [] };
    group[found.side ?? "none"].push(file.id);
    groups.set(key, group);
  }
  const pairs: Matched["pairs"] = [];
  const loose: Matched["loose"] = [];
  for (const group of groups.values()) {
    // "home.png" is the other half of "home-old.png", and also of "home-new.png".
    const empty = group.a.length ? (group.b.length ? null : group.b) : group.b.length ? group.a : null;
    empty?.push(...group.none.splice(0, 1));
    const [a, ...moreA] = group.a;
    const [b, ...moreB] = group.b;
    if (a !== undefined && b !== undefined) pairs.push({ name: group.name, a, b });
    else {
      moreA.unshift(...group.a.slice(0, 1));
      moreB.unshift(...group.b.slice(0, 1));
    }
    const { name } = group;
    loose.push(...moreA.map((id) => ({ id, side: "a" as const, name })), ...moreB.map((id) => ({ id, side: "b" as const, name })), ...group.none.map((id) => ({ id, side: null, name })));
  }
  pairs.sort((one, two) => byName(one.name, two.name));
  return { pairs, loose, skipped };
}

export function match(all: readonly Named[]): Matched {
  const isResult = ({ path }: Named) => {
    const word = wordsOf(stemOf(foldersOf(path).at(-1) ?? "")).at(-1);
    return word !== undefined && results.has(word.toLowerCase());
  };
  const real = all.filter((file) => !isResult(file));
  // A heap of pictures that all call themselves "diff" is taken at its word.
  const files = real.length > 1 ? real : all;
  const skipped = files === all ? [] : all.filter(isResult).map(({ id }) => id);
  const ways = files.some(({ side }) => side) ? [readGiven] : [readWords(true), readWords(false), readRoots(files), readHalves(files)];
  let best: Matched | null = null;
  for (const way of ways) {
    if (!way) continue;
    const found = join(files, way);
    if (!best || found.pairs.length > best.pairs.length) best = found;
  }
  return { ...(best ?? { pairs: [], loose: [] }), skipped };
}
