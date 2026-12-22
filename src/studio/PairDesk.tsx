"use client";
// One pair on the table: the picture, how to look at it, and what was found.
import { ArrowLeft, Braces, ChevronLeft, ChevronRight, ClipboardCopy, Download, FileCode, ScanSearch, SlidersHorizontal, SquareDashed, Table } from "lucide-react";
import { useEffect, useId, useState } from "react";
import type { Hint } from "../engine/bench";
import { percent } from "../engine/compare";
import { inside } from "../engine/diff";
import type { Box } from "../engine/diff";
import type { Side } from "../engine/match";
import { plural, t } from "@/i18n";
import { copy, fileName, save, SendMenu, toast, useCommands } from "@/kit";
import { Switch } from "@/ui/Switch";
import { Tabs } from "@/ui/Tabs";
import { useMedia } from "@/ui/useMedia";
import { Adjust } from "./Adjust";
import { Areas } from "./Areas";
import { type Point, toPicture, toWindow } from "./camera";
import { tableWords, triptych, viewPicture } from "./exports";
import { Eye } from "./eye";
import { sameSpot } from "./framing";
import { Halves } from "./Halves";
import { messageOf } from "./prove";
import { markdown, record } from "./report";
import { Notice } from "./Notice";
import { Readout } from "./Readout";
import { Stage } from "./Stage";
import { Strip } from "./Strip";
import { Out, Steps, threeIcon } from "./Tools";
import { type Desk, useSide } from "./useDesk";
import { useFields } from "./useFields";
import { useProof } from "./useProof";
import { useReport } from "./useReport";
import { Tolerance, Verdict } from "./Verdict";
import { ViewBar } from "./ViewBar";
import { type View, viewNames, views } from "./views";
import { changePair, isWhole, makeId, moveZones, type Pair, swap, zoneAround, type Zone, zoneEverywhere } from "./work";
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
  // On a small phone the list starts closed, or it would leave no room for the picture.
  const roomy = useMedia("(min-width: 900px), (min-height: 740px)", true);
  const [wanted, setWanted] = useState<boolean | null>(null);
  const sheet = wanted ?? roomy;
  const [held, setHeld] = useState(false);
  const [drawing, setDrawing] = useState(false);
  const [hover, setHover] = useState<Point | null>(null);
  const [picks, setPicks] = useState<Picked | null>(null);
  const panel = useId();
  const fields = useFields();
  const proof = useProof(ready ? pair : undefined, settings, view, language);
  const { shown, half, trouble, busy } = proof;
  const onFile = useSide(desk);
  const report = useReport();

  const picked: Picked = picks?.pair === pair.id ? picks : { pair: pair.id, area: null, zone: null, spot: null };
  const pickOut = (change: Partial<Picked>) => setPicks({ ...picked, ...change });
  const areas = shown?.result.areas ?? [];
  const chosen = sameSpot(areas, picked.area);
  const change = (next: (pair: Pair) => Pair, label?: string) => work.set((now) => changePair(now, pair.id, next), label);

  // Another pair is looked at as a whole first.
  // biome-ignore lint/correctness/useExhaustiveDependencies: the pair is what starts it
  useEffect(() => eye.fit(), [eye, pair.id]);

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
    if (area && fly) eye.look(area);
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
    setWanted(name !== tab || !sheet);
    setTab(name);
  };
  const goTo = (point: Point) => {
    pickOut({ area: null, zone: null, spot: point });
    eye.look({ x: point.x - 14, y: point.y - 14, w: 29, h: 29 });
  };

  const lineUp = async (on: boolean) => {
    const bands = await proof.bands();
    change((one) => ({ ...one, align: { ...one.align, x: 0, y: 0, rows: on }, zones: moveZones(one.zones, bands, on), settled: true }));
  };
  const follow = ({ shift, lining }: Hint) => {
    if (shift) change((one) => ({ ...one, align: { ...one.align, x: one.align.x - shift.x, y: one.align.y - shift.y }, settled: true }));
    else if (lining) void lineUp(true);
  };
  const find = () => {
    void proof.find().then((found) => {
      if (found.shift || found.lining) follow(found);
      else toast(t("The pictures already fit on each other as well as they can."));
    });
  };

  const { columns, row } = tableWords();
  const nameFor = (kind: string, ending: string) => fileName(`${pair.name}-${kind}`, ending);
  const picture = () => (shown ? viewPicture(shown, view, (view === "split" ? split : blend) / 100, marks, fields, pair) : Promise.reject(new Error(t("There is nothing to download yet."))));
  const attempt = (task: () => Promise<void>) => void task().catch((error) => toast.error(messageOf(error)));
  const download = () => attempt(async () => save(await picture(), nameFor(view, "png")));
  const downloadThree = () =>
    attempt(async () => {
      const painted = await proof.paint("difference");
      if (painted) save(await triptych(painted, marks, fields, pair), nameFor("before-after-difference", "png"));
    });
  const downloadData = () => {
    if (shown) save(new Blob([`${JSON.stringify(record({ pair, result: shown.result, composed: shown.composed }, settings), null, 2)}\n`], { type: "application/json" }), nameFor("comparison", "json"));
  };
  const copyTable = () => {
    if (!shown) return;
    const { result } = shown;
    void copy(markdown([{ pair, result }], { title: row(pair.name, percent(result.changed, result.compared, language)), columns, same: "" }, language), t("Copied as Markdown"));
  };

  const set = pairs.length > 1 || work.value.loose.length > 0;
  const whole = pairs.filter(isWhole);
  const known = way.filter((id) => whole.some((one) => one.id === id));
  const queue = known.includes(pair.id) ? known : whole.map(({ id }) => id);
  const place = queue.indexOf(pair.id);
  const turn = (direction: 1 | -1) => desk.show(queue[(place + direction + queue.length) % queue.length] ?? null);
  const done = shown !== null;
  const peak = shown?.result.peakAt ?? null;
  useCommands([
    { id: "export", title: t("Download PNG"), group: t("File"), keys: "mod+s", run: download, when: done, also: "save export image" },
    { id: "report", title: t("Download report"), group: t("File"), run: () => report.make({ ...work.value, pairs: [pair], loose: [] }, pair.name), when: done, also: "html" },
    { id: "json", title: t("Download data"), group: t("File"), run: downloadData, when: done, also: "json" },
    { id: "next", title: t("Next area"), group: t("Areas"), keys: "n", run: () => stepArea(1), when: areas.length > 0 },
    { id: "previous", title: t("Previous area"), group: t("Areas"), keys: "p", run: () => stepArea(-1), when: areas.length > 0 },
    { id: "ignore", title: t("Ignore this area"), group: t("Areas"), keys: "i", run: () => addZone(zoneAround(areas[chosen])), when: chosen >= 0 },
    { id: "peak", title: t("Go to the strongest difference"), group: t("Areas"), run: () => peak && goTo(peak), when: peak !== null, also: "pixel maximum inspect" },
    { id: "zone", title: t("Draw a zone"), group: t("Areas"), run: () => setDrawing((now) => !now), when: done },
    { id: "remove", title: t("Remove the zone"), group: t("Areas"), keys: ["delete", "backspace"], run: () => picked.zone && removeZone(picked.zone), when: picked.zone !== null },
    ...views.map((name, index) => ({ id: `view-${name}`, title: t(viewNames[name]), group: t("View"), keys: String(index + 1), run: () => onLook({ view: name }) })),
    { id: "before", title: t("Hold to see the earlier picture"), group: t("View"), keys: "space", run: () => setHeld(true), when: done, onlyKeys: true },
    { id: "marks", title: marks ? t("Hide the marks") : t("Show the marks"), group: t("View"), run: () => onLook({ marks: !marks }) },
    { id: "closer", title: t("Zoom in"), group: t("View"), keys: ["plus", "="], run: () => eye.step(1) },
    { id: "further", title: t("Zoom out"), group: t("View"), keys: "-", run: () => eye.step(-1) },
    { id: "fit", title: t("Fit to view"), group: t("View"), keys: "0", run: () => eye.fit() },
    { id: "swap", title: t("Swap before and after"), group: t("Pair"), run: () => change(swap), also: "images" },
    { id: "find-shift", title: t("Find the shift"), group: t("Pair"), run: find, when: done && !pair.align.rows, also: "align move" },
    { id: "next-pair", title: t("Next pair"), group: t("Pair"), keys: "shift+n", run: () => turn(1), when: set && queue.length > 1 },
    { id: "previous-pair", title: t("Previous pair"), group: t("Pair"), keys: "shift+p", run: () => turn(-1), when: set && queue.length > 1 },
    { id: "all-pairs", title: t("All pairs"), group: t("Pair"), run: () => desk.show(null), when: set },
    {
      id: "let-go",
      title: t("Let go"),
      keys: "escape",
      onlyKeys: true,
      run: () => {
        setDrawing(false);
        pickOut({ area: null, zone: null, spot: null });
      },
      when: drawing || chosen >= 0 || picked.zone !== null || picked.spot !== null,
    },
  ]);

  const spot = picked.spot ?? hover;
  // The figures of a pixel stay out of its way.
  const low = spot !== null && toWindow(eye.camera, spot).y > eye.room.height * 0.6;
  const gap = Boolean(half) || (!busy && !shown) || !isWhole(pair);
  return (
    <>
      <Strip a={pair.a} b={pair.b} sizes={shown && !busy ? shown.composed.sizes : null} broken={trouble?.side ?? null} onFile={onFile} onSwap={() => change(swap)}>
        {set ? (
          <div className="set-way">
            <button type="button" className="icon-button" aria-label="All pairs" title="All pairs" onClick={() => desk.show(null)}>
              <ArrowLeft size={20} aria-hidden="true" />
            </button>
            {queue.length > 1 ? (
              <>
                <button type="button" className="icon-button" aria-label="Previous pair" title="Previous pair" onClick={() => turn(-1)}>
                  <ChevronLeft size={20} aria-hidden="true" />
                </button>
                <span data-user-content="">{place < 0 ? "" : t("{number} of {count}", { number: place + 1, count: queue.length })}</span>
                <button type="button" className="icon-button" aria-label="Next pair" title="Next pair" onClick={() => turn(1)}>
                  <ChevronRight size={20} aria-hidden="true" />
                </button>
              </>
            ) : null}
          </div>
        ) : null}
      </Strip>
      <div className="tools">
        <Steps desk={desk} pick={pick} pickFolder={pickFolder} />
        <Out
          label={t("Download PNG")}
          icon={<Download size={19} aria-hidden="true" />}
          ready={done}
          run={download}
          items={[
            { id: "three", title: t("Before, after and difference"), more: t("One PNG, side by side"), icon: threeIcon, run: downloadThree },
            { id: "report", title: t("Download report"), more: t("One HTML file that opens anywhere"), icon: <FileCode size={20} aria-hidden="true" />, run: () => report.make({ ...work.value, pairs: [pair], loose: [] }, pair.name) },
            { id: "json", title: t("Download data"), more: t("JSON with every area"), icon: <Braces size={20} aria-hidden="true" />, run: downloadData },
            { id: "copy", title: t("Copy the picture"), icon: <ClipboardCopy size={20} aria-hidden="true" />, run: () => void copy(picture(), t("Copied the picture")) },
            { id: "markdown", title: t("Copy as Markdown"), more: t("For a ticket or a pull request"), icon: <Table size={20} aria-hidden="true" />, run: copyTable },
          ]}
        >
          {done ? <SendMenu like={{ name: "picture.png", type: "image/png" }} className="menu-send" make={async () => [new File([await picture()], nameFor(view, "png"), { type: "image/png" })]} /> : null}
          <Switch label={t("Draw the marks into the file")} checked={marks} onChange={(on) => onLook({ marks: on })} />
        </Out>
      </div>

      {drawing ? (
        <div className="word">
          <p role="status">Drag across what should not count.</p>
          <button type="button" className="button small" onClick={() => setDrawing(false)}>
            Cancel
          </button>
        </div>
      ) : proof.hint ? (
        <Notice hint={proof.hint} onAlign={() => proof.hint && follow(proof.hint)} onLeave={() => change((one) => ({ ...one, settled: true }))} />
      ) : null}

      <Stage
        eye={eye}
        fields={fields}
        shown={shown}
        view={held ? "blend" : view}
        share={held ? 0 : (view === "blend" ? blend : split) / 100}
        onShare={(share) => onLook(view === "blend" ? { blend: share * 100 } : { split: share * 100 })}
        marks={marks && !held}
        chosen={chosen}
        onChoose={(index) => choose(index, index === chosen)}
        spot={picked.spot}
        onSpot={(next) => pickOut({ area: null, zone: null, spot: next })}
        onHover={setHover}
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
        {ready && gap ? <Halves pair={pair} half={half} trouble={trouble} onPick={(side) => document.querySelector<HTMLInputElement>(`input[data-slot="${side}"]`)?.click()} /> : null}
        {spot && shown ? <Readout spot={spot} atTop={low} pinned={picked.spot !== null} probe={proof.probe} size={shown.composed.frame} language={language} onSpot={(next) => pickOut({ spot: next })} onClose={() => pickOut({ spot: null })} /> : null}
        <p className="held over-stage" role="status" data-user-content="">
          {held ? t("Before") : ""}
        </p>
      </Stage>

      {ready && gap ? null : <ViewBar view={view} onView={(next) => onLook({ view: next })} split={split} blend={blend} onSplit={(value) => onLook({ split: value })} onBlend={(value) => onLook({ blend: value })} marks={marks} onMarks={(on) => onLook({ marks: on })} eye={eye} language={language} />}

      <aside className="panel" aria-label="Result" data-open={wanted ?? "auto"}>
        <Verdict shown={shown} busy={busy} language={language} chosen={chosen} onStep={(direction) => stepArea(direction)} />
        <Tabs
          label="Result"
          chosen={tab}
          open={sheet}
          panel={panel}
          onChoose={chooseTab}
          tabs={[
            { name: "areas", label: "Areas", count: areas.length + (shown?.result.more ?? 0), icon: <ScanSearch size={19} aria-hidden="true" /> },
            { name: "zones", label: "Zones", count: pair.zones.length, icon: <SquareDashed size={19} aria-hidden="true" /> },
            { name: "settings", label: "Settings", icon: <SlidersHorizontal size={19} aria-hidden="true" /> },
          ]}
        />
        <div id={panel} className="sheet" role="tabpanel" aria-label={tab === "areas" ? "Areas" : tab === "zones" ? "Zones" : "Settings"} data-scrolls="">
          {tab === "areas" ? (
            <>
              <Tolerance value={settings.tolerance} onChange={(tolerance) => work.set((now) => ({ ...now, settings: { ...now.settings, tolerance } }), "tolerance")} />
              {shown ? (
                <Areas
                  shown={shown}
                  chosen={chosen}
                  open={sheet}
                  tolerance={settings.tolerance}
                  language={language}
                  onChoose={choose}
                  onStep={stepArea}
                  onIgnore={(area) => {
                    addZone(zoneAround(area));
                    toast(t("Zone {number} covers it. It no longer counts.", { number: pair.zones.length + 1 }), { action: { label: t("Undo"), onClick: work.undo } });
                  }}
                  onTolerance={(tolerance) => work.set((now) => ({ ...now, settings: { ...now.settings, tolerance } }))}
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
                if (zone) eye.look(zone.box);
              }}
              onDraw={(keys) => {
                if (keys) placeZone();
                else setDrawing(!drawing);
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
              onSettings={(next, label) => work.set((now) => ({ ...now, settings: { ...now.settings, ...next } }), label)}
              align={pair.align}
              onAlign={(next, label) => change((one) => ({ ...one, align: { ...one.align, ...next }, settled: true }), label)}
              onRows={(on) => void lineUp(on)}
              onFind={find}
              ready={done}
            />
          )}
        </div>
      </aside>
    </>
  );
}
