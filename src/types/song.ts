export type Song = {
  id: string;
  title: string;
  artist: string;
  album: string;
  duration: string;
  year: number;
  genre: string[];
  thumbnailUrl: string;
  previewUrl: string;
  downloadUrl?: string;
  mp3Source?: { url: string; durationSeconds: number };
  musicVideoType?: string;
  youtubeUrl?: string;
  isrc?: string;
};
