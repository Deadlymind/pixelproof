import type { Side } from "../engine/match";
import type { Pair, Picture } from "./work";

const partsOf = ({ name, path }: Picture): string[] => (path ?? name).split(/[\\/]+/).filter(Boolean);

/**
 * What to call the two pictures of a pair. The name of the file will do, unless
 * both files have the same one: then they are told apart by their folders,
 * "monday/cart.png" and "friday/cart.png".
 */
export function labelsOf({ a, b }: Pick<Pair, "a" | "b">): Record<Side, string> {
  const plain = { a: a?.name ?? "", b: b?.name ?? "" };
  if (!a || !b || a.name !== b.name) return plain;
  const [one, two] = [partsOf(a), partsOf(b)];
  const first = one.findIndex((part, level) => part !== two[level]);
  return first < 0 ? plain : { a: one.slice(first).join("/"), b: two.slice(first).join("/") };
}
