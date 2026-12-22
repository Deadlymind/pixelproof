"use client";
import { ArrowLeftRight, EllipsisVertical, FolderInput, FolderOutput, Trash2, Unlink2 } from "lucide-react";
import { type CSSProperties, useEffect, useRef, useState } from "react";
import { shareOf } from "../engine/compare";
import { byName, type Side } from "../engine/match";
import { plural, t } from "@/i18n";
import { Choice } from "@/ui/Choice";
import { Figure } from "@/ui/Figure";
import { Menu } from "@/ui/Menu";
import { labelsOf, nameIn } from "./names";
import { fileOf } from "./pictures";
import { setTitle } from "./report";
import { shortText, timeText } from "./says";
import { type State, stateOf } from "./truth";
import type { Outcome, Outcomes } from "./useSet";
import { Tolerance } from "./Verdict";
import { isWhole, type Loose, type Pair, type Work } from "./work";

/** Which pictures the overview shows, and which of them comes first. */
export type Order = { filter: "all" | State; by: "change" | "name" };
type Props = {
  work: Work;
  outcomes: Outcomes;
  language: string;
  order: Order;
  onOrder: (change: Partial<Order>) => void;
  onOpen: (id: string, shown: readonly string[]) => void;
  onTolerance: (value: number) => void;
  onPairUp: (first: Loose, second: Loose) => void;
  onSwap: (pair: Pair) => void;
  onSwapAll: () => void;
  /** Takes a pair apart: its pictures go to those without a partner. */
  onSeparate: (pair: Pair) => void;
  onRemove: (pair: Pair) => void;
  pick: () => void;
  pickFolder: (side: Side) => void;
};

/** All pairs of a set at a glance, those that changed most first. */
export function Overview(props: Props) {
  const { work, outcomes, language, onOrder, onOpen, onTolerance, onPairUp, onSwapAll } = props;
  const { filter, by } = props.order;
  const { of, done, all } = outcomes;
  const pairs = work.pairs.filter(isWhole);
  const resultOf = (pair: Pair) => {
    const outcome = of.get(pair.id);
    return outcome?.state === "done" ? outcome.result : null;
  };
  const share = (pair: Pair) => {
    const result = resultOf(pair);
    return result ? shareOf(result) : 0;
  };
  /** Pictures that could not be compared come first: somebody has to look at them. Identical ones come last. */
  const weight = (pair: Pair) => ({ broken: 400, changed: 200 + share(pair), within: 100 + (resultOf(pair)?.peak ?? 0) / 100, same: 1, waiting: 0 })[kindOf(of.get(pair.id))];
  const are = (state: State) => pairs.filter((pair) => kindOf(of.get(pair.id)) === state);
  const changed = are("changed");
  const ms = pairs.reduce((sum, pair) => sum + (resultOf(pair)?.ms ?? 0), 0);
  const most = Math.max(0.0001, ...pairs.map(share));
  // The tiles change places once, when every pair has its result, and never while somebody is busy with one of them.
  const list = useRef<HTMLOListElement>(null);
  const ranks = [...pairs]
    .sort((one, two) => weight(two) - weight(one) || byName(one.name, two.name))
    .map(({ id }) => id)
    .join("\n");
  const [ranked, setRanked] = useState(done === all ? ranks : "");
  useEffect(() => {
    if (done === all && !list.current?.contains(document.activeElement)) setRanked(ranks);
  }, [done, all, ranks]);
  const places = new Map(ranked.split("\n").map((id, at) => [id, at]));
  const placeOf = ({ id }: Pair) => places.get(id) ?? places.size;
  const shown = [...(filter === "all" ? pairs : are(filter))].sort((one, two) => (by === "change" ? placeOf(one) - placeOf(two) : 0) || byName(one.name, two.name));
  const number = (value: number) => value.toLocaleString(language);
  /** Until every pair has a result, nobody knows how many changed. */
  const early = pairs.some(({ id }) => !of.has(id));

  if (!pairs.length) return <OneSide {...props} />;
  return (
    <div className="overview">
      <div className="overview-head">
        <Figure text={String(changed.length)} />
        <div className="overview-text" data-user-content="">
          <p role="status">
            <strong>{early ? plural(changed.length, "{count} changed so far", "{count} changed so far") : setTitle(changed.length, pairs.length)}</strong> <span>{done < all ? t("{done} of {all} compared", { done: number(done), all: number(all) }) : timeText(ms)}</span>
          </p>
          <div className="map" aria-hidden="true">
            {pairs.map((pair) => (
              <i key={pair.id} data-state={kindOf(of.get(pair.id))} />
            ))}
          </div>
        </div>
        <Tolerance value={work.settings.tolerance} onChange={onTolerance} />
      </div>
      <div className="overview-tools">
        <Choice
          hidden
          legend={t("Show")}
          name="filter"
          value={filter}
          options={[
            { value: "all", label: t("All {count}", { count: number(pairs.length) }) },
            { value: "changed", label: t("Changed {count}", { count: number(changed.length) }) },
            { value: "within", label: t("Within tolerance {count}", { count: number(are("within").length) }) },
            { value: "same", label: t("Identical {count}", { count: number(are("same").length) }) },
          ]}
          onChange={(value) => onOrder({ filter: value })}
        />
        <label className="pick">
          <span className="unseen">Order of the pictures</span>
          <select value={by} onChange={(event) => onOrder({ by: event.target.value === "name" ? "name" : "change" })}>
            <option value="change">Most changed first</option>
            <option value="name">By name</option>
          </select>
        </label>
        <button type="button" className="button small" title="Swap before and after in all pairs" onClick={onSwapAll}>
          <ArrowLeftRight size={17} aria-hidden="true" />
          Swap all
        </button>
      </div>
      {shown.length ? (
        <ol
          ref={list}
          className="tiles"
          data-user-content=""
          onBlur={(event) => {
            if (done === all && !event.currentTarget.contains(event.relatedTarget)) setRanked(ranks);
          }}
        >
          {shown.map((pair) => (
            <Tile
              key={pair.id}
              pair={pair}
              outcome={of.get(pair.id)}
              part={share(pair) / most}
              onOpen={() => onOpen(pair.id, shown.map(({ id }) => id))}
              onSwap={() => props.onSwap(pair)}
              onSeparate={() => props.onSeparate(pair)}
              onRemove={() => props.onRemove(pair)}
            />
          ))}
        </ol>
      ) : (
        <p className="tiles-none">{filter === "changed" ? "No pair has a change beyond the tolerance." : filter === "within" ? "No pair differs within the tolerance only." : "No pair is the same in every pixel."}</p>
      )}
      {work.loose.length ? <LooseEnds loose={work.loose} onPairUp={onPairUp} /> : null}
    </div>
  );
}

