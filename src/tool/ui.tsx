import { useEffect, useRef, type ReactNode } from "react";
import { Upload, Download, RotateCcw } from "lucide-react";
import { t } from "@/i18n";
import "./workspace.css";
export function Work({
  title,
  subtitle,
  actions,
  children,
  onFiles,
  reset,
  error,
}: {
  title: string;
  subtitle: string;
  actions: ReactNode;
  children: ReactNode;
  onFiles: (files: File[]) => void;
  reset: () => void;
  error: string;
}) {
  useEffect(() => {
    function paste(event: ClipboardEvent) {
      if (!event.clipboardData?.files.length || event.defaultPrevented) return;
      const target = event.target;
      if (
        target instanceof HTMLElement &&
        (target.isContentEditable ||
          target.matches("textarea,input:not([type=range])"))
      )
        return;
      event.preventDefault();
      onFiles(Array.from(event.clipboardData.files));
    }
    window.addEventListener("paste", paste);
    return () => window.removeEventListener("paste", paste);
  }, [onFiles]);
  return (
    <section
      className="bench stack"
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        onFiles(Array.from(e.dataTransfer.files));
      }}
    >
      <div className="row bench-head">
        <div>
          <h1>{title}</h1>
          <p className="muted">{subtitle}</p>
        </div>
        <button
          type="button"
          className="btn"
          onClick={reset}
          title="Restore sample"
        >
          <RotateCcw size={15} />
          Sample
        </button>
        {actions}
      </div>
      {error && (
        <p className="bench-error" role="alert" translate="no">
          {t(error)}
        </p>
      )}
      {children}
    </section>
  );
}
export function UploadFile({
  label,
  accept,
  onFiles,
}: {
  label: string;
  accept: string;
  onFiles: (files: File[]) => void;
}) {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <>
      <input
        ref={ref}
        type="file"
        multiple
        accept={accept}
        aria-label={label}
        hidden
        onChange={(e) => {
          const files = Array.from(e.currentTarget.files ?? []);
          e.currentTarget.value = "";
          onFiles(files);
        }}
      />
      <button
        type="button"
        className="btn"
        onClick={() => ref.current?.click()}
        onDrop={(e) => {
          e.preventDefault();
          e.stopPropagation();
          onFiles(Array.from(e.dataTransfer.files));
        }}
      >
        <Upload size={16} />
        {label}
      </button>
    </>
  );
}
export function Save({
  children,
  onClick,
  disabled,
}: {
  children: ReactNode;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      className="btn primary"
      onClick={onClick}
      disabled={disabled}
    >
      <Download size={16} />
      {children}
    </button>
  );
}
export function save(
  data: Blob | string | Uint8Array,
  name: string,
  type = "application/octet-stream",
) {
  const link = document.createElement("a");
  link.download = name;
  link.href = URL.createObjectURL(
    data instanceof Blob
      ? data
      : new Blob([typeof data === "string" ? data : new Uint8Array(data)], {
          type,
        }),
  );
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
}
export async function png(canvas: HTMLCanvasElement, name: string) {
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve),
  );
  if (!blob) throw Error("Could not export PNG. Try a smaller image.");
  save(blob, name + ".png");
}
export const images = "image/png,image/jpeg,image/webp";
const imageRequirements = "Choose a PNG, JPG or WebP file up to 32 MB.";
export async function imageFile(file: File, limit = 2600) {
  if (!images.split(",").includes(file.type) || file.size > 32e6)
    throw Error(imageRequirements);
  const image = await createImageBitmap(file).catch(() => {
    throw Error("Unable to open this file.");
  });
  try {
    const scale = Math.min(1, limit / Math.max(image.width, image.height));
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(image.width * scale));
    c.height = Math.max(1, Math.round(image.height * scale));
    const context = c.getContext("2d");
    if (!context) throw Error("Unable to open this file.");
    context.imageSmoothingQuality = "high";
    context.drawImage(image, 0, 0, c.width, c.height);
    return {
      canvas: c,
      originalWidth: image.width,
      originalHeight: image.height,
    };
  } finally {
    image.close();
  }
}
export function range(x: number, min: number, max: number) {
  return Math.min(max, Math.max(min, x));
}
export function Field({
  label,
  children,
}: {
  label: ReactNode;
  children: ReactNode;
}) {
  return (
    <label className="bench-field">
      {label}
      {children}
    </label>
  );
}
export function Tabs({
  active,
  choose,
  items,
}: {
  active: string;
  choose: (v: string) => void;
  items: string[];
}) {
  return (
    <div className="seg">
      {items.map((i) => (
        <button
          type="button"
          aria-pressed={i === active}
          key={i}
          onClick={() => choose(i)}
        >
          {i}
        </button>
      ))}
    </div>
  );
}
export function describe(e: unknown) {
  if (e instanceof Error && e.message === imageRequirements)
    return e.message;
  return "Unable to open this file.";
}
