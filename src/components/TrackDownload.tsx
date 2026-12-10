import { Download, Loader2 } from "lucide-react";
import type { Song } from "@/types/song";
import { queueDownload, retryDownload, saveDownload, useDownload } from "@/lib/download-queue";

export function TrackDownload({ song, className }: { song: Song; className: string }) {
  const task = useDownload(song.id);
  if (!song.mp3Source) return null;

  const busy =
    task?.status === "queued" || task?.status === "retrying" || task?.status === "downloading";
  const labels = {
    queued: "Queued",
    retrying: "Retrying…",
    downloading: "Downloading…",
    ready: "Save MP3",
    failed: "Retry download",
  };
  const label = task ? labels[task.status] : "Download MP3";

  function onClick() {
    if (task?.status === "ready") saveDownload(song.id);
    else if (task?.status === "failed") retryDownload(song.id);
    else queueDownload(song);
  }

  return (
    <>
      <button type="button" onClick={onClick} disabled={busy} className={className}>
        {busy ? <Loader2 className="animate-spin" size={16} /> : <Download size={16} />}
        {label}
      </button>
      {task?.status === "failed" && (
        <p role="status" className="mt-2 text-sm text-muted-foreground">
          {task.error}{" "}
          {song.downloadUrl && (
            <a
              href={song.downloadUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="underline"
            >
              Download the original format
            </a>
          )}
        </p>
      )}
    </>
  );
}
