import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { motion } from "framer-motion";
import { ArrowLeft, ExternalLink, Loader2, Pause, Play } from "lucide-react";
import { useEffect, useState } from "react";
import { Starfield } from "@/components/Starfield";
import { TrackDownload } from "@/components/TrackDownload";
import { stop as stopAudio, toggleTrack, usePlayback, useAudioProgress, seek } from "@/lib/audio-player";
import { type Song } from "@/types/song";
import client from "@/api/client";
import { findMatchingAudio, getAudiusTrack } from "@/lib/audius";
import { mapApiTrackToSong, YOUTUBE_ID, type ApiTrack } from "@/lib/map-song";

const SELECTED_SONG_KEY = "dua.mp3:selected-song";
const PLACEHOLDER = "/placeholder.svg";

const recordingStores = new Map([
  ["OsfAnsMY21M", [
    {
      label: "Buy MP3 on Qobuz",
      url: "https://www.qobuz.com/us-en/album/future-nostalgia-dua-lipa/l6rshvwhqq05b",
      detail: "Select track 5, Levitating. Available in supported countries.",
    },
    {
      label: "Buy on iTunes Store India",
      url: "https://music.apple.com/in/album/levitating/1538003494?i=1538003843&app=itunes",
      detail: "Downloads as AAC. You can convert the purchased file to MP3.",
    },
  ]],
]);

function getRememberedSong(id: string): Song | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = sessionStorage.getItem(SELECTED_SONG_KEY);
    if (!raw) return null;
    const song = JSON.parse(raw) as Song;
    return song?.id === id ? song : null;
  } catch { return null; }
}

function formatTime(seconds: number): string {
  if (!seconds || !isFinite(seconds)) return "0:00";
  return `${Math.floor(seconds / 60)}:${Math.floor(seconds % 60).toString().padStart(2, "0")}`;
}

export const Route = createFileRoute("/song/$id")({
  validateSearch: (search: Record<string, unknown>): { play?: boolean } => ({ play: search.play === true || undefined }),
  loader: async ({ params }) => {
    const remembered = getRememberedSong(params.id);
    if (params.id.startsWith("audius-")) {
      const song = await getAudiusTrack(params.id);
      if (!song) throw notFound();
      return song;
    }

    if (!YOUTUBE_ID.test(params.id)) throw notFound();
    if (remembered?.youtubeUrl) return remembered;

    try {
      const response = await client.get<ApiTrack>(`/song/${params.id}`, { timeout: 5_000 });
      return mapApiTrackToSong(response.data);
    } catch {
      return mapApiTrackToSong({
        videoId: params.id,
        title: remembered?.title || "YouTube Music track",
        artist: remembered?.artist || "YouTube Music",
        thumbnail: remembered?.thumbnailUrl || `https://i.ytimg.com/vi/${params.id}/hqdefault.jpg`,
      });
    }
  },
  head: ({ loaderData }) => ({ meta: [
    { title: loaderData ? `${loaderData.title} — ${loaderData.artist} | dua.mp3` : "dua.mp3" },
    { name: "description", content: loaderData ? `Listen to ${loaderData.title} by ${loaderData.artist}` : "" },
  ] }),
  component: SongPage,
  notFoundComponent: () => <div className="min-h-dvh flex items-center justify-center text-muted-foreground">Song not found</div>,
  errorComponent: () => <div className="min-h-dvh flex flex-col items-center justify-center text-muted-foreground gap-4"><p>Song details are temporarily unavailable.</p><Link to="/" className="text-purple-400 hover:underline">Return to Home</Link></div>,
});

function SongPage() {
  const song = Route.useLoaderData();
  const { play } = Route.useSearch();
  return <SongDetails key={song.id} song={song} autoPlay={play === true} />;
}

