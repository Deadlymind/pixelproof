"use client";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Magnet } from "lucide-react";
import type { Align } from "../engine/frame";
import { t } from "@/i18n";
import { Choice } from "@/ui/Choice";
import { Field } from "@/ui/Field";
import { Slide } from "@/ui/Slide";
import { Switch } from "@/ui/Switch";
import { defaults, type Settings } from "./work";

const steps = [
  { x: 0, y: -1, name: "Up", icon: ArrowUp },
  { x: -1, y: 0, name: "Left", icon: ArrowLeft },
  { x: 1, y: 0, name: "Right", icon: ArrowRight },
  { x: 0, y: 1, name: "Down", icon: ArrowDown },
];

type Props = {
  settings: Settings;
  onSettings: (change: Partial<Settings>, label?: string) => void;
  align: Align;
  /** How many pixels of the files one pixel of the comparison stands for. A smaller move would do nothing. */
  step: number;
  onAlign: (change: Partial<Align>, label?: string) => void;
  onRows: (on: boolean) => void;
  onFind: () => void;
  /** Both pictures are open. */
  ready: boolean;
};

/** How the pictures are compared, and how they lie on each other. */
export function Adjust({ settings, onSettings, align, step, onAlign, onRows, onFind, ready }: Props) {
  const changed = (Object.keys(defaults) as (keyof Settings)[]).some((key) => settings[key] !== defaults[key]);
  return (
    <div className="adjust">
      <section>
        <h2>What counts</h2>
        <Switch label={t("Ignore soft edges")} more={t("Letters and curves are smoothed a little differently on every machine. Those pixels do not count.")} checked={settings.ignoreSoft} onChange={(ignoreSoft) => onSettings({ ignoreSoft })} />
        <Slide label={t("Join areas closer than")} value={settings.join} min={1} max={120} unit="px" onChange={(join) => onSettings({ join }, "join")} />
        <Choice
          legend={t("Compare colours")}
          name="measure"
          value={settings.measure}
          options={[
            { value: "eye", label: t("As the eye sees them") },
            { value: "channel", label: t("By the largest channel") },
          ]}
          onChange={(measure) => onSettings({ measure })}
        />
      </section>
      <section>
        <h2>Alignment</h2>
        <Choice
          legend={t("Pictures of different sizes meet")}
          name="anchor"
          value={align.anchor}
          options={[
            { value: "start", label: t("Top left") },
            { value: "center", label: t("In the middle") },
          ]}
          onChange={(anchor) => onAlign({ anchor })}
        />
        <button type="button" className="button small" disabled={!ready || align.rows} title={align.rows ? "The rows are lined up already." : ready ? undefined : "There is no result."} onClick={onFind}>
          <Magnet size={17} aria-hidden="true" />
          Find the shift
        </button>
        <Switch label={t("Line up added rows")} more={t("When a banner was added or a paragraph removed, the rest moves back into place.")} checked={align.rows} onChange={onRows} />
        <fieldset className="shift" disabled={align.rows}>
          <legend>Move the later picture</legend>
          <span className="shift-numbers">
            <Field label={t("Right")} value={align.x} unit="px" disabled={align.rows} onChange={(x) => onAlign({ x }, "shift")} />
            <Field label={t("Down")} value={align.y} unit="px" disabled={align.rows} onChange={(y) => onAlign({ y }, "shift")} />
          </span>
          <span className="pad">
            {steps.map(({ x, y, name, icon: Icon }) => (
              <button key={name} type="button" aria-label={name} title={name} onClick={() => onAlign({ x: align.x + x * step, y: align.y + y * step }, "shift")}>
                <Icon size={18} aria-hidden="true" />
              </button>
            ))}
          </span>
        </fieldset>
        {align.rows ? <p className="note">Lined up rows decide where everything goes, so there is nothing left to move.</p> : null}
      </section>
      <section>
        <h2>Background</h2>
        <Choice
          legend={t("Colour behind transparent pictures")}
          name="background"
          value={settings.background}
          options={[
            { value: "white", label: t("White") },
            { value: "black", label: t("Black") },
          ]}
          onChange={(background) => onSettings({ background })}
        />
      </section>
      {changed ? (
        <button type="button" className="button small" onClick={() => onSettings(defaults)}>
          Back to the usual settings
        </button>
      ) : null}
    </div>
  );
}
