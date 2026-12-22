export const RECORD_KEY = 'santajump.endless.record.v1';
export const SOLO_RECORD_KEY = 'santajump.endless.solo-record.v1';
export type RunRecordKind = 'standard' | 'checkpoint' | 'practice';
export type Score = { height: number; gifts: number };
type Store = Pick<Storage, 'getItem' | 'setItem'>;
const empty = (): Score => ({height: 0, gifts: 0});

function readRecord(source: () => Store, key: string): Score {
  try {
    const value = JSON.parse(source().getItem(key) ?? 'null');
    if (value && Number.isSafeInteger(value.height) && value.height >= 0
      && Number.isSafeInteger(value.gifts) && value.gifts >= 0) {
      return {height: value.height, gifts: value.gifts};
    }
  } catch {
    // The game remains playable in private mode or with damaged storage.
  }
  return empty();
}

export function readBest(source: () => Store): Score { return readRecord(source, RECORD_KEY); }

const beats = (score: Score, best: Score) =>
  score.height > best.height || (score.height === best.height && score.gifts > best.gifts);

/** The old key preserves regular-run history; use it as a legacy fallback. */
export function readSoloBest(source: () => Store): Score {
  const regular = readBest(source), solo = readRecord(source, SOLO_RECORD_KEY);
  return beats(solo, regular) ? solo : regular;
}

function writeBest(source: () => Store, key: string, score: Score, best: Score) {
  if (!beats(score, best)) return {best, improved: false, persisted: false};
  let persisted = false;
  try {
    source().setItem(key, JSON.stringify(score));
    persisted = true;
  } catch {
    // Still show this run as a personal best for the current screen.
  }
  return {best: score, improved: true, persisted};
}

export function saveBest(source: () => Store, score: Score) {
  return writeBest(source, RECORD_KEY, score, readBest(source));
}

export function saveRunBest(source: () => Store, score: Score, previous: Score, kind: RunRecordKind) {
  if (kind === 'practice') return {best:previous, improved:false, persisted:false};
  const solo = writeBest(source, SOLO_RECORD_KEY, score, readSoloBest(source));
  if (kind === 'standard') {
    // Separately keep the best from a normal 0m start for future competition.
    const regular = saveBest(source, score);
    return {...solo, persisted:solo.persisted||(solo.improved&&regular.persisted)};
  }
  return solo;
}