function SongDetails({ song, autoPlay }: { song: Song; autoPlay: boolean }) {
  const [imageSrc, setImageSrc] = useState(song.thumbnailUrl || PLACEHOLDER);
  const [matchedAudio, setMatchedAudio] = useState<Song | null>();
  const [lookupError, setLookupError] = useState(false);
  const [usingMatchedAudio, setUsingMatchedAudio] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!song.youtubeUrl) return;
    const controller = new AbortController();
    setMatchedAudio(undefined);
    setLookupError(false);
    const lookup = async () => {
      const match = await findMatchingAudio(song, controller.signal);
      if (match?.mp3Source || controller.signal.aborted) return match;
      if (song.isrc && song.duration !== "0:00") return match;

      const metadata = await client.get<ApiTrack>(`/song/${song.id}`, {
        signal: controller.signal,
        timeout: 5_000,
      }).then((response) => response.data, () => null);

      if (!metadata || metadata.videoId !== song.id || controller.signal.aborted) return match;
      const duration = song.duration === "0:00" && metadata.duration ? metadata.duration : song.duration;
      const isrc = song.isrc || metadata.isrc;
      if (duration === song.duration && isrc === song.isrc) return match;
      return await findMatchingAudio({ ...song, duration, isrc }, controller.signal) ?? match;
    };
    void lookup().then(
      (match) => { if (!controller.signal.aborted) setMatchedAudio(match); },
      () => { if (!controller.signal.aborted) setLookupError(true); },
    );
    return () => controller.abort();
  }, [song, attempt]);

  const playable = song.youtubeUrl ? matchedAudio : song;
  const storeOptions = recordingStores.get(song.id);
  useEffect(() => setImageSrc(song.thumbnailUrl || PLACEHOLDER), [song.thumbnailUrl]);
  const { active, status, errorDetails } = usePlayback(song.id);
  const { currentTime, duration } = useAudioProgress();
  useEffect(() => () => stopAudio(), []);
  const progress = active && duration > 0 ? (currentTime / duration) * 100 : 0;
  const isPlaying = active && status === "playing";
  const isLoading = active && status === "loading";

  return (
    <>
      <Starfield />
      <div aria-hidden className="fixed inset-0 -z-10" style={{ backgroundImage: `url(${imageSrc})`, backgroundSize: "cover", backgroundPosition: "center", filter: "blur(60px) saturate(120%)", opacity: 0.35 }} />
      <div aria-hidden className="fixed inset-0 -z-10 bg-black/60" />
      <main className="min-h-dvh px-4 py-8 pb-32"><div className="max-w-4xl mx-auto">
        <Link to="/" className="inline-flex items-center gap-2 glass rounded-full px-4 py-2 text-sm hover:bg-white/10 transition"><ArrowLeft size={16} /> Back</Link>
        <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }} className="glass rounded-3xl p-6 md:p-10 mt-8 grid md:grid-cols-[280px_1fr] gap-8 items-center">
          <img src={imageSrc} onError={() => setImageSrc(PLACEHOLDER)} alt={`${song.album} cover`} className="w-full rounded-2xl shadow-2xl aspect-square object-cover" />
          <div>
            <p className="text-sm uppercase tracking-widest text-muted-foreground">{song.album}</p>
            <h1 className="text-4xl md:text-5xl font-extrabold mt-2">{song.title}</h1>
            <p className="text-xl text-muted-foreground mt-2">{song.artist}</p>
            <div className="flex flex-wrap gap-2 mt-5">{song.genre.map((g) => <span key={g} className="text-xs glass rounded-full px-3 py-1">{g}</span>)}</div>
            <div className="flex gap-6 mt-5 text-sm text-muted-foreground"><span>{song.duration}</span><span>{song.year}</span></div>
            {song.youtubeUrl && !usingMatchedAudio && (
              <div className="mt-6">
                <iframe
                  key={song.id}
                  className="aspect-video min-h-[200px] w-full rounded-2xl"
                  title={`YouTube player for ${song.title}`}
                  src={`https://www.youtube-nocookie.com/embed/${song.id}?playsinline=1${autoPlay ? "&autoplay=1" : ""}`}
                  allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
                  referrerPolicy="strict-origin-when-cross-origin"
                  allowFullScreen
                />
                <a href={song.youtubeUrl} target="_blank" rel="noopener noreferrer" className="mt-4 inline-flex items-center gap-2 text-sm underline">
                  <ExternalLink size={16} /> Open in YouTube Music
                </a>
              </div>
            )}
            {song.youtubeUrl && playable && !usingMatchedAudio && (
              <button
                type="button"
                className="mt-4 block text-sm underline"
                onClick={() => {
                  setUsingMatchedAudio(true);
                  toggleTrack(playable);
                }}
              >
                Play matched audio
              </button>
            )}
            {song.youtubeUrl && usingMatchedAudio && (
              <button
                type="button"
                className="mt-4 block text-sm underline"
                onClick={() => {
                  stopAudio();
                  setUsingMatchedAudio(false);
                }}
              >
                Open YouTube player
              </button>
            )}
            {playable && (!song.youtubeUrl || usingMatchedAudio) && (
            <div className="mt-6 glass rounded-2xl p-4 flex items-center gap-4">
              <motion.button whileHover={{ scale: 1.06 }} whileTap={{ scale: 0.94 }} onClick={() => toggleTrack(playable)} aria-label={isPlaying ? `Pause ${song.title}` : `Play ${song.title}`} className="w-12 h-12 shrink-0 rounded-full gradient-bg flex items-center justify-center shadow-lg">
                {isLoading ? <Loader2 size={20} className="text-white animate-spin" /> : isPlaying ? <Pause size={20} fill="white" className="text-white" /> : <Play size={20} fill="white" className="text-white ml-0.5" />}
              </motion.button>
              <div className="flex-1 min-w-0"><input type="range" min={0} max={duration || 100} step={0.1} value={active ? currentTime : 0} onChange={(e) => seek(Number(e.target.value))} aria-label="Seek" className="w-full h-2 bg-white/20 rounded-lg appearance-none cursor-pointer accent-purple-500" disabled={!active || duration === 0} style={{ background: duration ? `linear-gradient(to right, rgb(168, 85, 247) 0%, rgb(168, 85, 247) ${progress}%, rgba(255,255,255,.2) ${progress}%, rgba(255,255,255,.2) 100%)` : undefined }} /><div className="flex justify-between text-xs text-muted-foreground mt-1 tabular-nums"><span>{formatTime(active ? currentTime : 0)}</span><span>{formatTime(duration)}</span></div></div>
            </div>
            )}
            {active && status === "error" && <p className="mt-3 text-sm text-red-300">{errorDetails?.message || "Playback failed. Tap play to retry."}</p>}
            {playable?.mp3Source && (
              <TrackDownload song={playable} className="mt-5 h-14 px-8 rounded-full gradient-bg text-white font-semibold inline-flex items-center gap-3 shadow-[0_10px_40px_-10px_rgba(123,111,240,0.8)] disabled:opacity-70" />
            )}
            {storeOptions && !playable?.mp3Source && (
              <section aria-label="Purchase a download" className="mt-5 space-y-3">
                {storeOptions.map((option) => (
                  <div key={option.url}>
                    <a href={option.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 text-sm underline">
                      {option.label} <ExternalLink size={14} aria-hidden />
                    </a>
                    <p className="mt-1 text-xs text-muted-foreground">{option.detail}</p>
                  </div>
                ))}
              </section>
            )}
            {song.youtubeUrl && !playable?.mp3Source && !storeOptions && (
              <p role="status" className="mt-4 text-sm text-muted-foreground">
                {lookupError ? (
                  <>Download check unavailable. <button type="button" onClick={() => setAttempt((current) => current + 1)} className="underline">Retry</button></>
                ) : matchedAudio === undefined ? "Checking for a downloadable copy…" : "No verified download is available for this recording."}
              </p>
            )}
          </div>
        </motion.div>
      </div></main>
    </>
  );
}
