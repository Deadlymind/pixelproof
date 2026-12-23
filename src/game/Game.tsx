"use client";
import { Link2, ScanSearch } from "lucide-react";
import { type KeyboardEvent, type MouseEvent, type PointerEvent, useCallback, useEffect, useRef, useState } from "react";
import { type Area, hit } from "@/engine/areas";
import { compare, usual } from "@/engine/compare";
import { paint } from "@/engine/paint";
import { t } from "@/i18n";
import { copy } from "@/kit";
import { drawScene, height, lettering, width } from "@/scenes";
import { Figure } from "@/ui/Figure";
import { useLocale } from "@/use-locale";
import { factor, Marks, type Miss } from "./Marks";
import { clock, type Code, codeOf, daily, fresh, goal, nameAreas, readCode, roundOf } from "./round";
import "./game.css";

type Side = "a" | "b";
type Point = { x: number; y: number };
type Dealt = { code: Code; areas: readonly Area[]; names: readonly string[] };
type Said = "start" | "found" | "again" | "miss" | "shown";
type Score = { found: number; seconds: number; ms: number };

const options = { ...usual, join: 24 };
const middle: Point = { x: width / 2, y: height / 2 };
const inHash = () => readCode(/^#round-(.+)$/.exec(location.hash)?.[1]);
/** Keeps a round that does not come out with exactly seven areas from being dealt. */
const tries = 12;
/** The second half of a double click does not count: another button may have taken the place of the first. */
const once = (run: () => void) => (event: MouseEvent) => {
  if (event.detail < 2) run();
};

export function Game() {
  const language = useLocale();
  const canvases = { a: useRef<HTMLCanvasElement>(null), b: useRef<HTMLCanvasElement>(null) };
  const aims = { a: useRef<SVGGElement>(null), b: useRef<SVGGElement>(null) };
  const later = useRef<HTMLButtonElement>(null);
  const root = useRef<HTMLElement>(null);
  const pixels = useRef<{ a: ImageData; b: ImageData } | null>(null);
  const time = useRef(0);
  const cross = useRef<Point>(middle);
  const finger = useRef(false);

  const [wanted, setWanted] = useState<Code | null>(null);
  const [dealt, setDealt] = useState<Dealt | null>(null);
  const [phase, setPhase] = useState<"wait" | "ready" | "playing" | "shown">("wait");
  const [found, setFound] = useState<readonly number[]>([]);
  const [miss, setMiss] = useState<Miss | null>(null);
  const [said, setSaid] = useState<Said>("start");
  const [seconds, setSeconds] = useState(0);
  const [scores, setScores] = useState<readonly Score[]>([]);
  const [unit, setUnit] = useState(1);

  // The first round: from the address, or the one of the day.
  useEffect(() => {
    setWanted(inHash() ?? { scene: 0, seed: daily(Date.now()) });
    const change = () => {
      const code = inHash();
      if (!code) return;
      setScores([]);
      setWanted(code);
    };
    window.addEventListener("hashchange", change);
    return () => window.removeEventListener("hashchange", change);
  }, []);

  // Draws the pair, in the language of the page, and lets the engine find its seven areas.
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new language means new words on the screens
  useEffect(() => {
    if (!wanted) return;
    let active = true;
    void lettering().then((family) => {
      const [a, b] = [canvases.a.current, canvases.b.current];
      if (!active || !a || !b) return;
      for (let extra = 0; extra < tries; extra += 1) {
        const code = { ...wanted, seed: wanted.seed + extra };
        const round = roundOf(code);
        drawScene(a, round.screen, [], family, factor);
        drawScene(b, round.screen, round.changes.map(({ id }) => id), family, factor);
        const read = (canvas: HTMLCanvasElement) => canvas.getContext("2d")?.getImageData(0, 0, canvas.width, canvas.height);
        const [one, two] = [read(a), read(b)];
        if (!one || !two) return;
        const { result } = compare(one.data, two.data, one.width, one.height, options);
        if (result.areas.length !== goal && extra < tries - 1) continue;
        pixels.current = { a: one, b: two };
        time.current = 0;
        cross.current = middle;
        setDealt({ code, areas: result.areas, names: nameAreas(result.areas, round.changes, factor).map((change) => change?.says ?? "") });
        setFound([]);
        setMiss(null);
        setSeconds(0);
        setSaid("start");
        setPhase("ready");
        return;
      }
    });
    return () => {
      active = false;
    };
  }, [wanted, language]);

  // The clock stands still while nobody can see the pictures.
  useEffect(() => {
    if (phase !== "playing" || !root.current) return;
    let seen = true;
    const watcher = new IntersectionObserver((entries) => {
      seen = entries.at(-1)?.isIntersecting ?? seen;
    });
    watcher.observe(root.current);
    let last = performance.now();
    const timer = setInterval(() => {
      const now = performance.now();
      if (seen && document.visibilityState === "visible") time.current += Math.min(1, (now - last) / 1000);
      last = now;
      setSeconds(Math.floor(time.current));
    }, 200);
    return () => {
      clearInterval(timer);
      watcher.disconnect();
    };
  }, [phase]);

  // How many units of the drawing one pixel on the page is, so that marks keep their size on a phone.
  useEffect(() => {
    const canvas = canvases.a.current;
    if (!canvas) return;
    const watcher = new ResizeObserver(() => setUnit(Math.max(0.7, width / Math.max(1, canvas.clientWidth))));
    watcher.observe(canvas);
    return () => watcher.disconnect();
  }, [canvases.a]);

  const show = useCallback(
    (all: readonly number[]) => {
      const canvas = canvases.b.current?.getContext("2d");
      const pair = pixels.current;
      if (!pair || !canvas) return;
      const { result, map } = compare(pair.a.data, pair.b.data, pair.a.width, pair.a.height, options);
      canvas.putImageData(new ImageData(paint("difference", pair.a.data, pair.b.data, map), pair.a.width, pair.a.height), 0, 0);
      setScores((before) => [...before, { found: all.length, seconds: time.current, ms: Math.max(1, Math.round(result.ms)) }]);
      setPhase("shown");
      setSaid("shown");
      setMiss(null);
      for (const aim of [aims.a, aims.b]) if (aim.current) aim.current.style.display = "none";
    },
    [aims.a, aims.b, canvases.b],
  );

  const aim = (point: Point | null, sides: readonly Side[]) => {
    for (const side of ["a", "b"] as const) {
      const sign = aims[side].current;
      if (!sign) continue;
      const on = point && sides.includes(side) && phase !== "shown";
      sign.style.display = on ? "" : "none";
      if (on) sign.setAttribute("transform", `translate(${point.x} ${point.y})`);
    }
  };
  /** Somebody who plays with the keyboard sees where Enter would mark something, from the first moment. */
  const aimByKeys = (picture: Element | null) => {
    if (picture?.matches(".picture-button:focus-visible")) aim(cross.current, ["a", "b"]);
  };
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new round is what starts it
  useEffect(() => aimByKeys(document.activeElement), [dealt]);
  const start = () => {
    if (phase === "ready") setPhase("playing");
  };
  const mark = (point: Point) => {
    if (!dealt || phase === "shown" || phase === "wait") return;
    start();
    const reach = (finger.current ? 20 : 11) * unit * factor;
    const index = hit(dealt.areas, point.x * factor, point.y * factor, reach);
    if (index < 0) {
      time.current += 3;
      setSeconds(Math.floor(time.current));
      setMiss((before) => ({ ...point, count: (before?.count ?? 0) + 1 }));
      setSaid("miss");
      return;
    }
    setMiss(null);
    if (found.includes(index)) {
      setSaid("again");
      return;
    }
    const all = [...found, index];
    setFound(all);
    setSaid("found");
    if (all.length === dealt.areas.length) show(all);
  };

  const pointOf = (event: MouseEvent<HTMLElement>): Point => {
    const box = event.currentTarget.getBoundingClientRect();
    return { x: ((event.clientX - box.left) / box.width) * width, y: ((event.clientY - box.top) / box.height) * height };
  };
  const press = (event: KeyboardEvent) => {
    const step = event.shiftKey ? 48 : 12;
    const move = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[event.key];
    if (!move || phase === "shown") return;
    event.preventDefault();
    start();
    cross.current = { x: Math.min(width - 4, Math.max(4, cross.current.x + move[0])), y: Math.min(height - 4, Math.max(4, cross.current.y + move[1])) };
    aim(cross.current, ["a", "b"]);
  };

  const round = scores.length + (phase === "shown" ? 0 : 1);
  const last = scores.at(-1);
  const over = phase === "shown" && scores.length >= 3;
  const next = () => {
    const code = dealt?.code ?? { scene: 0, seed: 0 };
    const following = { scene: (code.scene + 1) % 3, seed: fresh() };
    if (over) setScores([]);
    history.replaceState(history.state, "", `#round-${codeOf(following)}`);
    setWanted(following);
    // This button is about to become the one that gives the round away.
    later.current?.focus({ preventScroll: true });
  };
  const share = () => {
    if (!dealt) return;
    const address = new URL(location.href);
    // Only the new design has this game, and whoever gets the link sees the classic one first.
    address.search = "?look=new";
    address.hash = `round-${codeOf(dealt.code)}`;
    void copy(address.href, t("Copied a link to this round"));
  };

  const sentence = () => {
    if (said === "miss") return t("Nothing changed there. Three seconds added.");
    if (said === "again") return t("You have that one already.");
    if (said === "found" && dealt) return t("{change}. {left} to go.", { change: t(dealt.names[found.at(-1) ?? 0]), left: goal - found.length });
    if (said === "shown" && last) {
      if (over) {
        const sum = (key: keyof Score) => scores.reduce((total, score) => total + score[key], 0);
        return t("Three rounds: you found {found} of 21 in {time}. The engine needed {ms} milliseconds.", { found: sum("found"), time: clock(sum("seconds")), ms: sum("ms").toLocaleString(language) });
      }
      if (!last.found) return t("The engine found all 7 in {ms} milliseconds. The next round is yours.", { ms: last.ms.toLocaleString(language) });
      if (last.found === goal) return t("You found all 7 in {time}. The engine took {ms} milliseconds.", { time: clock(last.seconds), ms: last.ms.toLocaleString(language) });
      return t("You found {found} of 7 in {time}. The engine found all 7 in {ms} milliseconds.", { found: last.found, time: clock(last.seconds), ms: last.ms.toLocaleString(language) });
    }
    return t("Tap what changed. The clock starts with your first move.");
  };

  const picture = (side: Side) => (
    <div className="picture">
      <button
        ref={side === "b" ? later : undefined}
        type="button"
        className="picture-button"
        aria-label={side === "a" ? t("Picture before the changes. Arrow keys move the crosshair, Enter marks a difference.") : t("Picture after the changes. Arrow keys move the crosshair, Enter marks a difference.")}
        onPointerDown={(event) => {
          finger.current = event.pointerType !== "mouse";
        }}
        onPointerMove={(event: PointerEvent<HTMLElement>) => {
          if (event.pointerType !== "mouse") return;
          start();
          aim(pointOf(event), [side === "a" ? "b" : "a"]);
        }}
        onPointerLeave={() => aim(null, [])}
        onFocus={(event) => aimByKeys(event.currentTarget)}
        onBlur={() => aim(null, [])}
        onKeyDown={press}
        // A press of Enter or Space counts no clicks: it marks where the crosshair is.
        onClick={(event) => mark(event.detail ? pointOf(event) : cross.current)}
      >
        <img className="first" src={side === "a" ? "/samples/tonight-before.svg" : "/samples/tonight-after.svg"} alt="" width={width * factor} height={height * factor} fetchPriority="high" />
        <canvas ref={canvases[side]} width={width * factor} height={height * factor} />
      </button>
      <Marks areas={dealt?.areas ?? []} found={found} shown={phase === "shown"} miss={miss} unit={unit} aim={aims[side]} />
    </div>
  );

  return (
    <section ref={root} className="game" data-phase={phase} aria-label={t("Spot the difference")}>
      <h1>
        <span>Seven things changed.</span> <span>Can you find them?</span>
      </h1>
      <div className="side" data-side="a">
        {picture("a")}
        <p>Before</p>
      </div>
      <div className="side" data-side="b">
        {picture("b")}
        <p>After</p>
      </div>
      <div className="strip">
        <div className="score">
          {phase === "shown" && last ? <Figure className="game-figure" text={String(over ? scores.reduce((sum, { ms }) => sum + ms, 0) : last.ms)} unit="ms" /> : <Figure className="game-figure" by="person" text={clock(seconds)} />}
          <div className="game-state">
            <div className="slots" aria-hidden="true">
              {Array.from({ length: goal }, (_, slot) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: seven fixed places
                <span key={slot} data-state={slot < found.length ? "found" : phase === "shown" ? "engine" : "open"} />
              ))}
              <small data-user-content="">{t("Round {round} of 3", { round: Math.min(3, round) })}</small>
            </div>
            <p role="status" data-user-content="">
              {sentence()}
            </p>
          </div>
        </div>
        <div className="game-actions">
          {phase === "shown" ? (
            <button type="button" className="button" onClick={once(next)}>
              {over ? "Play three more" : "Next round"}
            </button>
          ) : (
            <button type="button" className="button" onClick={once(() => show(found))} disabled={phase === "wait"} title={phase === "wait" ? t("Comparing…") : undefined}>
              Show all seven
            </button>
          )}
          <a className="button main" href="/editor/">
            Compare your own screenshots
          </a>
        </div>
      </div>
      {phase === "shown" && dealt ? (
        <div className="game-list">
          <ol data-user-content="">
            {dealt.names.map((name, index) => (
              <li key={name} data-by={found.includes(index) ? "person" : "engine"}>
                <span>{index + 1}</span>
                {t(name)}
              </li>
            ))}
          </ol>
          <p>
            <a href={`/editor/?sample=${codeOf(dealt.code)}`}>
              <ScanSearch size={18} aria-hidden="true" />
              Open this pair in the editor
            </a>
            <button type="button" onClick={share}>
              <Link2 size={18} aria-hidden="true" />
              Copy a link to this round
            </button>
          </p>
        </div>
      ) : null}
    </section>
  );
}
