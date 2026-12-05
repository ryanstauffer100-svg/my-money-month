// Small helpers shared by the budget files.

export const NAME_MAX_LENGTH = 30;

export function cleanName(name: string): string {
  return name.trim().slice(0, NAME_MAX_LENGTH);
}

let idCounter = 0;
export function makeId(): string {
  idCounter += 1;
  return `${Date.now().toString(36)}-${idCounter}-${Math.random().toString(36).slice(2, 8)}`;
}

/** Guesses whether a jar name is food or gas (used for new and upgraded jars). */
export function guessJarKind(name: string): 'food' | 'gas' | null {
  const n = name.toLowerCase();
  if (/grocer|food|meal|eat|lunch|snack/.test(n)) return 'food';
  if (/\bgas\b|fuel|petrol|gasoline/.test(n)) return 'gas';
  return null;
}
