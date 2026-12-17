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

## Phase 3 graph and evidence

The graph uses canonical tracks from group(). ISRC, recording MBID and finally normalized artist/title form the identity preference. No extra play is created by graph membership. Optional JSON or CSV fields are listed below. The same song may occur on multiple rows for different memberships.

| Evidence | Explorer mapping |
|---|---|
| playlist | Named playlist. A new M3U/M3U8 import uses its filename without extension. Manual entries use Manual playlist. Membership is unique within each normalized track. Named lists follow first observed track order. The session list uses explicit user selection order. |
| album | A selectable ring for a named release. Its hue is a deterministic hash of the normalized title. The detail list matches artist and album name, so separate editions with the same name can coincide. |
| version_of and version_type | Parent ISRC or recording MBID and acoustic, live, remix or alternate. The child must have its own recording ID or ISRC. The parent identifier must be unique and different from the child. Conflicting declarations suppress the link. No title parsing. |
| collaborators | Explicit array of artist names or pipe-delimited text. Both sides must have artist systems in the filtered data. Bidirectional links carry the declaring song as evidence. No featured-name parsing or inferred collaborator creation. |
| saved, liked or loved | True, yes or 1 in an explicit flag enables the satellite. A positive observation from any included source suffices. Missing flags do not display one. |

Relationships are only as trustworthy as the supplied metadata. The app does not certify user declarations against an external catalog. Older imports without new fields need reimporting to recover those fields. The current playlist remains session-only. No implicit dates or play counts are introduced.

### Station and events

Count distinct UTC seconds per recording, then sum by artist and known genre. For platform distribution, deduplicate per recording and source separately, so source totals can exceed global totals. Account labels remain separate. Recent discoveries are the five most recent first-observed timestamps in the active selection. These describe available observations only.

Events are user-triggered visual replays. Require at least 14 days between the earliest and latest dated observations. Let T be the latest timestamp in the active selection. Use (T−7 days,T] and (T−14 days,T−7 days] for the recent and previous counts. A day is 86,400 seconds. These are product thresholds, not provider classifications.

| Effect | Evidence |
|---|---|
| Shooting star | Artist first observed in recent window |
| Comet | Recording first observed in recent window |
| Galaxy formation | Named genre first observed in recent window |
| Supernova | Artist previous ≥3 and recent ≥3× previous |
| Black hole | Artist previous ≥8 and recent ≤25% of previous |
| Nebula | Named genre previous ≥1 and recent ≥5 and ≥2× previous |

A sparse or incomplete source can change the result. Missing timestamps, unknown genres and untimed playlists cannot contribute to the corresponding events. No extrapolation beyond the last observation.

### Rendering budgets

The active constellation considers its first 128 tracks, drawing linked markers for loaded systems. Culled planets within a loaded system use an orbital marker referring to the same canonical track. A hidden system may require selecting the track by name. Up to six detail rings, eight moons, four simultaneous portals, 80 event results and 200 song or artist targets are displayed. The existing search and source/time filters remain available.

## Phase 4
- echo.local.v4 and echo.demo.v4 store ordered named lists, active index, saved suggestions and progress. Playlist insertion checks ISRC, then recording ID when both present, then normalized artist/title. Playlist membership carries no listening weight. Ten mission IDs grant 100 XP each once. Unique artist and genre visits support cumulative goals. Exploration state is independent of listening history.
- EchoSphere/1 is a validated, field-allowlisted JSON profile with a demo flag. Artists, songs, genres, playlists, counts and timestamps are independently selectable. History defaults off. Missing dates do not imply zero plays. Raw account records and provider identifiers are omitted.
- Compare normalized sets by intersection size divided by union size. Artists, artist/title pairs and genres have weights 40, 35 and 25. Drop a dimension when either side is empty and divide the weighted sum by remaining weight. No weight means unavailable. For comparable play counts, normalize each side by its own total. Report sum of per-song minima divided by sum of maxima separately. Shared favourites maximize the lesser normalized share.
- Discovery ranks documented links and co-credits (+5 per signal), shared genre (+3), genre-set similarity (up to +2) and known artist (+2). Each contribution has an explanation. Unscored entries and already observed song pairs are excluded. A suggestion is never a listen.

