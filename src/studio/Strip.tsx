"use client";
import { ArrowLeftRight, ImageUp } from "lucide-react";
import { type ReactNode, useRef } from "react";
import type { Side } from "../engine/match";
import type { Size } from "../engine/frame";
import { t } from "@/i18n";
import { imageEndings } from "./gather";
import type { Picture } from "./work";

type Props = {
  a: Picture | null;
  b: Picture | null;
  /** The size of a file, as soon as it is known. */
  sizeOf: (side: Side) => Size | undefined;
  /** What went wrong with one of the two. */
  broken: Side | null;
  onFile: (side: Side, file: File) => void;
  onSwap: () => void;
  /** Goes before the two pictures: the way back to a whole set. */
  children?: ReactNode;
};

/** The two pictures by name, on their colours. A click puts another picture in its place. */
export function Strip({ a, b, sizeOf, broken, onFile, onSwap, children }: Props) {
  return (
    <div className="strip-top">
      {children}
      <div className="pair-names">
        <Slot side="a" picture={a} size={sizeOf("a")} broken={broken === "a"} onFile={onFile} />
        <button type="button" className="swap" aria-label="Swap before and after" title="Swap before and after" onClick={onSwap}>
          <ArrowLeftRight size={19} aria-hidden="true" />
        </button>
        <Slot side="b" picture={b} size={sizeOf("b")} broken={broken === "b"} onFile={onFile} />
      </div>
    </div>
  );
}

function Slot({ side, picture, size, broken, onFile }: { side: Side; picture: Picture | null; size?: Size; broken: boolean; onFile: Props["onFile"] }) {
  const input = useRef<HTMLInputElement>(null);
  const title = side === "a" ? t("Before") : t("After");
  const measured = size ? t("{width} × {height} px", { width: size.width, height: size.height }) : "";
  return (
    <>
      <button type="button" className="slot" data-side={side} data-user-content="" title={picture ? t("Choose another picture") : undefined} onClick={() => input.current?.click()}>
        <strong>{title}</strong> <span className="slot-name">{picture ? picture.name : t("Choose a picture")}</span> {picture ? <small>{broken ? t("Could not be opened") : measured}</small> : null}
        <ImageUp size={18} aria-hidden="true" />
      </button>
      <input
        ref={input}
        type="file"
        hidden
        accept={imageEndings}
        data-slot={side}
        onChange={(event) => {
          const [file] = event.currentTarget.files ?? [];
          event.currentTarget.value = "";
          if (file) onFile(side, file);
        }}
      />
    </>
  );
}
