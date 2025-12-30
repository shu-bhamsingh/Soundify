import { create } from 'zustand';
import { Audio, type AVPlaybackStatusSuccess } from 'expo-av';

import type { QueueItem, RepeatMode, Song } from '../types/music';
import {
  loadLastSong,
  loadModes,
  loadPosition,
  loadQueue,
  saveLastSong,
  saveModes,
  savePosition,
  saveQueue,
} from '../utils/storage';

type PlayerState = {
  sound: Audio.Sound | null;
  queue: QueueItem[];
  currentIndex: number;
  isPlaying: boolean;
  isBuffering: boolean;
  shuffle: boolean;
  repeatMode: RepeatMode;
  positionMillis: number;
  durationMillis: number;
  isHydrated: boolean;
};

type PlayerActions = {
  hydrate: () => Promise<void>;
  loadAndPlay: (song: Song, queueOverride?: QueueItem[]) => Promise<void>;
  play: () => Promise<void>;
  pause: () => Promise<void>;
  togglePlayPause: () => Promise<void>;
  seekTo: (positionMillis: number) => Promise<void>;
  next: () => Promise<void>;
  previous: () => Promise<void>;
  addToQueue: (song: Song) => void;
  removeFromQueue: (id: string) => void;
  moveQueueItem: (from: number, to: number) => void;
  setShuffle: (value: boolean) => void;
  cycleRepeatMode: () => void;
  onStatusUpdate: (status: AVPlaybackStatusSuccess) => void;
};

export type PlayerStore = PlayerState & PlayerActions;

let soundRef: Audio.Sound | null = null;

async function ensureAudioMode() {
  await Audio.setAudioModeAsync({
    staysActiveInBackground: true,
    allowsRecordingIOS: false,
    playsInSilentModeIOS: true,
    shouldDuckAndroid: true,
    playThroughEarpieceAndroid: false,
    interruptionModeIOS: Audio.INTERRUPTION_MODE_IOS_DO_NOT_MIX,
    interruptionModeAndroid: Audio.INTERRUPTION_MODE_ANDROID_DO_NOT_MIX,
  });
}