const kindOf = (outcome: Outcome | undefined): State | "broken" | "waiting" => (outcome?.state === "done" ? stateOf(outcome) : (outcome?.state ?? "waiting"));

type TileProps = { pair: Pair; outcome: Outcome | undefined; part: number; onOpen: () => void; onSwap: () => void; onSeparate: () => void; onRemove: () => void };

/** One pair: what changed, which two files these are, and what can be done with them. */
function Tile({ pair, outcome, part, onOpen, onSwap, onSeparate, onRemove }: TileProps) {
  const share = outcome?.state === "done" ? shortText(outcome) : outcome ? t("Not compared") : t("Comparing…");
  const names = labelsOf(pair);
  return (
    <li data-state={kindOf(outcome)}>
      <button type="button" className="tile" onClick={onOpen}>
        <span className="tile-picture">{outcome?.state === "done" && outcome.thumb ? <img src={outcome.thumb} alt="" width={480} height={345} /> : outcome?.state === "broken" ? <span>{outcome.text}</span> : null}</span>
        <span className="tile-bar" aria-hidden="true" style={{ "--part": part } as CSSProperties} />
        <span className="tile-name">
          <bdi>{pair.name}</bdi>
        </span>
        <span className="tile-share">{share}</span>
      </button>
      <div className="tile-foot">
        <span className="tile-files">
          <span data-side="a">
            <span className="unseen">{t("Before")}</span> <bdi>{names.a}</bdi>
          </span>
          <span data-side="b">
            <span className="unseen">{t("After")}</span> <bdi>{names.b}</bdi>
          </span>
        </span>
        <Menu
          lazy
          label={t("More for {name}", { name: pair.name })}
          className="icon-button"
          button={<EllipsisVertical size={19} aria-hidden="true" />}
          items={[
            { id: "swap", title: t("Swap before and after"), icon: <ArrowLeftRight size={20} aria-hidden="true" />, run: onSwap },
            { id: "separate", title: t("Separate the two"), more: t("They go to those without a partner."), icon: <Unlink2 size={20} aria-hidden="true" />, run: onSeparate },
            { id: "remove", title: t("Remove this pair"), icon: <Trash2 size={20} aria-hidden="true" />, run: onRemove },
          ]}
        />
      </div>
    </li>
  );
}

