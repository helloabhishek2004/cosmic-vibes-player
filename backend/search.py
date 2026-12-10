from ytmusicapi import YTMusic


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
    details = YTMusic().get_song(video_id).get("videoDetails") or {}
    if details.get("videoId") != video_id:
        return None

    seconds = int(details.get("lengthSeconds") or 0)
    return _metadata({
        "videoId": video_id,
        "title": details.get("title"),
        "artists": [{"name": details.get("author")}],
        "duration": f"{seconds // 60}:{seconds % 60:02d}",
        "thumbnails": (details.get("thumbnail") or {}).get("thumbnails"),
    })
