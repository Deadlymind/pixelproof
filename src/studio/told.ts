import { t } from "@/i18n";
import { toast } from "@/kit";

/** An error with a sentence for the person in front of the page. */
export class Told extends Error {}

export const noMemory = () => new Told(t("The pictures need more memory than this browser gives. Close other tabs or use smaller pictures."));

/**
 * What to say about any error. The browser's own ones are in English and meant
 * for programmers. With pixels that were read before, all that is left to go
 * wrong is the memory.
 */
export const messageOf = (error: unknown): string => (error instanceof Told ? error : noMemory()).message;

/** Does something that may fail, and says so when it does. */
export const attempt = (task: () => Promise<unknown>): void => {
  task().catch((error) => toast.error(messageOf(error)));
};