/** Pictures that found no partner by name. Two clicks make a pair of them. */
function LooseEnds({ loose, onPairUp }: { loose: readonly Loose[]; onPairUp: Props["onPairUp"] }) {
  const [first, setFirst] = useState<string | null>(null);
  const one = loose.find(({ id }) => id === first);
  return (
    <section className="loose">
      <h2>Without a partner</h2>
      <p data-user-content="" role="status">
        {one ? t("Now choose the partner of {name}.", { name: nameIn(one.name) }) : t("Nothing with the same name was found for these. Choose two to compare them.")}
      </p>
      <ul data-user-content="">
        {loose.map((picture) => (
          <li key={picture.id} data-side={picture.side ?? undefined}>
            <button
              type="button"
              aria-pressed={picture.id === first}
              onClick={() => {
                if (!one) setFirst(picture.id);
                else {
                  setFirst(null);
                  if (one.id !== picture.id) onPairUp(one, picture);
                }
              }}
            >
              <Preview id={picture.id} />
              <bdi>{picture.path}</bdi>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Before the second folder is there: what came so far on its colour, and on the other one what is missing. */
function OneSide({ work, onPairUp, pick, pickFolder }: Props) {
  const { loose } = work;
  const count = { a: loose.filter(({ side }) => side === "a").length, b: loose.filter(({ side }) => side === "b").length };
  const only = count.a === loose.length ? "a" : count.b === loose.length ? "b" : null;
  if (!only) {
    return (
      <div className="overview">
        <div className="overview-lost">
          <h2>These names do not match</h2>
          <p>Give both pictures of a pair the same name in two folders, or endings such as “before” and “after”. Or choose two below.</p>
          <button type="button" className="button" onClick={pick}>
            Open other pictures
          </button>
        </div>
        <LooseEnds loose={loose} onPairUp={onPairUp} />
      </div>
    );
  }
  const missing: Side = only === "a" ? "b" : "a";
  const here = (
    <div className="side-here">
      <h2 data-user-content="">{only === "a" ? plural(loose.length, "{count} earlier picture", "{count} earlier pictures") : plural(loose.length, "{count} later picture", "{count} later pictures")}</h2>
      <ul data-user-content="">
        {loose.slice(0, 12).map(({ id, path }) => (
          <li key={id}>
            <Preview id={id} />
            <bdi>{path}</bdi>
          </li>
        ))}
      </ul>
      {loose.length > 12 ? <p data-user-content="">{plural(loose.length - 12, "and {count} more", "and {count} more")}</p> : null}
    </div>
  );
  const invite = (
    <div className="invite">
      <h2>{missing === "b" ? "Now the later ones" : "Now the earlier ones"}</h2>
      <p>
        <span className="by-mouse">Drop the other folder here.</span> Pictures with the same name are compared.
      </p>
      <button type="button" className="button" onClick={() => pickFolder(missing)}>
        {missing === "b" ? <FolderOutput size={19} aria-hidden="true" /> : <FolderInput size={19} aria-hidden="true" />}
        Choose the folder
      </button>
    </div>
  );
  return (
    <div className="one-side">
      <div data-side="a">{only === "a" ? here : invite}</div>
      <div data-side="b">{only === "b" ? here : invite}</div>
    </div>
  );
}

function Preview({ id }: { id: string }) {
  const [address, setAddress] = useState<string | null>(null);
  useEffect(() => {
    const file = fileOf(id);
    if (!file) return;
    const made = URL.createObjectURL(file);
    setAddress(made);
    return () => URL.revokeObjectURL(made);
  }, [id]);
  return <span className="loose-picture">{address ? <img src={address} alt="" loading="lazy" /> : null}</span>;
}
