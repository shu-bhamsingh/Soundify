import AsyncStorage from '@react-native-async-storage/async-storage';
import type { QueueItem, RepeatMode, Song } from '../types/music';

const QUEUE_KEY = '@soundify/queue';
const LAST_SONG_KEY = '@soundify/last-song';
const POSITION_KEY = '@soundify/position';
const MODES_KEY = '@soundify/modes';

type ModesState = {
  shuffle: boolean;
  repeatMode: RepeatMode;
};

export async function saveQueue(queue: QueueItem[]) {
  await AsyncStorage.setItem(QUEUE_KEY, JSON.stringify(queue));
}

export async function loadQueue(): Promise<QueueItem[]> {
  const raw = await AsyncStorage.getItem(QUEUE_KEY);
  return raw ? (JSON.parse(raw) as QueueItem[]) : [];
}

export async function saveLastSong(song: Song | null) {
  if (!song) {
    await AsyncStorage.removeItem(LAST_SONG_KEY);
    return;
  }
  await AsyncStorage.setItem(LAST_SONG_KEY, JSON.stringify(song));
}

export async function loadLastSong(): Promise<Song | null> {
  const raw = await AsyncStorage.getItem(LAST_SONG_KEY);
  return raw ? (JSON.parse(raw) as Song) : null;
}

export async function savePosition(positionMillis: number) {
  await AsyncStorage.setItem(POSITION_KEY, JSON.stringify(positionMillis));
}

export async function loadPosition(): Promise<number | null> {
  const raw = await AsyncStorage.getItem(POSITION_KEY);
  return raw ? (JSON.parse(raw) as number) : null;
}

export async function saveModes(modes: ModesState) {
  await AsyncStorage.setItem(MODES_KEY, JSON.stringify(modes));
}

export async function loadModes(): Promise<ModesState | null> {
  const raw = await AsyncStorage.getItem(MODES_KEY);
  return raw ? (JSON.parse(raw) as ModesState) : null;
}


