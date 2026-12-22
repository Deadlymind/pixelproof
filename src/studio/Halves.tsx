"use client";
import { ImageUp, RotateCcw } from "lucide-react";
import { useEffect, useRef } from "react";
import type { Side } from "../engine/match";
import { t } from "@/i18n";
import type { Opened } from "./pictures";
import type { Half, Trouble } from "./useProof";
import type { Pair } from "./work";

type Props = { pair: Pair; half: Half | null; trouble: Trouble | null; onPick: (side: Side) => void; onRetry: () => void };

/** A pair with a gap in it: the picture that is there on its own field, and on the other one what to do next. */
export function Halves({ pair, half, trouble, onPick, onRetry }: Props) {
  if (trouble && !trouble.side) {
    return (
      <div className="halves over-stage" data-stopped="" data-user-content="">
        <div>
          <div className="invite">
            <h2>{t("The comparison stopped")}</h2>
            <p>{trouble.text}</p>
            <button type="button" className="button" onClick={onRetry}>
              <RotateCcw size={19} aria-hidden="true" />
              {t("Try again")}
            </button>
          </div>
        </div>
      </div>
    );
  }
  const none = !pair.a && !pair.b;
  const field = (side: Side) => {
    const wrong = trouble?.side === side;
    if (half?.side === side && !wrong) return <Still picture={half.picture} />;
    const title = wrong ? t("This picture could not be opened") : side === "a" ? (none ? t("The earlier picture") : t("The earlier picture is missing")) : none ? t("The later picture") : t("Now the later picture");
    return (
      <div className="invite">
        <h2>{title}</h2>
        {wrong ? <p>{trouble?.text}</p> : <p className="by-mouse">{t("Drop it here, paste it or choose a file.")}</p>}
        <button type="button" className="button" onClick={() => onPick(side)}>
          <ImageUp size={19} aria-hidden="true" />
          {wrong ? t("Choose another picture") : side === "a" ? t("Choose the earlier picture") : t("Choose the later picture")}
        </button>
      </div>
    );
  };
  return (
    <div className="halves over-stage" data-user-content="" key={pair.id}>
      <div data-side="a">{field("a")}</div>
      <div data-side="b">{field("b")}</div>
    </div>
  );
}

function Still({ picture }: { picture: Opened }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const element = canvas.current;
    if (!element) return;
    const scale = Math.min(1, 2000 / Math.max(picture.width, picture.height));
    element.width = Math.max(1, Math.round(picture.width * scale));
    element.height = Math.max(1, Math.round(picture.height * scale));
    const c = element.getContext("2d");
    if (!c) return;
    c.imageSmoothingQuality = "high";
    c.drawImage(picture.source, 0, 0, element.width, element.height);
  }, [picture]);
  return <canvas ref={canvas} />;
}
