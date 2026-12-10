import re
import time
from functools import lru_cache

from ytmusicapi import YTMusic


GLOBAL_CHART = "PL4fGSI1pDJn6t3TXLGiiJdD-sZbrG3tG0"


@lru_cache(maxsize=3)
def _chart(refresh_window: int) -> tuple[dict, ...]:
    data = YTMusic().get_playlist(GLOBAL_CHART, limit=24)
    tracks = []
    seen = set()
    for result in data.get("tracks") or []:
        video_id = result.get("videoId")
        if not video_id or video_id in seen or result.get("isAvailable") is False:
            continue
        seen.add(video_id)
        tracks.append(_metadata(result))
        if len(tracks) == 24:
            break

    if not tracks:
        raise ValueError("YouTube Music chart returned no playable tracks")
    return tuple(tracks)


def get_feed() -> list[dict]:
    return list(_chart(int(time.monotonic() // 600)))


def _metadata(result: dict) -> dict:
    artists = result.get("artists") or []
    artist = ", ".join(item["name"] for item in artists if item.get("name"))
    thumbnails = result.get("thumbnails") or result.get("thumbnail") or []
    return {
        "videoId": result["videoId"],
        "title": result.get("title") or "Unknown title",
        "artist": artist or "Unknown artist",
        "duration": result.get("duration") or result.get("length") or "",
        "thumbnail": thumbnails[-1].get("url", "") if thumbnails else "",
    }


def search_songs(query: str) -> list[dict]:
    results = YTMusic().search(query, filter="songs")
    return [_metadata(result) for result in results if result.get("videoId")]


def get_song(video_id: str) -> dict | None:
    response = YTMusic().get_song(video_id)
    details = response.get("videoDetails") or {}
    if details.get("videoId") != video_id:
        return None

    seconds = int(details.get("lengthSeconds") or 0)
    track = _metadata({
        "videoId": video_id,
        "title": details.get("title"),
        "artists": [{"name": details.get("author")}],
        "duration": f"{seconds // 60}:{seconds % 60:02d}",
        "thumbnails": (details.get("thumbnail") or {}).get("thumbnails"),
    })
    description = (response.get("microformat") or {}).get("microformatDataRenderer", {}).get("description") or ""
    isrc = re.search(r"\bISRC\s*[:#]\s*([A-Z]{2}-?[A-Z0-9]{3}-?\d{2}-?\d{5})\b", description, re.IGNORECASE)
    if isrc:
        track["isrc"] = isrc.group(1).replace("-", "").upper()
    return track
