import type { View } from "./views";

const before = "#007fa8";
const after = "#d6006c";

/** What each view does to a picture, in the colours of the two sides. */
export function ViewIcon({ view }: { view: View }) {
  return (
    <svg className="view-icon" viewBox="0 0 22 22" width={22} height={22} aria-hidden="true">
      {view === "split" ? (
        <>
          <path d="M2 2h9v18H2z" fill={before} />
          <path d="M11 2h9v18h-9z" fill={after} />
          <path d="M11 0v22" stroke="currentColor" strokeWidth={2} />
        </>
      ) : view === "blend" ? (
        <>
          <path d="M1.5 1.5h13v13h-13z" fill={before} />
          <path d="M7.5 7.5h13v13h-13z" fill={after} />
          <path d="M7.5 7.5h7v7h-7z" fill="#6b408a" />
        </>
      ) : view === "overlay" ? (
        <g fill="none" strokeWidth={2.4}>
          <path d="M2.2 2.2h13v13h-13z" stroke={before} />
          <path d="M6.8 6.8h13v13h-13z" stroke={after} />
        </g>
      ) : view === "difference" ? (
        <>
          <path d="M2 2h18v18H2z" fill="#c3c8d1" />
          <path d="M9 10h8v7H9z" fill={after} />
        </>
      ) : (
        <>
          <path d="M2 2h18v18H2z" fill="#15151a" stroke="currentColor" strokeWidth={1.4} />
          <path d="M9 10h8v7H9z" fill="#ffffff" />
        </>
      )}
    </svg>
  );
}
