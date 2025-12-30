export type ImageObject = {
  quality: string;
  url: string;
};

export type Song = {
  id: string;
  name: string;
  artists: string;
  album?: string;
  duration: number;
  image: ImageObject[];
  downloadUrl: { quality: string; url: string }[];
};

export type QueueItem = {
  id: string;
  song: Song;
};

export type RepeatMode = 'off' | 'one' | 'all';


