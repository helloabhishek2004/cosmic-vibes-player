import { useNavigate } from "@tanstack/react-router";
import { Link2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { getYouTubeVideoId } from "@/lib/youtube-link";

export function TrackLinkLookup() {
  const [link, setLink] = useState("");
  const [invalid, setInvalid] = useState(false);
  const navigate = useNavigate();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const id = getYouTubeVideoId(link);
    setInvalid(!id);
    if (id) void navigate({ to: "/song/$id", params: { id }, search: {}, hash: "download" });
  }

  return (
    <div className="mx-auto mt-3 max-w-2xl">
      <form
        onSubmit={submit}
        className="glass flex min-w-0 items-center gap-2 rounded-full py-1.5 pl-4 pr-1.5"
      >
        <Link2 size={17} className="shrink-0 text-muted-foreground" aria-hidden />
        <input
          aria-label="YouTube Music link"
          aria-invalid={invalid}
          aria-describedby={invalid ? "track-link-error" : undefined}
          type="text"
          inputMode="url"
          autoComplete="off"
          placeholder="Paste a YouTube Music link"
          value={link}
          onChange={(event) => {
            setLink(event.target.value);
            setInvalid(false);
          }}
          className="min-w-0 flex-1 bg-transparent py-2 text-sm outline-none placeholder:text-muted-foreground"
        />
        <button
          type="submit"
          className="shrink-0 rounded-full bg-white/10 px-3 py-2 text-xs font-medium hover:bg-white/20 sm:px-4 sm:text-sm"
        >
          Check MP3
        </button>
      </form>
      {invalid && (
        <p id="track-link-error" role="alert" className="mt-2 px-4 text-sm text-red-300">
          Paste a link to a single YouTube or YouTube Music track.
        </p>
      )}
    </div>
  );
}
