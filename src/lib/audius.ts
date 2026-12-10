import type { Song } from "@/types/song";

const API = "https://api.audius.co/v1";
const TRACK_ID = /^audius-([A-Za-z0-9]{5,16})$/;

type AudiusTrack = {
  id: string;
  title: string;
  duration: number;
  genre?: string;
  release_date?: string;
  artwork?: { "150x150"?: string; "480x480"?: string };
  user?: { name?: string };
  is_streamable?: boolean;
  is_downloadable?: boolean;
  is_unlisted?: boolean;
  is_original_available?: boolean;
  access?: { stream?: boolean; download?: boolean };
};

async function catalogRequest<T>(path: string, signal?: AbortSignal): Promise<T | null> {
  const timeout = AbortSignal.timeout(12_000);
  const response = await fetch(`${API}/tracks${path}`, {
    signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
  });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`Audius returned HTTP ${response.status}`);
  const { data } = (await response.json()) as { data: T };
  return data;
}

function mapTrack(track: AudiusTrack): Song {
  const seconds = Math.max(0, Math.floor(track.duration || 0));
  return {
    id: `audius-${track.id}`,
    title: track.title,
    artist: track.user?.name || "Unknown artist",
    album: "Single",
    duration: `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`,
    year: Number(track.release_date?.slice(0, 4)) || new Date().getFullYear(),
    genre: [track.genre || "Music"],
    thumbnailUrl: track.artwork?.["480x480"] || track.artwork?.["150x150"] || "/placeholder.svg",
    previewUrl: `${API}/tracks/${track.id}/stream`,
    downloadUrl: track.is_downloadable && track.is_original_available && track.access?.download !== false
      ? `${API}/tracks/${track.id}/download`
      : undefined,
  };
}

function isPlayable(track: AudiusTrack): boolean {
  return TRACK_ID.test(`audius-${track.id}`) && !!track.title &&
    track.is_streamable !== false && track.access?.stream !== false;
}

export async function getTrendingTracks(signal: AbortSignal): Promise<Song[]> {
  const tracks = await catalogRequest<AudiusTrack[]>("/trending?limit=24", signal);
  return (tracks ?? []).filter((track) => isPlayable(track) && !track.is_unlisted).map(mapTrack);
}

export async function searchAudius(query: string, signal: AbortSignal): Promise<Song[]> {
  const params = new URLSearchParams({ query, limit: "24" });
  const tracks = await catalogRequest<AudiusTrack[]>(`/search?${params}`, signal);
  return (tracks ?? []).filter((track) => isPlayable(track) && !track.is_unlisted).map(mapTrack);
}

export async function getAudiusTrack(songId: string): Promise<Song | null> {
  const id = TRACK_ID.exec(songId)?.[1];
  if (!id) return null;
  const track = await catalogRequest<AudiusTrack>(`/${id}`);
  return track && isPlayable(track) ? mapTrack(track) : null;
}
