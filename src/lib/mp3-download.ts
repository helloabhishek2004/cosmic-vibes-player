import type { Song } from "@/types/song";

export class DownloadError extends Error {
  constructor(
    message: string,
    readonly retryable = false,
  ) {
    super(message);
  }
}

async function verifyMp3(blob: Blob, expectedSeconds: number, signal: AbortSignal) {
  const header = new Uint8Array(await blob.slice(0, 10).arrayBuffer());
  const hasId3 = header[0] === 0x49 && header[1] === 0x44 && header[2] === 0x33;
  const offset = hasId3 ? 10 + header.slice(6, 10).reduce((size, byte) => size * 128 + byte, 0) : 0;
  const frame = new Uint8Array(await blob.slice(offset, offset + 2).arrayBuffer());
  if (frame[0] !== 0xff || (frame[1] & 0xe6) !== 0xe2) {
    throw new DownloadError("The source returned a file in a different format.");
  }

  const duration = await new Promise<number>((resolve, reject) => {
    const timeout = AbortSignal.any([signal, AbortSignal.timeout(8_000)]);
    timeout.throwIfAborted();
    const url = URL.createObjectURL(blob);
    const audio = new Audio();
    function finish(error?: unknown) {
      const seconds = audio.duration;
      timeout.removeEventListener("abort", abort);
      audio.onloadedmetadata = null;
      audio.onerror = null;
      audio.removeAttribute("src");
      audio.load();
      URL.revokeObjectURL(url);
      if (error) reject(error);
      else resolve(seconds);
    }
    function abort() {
      finish(timeout.reason);
    }
    timeout.addEventListener("abort", abort, { once: true });
    audio.onloadedmetadata = () => finish();
    audio.onerror = () => finish(new DownloadError("The MP3 file could not be read."));
    audio.preload = "metadata";
    audio.src = url;
  });

  if (!Number.isFinite(duration) || Math.abs(duration - expectedSeconds) > 2) {
    throw new DownloadError("The file length differs from the verified recording.");
  }
}

export async function fetchVerifiedMp3(
  source: NonNullable<Song["mp3Source"]>,
  signal: AbortSignal,
  onProgress: (bytes: number, total: number) => void,
) {
  const response = await fetch(source.url, { signal });
  if (response.status !== 200) {
    await response.body?.cancel();
    throw new DownloadError(
      "The provider did not return a complete file.",
      response.status === 429 || response.status >= 500,
    );
  }
  const type = response.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
  if (type !== "audio/mpeg" || !response.body) {
    await response.body?.cancel();
    throw new DownloadError("The provider did not return an MP3.");
  }

  const total = response.headers.get("content-encoding")
    ? 0
    : Number(response.headers.get("content-length")) || 0;
  const reader = response.body.getReader();
  const chunks: Uint8Array<ArrayBuffer>[] = [];
  let received = 0;
  let lastUpdate = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value.slice());
      received += value.byteLength;
      if (Date.now() - lastUpdate >= 200) {
        lastUpdate = Date.now();
        onProgress(received, total);
      }
    }
  } finally {
    reader.releaseLock();
  }

  if (!received || (total && received !== total)) {
    throw new DownloadError("The download ended before the complete file arrived.", true);
  }
  onProgress(received, total);
  const mp3 = new Blob(chunks, { type });
  await verifyMp3(mp3, source.durationSeconds, signal);
  return mp3;
}
