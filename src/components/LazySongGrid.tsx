import { SongCard } from "@/components/SongCard";
import { SongCardSkeleton } from "@/components/SongCardSkeleton";
import type { Song } from "@/types/song";

export function LazySongGrid({
  songs,
  playlist,
  loading,
  loadingCount = 8,
  offerDownloadLookup = false,
}: {
  songs: Song[];
  playlist?: Song[];
  loading?: boolean;
  loadingCount?: number;
  offerDownloadLookup?: boolean;
}) {
  const queue = (playlist ?? songs).filter((song) => song.id.startsWith("audius-"));
  if (!loading && songs.length === 0) {
    return (
      <div className="glass rounded-3xl p-10 text-center text-muted-foreground">
        No tracks found. Try a different search.
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {loading
        ? Array.from({ length: loadingCount }, (_, index) => <SongCardSkeleton key={index} />)
        : songs.map((song) => <SongCard key={song.id} song={song} playlist={queue} offerDownloadLookup={offerDownloadLookup} />)}
    </div>
  );
}
