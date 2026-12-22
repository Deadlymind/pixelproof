"use client";
import { type ReactNode, useId, useRef } from "react";

export type MenuItem = {
  id: string;
  title: string;
  /** A second line that says more. */
  more?: string;
  icon: ReactNode;
  run: () => void;
  disabled?: boolean;
};

/** A button that opens a list of actions. On a phone the list comes up from the bottom of the screen. */
export function Menu({ label, className, button, items, children }: { label: string; className?: string; button: ReactNode; items: readonly (MenuItem | false)[]; children?: ReactNode }) {
  const id = useId();
  const menu = useRef<HTMLDivElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  // Below the button if there is room, above it if not, and never outside of the window.
  const place = () => {
    const box = opener.current?.getBoundingClientRect();
    const list = menu.current;
    if (!box || !list) return;
    const { offsetWidth: width, offsetHeight: height } = list;
    const below = box.bottom + 8 + height <= window.innerHeight;
    list.style.top = `${Math.max(8, below ? box.bottom + 8 : box.top - 8 - height)}px`;
    list.style.left = `${Math.min(Math.max(8, box.right - width), window.innerWidth - width - 8)}px`;
  };
  return (
    <>
      <button ref={opener} type="button" className={className} popoverTarget={id} aria-label={label} title={label}>
        {button}
      </button>
      <div ref={menu} id={id} popover="auto" className="menu" onToggle={(event) => (event.newState === "open" ? place() : undefined)}>
        {items.map((item) =>
          item ? (
            <button
              key={item.id}
              type="button"
              disabled={item.disabled}
              onClick={() => {
                menu.current?.hidePopover();
                item.run();
              }}
            >
              {item.icon}
              <span data-user-content="">
                <strong>{item.title}</strong>
                {item.more ? <small>{item.more}</small> : null}
              </span>
            </button>
          ) : null,
        )}
        {children}
      </div>
    </>
  );
}
