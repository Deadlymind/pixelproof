"use client";
// One pair on the table: the picture, how to look at it, and what was found.
import { ScanSearch, SlidersHorizontal, SquareDashed } from "lucide-react";
import { useEffect, useId, useState, useSyncExternalStore } from "react";
import type { Area } from "../engine/areas";
import type { Hint } from "../engine/bench";
import { type Box, inside } from "../engine/diff";
import type { Side } from "../engine/match";
import { plural, t } from "@/i18n";
import { toast, useCommands } from "@/kit";
import { Tabs } from "@/ui/Tabs";
import { useMedia } from "@/ui/useMedia";
import { Adjust } from "./Adjust";
import { Areas } from "./Areas";
import { Begin } from "./Begin";
import { type Point, toPicture, toWindow } from "./camera";
import { Eye } from "./eye";
import { sameSpot } from "./framing";
import { isLossy } from "./gather";
import { Halves } from "./Halves";
import { Hover } from "./hover";
import { Notice } from "./Notice";
import { PairOut } from "./PairOut";
import { Readout } from "./Readout";
import { SetWay } from "./SetWay";
import { Stage } from "./Stage";
import { Strip } from "./Strip";
import { attempt } from "./told";
import { Steps } from "./Tools";
import { type Desk, useSide } from "./useDesk";
import { useFields } from "./useFields";
import { usePairOut } from "./usePairOut";
import { type Shown, useProof } from "./useProof";
import { Tolerance, Verdict } from "./Verdict";
import { ViewBar } from "./ViewBar";
import { type View, viewNames, views } from "./views";
import { changePair, isWhole, makeId, moveZones, type Pair, type Settings, swap, zoneAround, type Zone, zoneEverywhere } from "./work";
import { Zones } from "./Zones";

type TabName = "areas" | "zones" | "settings";
/** What is picked out on one pair. It is forgotten as soon as another pair is opened. */
type Picked = { pair: string; area: Box | null; zone: string | null; spot: Point | null };
export type Look = { view: View; split: number; blend: number; marks: boolean };
type Props = {
  desk: Desk;
  pair: Pair;
  /** The pairs of a set in the order in which its overview showed them. */
  way: readonly string[];
  language: string;
  /** Stays the same from pair to pair. */
  look: Look;
  onLook: (change: Partial<Look>) => void;
  pick: () => void;
  pickFolder: (side: Side) => void;
};

