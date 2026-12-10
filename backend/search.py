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
    queue = YTMusic().get_watch_playlist(videoId=video_id, limit=1)
    return next(
        (_metadata(track) for track in queue.get("tracks", []) if track.get("videoId") == video_id),
        None,
    )
