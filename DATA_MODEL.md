# Music model
A Song is a source observation with artist, title, optional album and ISRC, source label and time in milliseconds. Zero means undated. JSON accepts arrays, tracks, listens or payload.listens. CSV example

    artist,title,album,timestamp,isrc
    Example,Orbit,Space,2025-05-01T12:00:00Z,USABC2500001

Use UTC ISO timestamps or epoch seconds/milliseconds. Spotify extended history and ListenBrainz have dedicated field aliases. M3U uses EXTINF or Artist - Title filenames. Audio content stays on device.

Merge exact observations on import. Filter observations before grouping. Normalize names with NFKC, whitespace folding and lowercase. Group by valid ISRC or artist and title when unambiguous. Different codes stay separate. Store distinct album names within a track, sources as a set, and count distinct UTC seconds per track. Artist stars use normalized names. Missing metadata, clock drift, aliases and distinct editions can still cause ambiguous matches. No global album identifier or fuzzy matching yet.

The timeline includes dated plays through the selected UTC month. For responsiveness the sky shows up to 80 systems plus the selection, 18 planets per system plus the selection. Search or select a list item to center it. Playlist selections are temporary until exported.

## Genre and scene limits
Optional genre is read from JSON and CSV, the first local audio genre or manual entry. Missing genre is labeled Untagged. First nonempty tag wins on a duplicate. Artist systems are local to each genre. The WebGL scene shows up to 12 galaxies, 12/22/34 artist systems per galaxy and 18 planets per selected system. Navigate to other entries using the route list or narrow search (first 200 results). The 80-system limit above applies to Canvas 2D only.

## Phase 2 normalization

Optional recording_mbid and artist_mbid values and ListenBrainz mbid_mapping are accepted when UUID-shaped. Normalize typographic apostrophes and dash variants along with case and whitespace. Prefer ISRC. Bridge a recording MBID to its unique known ISRC, use MBID alone otherwise and only bridge untagged rows if metadata identifies a single candidate. Distinct ISRCs stay separate. Shared artist MBIDs reuse the first display name. Different spellings without IDs remain distinct unless normalized names match. Exact repeats from the same source merge before saving. Per-track UTC-second sets deduplicate matching timestamps across accounts. Different timestamp semantics (start vs end), multiple listeners at the same second and missing IDs are unresolved. No invented dates, genres, counts or inferred listens from playlists.

Supported subsets include Spotify regular and extended JSON, Apple CSV with Artist Name plus Song Name or Track Description and optional Event Start Timestamp, Amazon compatible Artist Name / Song Title / Date Played CSV, Last.fm recenttracks.track JSON with date.uts, and English YouTube Music Takeout JSON with Watched and artist Topic channel labels. Generic title/artist files still work. Missing identifiable artist or track, non-play events, now playing and zero-duration Spotify rows are skipped. Other export revisions may require conversion. No full archive ZIP extraction. Browser storage limits still apply.
