import type { Song } from "../types/song";
import type { HistoryEntry } from "./recommendations";

const versions = [
  [/\b(remix|rework|mashup|sped up|slowed)\b/u, "remix"],
  [/\b(live|ao vivo|concert|unplugged)\b/u, "live"],
  [/\b(acoustic|acustico)\b/u, "acoustic"],
  [/\b(cover|karaoke|instrumental|a cappella)\b/u, "cover"],
] as const;
const nonMusic = /\b(podcast|gameplay|playthrough|reaction|unboxing)\b/u;

function normalize(value: string): string {
  return value
    .normalize("NFKD")
    .toLowerCase()
    .replace(/\p{M}/gu, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

function variants(text: string) {
  return versions.filter(([pattern]) => pattern.test(text)).map(([, version]) => version);
}

export function rankSearchResults(songs: Song[], query: string, history: HistoryEntry[]): Song[] {
  const text = normalize(query);
  if (!text) return songs;
  const queryTokens = [...new Set(text.split(" "))];
  const requested = variants(text);
  const requestedFeature = /\b(feat|featuring|ft)\b/u.test(text);
  const played = new Map(history.map((entry) => [entry.id, entry]));
  const seen = new Set<string>();

  return songs
    .flatMap((song, index) => {
      // A video ID identifies the selected upload. Similar metadata alone does not deduplicate it.
      if (seen.has(song.id) || song.musicVideoType === "MUSIC_VIDEO_TYPE_PODCAST_EPISODE")
        return [];
      seen.add(song.id);

      const title = normalize(song.title);
      const artist = normalize(song.artist);
      const album = normalize(song.album);
      const terms = new Set([title, artist, album].join(" ").split(" "));
      const overlap = queryTokens.filter((token) => terms.has(token)).length / queryTokens.length;
      const fullMatch = [
        title,
        artist,
        album === "single" ? "" : album,
        title + " " + artist,
        artist + " " + title,
      ].includes(text);
      const prefix = [title, artist].some((value) => value.startsWith(text + " "));
      const version = variants(title);
      const alternate = version.length > 0 && !version.some((item) => requested.includes(item));
      const feature = /\b(feat|featuring|ft)\b/u.test(title);
      const featureUnrequested =
        feature &&
        !requestedFeature &&
        !title
          .split(/\b(?:feat|featuring|ft)\b/u)[1]
          ?.trim()
          .split(" ")
          .some((name) => queryTokens.includes(name));
      const type = song.musicVideoType;
      const official =
        type === "MUSIC_VIDEO_TYPE_ATV"
          ? 35
          : type === "MUSIC_VIDEO_TYPE_OMV" ||
              type === "MUSIC_VIDEO_TYPE_OFFICIAL_SOURCE_MUSIC_VIDEO"
            ? 15
            : type === "MUSIC_VIDEO_TYPE_UGC"
              ? -30
              : 0;
      const previous = played.get(song.id);
      const personalization =
        Math.min(10, (previous?.playCount || 0) * 2) + (previous?.liked ? 10 : 0);

      let score = fullMatch ? 100 : prefix ? 80 : overlap * 85;
      score += official + personalization + Math.max(0, 15 - index);
      score += requested.length
        ? version.some((item) => requested.includes(item))
          ? 40
          : -20
        : alternate
          ? -25
          : 12;
      if (featureUnrequested) score -= 18;
      if (nonMusic.test(title) && !fullMatch) score -= 80;
      return [{ song, score }];
    })
    .sort((left, right) => right.score - left.score)
    .map(({ song }) => song);
}
