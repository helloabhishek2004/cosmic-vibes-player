import re
import time
from functools import lru_cache

import httpx
from requests import Session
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
        "album": (result.get("album") or {}).get("name") or "",
        "musicVideoType": result.get("videoType") or result.get("musicVideoType") or "",
        "duration": result.get("duration") or result.get("length") or "",
        "thumbnail": thumbnails[-1].get("url", "") if thumbnails else "",
    }


def search_songs(query: str) -> list[dict]:
    results = YTMusic().search(query, filter="songs")
    return [_metadata(result) for result in results if result.get("videoId")]


class _SongSession(Session):
    def request(self, method, url, **kwargs):
        kwargs.setdefault("timeout", 2.5)
        return super().request(method, url, **kwargs)


def _public_song_metadata(video_id: str) -> dict | None:
    response = httpx.get(
        "https://www.youtube.com/oembed",
        params={"url": f"https://www.youtube.com/watch?v={video_id}", "format": "json"},
        timeout=3,
    )
    if response.status_code in (401, 404):
        return None
    response.raise_for_status()
    data = response.json()
    if not data.get("title"):
        return None
    return _metadata({
        "videoId": video_id,
        "title": data["title"],
        "artists": [{"name": (data.get("author_name") or "").removesuffix(" - Topic")}],
        "thumbnails": [{"url": data.get("thumbnail_url") or ""}],
    })


def get_song(video_id: str) -> dict | None:
    try:
        with _SongSession() as session:
            response = YTMusic(requests_session=session).get_song(video_id)
    except Exception:
        return _public_song_metadata(video_id)

    details = response.get("videoDetails") or {}
    if details.get("videoId") != video_id:
        return _public_song_metadata(video_id)

    seconds = int(details.get("lengthSeconds") or 0)
    track = _metadata({
        "videoId": video_id,
        "title": details.get("title"),
        "musicVideoType": details.get("musicVideoType"),
        "artists": [{"name": details.get("author")}],
        "duration": f"{seconds // 60}:{seconds % 60:02d}",
        "thumbnails": (details.get("thumbnail") or {}).get("thumbnails"),
    })
    description = (response.get("microformat") or {}).get("microformatDataRenderer", {}).get("description") or ""
    isrc = re.search(r"\bISRC\s*[:#]\s*([A-Z]{2}-?[A-Z0-9]{3}-?\d{2}-?\d{5})\b", description, re.IGNORECASE)
    if isrc:
        track["isrc"] = isrc.group(1).replace("-", "").upper()
    return track
