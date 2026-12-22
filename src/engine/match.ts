// Finds the partner of every picture by its name: from two folders, or from one
// heap in which "home.before.png" goes with "home.after.png".

export type Side = "a" | "b";
export type Named = {
  id: string;
  /** The name with its folders: "before/settings/home.png". */
  path: string;
  /** Known from the start when a whole folder was chosen for one side. */
  side?: Side;
  /** When the file was written, if anybody knows. */
  at?: number;
};
type Matched = {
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
export const endingOf = (path: string): string => (/\.([a-z0-9]{2,5})$/i.exec(path)?.[1] ?? "").toLowerCase().replace("jpeg", "jpg");
const names = new Intl.Collator("en", { numeric: true, sensitivity: "base" });
export const byName = (a: string, b: string): number => names.compare(a, b);

type Read = { side: Side | null; name: string };
type Reader = (file: Named) => Read;

/** What two names have in common when they mean the same picture. */
export const keyOf = (name: string): string => wordsOf(name.replace(/\//g, " / ")).join(" ").toLowerCase();

/** The same text without the word at its start or end. */
function without(text: string, word: string): string {
  const quoted = word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const gap = "[\\s._\\-()[\\]@+,~=]";
  return text.replace(new RegExp(`^${gap}*${quoted}(?:${gap}+|$)|(?:^|${gap}+)${quoted}${gap}*$`, "i"), "");
}

const sideOf = (word: string | undefined): Side | null => (word === undefined ? null : earlier.has(word.toLowerCase()) ? "a" : later.has(word.toLowerCase()) ? "b" : null);
/** The word at the end or the start of a name that says which side it is on. */
const markOf = (words: readonly string[]): string | undefined => [words.at(-1), words[0]].find((word) => sideOf(word));
const splitUp = (path: string): { folders: string[]; stem: string } => {
  const folders = foldersOf(path);
  return { stem: stemOf(folders.pop() ?? ""), folders };
};
const nameOf = (...parts: readonly string[]): string => parts.filter(Boolean).join("/");

/** Looks for a word like "before" or "actual" in the folders, from the innermost or from the outermost one. */
function readFolder({ path }: Named, innermost: boolean): Read | null {
  const { folders, stem } = splitUp(path);
  const marked = (folder: string) => markOf(wordsOf(folder)) !== undefined;
  const index = innermost ? folders.findLastIndex(marked) : folders.findIndex(marked);
  const word = markOf(wordsOf(folders[index] ?? ""));
  return word === undefined ? null : { side: sideOf(word), name: nameOf(...folders.slice(0, index), without(folders[index], word), ...folders.slice(index + 1), stem) };
}

/** Looks for it in the name of the file. "before.png" on its own is named by its folder. */
function readFile({ path }: Named): Read | null {
  const { folders, stem } = splitUp(path);
  const words = wordsOf(stem);
  const word = markOf(words);
  return word === undefined ? null : { side: sideOf(word), name: words.length === 1 ? nameOf(...folders) : nameOf(...folders, without(stem, word)) };
}

const plain = ({ path }: Named): Read => {
  const { folders, stem } = splitUp(path);
  return { side: null, name: nameOf(...folders, stem) };
};
const foldersFirst: Reader = (file) => readFolder(file, true) ?? readFile(file) ?? plain(file);
const outermostFirst: Reader = (file) => readFolder(file, false) ?? readFile(file) ?? plain(file);
const fileFirst: Reader = (file) => readFile(file) ?? readFolder(file, true) ?? plain(file);
/** "before/home_before.png" says it twice. */
const saidTwice: Reader = (file) => {
  const { side, name } = foldersFirst(file);
  const { folders, stem } = splitUp(name);
  const word = wordsOf(stem).at(-1);
  return { side, name: side && word !== undefined && sideOf(word) === side ? nameOf(...folders, without(stem, word) || stem) : name };
};

/** What all of these folders have in common from the top on. */
function shared(paths: readonly (readonly string[])[]): number {
  const [first = [], ...rest] = paths;
  const end = first.findIndex((folder, level) => rest.some((folders) => folders[level] !== folder));
  return end < 0 ? first.length : end;
}

/** The pictures of one side may lie deeper than the others, in the folder of one single test run. */
function readApart(files: readonly Named[]): Reader {
  const depth = (side: Side) => shared(files.filter((file) => readFolder(file, true)?.side === side).map(({ path }) => splitUp(path).folders));
  const skip = { a: depth("a"), b: depth("b") };
  return (file) => {
    const side = readFolder(file, true)?.side ?? null;
    const { folders, stem } = splitUp(file.path);
    return { side, name: nameOf(...folders.slice(side ? skip[side] : 0), stem) };
  };
}

/**
 * Which of two unknown names is the earlier one. Numbers count up, and
 * otherwise the older files say it. Only when nobody knows the time of the
 * files it is the alphabet.
 */
function earlierOf(one: { name: string; files: readonly Named[] }, two: { name: string; files: readonly Named[] }): string {
  const shape = (name: string) => name.replace(/\d+/g, "#");
  if (shape(one.name) !== shape(two.name)) {
    const [first, second] = [one, two].map(({ files }) => (files.every(({ at }) => at) ? files.reduce((sum, { at = 0 }) => sum + at / files.length, 0) : 0));
    if (first && second && first !== second) return first < second ? one.name : two.name;
  }
  return byName(one.name, two.name) <= 0 ? one.name : two.name;
}

/** Two folders side by side: one holds the earlier pictures, the other the later ones. */
function readRoots(files: readonly Named[]): Reader | null {
  const paths = files.map(({ path }) => splitUp(path).folders);
  const level = shared(paths);
  const roots = [...new Set(paths.map((folders) => folders[level] ?? ""))];
  if (roots.length !== 2 || roots.includes("")) return null;
  const known = roots.map((root) => wordsOf(root).map(sideOf).find(Boolean) ?? null);
  const inRoot = (root: string) => files.filter((_, index) => paths[index][level] === root);
  const first = known[0] === known[1] ? earlierOf({ name: roots[0], files: inRoot(roots[0]) }, { name: roots[1], files: inRoot(roots[1]) }) : roots[known[0] === "a" || known[1] === "b" ? 0 : 1];
  return ({ path }) => {
    const { folders, stem } = splitUp(path);
    return { side: folders[level] === first ? "a" : "b", name: nameOf(...folders.slice(0, level), ...folders.slice(level + 1), stem) };
  };
}

/**
 * Two endings, whatever they are, when every single name comes with both of
 * them: "home-1.4" and "home-1.5", or "home" and "home (1)". Beginnings are no
 * such sign: "home-v1" and "cart-v1" are two pages, not two versions of one.
 * Of "en-home", "en-cart", "de-home" and "de-cart" nobody can tell what the
 * versions are, so four names need numbers at their ends.
 */
function readHalves(files: readonly Named[]): Reader | null {
  const cut = ({ path }: Named): [rest: string, mark: string] => {
    const { name } = plain({ id: "", path });
    const at = name.search(/[\s_\-@][^\s_\-@/]+$/);
    return at < 1 || name[at - 1] === "/" ? [name, ""] : [name.slice(0, at), name.slice(at + 1)];
  };
  const half = files.length / 2;
  const marks = new Map<string, Named[]>();
  for (const file of files) marks.set(cut(file)[1], [...(marks.get(cut(file)[1]) ?? []), file]);
  // The second one may be missing: then the other half of the names has no ending at all.
  const [one, other = ""] = [...marks].filter(([mark, own]) => mark && own.length === half).map(([mark]) => mark);
  if (one === undefined || (half === 2 && other && !(/\d/.test(one) && /\d/.test(other)))) return null;
  const own = marks.get(one) ?? [];
  const others = files.filter((file) => !own.includes(file));
  const read = (file: Named, mark: string): string => (mark ? cut(file)[0] : plain(file).name).toLowerCase();
  const rests = new Set(own.map((file) => read(file, one)));
  if (rests.size !== half || new Set(others.map((file) => read(file, other))).size !== half || !others.every((file) => rests.has(read(file, other)))) return null;
  const first = earlierOf({ name: other, files: others }, { name: one, files: own });
  return (file) => {
    const [rest, mark] = cut(file);
    return mark === one ? { side: first === one ? "a" : "b", name: rest } : { side: first === one ? "b" : "a", name: other ? rest : plain(file).name };
  };
}

/** With whole folders chosen for each side, only the top folder is taken off the name. */
const readGiven: Reader = ({ path, side }) => {
  const parts = foldersOf(path);
  const inner = parts.length > 1 ? parts.slice(1) : parts;
  const stem = stemOf(inner.at(-1) ?? "");
  const word = wordsOf(stem).at(-1);
  return { side: side ?? null, name: nameOf(...inner.slice(0, -1), sideOf(word) === side && word !== undefined ? without(stem, word) || stem : stem) };
};

type Filed = { file: Named; name: string };

/** Takes the pictures of one name apart into pairs: first those with the same name to the letter and the same ending. */
function pairOff(group: { a: Filed[]; b: Filed[] }): [Filed, Filed][] {
  const near = (one: Filed, two: Filed) => (one.name === two.name ? 2 : 0) + (endingOf(one.file.path) === endingOf(two.file.path) ? 1 : 0);
  const found: [Filed, Filed][] = [];
  for (const wanted of [3, 2, 1, 0]) {
    for (const one of [...group.a]) {
      const at = group.b.findIndex((two) => near(one, two) === wanted);
      if (at < 0) continue;
      found.push([one, ...(group.b.splice(at, 1) as [Filed])]);
      group.a.splice(group.a.indexOf(one), 1);
    }
  }
  return found;
}

function join(files: readonly Named[], read: Reader): Omit<Matched, "skipped"> {
  const groups = new Map<string, { a: Filed[]; b: Filed[]; none: Filed[] }>();
  for (const file of files) {
    const { side, name } = read(file);
    const key = keyOf(name);
    const group = groups.get(key) ?? { a: [], b: [], none: [] };
    group[side ?? "none"].push({ file, name });
    groups.set(key, group);
  }
  const pairs: Matched["pairs"] = [];
  const loose: Matched["loose"] = [];
  for (const group of groups.values()) {
    // "home.png" is the other half of "home-old.png", and also of "home-new.png".
    const lacking = group.a.length ? (group.b.length ? null : ("b" as const)) : group.b.length ? ("a" as const) : null;
    if (lacking) {
      const [one] = lacking === "a" ? group.b : group.a;
      const at = group.none.findIndex(({ file }) => endingOf(file.path) === endingOf(one.file.path));
      group[lacking].push(...group.none.splice(Math.max(0, at), 1));
    }
    const all = [...group.a, ...group.b];
    // Two pictures of one side that share a name are told apart by their endings: "logo.png" and "logo.webp".
    const twice = [group.a, group.b].some((side) => new Set(side.map(({ name }) => name)).size < side.length) && new Set(all.map(({ file }) => endingOf(file.path))).size > 1;
    const called = ({ file, name }: Filed) => (twice ? `${name}.${endingOf(file.path)}` : name);
    for (const [one, two] of pairOff(group)) pairs.push({ name: called(one), a: one.file.id, b: two.file.id });
    for (const side of ["a", "b", "none"] as const) loose.push(...group[side].map((one) => ({ id: one.file.id, side: side === "none" ? null : side, name: called(one) })));
  }
  pairs.sort((one, two) => byName(one.name, two.name));
  return { pairs, loose };
}

export function match(all: readonly Named[]): Matched {
  const isResult = ({ path }: Named) => {
    const { folders, stem } = splitUp(path);
    return [wordsOf(stem).at(-1) ?? "", ...folders].some((word) => results.has(word.toLowerCase()));
  };
  const real = all.filter((file) => !isResult(file));
  // A heap of pictures that all call themselves "diff" is taken at its word.
  const files = real.length > 1 ? real : all;
  const skipped = files === all ? [] : all.filter(isResult).map(({ id }) => id);
  const given = files.some(({ side }) => side);
  let best = join(files, given ? readGiven : foldersFirst);
  /** Words that are known for a side decide. Two names that merely differ must explain a good deal more to be believed. */
  const consider = (way: Reader | null, needed: number) => {
    const found = way && join(files, way);
    if (found && found.pairs.length > best.pairs.length * needed) best = found;
  };
  if (!given) {
    for (const way of [saidTwice, outermostFirst, fileFirst, readApart(files)]) consider(way, 1);
    for (const way of [readRoots(files), readHalves(files)]) consider(way, 2);
  }
  return { ...best, skipped };
}
