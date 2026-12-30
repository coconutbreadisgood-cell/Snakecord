import { supabase } from './supabase';

/**
 * Listen-along. Everyone in a voice channel plays the same YouTube video in
 * their own browser; only the queue and play position are shared, over the
 * voice room's Realtime channel. Nothing is downloaded or re-streamed.
 */

export interface Track {
  key: string;
  videoId: string;
  title?: string;
}

export interface MusicState {
  queue: Track[]; // the first track is the one playing
  playing: boolean;
  position: number; // seconds into the track at time `at`
  at: number; // this browser's clock
  rev: number;
  from: string;
}

const empty: MusicState = { queue: [], playing: false, position: 0, at: 0, rev: 0, from: '' };

let state = empty;
let room: any = null;
let me = '';
let listeners: ((s: MusicState) => void)[] = [];

const set = (next: MusicState) => {
  state = next;
  listeners.forEach(listener => listener(state));
};

export const getMusicState = () => state;

export const onMusicChange = (listener: (s: MusicState) => void) => {
  listeners.push(listener);
  return () => {
    listeners = listeners.filter(l => l !== listener);
  };
};

export const currentPosition = () =>
  state.playing ? state.position + (Date.now() - state.at) / 1000 : state.position;

const send = () => {
  if (!room) return;
  const { queue, playing, rev, from } = state;
  // Send the position as of now, so different computer clocks do not matter
  void room.send({
    type: 'broadcast',
    event: 'music',
    payload: { queue, playing, rev, from, position: currentPosition() }
  });
};

const change = (next: Partial<MusicState>) => {
  set({ ...state, position: currentPosition(), at: Date.now(), ...next, rev: state.rev + 1, from: me });
  send();
};

/** Must be called before the room is subscribed. */
export const attachMusic = (channel: any, userId: string) => {
  room = channel;
  me = userId;
  channel
    .on('broadcast', { event: 'music' }, ({ payload }: any) => {
      const newer = payload.rev > state.rev || (payload.rev === state.rev && payload.from > state.from);
      if (newer) set({ ...payload, at: Date.now() });
    })
    // Catch newcomers up
    .on('presence', { event: 'join' }, ({ key }: any) => {
      if (key !== me && state.rev) send();
    });
};

export const resetMusic = () => {
  room = null;
  set(empty);
};

export const parseVideoId = (link: string) => {
  const match = link
    .trim()
    .match(
      /^(?:https?:\/\/)?(?:www\.|m\.|music\.)?(?:youtube\.com\/(?:watch\?(?:[^#]*&)?v=|shorts\/|live\/|embed\/)|youtu\.be\/)([A-Za-z0-9_-]{11})(?![A-Za-z0-9_-])/
    );
  return match ? match[1] : '';
};

export interface SearchResult {
  videoId: string;
  title: string;
  channel: string;
}

export const searchSongs = async (q: string): Promise<SearchResult[]> => {
  const { data, error } = await supabase.functions.invoke('youtube-search', { body: { q } });
  if (error) throw new Error('Search is unavailable. Paste a link instead.');
  if (data.error) throw new Error(data.error);
  return data.results;
};

export const addTrack = (videoId: string, title?: string) => {
  const track = { key: `${Date.now()}-${Math.random()}`, videoId, title };
  if (state.queue.length) change({ queue: [...state.queue, track] });
  else change({ queue: [track], playing: true, position: 0 });
};

export const togglePlay = () => change({ playing: !state.playing });

/** Ignored unless `key` is still the current track, so two listeners cannot skip twice. */
export const nextTrack = (key: string) => {
  if (!state.queue.length || state.queue[0].key !== key) return;
  const queue = state.queue.slice(1);
  change({ queue, playing: queue.length > 0, position: 0 });
};