export function PairDesk({ desk, pair, way, language, look, onLook, pick, pickFolder }: Props) {
  const { work, ready } = desk;
  const { settings, pairs } = work.value;
  const { view, split, blend, marks } = look;
  const [eye] = useState(() => new Eye());
  const [tab, setTab] = useState<TabName>("areas");
  // Beside the picture the list is always open. On a phone it starts closed and leaves all the room to the picture, until the phone is turned on its side.
  const beside = useMedia("(min-width: 900px), (min-width: 600px) and (max-height: 500px)", true);
  const [wanted, setWanted] = useState(false);
  const sheet = beside || wanted;
  const [held, setHeld] = useState(false);
  const [drawing, setDrawing] = useState(false);
  const [hover] = useState(() => new Hover());
  const [picks, setPicks] = useState<Picked | null>(null);
  const panel = useId();
  const fields = useFields();
  const proof = useProof(ready ? pair : undefined, settings, view, language);
  const { shown, half, trouble, busy } = proof;
  const onFile = useSide(desk);
  const out = usePairOut({ work: work.value, pair, shown, view, share: (view === "split" ? split : blend) / 100, marks, fields, paint: proof.paint });

  const picked: Picked = picks?.pair === pair.id ? picks : { pair: pair.id, area: null, zone: null, spot: null };
  const pickOut = (change: Partial<Picked>) => setPicks({ ...picked, ...change });
  const areas = shown?.result.areas ?? [];
  const chosen = sameSpot(areas, picked.area);
  const change = (next: (pair: Pair) => Pair, label?: string) => work.set((now) => changePair(now, pair.id, next), label);
  const adjust = (next: Partial<Settings>, label?: string) => work.set((now) => ({ ...now, settings: { ...now.settings, ...next } }), label);
  /** Goes to a part of the picture. The edge of Split comes along, or only one of the two pictures could be seen there. */
  const visit = (box: Box) => {
    eye.look(box);
    if (view === "split" && shown) onLook({ split: Math.min(100, Math.max(0, ((box.x + box.w / 2) / shown.result.width) * 100)) });
    if (!wanted) return;
    // The list makes room for the picture. Whoever chose a row with the keyboard goes on there.
    setWanted(false);
    if (!beside && document.activeElement?.closest(".sheet")) document.querySelector<HTMLElement>(".stage")?.focus({ preventScroll: true });
  };

  // Another pair is looked at as a whole first.
  // biome-ignore lint/correctness/useExhaustiveDependencies: the pair is what starts it
  useEffect(() => {
    hover.put(null);
    eye.fit();
  }, [eye, hover, pair.id]);

  // Holding the space bar shows the earlier picture for as long as it is held.
  useEffect(() => {
    if (!held) return;
    const end = () => setHeld(false);
    window.addEventListener("keyup", end);
    window.addEventListener("blur", end);
    return () => {
      window.removeEventListener("keyup", end);
      window.removeEventListener("blur", end);
    };
  }, [held]);

  const choose = (index: number, fly = true) => {
    const area = areas[index] ?? null;
    pickOut({ area, zone: null, spot: null });
    if (area && fly) visit(area);
  };
  const stepArea = (direction: 1 | -1) => {
    if (!areas.length) return;
    choose(chosen < 0 ? (direction > 0 ? 0 : areas.length - 1) : (chosen + direction + areas.length) % areas.length);
    setTab("areas");
  };
  const addZone = (zone: Zone) => {
    change((one) => ({ ...one, zones: [...one.zones, zone] }));
    pickOut({ area: null, zone: zone.id });
  };
  /** Covers an area, with a little room around it as far as the picture goes. */
  const ignore = (area: Area | undefined) => {
    const zone = area && zoneAround(area);
    const box = zone && shown ? inside(zone.box, shown.result.width, shown.result.height) : null;
    if (!zone || !box) return;
    addZone({ ...zone, box });
    toast(t("Zone {number} covers it. It no longer counts.", { number: pair.zones.length + 1 }), { action: { label: t("Undo"), onClick: work.undo } });
  };
  const draw = (box: Box) => {
    setDrawing(false);
    const size = shown?.result;
    const part = size ? inside(box, size.width, size.height) : null;
    if (!part) return;
    addZone({ id: makeId(), box: part });
    setTab("zones");
  };
  /** Without a pointer nothing can be drawn: a zone appears in the middle of what is on screen, ready to be moved. */
  const placeZone = () => {
    if (!shown) return;
    const { width, height } = shown.result;
    const middle = { x: eye.room.width / 2, y: eye.room.height / 2 };
    const { x, y } = toPicture(eye.camera, middle);
    const [w, h] = [Math.max(12, Math.round((middle.x * 0.5) / eye.camera.zoom)), Math.max(12, Math.round((middle.y * 0.5) / eye.camera.zoom))];
    const box = inside({ x: Math.round(x - w / 2), y: Math.round(y - h / 2), w, h }, width, height);
    if (!box) return;
    const zone = { id: makeId(), box };
    addZone(zone);
    requestAnimationFrame(() => document.querySelector<HTMLElement>(".zone[data-on] > button")?.focus());
  };
  const removeZone = (id: string) => {
    change((one) => ({ ...one, zones: one.zones.filter((zone) => zone.id !== id) }));
    if (picked.zone === id) pickOut({ zone: null });
  };
  const chooseTab = (name: TabName) => {
    setWanted(true);
    setTab(name);
  };
  const startDrawing = (on: boolean) => {
    setDrawing(on);
    if (on) setWanted(false);
  };
  const goTo = (point: Point) => {
    pickOut({ area: null, zone: null, spot: point });
    visit({ x: point.x - 14, y: point.y - 14, w: 29, h: 29 });
  };

  const lineUp = (on: boolean) =>
    attempt(async () => {
      const bands = await proof.bands();
      change((one) => ({ ...one, align: { ...one.align, x: 0, y: 0, rows: on }, zones: moveZones(one.zones, bands, on), settled: true }));
    });
  const follow = ({ shift, lining }: Hint) => {
    if (shift) change((one) => ({ ...one, align: { ...one.align, x: one.align.x - shift.x, y: one.align.y - shift.y }, settled: true }));
    else if (lining) lineUp(true);
  };
  const find = () =>
    attempt(async () => {
      const found = await proof.find();
      if (found.shift || found.lining) follow(found);
      else toast(t("The pictures already fit on each other as well as they can."));
    });

  const set = pairs.length > 1 || work.value.loose.length > 0;
  const whole = pairs.filter(isWhole);
  const known = way.filter((id) => whole.some((one) => one.id === id));
  const queue = known.includes(pair.id) ? known : whole.map(({ id }) => id);
  const place = queue.indexOf(pair.id);
  const turn = (direction: 1 | -1) => desk.show(queue[(place + direction + queue.length) % queue.length] ?? null);
  const done = out.ready;
  const peak = shown?.result.peakAt ?? null;
  const letGo = () => {
    // An open menu closes first, and only that.
    const menu = document.querySelector<HTMLElement>(":popover-open");
    if (menu) {
      menu.hidePopover();
      return;
    }
    setDrawing(false);
    pickOut({ area: null, zone: null, spot: null });
  };
  useCommands([
    { id: "export", title: t("Download PNG"), group: t("File"), keys: "mod+s", run: out.view, when: done, also: "save export image" },
    { id: "report", title: t("Download report"), group: t("File"), keys: "r", run: out.report, when: done, also: "html" },
    { id: "json", title: t("Download data"), group: t("File"), keys: "d", run: out.data, when: done, also: "json" },
    { id: "next", title: t("Next area"), group: t("Areas"), keys: "n", run: () => stepArea(1), when: areas.length > 0 },
    { id: "previous", title: t("Previous area"), group: t("Areas"), keys: "p", run: () => stepArea(-1), when: areas.length > 0 },
    { id: "ignore", title: t("Ignore this area"), group: t("Areas"), keys: "i", run: () => ignore(areas[chosen]), when: chosen >= 0 },
    { id: "peak", title: t("Go to the strongest difference"), group: t("Areas"), run: () => peak && goTo(peak), when: peak !== null, also: "pixel maximum inspect" },
    { id: "zone", title: t("Draw a zone"), group: t("Areas"), keys: "z", run: () => startDrawing(!drawing), when: done },
    { id: "remove", title: t("Remove the zone"), group: t("Areas"), keys: ["delete", "backspace"], run: () => picked.zone && removeZone(picked.zone), when: picked.zone !== null },
    ...views.map((name, index) => ({ id: `view-${name}`, title: t(viewNames[name]), group: t("View"), keys: String(index + 1), run: () => onLook({ view: name }) })),
    { id: "before", title: t("Hold to see the earlier picture"), group: t("View"), keys: "space", run: () => setHeld(true), when: done, onlyKeys: true },
    { id: "marks", title: marks ? t("Hide the marks") : t("Show the marks"), group: t("View"), keys: "m", run: () => onLook({ marks: !marks }) },
    { id: "arrows", title: t("Move the picture, or the edge of Split"), group: t("View"), keys: ["left", "right", "up", "down"] },
    { id: "closer", title: t("Zoom in"), group: t("View"), keys: ["plus", "="], run: () => eye.step(1) },
    { id: "further", title: t("Zoom out"), group: t("View"), keys: "-", run: () => eye.step(-1) },
    { id: "fit", title: t("Fit to view"), group: t("View"), keys: "0", run: () => eye.fit() },
    { id: "swap", title: t("Swap before and after"), group: t("Pair"), keys: "s", run: () => change(swap), also: "images" },
    { id: "find-shift", title: t("Find the shift"), group: t("Pair"), keys: "f", run: find, when: done && !pair.align.rows, also: "align move" },
    { id: "next-pair", title: t("Next pair"), group: t("Pair"), keys: "shift+n", run: () => turn(1), when: set && queue.length > 1 },
    { id: "previous-pair", title: t("Previous pair"), group: t("Pair"), keys: "shift+p", run: () => turn(-1), when: set && queue.length > 1 },
    { id: "all-pairs", title: t("All pairs"), group: t("Pair"), run: () => desk.show(null), when: set },
    {
      id: "let-go",
      title: t("Let go"),
      keys: "escape",
      onlyKeys: true,
      run: letGo,
      when: drawing || chosen >= 0 || picked.zone !== null || picked.spot !== null,
    },
  ]);

  const gap = Boolean(half) || trouble !== null || (!busy && !shown) || !isWhole(pair);
  return (
    <>
      <Strip pair={pair} sizes={proof.sizes} broken={trouble?.side ?? null} onFile={onFile} onSwap={() => change(swap)}>
        {set ? <SetWay place={place} count={queue.length} onTurn={turn} onAll={() => desk.show(null)} /> : null}
      </Strip>
      <div className="tools">
        <Steps desk={desk} pick={pick} pickFolder={pickFolder} />
        <PairOut out={out} busy={busy || !ready} marks={marks} onMarks={(on) => onLook({ marks: on })} />
      </div>

      {drawing ? (
        <div className="word">
          <p role="status">Drag across what should not count.</p>
          <button type="button" className="button small" onClick={() => startDrawing(false)}>
            Cancel
          </button>
        </div>
      ) : proof.hint ? (
        <Notice hint={proof.hint} onAlign={() => proof.hint && follow(proof.hint)} onLeave={() => change((one) => ({ ...one, settled: true }))} />
      ) : (
        <Begin work={work.value} pick={pick} />
      )}

      <Stage
        eye={eye}
        fields={fields}
        shown={shown}
        view={held ? "blend" : view}
        share={held ? 0 : (view === "blend" ? blend : split) / 100}
        onShare={(share) => onLook(view === "blend" ? { blend: share * 100 } : { split: share * 100 })}
        marks={marks && !held}
        showZones={!held && (marks || drawing || tab === "zones")}
        chosen={chosen}
        onChoose={(index) => choose(index, index === chosen)}
        spot={picked.spot}
        onSpot={(next) => pickOut({ area: null, zone: null, spot: next })}
        onHover={hover.put}
        zones={shown ? pair.zones : []}
        zone={picked.zone}
        onZone={(zone) => (zone === picked.zone ? undefined : pickOut({ zone, area: zone ? null : picked.area }))}
        onZoneBox={(id, box) => change((one) => ({ ...one, zones: one.zones.map((zone) => (zone.id === id ? { ...zone, box } : zone)) }), `zone ${id}`)}
        drawing={drawing}
        onDraw={draw}
        under={
          pair.b?.scene === "example/tonight/b" ? (
            <div className="first-look" aria-hidden="true">
              <img src="/samples/tonight-before.svg" alt="" width={1280} height={920} />
              <img src="/samples/example-after.svg" alt="" width={1280} height={920} />
            </div>
          ) : null
        }
      >
        {ready && gap ? <Halves pair={pair} half={half} trouble={trouble} onPick={(side) => document.querySelector<HTMLInputElement>(`input[data-slot="${side}"]`)?.click()} onRetry={proof.retry} /> : null}
        {shown ? <Figures hover={hover} eye={eye} picked={picked.spot} shown={shown} probe={proof.probe} language={language} onSpot={(spot) => pickOut({ spot })} /> : null}
        <p className="held over-stage" role="status" data-user-content="">
          {held ? t("Before") : ""}
        </p>
      </Stage>

      {ready && gap ? null : <ViewBar view={view} onView={(next) => onLook({ view: next })} split={split} blend={blend} onSplit={(value) => onLook({ split: value })} onBlend={(value) => onLook({ blend: value })} eye={eye} language={language} />}

      <aside className="panel" aria-label="Result" data-open={wanted || undefined}>
        <Verdict shown={shown} busy={busy || !ready} stopped={trouble !== null && !trouble.side} language={language} chosen={chosen} open={sheet} panel={panel} onOpen={setWanted} onStep={stepArea} onIgnore={() => ignore(areas[chosen])} />
        <Tabs
          label="Result"
          chosen={tab}
          open={sheet}
          panel={panel}
          onChoose={chooseTab}
          tabs={[
            { name: "areas", label: t("Areas"), count: areas.length + (shown?.result.more ?? 0), icon: <ScanSearch size={19} aria-hidden="true" /> },
            { name: "zones", label: t("Zones"), count: pair.zones.length, icon: <SquareDashed size={19} aria-hidden="true" /> },
            { name: "settings", label: t("Settings"), icon: <SlidersHorizontal size={19} aria-hidden="true" /> },
          ]}
        />
        {/* A new element for every tab, so that each of them starts at its top. */}
        <div key={tab} id={panel} className="sheet" role="tabpanel" aria-label={tab === "areas" ? t("Areas") : tab === "zones" ? t("Zones") : t("Settings")} data-scrolls="">
          {tab === "areas" ? (
            <>
              <Tolerance value={settings.tolerance} onChange={(tolerance) => adjust({ tolerance }, "tolerance")} />
              {shown ? (
                <Areas
                  shown={shown}
                  chosen={chosen}
                  open={sheet}
                  lossy={[pair.a, pair.b].some((picture) => picture && isLossy(picture.name))}
                  language={language}
                  marks={marks}
                  onMarks={(on) => onLook({ marks: on })}
                  onChoose={choose}
                  onStep={stepArea}
                  onIgnore={ignore}
                  onSettings={adjust}
                  onZones={() => setTab("zones")}
                  onMoveBack={() => change((one) => ({ ...one, align: { ...one.align, x: 0, y: 0 }, settled: true }))}
                  onSpot={goTo}
                />
              ) : null}
            </>
          ) : tab === "zones" ? (
            <Zones
              zones={pair.zones}
              hidden={shown?.result.hidden ?? []}
              chosen={picked.zone}
              drawing={drawing}
              pairs={whole.length}
              language={language}
              onChoose={(id) => {
                const zone = pair.zones.find((one) => one.id === id);
                pickOut({ area: null, zone: id });
                if (zone) visit(zone.box);
              }}
              onDraw={(keys) => {
                if (keys) placeZone();
                else startDrawing(!drawing);
              }}
              onBox={(id, box) => change((one) => ({ ...one, zones: one.zones.map((zone) => (zone.id === id ? { ...zone, box } : zone)) }), `zone ${id}`)}
              onRemove={removeZone}
              onEverywhere={(zone) => {
                work.set((now) => zoneEverywhere(now, zone));
                toast.success(plural(whole.length, "The zone is on {count} pair now.", "The zone is on all {count} pairs now."));
              }}
            />
          ) : (
            <Adjust
              settings={settings}
              onSettings={adjust}
              align={pair.align}
              step={Math.max(1, Math.round(1 / (shown?.composed.ruler.scale ?? 1)))}
              onAlign={(next, label) => change((one) => ({ ...one, align: { ...one.align, ...next }, settled: true }), label)}
              onRows={lineUp}
              onFind={find}
              ready={done}
            />
          )}
        </div>
      </aside>
    </>
  );
}

type FiguresProps = { hover: Hover; eye: Eye; picked: Point | null; shown: Shown; probe: ReturnType<typeof useProof>["probe"]; language: string; onSpot: (spot: Point | null) => void };

/** The figures of the pixel that was picked, or of the one under the pointer. They stay out of its way. */
function Figures({ hover, eye, picked, shown, probe, language, onSpot }: FiguresProps) {
  const under = useSyncExternalStore(
    hover.subscribe,
    () => hover.spot,
    () => null,
  );
  const spot = picked ?? under;
  if (!spot) return null;
  const low = toWindow(eye.camera, spot).y > eye.room.height * 0.6;
  return <Readout spot={spot} atTop={low} pinned={picked !== null} probe={probe} size={shown.composed.ruler} language={language} onSpot={onSpot} onClose={() => onSpot(null)} />;
}
