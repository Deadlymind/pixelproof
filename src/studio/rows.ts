/** Brings the chosen row of a list into view. Only the panel moves, never the page. */
export function showChosen(list: HTMLElement | null): void {
  const row = list?.querySelector<HTMLElement>("[data-on]");
  const box = row?.closest<HTMLElement>("[data-scrolls]");
  if (!row || !box?.clientHeight) return;
  const [here, room] = [row.getBoundingClientRect(), box.getBoundingClientRect()];
  if (here.top < room.top || here.height > room.height) box.scrollBy({ top: here.top - room.top - 8 });
  else if (here.bottom > room.bottom) box.scrollBy({ top: Math.min(here.top - room.top - 8, here.bottom - room.bottom + 8) });
}
