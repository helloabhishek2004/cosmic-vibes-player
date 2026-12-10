export const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/;

const WATCH_HOSTS = new Set([
  "youtube.com",
  "www.youtube.com",
  "m.youtube.com",
  "music.youtube.com",
]);
const VIDEO_PATH = /^\/(?:embed|shorts|live)\/([A-Za-z0-9_-]{11})\/?$/;
const SHORT_PATH = /^\/([A-Za-z0-9_-]{11})\/?$/;

export function getYouTubeVideoId(value: string): string | null {
  const text = value.trim();
  if (!text) return null;

  try {
    const url = new URL(/^[a-z][a-z\d+.-]*:/i.test(text) ? text : `https://${text}`);
    if (!["https:", "http:"].includes(url.protocol) || url.username || url.password || url.port) {
      return null;
    }

    if (url.hostname === "youtu.be") return SHORT_PATH.exec(url.pathname)?.[1] ?? null;
    if (!WATCH_HOSTS.has(url.hostname)) return null;
    if (url.pathname === "/watch" || url.pathname === "/watch/") {
      const ids = url.searchParams.getAll("v");
      return ids.length === 1 && YOUTUBE_ID.test(ids[0]) ? ids[0] : null;
    }
    return VIDEO_PATH.exec(url.pathname)?.[1] ?? null;
  } catch {
    return null;
  }
}
