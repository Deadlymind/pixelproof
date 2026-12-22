// Collects pictures from a drop or a file field, folders included.
export type Found = {
  /** The name with its folders, such as "before/settings/home.png". */
  path: string;
  file: File;
};

export const imageEndings = ".png,.jpg,.jpeg,.webp,.avif,.gif,.bmp,.svg";
/** These leave faint specks around edges, because they save what the eye hardly sees less exactly. */
export const isLossy = (name: string): boolean => /\.(jpe?g|webp|avif)$/i.test(name);
export const isImage = ({ name, type }: { name: string; type: string }): boolean => type.startsWith("image/") || imageEndings.split(",").some((ending) => name.toLowerCase().endsWith(ending));
/** Files that systems leave in folders by themselves. */
const isJunk = (name: string): boolean => name.startsWith(".") || name === "Thumbs.db" || name === "desktop.ini";

const entriesOf = (data: DataTransfer): FileSystemEntry[] =>
  [...data.items].flatMap((item) => {
    const entry = item.kind === "file" ? item.webkitGetAsEntry?.() : null;
    return entry ? [entry] : [];
  });

export const hasFolder = (data: DataTransfer | null): boolean => (data ? entriesOf(data).some((entry) => entry.isDirectory) : false);

async function walk(entry: FileSystemEntry, found: Found[]): Promise<void> {
  if (entry.isFile) {
    if (isJunk(entry.name)) return;
    const file = await new Promise<File>((resolve, reject) => (entry as FileSystemFileEntry).file(resolve, reject));
    found.push({ path: entry.fullPath.replace(/^\//, ""), file });
    return;
  }
  const reader = (entry as FileSystemDirectoryEntry).createReader();
  // A folder comes in portions, until one is empty.
  for (;;) {
    const portion = await new Promise<FileSystemEntry[]>((resolve, reject) => reader.readEntries(resolve, reject));
    if (!portion.length) return;
    for (const child of portion) await walk(child, found);
  }
}

/** Everything that was dropped, with the contents of folders. Call it during the drop: the list is empty a moment later. */
export function fromDrop(data: DataTransfer): Promise<Found[]> {
  const entries = entriesOf(data);
  // A picture that is dragged over from another page has no entry of its own.
  if (!entries.length) return Promise.resolve(fromField([...data.files]));
  const found: Found[] = [];
  return entries.reduce((before, entry) => before.then(() => walk(entry, found)), Promise.resolve()).then(() => found);
}

export const fromField = (files: Iterable<File>): Found[] => [...files].filter(({ name }) => !isJunk(name)).map((file) => ({ path: file.webkitRelativePath || file.name, file }));
