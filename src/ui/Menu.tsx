"use client";
import { type ReactNode, useId, useRef, useState } from "react";

export type MenuItem = {
  id: string;
  title: string;
  /** A second line that says more. */
  more?: string;
  icon: ReactNode;
  run: () => void;
};

type Props = {
  label: string;
  className?: string;
  button: ReactNode;
  items: readonly MenuItem[];
  /** Why the menu cannot be used now. */
  idle?: string;
  /** For menus that come in large numbers: the list is only made once somebody reaches for it. */
  lazy?: boolean;
  /** Below the actions. */
  children?: ReactNode;
};

/** A button that opens a list of actions. */
export function Menu({ label, className, button, items, idle, lazy = false, children }: Props) {
  const id = useId();
  const [made, setMade] = useState(!lazy);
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
      <button ref={opener} type="button" className={className} popoverTarget={id} aria-label={label} title={idle ?? label} disabled={idle !== undefined} onPointerEnter={() => setMade(true)} onFocus={() => setMade(true)}>
        {button}
      </button>
      <div ref={menu} id={id} popover="auto" className="menu" onToggle={(event) => (event.newState === "open" ? place() : undefined)}>
        {(made ? items : []).map((item) => (
          <button
            key={item.id}
            type="button"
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
        ))}
        {children}
      </div>
    </>
  );
}
