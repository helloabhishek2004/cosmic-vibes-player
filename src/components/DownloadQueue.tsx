import { Download, X } from "lucide-react";
import { removeDownload, retryDownload, saveDownload, useDownloads } from "@/lib/download-queue";

const statusText = {
  queued: "Queued",
  downloading: "Downloading…",
  retrying: "Retrying…",
  ready: "Ready to save",
  failed: "Download failed",
};

export function DownloadQueue() {
  const tasks = useDownloads();
  if (!tasks.length) return null;

  return (
    <details className="fixed bottom-24 right-4 z-40 w-[min(24rem,calc(100vw-2rem))] rounded-2xl border border-white/15 bg-[#141320] shadow-xl">
      <summary className="cursor-pointer px-4 py-3 text-sm font-semibold">
        <span className="inline-flex items-center gap-2">
          <Download size={16} /> Downloads ({tasks.length})
        </span>
      </summary>
      <ul className="max-h-[45vh] divide-y divide-white/10 overflow-y-auto px-4">
        {tasks.map(({ song, status, total, bytes, error }) => (
          <li key={song.id} className="py-3">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">{song.title}</p>
                <p className="text-xs text-muted-foreground">
                  {song.artist} · {statusText[status]}
                </p>
              </div>
              <button
                type="button"
                onClick={() => removeDownload(song.id)}
                aria-label={`Remove ${song.title} from downloads`}
              >
                <X size={16} />
              </button>
            </div>
            {status === "downloading" && (
              <progress
                aria-label={`Download progress for ${song.title}`}
                max={total || undefined}
                value={total ? Math.min(bytes, total) : undefined}
                className="mt-2 w-full"
              />
            )}
            {status === "failed" && <p className="mt-1 text-sm text-muted-foreground">{error}</p>}
            {status === "ready" && (
              <button
                type="button"
                onClick={() => saveDownload(song.id)}
                className="mt-2 text-sm underline"
              >
                Save MP3
              </button>
            )}
            {status === "failed" && (
              <button
                type="button"
                onClick={() => retryDownload(song.id)}
                className="mt-2 text-sm underline"
              >
                Retry download
              </button>
            )}
          </li>
        ))}
      </ul>
    </details>
  );
}
