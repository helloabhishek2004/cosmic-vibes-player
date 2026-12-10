import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, Search } from "lucide-react";
import { Starfield } from "@/components/Starfield";
import { Doodles } from "@/components/Doodles";
import { LazySongGrid } from "@/components/LazySongGrid";
import { stop } from "@/lib/audio-player";
import { type Song } from "@/types/song";
import client from "@/api/client";
import { mapApiTracks, type ApiTrack } from "@/lib/map-song";
import { getTrendingTracks, searchAudius } from "@/lib/audius";
import { getRecentlyPlayed, rankLocalRecommendations, type HistoryEntry } from "@/lib/recommendations";

const SEARCH_DEBOUNCE_MS = 400;
const MIN_SEARCH_LENGTH = 2;

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "dua.mp3 — Search. Discover. Download." },
      { name: "description", content: "Search, discover, and download your favorite tracks instantly." },
      { property: "og:title", content: "dua.mp3" },
      { property: "og:description", content: "Search. Discover. Download." },
    ],
  }),
  component: Home,
});

function Home() {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Song[]>([]);
  const [trending, setTrending] = useState<Song[]>([]);
  const [loading, setLoading] = useState(false);
  const [trendingLoading, setTrendingLoading] = useState(true);
  const [focused, setFocused] = useState(false);
  const [source, setSource] = useState<"audius" | "youtube">("audius");
  const [feedAttempt, setFeedAttempt] = useState(0);
  const [downloadableOnly, setDownloadableOnly] = useState(false);
  const [searchError, setSearchError] = useState("");
  const [trendingError, setTrendingError] = useState("");
  const [recent, setRecent] = useState<HistoryEntry[]>([]);
  const searchAbort = useRef<AbortController | null>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const isSearching = query.trim().length >= MIN_SEARCH_LENGTH;
  const filterAvailable = !isSearching || source === "audius";
  const tracks = isSearching ? results : trending;
  const displayResults = filterAvailable && downloadableOnly
    ? tracks.filter((song) => song.downloadUrl)
    : tracks;
  const displayLoading = isSearching ? loading : trendingLoading;

  useEffect(() => () => stop(), []);

  useEffect(() => {
    const refresh = () => setRecent(getRecentlyPlayed());
    refresh();
    window.addEventListener("dua:history", refresh);
    return () => window.removeEventListener("dua:history", refresh);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setTrendingLoading(true);
    setTrendingError("");
    (async () => {
      try {
        const tracks = await getTrendingTracks(controller.signal);
        if (!controller.signal.aborted) {
          setTrending(tracks);
          setTrendingError(tracks.length ? "" : "No live recommendations are available right now.");
        }
      } catch (err) {
        if (controller.signal.aborted) return;
        console.error("Trending API failed:", err);
        setTrendingError("Live recommendations are temporarily unavailable.");
      } finally {
        if (!controller.signal.aborted) setTrendingLoading(false);
      }
    })();
    return () => controller.abort();
  }, [feedAttempt]);

  useEffect(() => () => {
    searchAbort.current?.abort();
    if (debounceRef.current) clearTimeout(debounceRef.current);
  }, []);

  const runSearch = useCallback(async (q: string, catalog: typeof source) => {
    const trimmed = q.trim();
    if (trimmed.length < MIN_SEARCH_LENGTH) {
      setResults([]);
      setLoading(false);
      setSearchError("");
      return;
    }

    searchAbort.current?.abort();
    const controller = new AbortController();
    searchAbort.current = controller;
    setLoading(true);
    setSearchError("");

    try {
      const tracks = catalog === "audius"
        ? await searchAudius(trimmed, controller.signal)
        : mapApiTracks((await client.get<ApiTrack[]>("/search", {
            params: { q: trimmed },
            signal: controller.signal,
          })).data);
      if (!controller.signal.aborted) {
        setResults(tracks);
        if (!tracks.length) setSearchError("No songs found. Try another title or artist.");
      }
    } catch (err: unknown) {
      if (controller.signal.aborted) return;
      console.error("Search API failed:", err);
      setResults([]);
      setSearchError("Search is temporarily unavailable. Try again in a moment.");
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, []);

  const scheduleSearch = useCallback((q: string, catalog: typeof source) => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    searchAbort.current?.abort();
    const trimmed = q.trim();
    if (trimmed.length < MIN_SEARCH_LENGTH) {
      setResults([]);
      setLoading(false);
      setSearchError("");
      return;
    }
    setLoading(true);
    debounceRef.current = setTimeout(() => void runSearch(q, catalog), SEARCH_DEBOUNCE_MS);
  }, [runSearch]);

  const handleQueryChange = (value: string) => {
    setQuery(value);
    scheduleSearch(value, source);
  };

  const submitSearch = () => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    void runSearch(query, source);
  };

  const suggestions = isSearching && !loading ? results.slice(0, 6) : [];

  return (
    <>
      <Starfield />
      <Doodles />
      <main className="min-h-dvh px-4 py-12 md:py-20 pb-32">
        <div className="max-w-6xl mx-auto">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }} className="text-center mb-10">
            <h1 className="title-glow font-display text-6xl md:text-8xl font-extrabold text-white tracking-tight inline-block">dua.mp3</h1>
            <p className="mt-4 text-lg md:text-xl text-muted-foreground">Search. Discover. Download.</p>
          </motion.div>

          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2, duration: 0.6 }} className="relative max-w-2xl mx-auto">
            <form
              className="glass rounded-full flex items-center px-5 py-3 transition-shadow"
              style={focused ? { boxShadow: "0 0 0 2px #7B6FF0, var(--glow-violet)" } : undefined}
              onSubmit={(e) => { e.preventDefault(); submitSearch(); }}
            >
              <Search size={20} className="text-muted-foreground shrink-0" aria-hidden />
              <input
                type="search"
                value={query}
                onChange={(e) => handleQueryChange(e.target.value)}
                onFocus={() => setFocused(true)}
                onBlur={() => setTimeout(() => setFocused(false), 150)}
                placeholder="Search for songs or artists…"
                aria-label="Search songs"
                className="flex-1 bg-transparent outline-none px-4 text-base placeholder:text-muted-foreground"
              />
              <button type="submit" aria-label="Search" className="p-2.5 rounded-full gradient-bg hover:opacity-90 transition shadow-md">
                <ArrowRight size={18} className="text-white" />
              </button>
            </form>

            <AnimatePresence>
              {focused && suggestions.length > 0 && (
                <motion.ul initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} className="absolute left-0 right-0 mt-2 glass rounded-2xl overflow-hidden z-20 max-h-72 overflow-y-auto" role="listbox">
                  {suggestions.map((s) => (
                    <li key={s.id}>
                      <button type="button" onClick={() => { setQuery(s.title); scheduleSearch(s.title, source); }} className="w-full text-left px-5 py-3 hover:bg-white/10 flex items-center gap-3 transition">
                        <img src={s.thumbnailUrl} alt="" className="w-9 h-9 rounded-lg object-cover" loading="lazy" />
                        <div className="min-w-0">
                          <p className="text-sm font-medium truncate">{s.title}</p>
                          <p className="text-xs text-muted-foreground truncate">{s.artist}</p>
                        </div>
                      </button>
                    </li>
                  ))}
                </motion.ul>
              )}
            </AnimatePresence>
          </motion.div>

          <div className="mx-auto mt-4 flex max-w-2xl justify-center gap-2" role="group" aria-label="Search catalog">
            {(["audius", "youtube"] as const).map((catalog) => (
              <button
                key={catalog}
                type="button"
                aria-pressed={source === catalog}
                onClick={() => {
                  if (source === catalog) return;
                  setSource(catalog);
                  scheduleSearch(query, catalog);
                }}
                className={`rounded-full px-4 py-2 text-sm ${source === catalog ? "glass text-white" : "text-muted-foreground hover:text-white"}`}
              >
                {catalog === "audius" ? "Audius" : "YouTube Music"}
              </button>
            ))}
          </div>

          <motion.section initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.4 }} className="mt-14" aria-label="Music discovery">
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-sm uppercase tracking-widest text-muted-foreground">
                {isSearching ? `Results for "${query.trim()}"` : "Recommended for you"}
              </h2>
              {filterAvailable && (
                <label className="flex items-center gap-2 text-sm text-muted-foreground">
                  <input type="checkbox" checked={downloadableOnly} onChange={(event) => setDownloadableOnly(event.target.checked)} />
                  Downloadable only
                </label>
              )}
            </div>
            {!displayLoading && (isSearching ? searchError : trendingError) ? (
              <div className="glass rounded-3xl p-8 text-center text-sm text-muted-foreground">
                <p role="status">{isSearching ? searchError : trendingError}</p>
                {!isSearching && (
                  <button type="button" className="mt-3 text-white underline" onClick={() => setFeedAttempt((attempt) => attempt + 1)}>
                    Retry feed
                  </button>
                )}
              </div>
            ) : (
              !displayLoading && tracks.length > 0 && displayResults.length === 0 ? (
                <p className="glass rounded-3xl p-8 text-center text-sm text-muted-foreground">
                  No downloadable tracks in these results.
                </p>
              ) : (
                <LazySongGrid songs={displayResults} loading={displayLoading} />
              )
            )}
          </motion.section>
          {!isSearching && recent.length > 0 && (
            <section className="mt-12" aria-label="Recently played">
              <h2 className="text-sm uppercase tracking-widest text-muted-foreground mb-5">Recently Played</h2>
              <LazySongGrid songs={recent.slice(0, 6)} loading={false} playlist={recent} />
            </section>
          )}
          {!isSearching && trending.length > 0 && (
            <section className="mt-12" aria-label="Made for you">
              <h2 className="text-sm uppercase tracking-widest text-muted-foreground mb-5">Made For You</h2>
              <LazySongGrid songs={rankLocalRecommendations(trending).slice(0, 6)} loading={false} playlist={trending} />
            </section>
          )}
        </div>
      </main>

    </>
  );
}
