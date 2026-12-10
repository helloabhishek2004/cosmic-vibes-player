import { useEffect, useRef, useState } from "react";
import { Download, Loader2 } from "lucide-react";
import type { Song } from "@/types/song";

export function TrackDownload({ song, className }: { song: Song; className: string }) {
  const [status, setStatus] = useState<"idle" | "loading" | "error">("idle");
  const request = useRef<AbortController | null>(null);

  useEffect(() => () => { request.current?.abort(); }, []);

  if (!song.downloadUrl) return null;

  const download = async () => {
    if (request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setStatus("loading");

    try {
      const response = await fetch(song.previewUrl, {
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(180_000)]),
      });
      if (!response.ok || !response.headers.get("content-type")?.startsWith("audio/mpeg")) {
        throw new Error("The provider did not return an MP3");
      }
      const audio = await response.blob();
      if (!audio.size) throw new Error("The provider returned an empty file");

      const url = URL.createObjectURL(audio);
      const link = document.createElement("a");
      link.href = url;
      link.download = `${song.title} - ${song.artist}.mp3`;
      document.body.append(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
      setStatus("idle");
    } catch {
      if (!controller.signal.aborted) setStatus("error");
    } finally {
      request.current = null;
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => void download()}
        disabled={status === "loading"}
        aria-label={`Download ${song.title}`}
        className={className}
      >
        {status === "loading" ? <Loader2 className="animate-spin" size={16} /> : <Download size={16} />}
        {status === "loading" ? "Downloading…" : "Download MP3"}
      </button>
      {status === "error" && (
        <p role="status" className="mt-2 text-sm text-muted-foreground">
          MP3 download failed. Try again or{" "}
          <a href={song.downloadUrl} target="_blank" rel="noopener noreferrer" className="underline">
            download the original
          </a>.
        </p>
      )}
    </>
  );
}
