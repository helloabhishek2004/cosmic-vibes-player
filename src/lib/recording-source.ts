import client from "@/api/client";
import { findMatchingAudio } from "@/lib/audius";
import type { ApiTrack } from "@/lib/map-song";
import type { Song } from "@/types/song";

export async function resolveRecordingSource(
  song: Song,
  signal: AbortSignal,
): Promise<Song | null> {
  const match = await findMatchingAudio(song, signal);
  if (match?.mp3Source || signal.aborted || (song.isrc && song.duration !== "0:00")) return match;

  const metadata = await client
    .get<ApiTrack>(`/song/${encodeURIComponent(song.id)}`, {
      signal,
      timeout: 5_000,
    })
    .then(
      (response) => response.data,
      () => null,
    );

  if (!metadata || metadata.videoId !== song.id || signal.aborted) return match;
  const duration =
    song.duration === "0:00" && metadata.duration ? metadata.duration : song.duration;
  const isrc = song.isrc || metadata.isrc;
  if (duration === song.duration && isrc === song.isrc) return match;
  return (await findMatchingAudio({ ...song, duration, isrc }, signal)) ?? match;
}
