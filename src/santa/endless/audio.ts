export type AudioMode = 'on' | 'quiet' | 'muted';
const MODE_KEY = 'santajump.endless.audio.v1';
type Store = Pick<Storage, 'getItem' | 'setItem'>;

export const VOLUME = {
  on: {bgm: .35, jump: .70, gift: .75, rescue: .78, unlock: .66},
  quiet: {bgm: 0, jump: .06, gift: .08, rescue: .08, unlock: .07},
  muted: {bgm: 0, jump: 0, gift: 0, rescue: 0, unlock: 0},
};

export function nextAudioMode(mode: AudioMode): AudioMode {
  return mode === 'on' ? 'quiet' : mode === 'quiet' ? 'muted' : 'on';
}

export function readAudioMode(source: () => Store): AudioMode {
  try {
    const mode = source().getItem(MODE_KEY);
    if (mode === 'quiet' || mode === 'muted') return mode;
  } catch {
    // Preferences are optional.
  }
  return 'on';
}

export function saveAudioMode(source: () => Store, mode: AudioMode) {
  try { source().setItem(MODE_KEY, mode); } catch { /* applies for this run */ }
}
