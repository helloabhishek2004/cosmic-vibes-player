import type { Song } from "@/types/song";

import { YOUTUBE_ID } from "@/lib/youtube-link";

export { YOUTUBE_ID };

export type ApiTrack = {
  videoId: string;
  title: string;
  artist: string;
  album?: string;
  musicVideoType?: string;
  duration?: string;
  thumbnail?: string;
  year?: number;
  isrc?: string;
};

export function mapApiTrackToSong(item: ApiTrack): Song {
  return {
    id: item.videoId,
    title: item.title,
    artist: item.artist,
    album: item.album || "Single",
    musicVideoType: item.musicVideoType,
    duration: item.duration || "0:00",
    year: item.year || new Date().getFullYear(),
    genre: ["Music"],
    thumbnailUrl: item.thumbnail || "/placeholder.svg",
    previewUrl: "",
    isrc: item.isrc,
    youtubeUrl: `https://music.youtube.com/watch?v=${item.videoId}`,
  };
}

export function mapApiTracks(items: ApiTrack[]): Song[] {
  return items.filter((item) => YOUTUBE_ID.test(item.videoId)).map(mapApiTrackToSong);
}
