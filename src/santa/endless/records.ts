export const RECORD_KEY = 'santajump.endless.record.v1';
export type Score = { height: number; gifts: number };
type Store = Pick<Storage, 'getItem' | 'setItem'>;
const empty = (): Score => ({height: 0, gifts: 0});

export function readBest(source: () => Store): Score {
  try {
    const value = JSON.parse(source().getItem(RECORD_KEY) ?? 'null');
    if (value && Number.isSafeInteger(value.height) && value.height >= 0
      && Number.isSafeInteger(value.gifts) && value.gifts >= 0) {
      return {height: value.height, gifts: value.gifts};
    }
  } catch {
    // The game remains playable in private mode or with damaged storage.
  }
  return empty();
}

export function saveBest(source: () => Store, score: Score): {best: Score; improved: boolean; persisted: boolean} {
  const best = readBest(source);
  const improved = score.height > best.height || (score.height === best.height && score.gifts > best.gifts);
  if (!improved) return {best, improved: false, persisted: false};
  let persisted = false;
  try {
    source().setItem(RECORD_KEY, JSON.stringify(score));
    persisted = true;
  } catch {
    // Still show this run as a personal best for the current screen.
  }
  return {best: score, improved, persisted};
}
