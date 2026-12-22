/** What the room hides: one line for each thing worth finding. */
import { kept } from "./kept";

const lines = {
  lamp: "Lights out. The televisions take it from here.",
  mask: "Two falls out of three, no time limit.",
  ball: "The ball from Stuff+ 2240. No sliders indoors, please.",
  egg: "You found the Easter egg. Literally. Put it back before they see you.",
  crate: "Still good, all of it. Rescuing food like this is what UxerSii is for.",
  disk: "It isn’t full. It’s messy. DiskFull can prove it.",
  notes: "Your own notes. The decision is still blank.",
  computer: "You looked behind the chair.",
  code: "Cheat code accepted. Extra lives are not on the résumé.",
};

export type Secret = keyof typeof lines;
export const secrets = Object.keys(lines) as Secret[];
const isSecret = (id: unknown): id is Secret => secrets.includes(id as Secret);

export const found = kept<Secret[]>("room.secrets", (stored) =>
  Array.isArray(stored) ? secrets.filter((id) => stored.includes(id)) : [],
);

/** Writes a secret down, and says what to tell whoever found it. */
export function find(id: string): string {
  if (!isSecret(id)) return "";
  const before = found.get();
  if (before.includes(id)) return lines[id];
  const now = [...before, id];
  found.set(now);
  const count = `Secret ${now.length} of ${secrets.length}.`;
  return now.length === secrets.length
    ? `${lines[id]} ${count} You check every detail. So does Sebastian.`
    : `${lines[id]} ${count}`;
}
