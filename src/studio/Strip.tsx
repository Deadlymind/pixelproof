"use client";
import { ArrowLeftRight, ImageUp } from "lucide-react";
import { type ReactNode, useRef } from "react";
import type { Side } from "../engine/match";
import type { Size } from "../engine/frame";
import { t } from "@/i18n";
import { imageEndings } from "./gather";
import type { Sizes } from "./useProof";
import type { Picture } from "./work";

type Props = {
  a: Picture | null;
  b: Picture | null;
  /** The sizes of the two files, once they are open. */
  sizes: Sizes | null;
  /** What went wrong with one of the two. */
  broken: Side | null;
  onFile: (side: Side, file: File) => void;
  onSwap: () => void;
  /** Goes before the two pictures: the way back to a whole set. */
  children?: ReactNode;
};

/** The two pictures by name, on their colours. A click puts another picture in its place. */
export function Strip({ a, b, sizes, broken, onFile, onSwap, children }: Props) {
  return (
    <div className="strip-top">
      {children}
      <div className="pair-names">
        <Slot side="a" picture={a} size={sizes?.a ?? null} broken={broken === "a"} onFile={onFile} />
        <button type="button" className="swap" aria-label="Swap before and after" title="Swap before and after" onClick={onSwap}>
          <ArrowLeftRight size={19} aria-hidden="true" />
        </button>
        <Slot side="b" picture={b} size={sizes?.b ?? null} broken={broken === "b"} onFile={onFile} />
      </div>
    </div>
  );
}

function Slot({ side, picture, size, broken, onFile }: { side: Side; picture: Picture | null; size: Size | null; broken: boolean; onFile: Props["onFile"] }) {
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
