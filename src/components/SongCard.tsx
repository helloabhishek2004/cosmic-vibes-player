import { motion } from "framer-motion";
import { Link } from "@tanstack/react-router";
import { ExternalLink, Loader2, Pause, Play } from "lucide-react";
import { YOUTUBE_ID } from "@/lib/map-song";
import { TrackDownload } from "@/components/TrackDownload";
import { useState } from "react";
import type { Song } from "@/types/song";
import { toggleTrack, usePlayback } from "@/lib/audio-player";

const SELECTED_SONG_KEY = "dua.mp3:selected-song";
const PLACEHOLDER = "/placeholder.svg";

export function SongCard({ song, playlist, offerDownloadLookup }: { song: Song; playlist?: Song[]; offerDownloadLookup?: boolean }) {
  const { active, status } = usePlayback(song.id);
  const [imageSrc, setImageSrc] = useState(song.thumbnailUrl || PLACEHOLDER);
  const [loaded, setLoaded] = useState(false);
  const youtubeUrl = YOUTUBE_ID.test(song.id) ? `https://music.youtube.com/watch?v=${song.id}` : undefined;

  const rememberSong = () => {
    try { sessionStorage.setItem(SELECTED_SONG_KEY, JSON.stringify(song)); } catch {}
  };

  const handlePlay = () => toggleTrack(song, playlist);

  return (
    <motion.div whileHover={{ y: -4 }} transition={{ type: "spring", stiffness: 300, damping: 20 }} className={`glass rounded-3xl p-4 group transition-shadow ${active && status === "playing" ? "shadow-[0_20px_60px_-20px_rgba(0,212,255,0.7)]" : "hover:shadow-[0_20px_50px_-20px_rgba(123,111,240,0.5)]"}`}>
      <div className="relative aspect-square rounded-2xl overflow-hidden mb-4">
        <Link to="/song/$id" params={{ id: song.id }} onClick={rememberSong} className="block h-full" aria-label={`View ${song.title} by ${song.artist}`}>
          {!loaded && <div className="absolute inset-0 shimmer" aria-hidden />}
          <img
            src={imageSrc}
            alt={`${song.album} cover`}
            className={`w-full h-full object-cover transition-opacity duration-500 ${loaded ? "opacity-100" : "opacity-0"}`}
            loading="lazy"
            decoding="async"
            onLoad={() => setLoaded(true)}
            onError={() => {
              if (imageSrc !== PLACEHOLDER) setImageSrc(PLACEHOLDER);
              setLoaded(true);
            }}
          />
        </Link>
          {active && status === "playing" && <div className="absolute inset-0 ring-2 ring-[color:var(--cyan)]/60 rounded-2xl pointer-events-none" />}
          {youtubeUrl && (
            <Link
              to="/song/$id"
              params={{ id: song.id }}
              search={{ play: true }}
              onClick={rememberSong}
              aria-label={`Play ${song.title}`}
              className="absolute bottom-3 right-3 flex h-12 w-12 items-center justify-center rounded-full gradient-bg shadow-lg"
            >
              <Play size={18} fill="white" className="ml-0.5 text-white" />
            </Link>
          )}
          {!youtubeUrl && <motion.button whileHover={{ scale: 1.1 }} whileTap={{ scale: 0.95 }} aria-label={active && status === "playing" ? `Pause ${song.title}` : `Play ${song.title}`} onClick={handlePlay} className="absolute bottom-3 right-3 w-12 h-12 rounded-full gradient-bg flex items-center justify-center shadow-lg">
            {status === "loading" ? <Loader2 size={18} className="text-white animate-spin" /> : active && status === "playing" ? <Pause size={18} fill="white" className="text-white" /> : <Play size={18} fill="white" className="text-white ml-0.5" />}
          </motion.button>}
          {active && status === "playing" && <div className="absolute bottom-3 left-3 flex items-end gap-0.5 h-6" aria-hidden><span className="eq-bar" /><span className="eq-bar" /><span className="eq-bar" /><span className="eq-bar" /></div>}
      </div>
      <Link to="/song/$id" params={{ id: song.id }} onClick={rememberSong} className="block">
        <h3 className="font-display font-semibold truncate">{song.title}</h3>
        <p className="text-sm text-muted-foreground truncate">{song.artist}</p>
        <p className="text-xs text-muted-foreground mt-1">{song.duration}</p>
      </Link>
      <TrackDownload song={song} allowLookup={offerDownloadLookup && Boolean(youtubeUrl)} className="mt-3 w-full py-2.5 rounded-full glass hover:bg-white/10 flex items-center justify-center gap-2 text-sm font-medium transition disabled:opacity-70" />
      {youtubeUrl && (
        <a href={youtubeUrl} target="_blank" rel="noopener noreferrer" className="mt-3 w-full py-2.5 rounded-full glass hover:bg-white/10 flex items-center justify-center gap-2 text-sm font-medium transition">
          <ExternalLink size={16} /> YouTube Music
        </a>
      )}
    </motion.div>
  );
}
