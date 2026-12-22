"use client";
import { FolderInput, FolderOutput } from "lucide-react";
import { type CSSProperties, useEffect, useState } from "react";
import { percent, shareOf } from "../engine/compare";
import { byName, type Side } from "../engine/match";
import { plural, t } from "@/i18n";
import { Choice } from "@/ui/Choice";
import { Figure } from "@/ui/Figure";
import { setTitle } from "./exports";
import { fileOf } from "./pictures";
import type { Outcome, Outcomes } from "./useSet";
import { Tolerance } from "./Verdict";
import { isWhole, type Loose, type Pair, type Work } from "./work";

/** Which pictures the overview shows, and which of them comes first. */
export type Order = { filter: "all" | "changed" | "same"; by: "change" | "name" };
type Props = {
  work: Work;
  outcomes: Outcomes;
  language: string;
  order: Order;
  onOrder: (change: Partial<Order>) => void;
  onOpen: (id: string, shown: readonly string[]) => void;
  onTolerance: (value: number) => void;
  onPairUp: (first: Loose, second: Loose) => void;
  pick: () => void;
  pickFolder: (side: Side) => void;
};

/** All pairs of a set at a glance, those that changed most first. */
export function Overview(props: Props) {
  const { work, outcomes, language, onOrder, onOpen, onTolerance, onPairUp } = props;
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
  /** Pictures that could not be compared come first: somebody has to look at them. */
  const weight = (pair: Pair) => (of.get(pair.id)?.state === "broken" ? 101 : resultOf(pair) ? share(pair) : -1);
  const changed = pairs.filter((pair) => resultOf(pair)?.changed);
  const same = pairs.filter((pair) => resultOf(pair)?.changed === 0);
  const ms = pairs.reduce((sum, pair) => sum + (resultOf(pair)?.ms ?? 0), 0);
  const most = Math.max(0.0001, ...pairs.map(share));
  const shown = [...(filter === "changed" ? changed : filter === "same" ? same : pairs)].sort((one, two) => (by === "change" ? weight(two) - weight(one) : 0) || byName(one.name, two.name));
  const number = (value: number) => value.toLocaleString(language);

  if (!pairs.length) return <OneSide {...props} />;
  return (
    <div className="overview">
      <div className="overview-head">
        <Figure text={String(changed.length)} />
        <div className="overview-text" data-user-content="">
          <p role="status">
            <strong>{setTitle(changed.length, pairs.length)}</strong> <span>{done < all ? t("{done} of {all} compared", { done: number(done), all: number(all) }) : t("Compared in {ms} milliseconds.", { ms: number(Math.max(1, Math.round(ms))) })}</span>
          </p>
          <div className="map" aria-hidden="true">
            {pairs.map((pair) => (
              <i key={pair.id} data-state={stateOf(of.get(pair.id))} />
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
            { value: "same", label: t("Identical {count}", { count: number(same.length) }) },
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
      </div>
      {shown.length ? (
        <ol className="tiles" data-user-content="">
          {shown.map((pair) => (
            <Tile key={pair.id} pair={pair} outcome={of.get(pair.id)} part={share(pair) / most} language={language} onOpen={() => onOpen(pair.id, shown.map(({ id }) => id))} />
          ))}
        </ol>
      ) : (
        <p className="tiles-none">{filter === "changed" ? "Nothing changed in any of the pictures." : "No picture stayed exactly the same."}</p>
      )}
      {work.loose.length ? <LooseEnds loose={work.loose} onPairUp={onPairUp} /> : null}
    </div>
  );
}

const stateOf = (outcome: Outcome | undefined): string => (outcome?.state === "done" ? (outcome.result.changed ? "changed" : "same") : (outcome?.state ?? "waiting"));

function Tile({ pair, outcome, part, language, onOpen }: { pair: Pair; outcome: Outcome | undefined; part: number; language: string; onOpen: () => void }) {
  const result = outcome?.state === "done" ? outcome.result : null;
  const share = result ? (result.changed ? percent(result.changed, result.compared, language) : t("Identical")) : outcome ? t("Not compared") : t("Comparing…");
  return (
    <li data-state={stateOf(outcome)}>
      <button type="button" className="tile" onClick={onOpen}>
        <span className="tile-picture">{outcome?.state === "done" && outcome.thumb ? <img src={outcome.thumb} alt="" width={480} height={345} /> : outcome?.state === "broken" ? <span>{outcome.text}</span> : null}</span>
        <span className="tile-bar" aria-hidden="true" style={{ "--part": part } as CSSProperties} />
        <span className="tile-name">{pair.name}</span>
        <span className="tile-share">{share}</span>
      </button>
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
        {one ? t("Now choose the partner of {name}.", { name: one.name }) : t("Nothing with the same name was found for these. Choose two to compare them.")}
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
              <span>{picture.path}</span>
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
            <span>{path}</span>
          </li>
        ))}
      </ul>
      {loose.length > 12 ? <p data-user-content="">{plural(loose.length - 12, "and {count} more", "and {count} more")}</p> : null}
    </div>
  );
  const invite = (
    <div className="invite">
      <h2>{missing === "b" ? "Now the later ones" : "Now the earlier ones"}</h2>
      <p>Drop the other folder here. Pictures with the same name are compared.</p>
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