export const usePlayerStore = create<PlayerStore>((set, get) => ({
  sound: null,
  queue: [],
  currentIndex: -1,
  isPlaying: false,
  isBuffering: false,
  shuffle: false,
  repeatMode: 'off',
  positionMillis: 0,
  durationMillis: 0,
  isHydrated: false,

  hydrate: async () => {
    const [queue, lastSong, position, modes] = await Promise.all([
      loadQueue(),
      loadLastSong(),
      loadPosition(),
      loadModes(),
    ]);

    const nextQueue = queue ?? [];
    let currentIndex = -1;

    if (lastSong) {
      const existingIndex = nextQueue.findIndex((item) => item.song.id === lastSong.id);
      if (existingIndex >= 0) {
        currentIndex = existingIndex;
      } else {
        const item = { id: lastSong.id, song: lastSong };
        nextQueue.unshift(item);
        currentIndex = 0;
      }
    }

    set({
      queue: nextQueue,
      currentIndex,
      positionMillis: position ?? 0,
      shuffle: modes?.shuffle ?? false,
      repeatMode: modes?.repeatMode ?? 'off',
      isHydrated: true,
    });
  },

  loadAndPlay: async (song, queueOverride) => {
    await ensureAudioMode();

    const currentSound = soundRef;
    if (currentSound) {
      await currentSound.unloadAsync();
    }

    const sound = new Audio.Sound();
    soundRef = sound;

    const quality320 = song.downloadUrl.find((d) => d.quality === '320kbps') ?? song.downloadUrl[0];
    await sound.loadAsync(
      { uri: quality320.url },
      { shouldPlay: true, progressUpdateIntervalMillis: 500 },
      true,
    );

    sound.setOnPlaybackStatusUpdate((status) => {
      if (!status.isLoaded) return;
      get().onStatusUpdate(status);
    });

    let queue = get().queue;
    let currentIndex = get().currentIndex;

    if (queueOverride) {
      queue = queueOverride;
      currentIndex = queue.findIndex((q) => q.song.id === song.id);
    } else {
      const existingIndex = queue.findIndex((q) => q.song.id === song.id);
      if (existingIndex >= 0) {
        currentIndex = existingIndex;
      } else {
        const item: QueueItem = { id: song.id, song };
        queue = [...queue, item];
        currentIndex = queue.length - 1;
      }
    }

    set({
      sound,
      queue,
      currentIndex,
      isPlaying: true,
      isBuffering: false,
      positionMillis: 0,
    });

    await Promise.all([
      saveQueue(queue),
      saveLastSong(song),
      savePosition(0),
      saveModes({ shuffle: get().shuffle, repeatMode: get().repeatMode }),
    ]);
  },

  play: async () => {
    const sound = soundRef;
    if (!sound) return;
    await sound.playAsync();
    set({ isPlaying: true });
  },

  pause: async () => {
    const sound = soundRef;
    if (!sound) return;
    await sound.pauseAsync();
    set({ isPlaying: false });
  },

  togglePlayPause: async () => {
    const { isPlaying, play, pause } = get();
    if (isPlaying) {
      await pause();
    } else {
      await play();
    }
  },

  seekTo: async (positionMillis: number) => {
    const sound = soundRef;
    if (!sound) return;
    await sound.setPositionAsync(positionMillis);
    set({ positionMillis });
    await savePosition(positionMillis);
  },

  next: async () => {
    const { queue, currentIndex, repeatMode, shuffle } = get();
    if (queue.length === 0) return;

    let nextIndex = currentIndex;

    if (repeatMode === 'one' && currentIndex >= 0) {
      await get().seekTo(0);
      await get().play();
      return;
    }

    if (shuffle) {
      const indices = queue.map((_, i) => i).filter((i) => i !== currentIndex);
      nextIndex = indices[Math.floor(Math.random() * indices.length)];
    } else {
      nextIndex = currentIndex + 1;
      if (nextIndex >= queue.length) {
        if (repeatMode === 'all') {
          nextIndex = 0;
        } else {
          set({ isPlaying: false });
          return;
        }
      }
    }

    const nextSong = queue[nextIndex].song;
    await get().loadAndPlay(nextSong, queue);
  },

  previous: async () => {
    const { queue, currentIndex } = get();
    if (queue.length === 0) return;

    let prevIndex = currentIndex - 1;
    if (prevIndex < 0) {
      prevIndex = 0;
    }
    const prevSong = queue[prevIndex].song;
    await get().loadAndPlay(prevSong, queue);
  },

  addToQueue: (song) => {
    const { queue } = get();
    if (queue.some((q) => q.song.id === song.id)) return;
    const item: QueueItem = { id: song.id, song };
    const nextQueue = [...queue, item];
    set({ queue: nextQueue });
    void saveQueue(nextQueue);
  },

  removeFromQueue: (id: string) => {
    const { queue, currentIndex } = get();
    const nextQueue = queue.filter((q) => q.id !== id);
    let nextIndex = currentIndex;
    const removedIndex = queue.findIndex((q) => q.id === id);

    if (removedIndex >= 0) {
      if (removedIndex < currentIndex) {
        nextIndex = currentIndex - 1;
      } else if (removedIndex === currentIndex) {
        nextIndex = -1;
      }
    }

    set({ queue: nextQueue, currentIndex: nextIndex });
    void saveQueue(nextQueue);
  },

  moveQueueItem: (from, to) => {
    const { queue, currentIndex } = get();
    const next = [...queue];
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item);

    let nextIndex = currentIndex;
    if (from === currentIndex) {
      nextIndex = to;
    } else if (from < currentIndex && to >= currentIndex) {
      nextIndex = currentIndex - 1;
    } else if (from > currentIndex && to <= currentIndex) {
      nextIndex = currentIndex + 1;
    }

    set({ queue: next, currentIndex: nextIndex });
    void saveQueue(next);
  },

  setShuffle: (value: boolean) => {
    set({ shuffle: value });
    const { repeatMode } = get();
    void saveModes({ shuffle: value, repeatMode });
  },

  cycleRepeatMode: () => {
    const current = get().repeatMode;
    const next: RepeatMode = current === 'off' ? 'one' : current === 'one' ? 'all' : 'off';
    set({ repeatMode: next });
    const { shuffle } = get();
    void saveModes({ shuffle, repeatMode: next });
  },

  onStatusUpdate: (status) => {
    set({
      positionMillis: status.positionMillis ?? 0,
      durationMillis: status.durationMillis ?? 0,
      isPlaying: status.isPlaying,
      isBuffering: status.isBuffering ?? false,
    });

    if (status.didJustFinish && !status.isLooping) {
      void get().next();
    }

    void savePosition(status.positionMillis ?? 0);
  },
}));


