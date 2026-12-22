"use client";
// Hands pictures from one page of the app to the next: the home page puts
// them down here, the editor picks them up.
import { readKey, removeKey, writeKey } from "@/kit";
import type { Found } from "./gather";

const key = "inbox";
/** What has been lying here longer belongs to a visit that never arrived. */
const fresh = 10 * 60_000;

export const leave = (found: readonly Found[]): Promise<unknown> => writeKey(key, { at: Date.now(), found });

export async function collect(): Promise<Found[]> {
  const kept = await readKey<{ at: number; found: Found[] }>(key);
  await removeKey(key);
  return kept && Date.now() - kept.at < fresh ? kept.found : [];
}