## Phase 5 — observed history
Group by existing canonical track identity before building a sorted UTC-second index. The first nonempty canonical genre and album are used throughout the filtered selection. Timestamps are normalized by existing adapters. Supply UTC or explicit offsets because ambiguous local timestamp strings can depend on the importing browser. Undated observations stay in the present library but are excluded from time windows. Identical recording/UTC-second pairs count once. Provider totals retain overlaps while dropping account suffixes. A measured duration is a positive integer of at most 86,400,000 milliseconds in ms_played, msPlayed or played_ms. Retain one explicit measurement per track-second. No track-length estimates. Older imports require reimporting the original file to recover duration.

The index binary-searches half-open UTC ranges. Weeks start Monday. Cumulative starts at the first observed day, custom date input includes its end day. Only observed time windows are listed. First-seen means earliest dated observation in the input selection. Streaks count contiguous observed dates. A missing date interrupts evidence of a streak without proving silence. A spike is the largest positive change between consecutive observed calendar days. Rankings compare the preceding listed period or, for other windows, the immediately preceding equal-length span when observed. Ties are broken by display order or name. Repeats equal dated plays less distinct played recordings. Discovery rate is first-observed tracks per observed day.

Genre diversity uses round(100 × −Σ p ln p / ln K), with fractions of tagged plays over K observed genres. One known genre scores zero. No tagged plays yields unavailable. Missing tags and partial windows bias coverage. This measures genre balance, independent of artist/song diversity and quality judgements. At 10 plays the optional title applies the first matching rule. Stellar Loyalist requires ≥50% for the leading artist, Repeat Listener ≥50% repeat plays, Genre Voyager ≥3 genres and score ≥75. Otherwise Cosmic Collector describes a majority of distinct tracks.

Eclipse uses a within-window comparison only. Require ≥20 deduplicated plays on ≥3 observed UTC days, and ≥60% of selected plays for one recording or one artist, preferring the recording when both qualify. Display the supporting numerator, denominator and observed days. No time-of-day claims. Existing six event thresholds are unchanged.

Local schema echo.demo.v5 or echo.local.v5 adds preferences and snapshots without rewriting echo or either v4 key. Snapshots hold version, demo flag, name, creation time, range, compact artist/title/album/genre/count rows, daily and provider totals, coverage of measured duration and first-seen lists. They omit raw account labels, provider IDs and individual timestamps. Restore uses this aggregate frame without merging events. Matching by normalized artist/title during collision can merge same-named editions. File imports are capped at 8 MB and 100,000 rows. Quota failures leave the active state temporary and show an error. Snapshot validation checks schema, matching compartment, text, date ordering, integer bounds and consistency of play totals. It cannot prove that a file originated from a provider.

Rendering retains the top four or six genre disks, up to 16 or 34 artist stars and 30 or 75 visible song pairs according to quality, reserving the leaders. Genre slots persist while visible. Artist and track offsets derive from names. Slot assignment may change after culling or reopening. Aggregate ranks use the full selected data. Window cache holds eight frames. Three.js uses shared sphere materials and geometry, interpolated scales, an adaptive particle budget and explicit disposal. The main overview batches distant star representations on Low and Medium and restores detailed stars in close views.

## Phase 6.1
Library systems group by source channel ID or explicit credit ID. Topic labels are tentative. Unknown uploaders do not become verified artists. Display instances reference a provider-scoped video ID or a user-confirmed MBID. Credits expand a recording into systems without multiplying unique IDs. The Home Earth and Sun reference existing entries. Neither enters recording counts. Orbit previews deduplicate by UID and require a matching system. Calendar windows use only dated local events after existing source deduplication. Song and artist maxima are evaluated independently.

## Phase 6.2
A display slot is unique by galaxy, system ID and provider-scoped canonical recording ID. Entry.aliases holds original source references for confirmed duplicate editions. Search and navigation use aliases. Display slots across systems and playlists do not increase the unique ID count. Uncertain editions retain separate provider IDs. Group links by unordered system pair and shared recording UID. Four portals can be shown nearby at a time. The searchable station directory covers all pairs. Candidate titles are unverified and never create links. Provider images are display-only. Local session File references are keyed by track UID and remain outside exports and stored histories.
