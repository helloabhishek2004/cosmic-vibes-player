import { useSyncExternalStore } from "react";
import type { Song } from "@/types/song";
import { DownloadError, fetchVerifiedMp3 } from "./mp3-download";

type Status = "queued" | "downloading" | "retrying" | "ready" | "failed";

export type DownloadTask = {
  song: Song;
  source: NonNullable<Song["mp3Source"]>;
  status: Status;
  bytes: number;
  total: number;
  error?: string;
};

const listeners = new Set<() => void>();
const workers = new Map<string, AbortController>();
const files = new Map<string, Blob>();
const empty: DownloadTask[] = [];
const MAX_ACTIVE = 3;
const RETRY_DELAYS = [1000, 2500];
let tasks = empty;

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function setTasks(value: DownloadTask[]) {
  tasks = value;
  listeners.forEach((listener) => listener());
}

function update(taskId: string, patch: Partial<DownloadTask>) {
  setTasks(tasks.map((task) => (task.song.id === taskId ? { ...task, ...patch } : task)));
}

async function run(task: DownloadTask, signal: AbortSignal) {
  const id = task.song.id;
  for (let attempt = 0; !signal.aborted; attempt++) {
    update(id, { status: "downloading", bytes: 0, total: 0, error: undefined });
    try {
      const timeout = AbortSignal.timeout(180_000);
      const attemptSignal = AbortSignal.any([signal, timeout]);
      const file = await fetchVerifiedMp3(task.source, attemptSignal, (bytes, total) => {
        if (!signal.aborted) update(id, { bytes, total });
      });
      if (signal.aborted) return;
      files.set(id, file);
      update(id, { status: "ready" });
      return;
    } catch (error) {
      if (signal.aborted) return;
      const retryable =
        error instanceof DownloadError
          ? error.retryable
          : error instanceof TypeError ||
            (error instanceof DOMException && error.name === "TimeoutError");
      const delay = RETRY_DELAYS[attempt];
      if (!retryable || delay === undefined) {
        update(id, {
          status: "failed",
          error:
            error instanceof DownloadError ? error.message : "Could not download this recording.",
        });
        return;
      }
      update(id, { status: "retrying" });
      await new Promise<void>((resolve) => window.setTimeout(resolve, delay));
    }
  }
}

function pump() {
  const waiting = tasks.filter((task) => task.status === "queued" && !workers.has(task.song.id));
  for (const task of waiting.slice(0, MAX_ACTIVE - workers.size)) {
    const controller = new AbortController();
    const id = task.song.id;
    workers.set(id, controller);
    void run(task, controller.signal).finally(() => {
      workers.delete(id);
      pump();
    });
  }
}

export function queueDownload(song: Song) {
  if (!song.mp3Source || tasks.some((task) => task.song.id === song.id)) return;
  setTasks([...tasks, { song, source: song.mp3Source, status: "queued", bytes: 0, total: 0 }]);
  pump();
}

export function removeDownload(id: string) {
  workers.get(id)?.abort();
  files.delete(id);
  setTasks(tasks.filter((task) => task.song.id !== id));
  pump();
}

export function retryDownload(id: string) {
  const task = tasks.find((item) => item.song.id === id);
  if (task?.status !== "failed") return;
  update(id, { status: "queued", error: undefined });
  pump();
}

export function saveDownload(id: string) {
  const file = files.get(id);
  const task = tasks.find((item) => item.song.id === id);
  if (!file || !task) return;
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  const filename = (task.song.title + " - " + task.song.artist).replace(/[<>:"/\\|?*]/g, "_");
  link.download = filename + ".mp3";
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
  removeDownload(id);
}

export function useDownloads() {
  return useSyncExternalStore(
    subscribe,
    () => tasks,
    () => empty,
  );
}

export function useDownload(id: string) {
  return useSyncExternalStore(
    subscribe,
    () => tasks.find((task) => task.song.id === id),
    () => undefined,
  );
}
