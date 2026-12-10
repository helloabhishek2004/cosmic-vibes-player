import { useEffect, useRef, useState } from "react";
import { Download, Loader2 } from "lucide-react";
import type { Song } from "@/types/song";
import { queueDownload, retryDownload, saveDownload, useDownload } from "@/lib/download-queue";
import { resolveRecordingSource } from "@/lib/recording-source";

export function TrackDownload({
  song,
  className,
  allowLookup = false,
}: {
  song: Song;
  className: string;
  allowLookup?: boolean;
}) {
  const task = useDownload(song.id);
  const [match, setMatch] = useState<Song | null>();
  const [finding, setFinding] = useState(false);
  const [lookupError, setLookupError] = useState(false);
  const attempt = useRef<AbortController | null>(null);
  useEffect(
    () => () => {
      attempt.current?.abort();
    },
    [],
  );

  const available = task?.song ?? (song.mp3Source ? song : match);
  if (!available?.mp3Source && !allowLookup) return null;

  async function findAndQueue() {
    if (attempt.current) return;
    const controller = new AbortController();
    attempt.current = controller;
    setFinding(true);
    setLookupError(false);
    setMatch(undefined);
    try {
      const resolved = await resolveRecordingSource(song, controller.signal);
      if (controller.signal.aborted) return;
      const downloadable = resolved?.mp3Source ? resolved : null;
      setMatch(downloadable);
      if (downloadable) queueDownload(downloadable);
    } catch {
      if (!controller.signal.aborted) setLookupError(true);
    } finally {
      attempt.current = null;
      if (!controller.signal.aborted) setFinding(false);
    }
  }

  const status = task?.status;
  const busy = finding || status === "queued" || status === "retrying" || status === "downloading";
  const labels = {
    queued: "Queued",
    retrying: "Retrying…",
    downloading: "Downloading…",
    ready: "Save MP3",
    failed: "Retry download",
  };
  const label = status
    ? labels[status]
    : finding
      ? "Checking sources…"
      : available?.mp3Source
        ? "Download MP3"
        : lookupError
          ? "Retry source lookup"
          : match === null
            ? "Check again"
            : "Find download";

  function onClick() {
    if (status === "ready") saveDownload(song.id);
    else if (status === "failed") retryDownload(song.id);
    else if (available?.mp3Source) queueDownload(available);
    else void findAndQueue();
  }

  return (
    <>
      <button
        type="button"
        onClick={onClick}
        disabled={busy}
        className={className}
        aria-label={allowLookup ? `${label} for ${song.title}` : undefined}
      >
        {busy ? <Loader2 className="animate-spin" size={16} /> : <Download size={16} />}
        {label}
      </button>
      {lookupError && (
        <p role="status" className="mt-2 text-sm text-muted-foreground">
          Could not check sources. Try again.
        </p>
      )}
      {match === null && (
        <p role="status" className="mt-2 text-sm text-muted-foreground">
          No verified downloadable file for this recording.
        </p>
      )}
      {task?.status === "failed" && (
        <p role="status" className="mt-2 text-sm text-muted-foreground">
          {task.error}{" "}
          {available?.downloadUrl && (
            <a
              href={available.downloadUrl}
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
