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
  user?: { name?: string; is_verified?: boolean };
  isrc?: string;
  description?: string;
  ddex_app?: string;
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
  const streamUrl = `${API}/tracks/${track.id}/stream`;
  const canDownload = track.is_downloadable && track.is_original_available &&
    track.access?.download !== false && Number.isFinite(track.duration) && seconds > 0;
  return {
    id: `audius-${track.id}`,
    title: track.title,
    artist: track.user?.name || "Unknown artist",
    album: "Single",
    duration: `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`,
    year: Number(track.release_date?.slice(0, 4)) || new Date().getFullYear(),
    genre: [track.genre || "Music"],
    thumbnailUrl: track.artwork?.["480x480"] || track.artwork?.["150x150"] || "/placeholder.svg",
    previewUrl: streamUrl,
    downloadUrl: canDownload ? `${API}/tracks/${track.id}/download` : undefined,
    mp3Source: canDownload ? { url: streamUrl, durationSeconds: track.duration } : undefined,
  };
}

function isPlayable(track: AudiusTrack): boolean {
  return TRACK_ID.test(`audius-${track.id}`) && !!track.title &&
    track.is_streamable !== false && track.access?.stream !== false;
}

function titleKey(value: string): string {
  return value.normalize("NFKC").toLowerCase().replace(/\s+/g, " ").trim();
}

function durationSeconds(duration: string): number {
  return duration.split(":").reduce((seconds, part) => seconds * 60 + Number(part), 0);
}

function linksToVideo(description: string, videoId: string): boolean {
  for (const link of description.matchAll(/https?:\/\/[^\s<>"')]+/gi)) {
    try {
      const url = new URL(link[0]);
      if (url.hostname === "youtu.be" && url.pathname === "/" + videoId) return true;
      if (["www.youtube.com", "youtube.com", "music.youtube.com"].includes(url.hostname)
        && url.pathname === "/watch" && url.searchParams.get("v") === videoId) return true;
    } catch {
      continue;
    }
  }
  return false;
}

function matchesRecording(source: AudiusTrack, song: Song): boolean {
  const seconds = durationSeconds(song.duration);
  if (!seconds || !Number.isFinite(source.duration) || Math.abs(source.duration - seconds) > 2) return false;

  const isrc = source.isrc?.replace(/-/g, "").toUpperCase();
  if (song.isrc && isrc) return song.isrc === isrc && Boolean(source.ddex_app || source.user?.is_verified);

  return source.user?.is_verified === true &&
    titleKey(source.title) === titleKey(song.title) &&
    titleKey(source.user.name || "") === titleKey(song.artist) &&
    linksToVideo(source.description || "", song.id);
}

export async function findMatchingAudio(song: Song, signal: AbortSignal): Promise<Song | null> {
  const params = new URLSearchParams({ query: song.title + " " + song.artist, limit: "12" });
  const tracks = await catalogRequest<AudiusTrack[]>("/search?" + params, signal);
  const matches = (tracks ?? []).filter((track) =>
    isPlayable(track) && !track.is_unlisted && matchesRecording(track, song),
  );
  const candidates = matches.map(mapTrack);
  const match = candidates.find((track) => track.downloadUrl) ?? candidates[0];
  return match ? { ...song, previewUrl: match.previewUrl, downloadUrl: match.downloadUrl, mp3Source: match.mp3Source } : null;
}

export async function getAudiusTrack(songId: string): Promise<Song | null> {
  const id = TRACK_ID.exec(songId)?.[1];
  if (!id) return null;
  const track = await catalogRequest<AudiusTrack>(`/${id}`);
  return track && isPlayable(track) ? mapTrack(track) : null;
}
