# EchoSphere
Your Music. Your Universe.

Next.js App Router, TypeScript, Three.js WebGL2 via React Three Fiber with Canvas 2D fallback. The music mark is the supplied animation. The reference's two slides are consolidated into a responsive profile picker over procedural star dust. Ambient sound is synthesized locally on request.

Use Node 24 with npm ci and npm run dev. For production use npm run build followed by npm start. No credentials required. LocalStorage holds imported metadata on this device. Remove a source with its × button. The demo uses illustrative listens. CSV playlist exports contain metadata only.

## Provider review — 2026-12-15

ListenBrainz public reads are active by default. The separate Spotify library requires configuration. Official [listen data](https://listenbrainz.readthedocs.io/en/latest/users/api/core.html) are [public CC0](https://listenbrainz.org/terms-of-service/). Optional identity verification uses [MusicBrainz OAuth](https://musicbrainz.org/doc/Development/OAuth2) with online profile scope, server-side exchange and immediate revocation. This is a local personal application. Unknown pricing does not mean free. No paid subscriptions, paid APIs, scraping or unofficial clients. Re-check terms before expanding access.

| # | Source | Access, price and decision |
|---|---|---|
|1|Spotify|Separate read-only library via PKCE, pending live verification. Optional imports remain available. [User data](https://support.spotify.com/sg-en/article/understanding-your-data/) including extended history. [Development mode](https://developer.spotify.com/personal/blog/2026-02-06-update-on-developer-access-and-platform-security) requires Premium and limits users. OAuth user-read-recently-played cannot override the [analysis prohibition](https://developer.spotify.com/business/documentation/policy).|
|2|Apple Music|Import only. [Recent tracks](https://developer.apple.com/documentation/applemusicapi/get-v1-me-recent-played-tracks) requires MusicKit developer and music user tokens. Not a timestamped lifetime log. [Program](https://developer.apple.com/programs/enroll/) normally USD 99/year. No enrollment.|
|3|YouTube Music|Import only. OAuth for private playlists, [quota](https://developers.google.com/youtube/data/guides/quota_and_compliance_audits) includes 10,000 units/day for most operations. [No watch history](https://developers.google.com/youtube/data/revision_history) and [derived metrics restrictions](https://developers.google.com/youtube/terms/developer-policies-guide). Use local Takeout records.|
|4|Amazon Music|Import only, compatible metadata files. [Login with Amazon](https://developer.amazon.com/docs/music/API_web_LWA.html) and closed beta business approval. Price and listening rights unconfirmed.|
|5|SoundCloud|Direct unsupported. [OAuth and API terms](https://developers.soundcloud.com/docs/api/terms-of-use). No confirmed unrestricted listening-history access or free tier for this use.|
|6|Deezer|Direct unsupported. [Portal](https://developers.deezer.com/) registration, history permissions and current fees could not be verified.|
|7|TIDAL|Direct unsupported. [Authorization](https://developer.tidal.com/documentation/api-sdk/api-sdk-authorization) and [terms](https://developer.tidal.com/documentation/guidelines/guidelines-developer-terms-3_0) do not establish a permitted free personal history path.|
|8|Pandora|Direct unsupported. [Partner developers](https://developer.pandora.com/docs/key-concepts/developers/) have privileged access, personal history authentication and fees unconfirmed.|
|9|Qobuz|Direct unsupported. [API terms](https://static.qobuz.com/apps/api/QobuzAPI-TermsofUse.pdf), no verified public history grant or pricing.|
|10|Audiomack|Direct unsupported. [OAuth 1.0a](https://audiomack.com/data-api/docs) requires application credentials. History permission and cost unconfirmed.|
|11|Bandcamp|Direct unsupported. [Collection streaming](https://blog.bandcamp.com/) does not establish history access. History pricing and authorization unresolved.|
|12|Napster|Direct unsupported. [Credit-based API](https://help.napster.com/hc/en-us/articles/47536060444685-API-Billing-and-Pricing) concerns agent time, not evidence of listener access.|
|13|JioSaavn|Direct unsupported. No verifiable official public personal-history API, pricing or authorization found.|
|14|Gaana|Direct unsupported. No verifiable official public personal-history API, pricing or authorization found.|
|15|Hungama Music|Direct unsupported. [Service terms](https://www.hungama.com/musicapp/terms-and-conditions/) do not establish API rights or pricing.|
|16|Last.fm|Import only. [Recent tracks](https://www.last.fm/api/show/user.getRecentTracks) uses an API key without end-user authentication. [Terms](https://www.last.fm/api/tos) require active Pro for personal use, temporary cache only, commercial or academic use requires permission. No live key requested.|
|17|ListenBrainz|Live public snapshot of up to 100 listens per request, subject to rate limits. No API fee or token for public reads. Optional MusicBrainz application credentials for signed-in identity.|
|18|Local library|Browser tag reader. No fee, account or upload.|
|19|JSON|Local history or playlist metadata. No fee or authentication.|
|20|CSV|Local history or playlist metadata. No fee or authentication.|
|21|M3U/M3U8|Local playlist only. No fee, network resolution or authentication.|
|22|Manual|Local playlist entry. No fee, authentication or inferred plays.|

All services can label compatible files supplied by the user. This does not guarantee a native export. Only ListenBrainz is contacted for listening observations. Spotify is contacted for authorized library navigation.
Third-party brand marks from Simple Icons where available. Amazon Music, Qobuz, JioSaavn, Gaana and ListenBrainz use recolored [Arcticons](https://github.com/Arcticons-Team/Arcticons) by Donnnno and contributors under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Adapted SVGs retain that license. Hungama Music uses its name pending a licensed asset. Review brand permissions before publication.


## Phase 1.5 renderer
The initial explorer used Three.js vectors projected onto Canvas 2D. It remains available when WebGL2 fails. The landing page retains its CSS galaxy, animated canvas star field, SVG controls and video. Both PDF reference pages were checked against the centered emblem, title and profile prompt. The responsive composition intentionally combines the slides and follows the later branding instructions.

Universe owns navigation, playlist and filtered data. Cosmos groups the existing deduplicated songs by normalized genre and artist. Space uses a perspective camera, OrbitControls, scene graph, sprite halos, point clouds, ring meshes and rotating spheres. Materials contains GLSL for galactic dust, oceans, clouds, stars and gas giants. Home uses [Natural Earth](https://www.naturalearthdata.com/about/terms-of-use/) public-domain land geometry via world-atlas 50m, with synthetic terrain and cloud cover. The large nebula backdrop is pre-rendered. Galaxies rotate in real time. The expansion animates the scene hierarchy itself. Reduced motion skips expansion, automatic orbit and flight easing.

Drag or use arrows to orbit. Pinch, wheel or use +/- to zoom. H opens Earth, O opens overview, / opens search and Escape goes back. Select a labeled object or a route beneath the current title. The sparkle button replays the expansion. The graphics selector controls pixel ratio, particle budget and mesh resolution. Low, Medium and High cap pixel ratios at 0.8, 1 and 1.5. Budgeted galaxy points total 9,500, 26,000 and 58,000 respectively, plus background stars. Sphere geometries are shared. No postprocessing buffers are used. Mobile starts on Low.

Use the same origin as prior sessions to retain browser-local imports. Metadata is not transferred between ports. WebGL context loss switches to the independent flat explorer and resets transient selection and playlist state.


## Phase 2 access and verification

Approval recorded in DESIGN_LOCK.md and Git commit 13371e5. The landing UI and WebGL scene are unchanged. Only the existing service dialogs identify connection capability and accept optional account labels. Same-service labels are separate source filters. Select the × for a source to disconnect and erase that source's local metadata. A public username or file label is never proof of ownership.

### Optional one-time account verification

The existing ListenBrainz username lookup needs no credential. To enable MusicBrainz identity verification, register a web application at https://musicbrainz.org/account/applications with the exact callback http://127.0.0.1:3100/api/identity and supply MUSICBRAINZ_CLIENT_ID and MUSICBRAINZ_CLIENT_SECRET in an untracked .env.local on this machine. Never use NEXT_PUBLIC variables, paste keys into chat or commit credentials. Restart the local production server after configuration. Without both settings the sign-in button stays hidden. Do not enable a paid plan.

Sign in from the ListenBrainz dialog. Repeat for additional accounts using the intended MusicBrainz identity each time. The server uses the official MusicBrainz profile subject, an online profile-only grant, PKCE S256, a random state, an HttpOnly SameSite=Lax loopback cookie, five-minute pending logins and one-minute single-use identity handoff. Only the public account name reaches the app. The access token exists only during the server request. The route requests revocation immediately after reading the identity and fails closed on errors. If revocation cannot be confirmed, check MusicBrainz application grants. No password storage, refresh token storage or background syncing. Loopback HTTP is for this single-process installation only. Never expose it as a hosted multi-user service.

The app combines snapshots rather than maintaining persistent authenticated sessions. It stores music metadata and source labels in localStorage on this browser origin. Anyone using the same browser profile can see them. Public reads remain subject to availability, throttling and a 100-listen limit per fetch. Loading a profile again merges observations. Local disconnection does not delete records on a provider.

### Verification

Run npm test, npm run build, then npm start -- --hostname 127.0.0.1 --port 3100. Run node verify-landing.mjs against the committed originals and node verify-sources.mjs with Playwright Chromium or CHROME_PATH. Set LIVE_LISTENS=1 for the optional real public API check. Browser tests use transient profiles and sample files, never a user's existing library. The MusicBrainz end-to-end grant requires a real app registration and user consent. No simulated production account connections.

### Phase 2 checks on 2026-12-15

Production build passed. Both committed landing snapshots passed before and after the frontend update, with zero pixels above the comparison threshold. Eleven Node tests passed, including an offline OAuth protocol test with isolated HTTP fixtures. No live OAuth grant was claimed. Headless Chrome tested five provider-format samples, one deduplicated play, individual filtering, removal, playlist controls, demo, WAV, generic JSON and CSV, M3U8 and manual entries. The real public ListenBrainz lookup returned 100 dated observations and WebGL2 initialized in the personalized universe. Unconfigured MusicBrainz sign-in returned unavailable. These tests do not cover every export revision or live accounts for import-only providers.

## Phase 3 exploration

The explicit Phase 3 request defers the outstanding Phase 2 tasks. Live verification of the optional MusicBrainz OAuth application, persistent account sessions, sync and unsupported services remain outstanding. No OAuth credentials are required for public recording metadata.

Universe passes a filtered track index, current mission and active playlist to Console and Space. The atlas is recomputed when the filtered music or playlist changes. It does not persist a second library. The effects module attaches the station, navigation, event, constellation and detail layers to the existing Three.js scene. It uses pooled vectors, shared halo texture, instanced constellation markers, bounded geometry, request-driven detail rebuilding and cleanup on scene teardown. Guided orbit controls remain the default. Free flight applies acceleration, camera-relative movement, drag steering, a bounded flight volume and stepped sphere separation around rendered bodies. Shift boosts, Space brakes and WASD moves. Touch users can drag and hold the HUD buttons. Selecting a target returns to the existing guided camera for arrival. Portal jumps add a curved camera path and tunnel. Reduced motion skips flight easing and automatic movement. The Canvas fallback retains the earlier basic explorer without the new 3D layers.

Open Station from the dock or the orbital module. Station totals use the selected platform and time window. Lists selects an imported constellation or the current in-session playlist. Add songs from planet view and export before leaving. Select an album ring, moon or portal directly, or use Connections on a planet or star. Events offers replays when the data supports them. The demo stays separate and labeled. Browser screenshots in design/phase3 use demo data. The browser fixture exercising events, relationships and saves is isolated and never installed as user data.

### Public MusicBrainz lookup

The [official WS/2 API](https://musicbrainz.org/doc/MusicBrainz_API) supports public recording lookup by exact MBID with artist credits, releases, genres, recording and artist relationships. Artist and release IDs can be looked up through the corresponding entity endpoints. Use the Connections button only for an existing recording MBID. It sends only that ID, never the listening history. No fuzzy matching, write APIs, credentials or background enrichment. The returned display summary is informational. Neither co-credits nor recording links are silently applied to the graph. Use documented imported links for wormholes and versions.

The local route uses an identifying User-Agent, a single-process 1.2-second request interval, 429/503 backoff and up to 80 summaries cached for an hour. See [rate limits](https://musicbrainz.org/doc/MusicBrainz_API/Rate_Limiting). This is a local personal tool. Credit MusicBrainz and contributors under the [database license](https://musicbrainz.org/doc/About/Data_License). Core metadata is CC0. Supplementary data including tags is provided under CC BY-NC-SA 3.0. Any redistribution of those derivatives must retain attribution, noncommercial and share-alike terms. No third-party genre tags are included in playlist export.

### Phase 3 verification

The production build, 18 tests, both locked visual checks, the Phase 3 browser suite and the Phase 2 source suite passed locally. Desktop 1360 × 820 and mobile 390 × 844 had no pixels above the landing-page comparison threshold. With the four-song demo constellation selected, Chrome reported Intel Iris Xe via ANGLE D3D11. The final four-second requestAnimationFrame samples were 146 callbacks in 4,014 ms (36.4/s Medium 1360 × 820) and 238 in 4,008 ms (59.4/s Low 390 × 844 viewport). Earlier samples were 38.1/s and 36.4/s. These are browser callbacks, not measured GPU frame times, sustained thermal tests or physical phone benchmarks. No 8 GB peak memory measurement was made. A public ListenBrainz sample of 100 observations reached WebGL. The WebGL context-loss fallback also ran successfully. The recording route returned public metadata on the first run and a 503 on another run, so the UI handles unavailable metadata independently of local exploration.
A later retry through the local recording route also returned 503. Live catalog availability remains intermittent. Imports and WebGL do not depend on this endpoint.

## Phase 4 social exploration
Open Discover & compare inside the universe. Hub switches from the main renderer to a single lazy Three.js Chart with shared resources, bounded particles and projected labels. Leaving the view disposes its resources. If WebGL fails, use the lists or return to the main universe and its Canvas fallback. Quality follows explorer settings. The two sides of a collision share one renderer. Preview geometry is sampled, while totals use all comparable entries.

Discovery uses eligible local imports and ListenBrainz observations in the selected time and source range. Service-specific exports outside the allowlist are excluded. Synthetic candidates are demo-only. Public MusicBrainz lookups are optional. Verify a recording ID, title and credit or supply an artist ID to browse up to 25 recordings. Unavailable metadata leaves local exploration usable. The server coalesces concurrent lookups, caches up to 80 successes for one hour, spaces requests by 1.2 seconds and backs off for at least 60 seconds on 429/503, respecting longer Retry-After values. This limit is per process. See [MusicBrainz API](https://musicbrainz.org/doc/MusicBrainz_API) and [data licensing](https://musicbrainz.org/doc/About/Data_License).

Comparison accepts two authorized files, selected library sources, public ListenBrainz samples or EchoSphere profiles. The samples represent recent public observations only. Comparison stays in memory unless the user explicitly saves a shared list. Profile JSON downloads are private files under the user's control. Review song metadata and playlist names for personal text before sharing. Local browser storage is origin-specific, accessible to other users of the same browser profile, and lost when site data is cleared. No public URL, hosted account or provider sync is created.

## Phase 5 — Time Machine and identity
Open Space station, then Music Time Machine, Musical evolution or Cosmic Passport. The Events panel also opens Eclipse Mode. The lazy historical viewer inherits the source and through-month selection at entry. Present means the full input selection. Exit to the main universe to change its filters. A playlist without dated plays still supports a present-day card and archive. Its timeline remains disabled.

Use Day, Week, Month or Year and select an observed period, or enter inclusive UTC dates. Period and Cumulative apply to the period picker. A custom range is exact. Scrub or step through available periods. Play advances at 0.5×, 1×, 2× or 4×. Click an object for a closer look, click empty space to reset, or use Visit home for the top song. The Three.js renderer stays mounted across time changes. The historical view is a bounded companion to the guided and free-flight scene. Return to Universe for the full navigation controls.

Evolution shows observed days, month leaders, rankings and repeat behaviour. Select a day bar to explore it. Large monthly summaries use a local worker at 2,000 selected plays and up with a synchronous fallback. The history index and window summaries are computed locally. Archive stores aggregate scenes and rejects duplicate snapshots. Compare orders two chosen windows or snapshots as A then B, using the Phase 4 collision display and weights. A new artist in B means absent from A, not necessarily a lifetime discovery.

Rewind offers nine steps including current playlist matches, a change between monthly leaders if available and a final passport. Play, pause, skip, restart and select 3, 6 or 10 seconds per scene. Reduced motion uses immediate camera changes. Passport offers Stellar Identity, Galaxy Explorer, Cosmic Minimal and Music Mosaic in portrait, square and landscape. Its optional spiral encodes the largest tagged genres. Check the selected fields, public nickname and song names before saving a 2× PNG or JSON. Avoid personal information in free text. Unlike passport JSON, archive exports contain track details and daily activity. No new external account, network inference service or cloud archive is used.

Use Archive to import, export, restore or delete. Clear archive & preferences affects only the current demo or personal Phase 5 compartment. Remove underlying music via the existing profile controls. Clearing site data erases all browser-local records, including lists and progress. Storage is local to the browser profile and origin, without cross-device synchronization.

### Phase 5 verification and performance
Chrome with Intel Iris Xe via ANGLE D3D11, production build, temporary browser profiles, Medium at 1360 × 820. Run node bench5.mjs on 8dceba7 and node bench5.mjs new on Phase 5. Both use the same synthetic artists, titles, genre tags and 2025 observations. Sample requestAnimationFrame callbacks over 6.5 seconds after settling, then 2.6 seconds after selecting through June. These rates are browser callbacks per second, not GPU timings or long-term thermal guarantees.

| Tracks | Overview before → after | After legacy month change before → after | Legacy action ms before → after | Phase 5 historical callbacks/s | Historical action ms | Historical JS heap MiB | Saved bytes |
|---|---|---|---|---|---|---|---|
|100|22.7 → 29.9|19.3 → 28.4|1098 → 764|59.2|201|17|1376|
|2000|19.8 → 30.5|18.8 → 26.3|1069 → 863|59.7|907|22|16248|
|20000|22.0 → 30.1|17.3 → 26.6|1549 → 1116|58.0|426|42|160201|

Legacy action time includes Playwright selection and two animation frames. Historical action time measures a Previous period click through the May date attribute changing in the DOM, not completed camera motion. These actions have different endpoints. Input scheduling and system load affect single-run results. Heap estimates are browser performance.memory readings. Saved bytes are UTF-8 serialization of one May snapshot including local preferences. No physical phone, GPU memory or sustained 8 GB thermal test was performed. The renderer trades distant detail for batching and adaptive resolution on slower frames. The legacy month transition still falls below the 30 callback/s goal.

## Spotify-only account connection
The Spotify-specific request authorizes a loopback Personal integration. It does not authorize Phase 6 or additional providers. See README.md, API.md, PRIVACY.md and TESTING.md. Live testing awaits the user’s Client ID, dashboard confirmation and consent. An in-memory PKCE session opens /spotify. Provider IDs deduplicate entries, which are displayed in provider order as equal-sized clickable planets with links and optional playlist connections. This view reuses Chart geometry without running recommendation or history algorithms. The Music Mosaic passport style preserves the prior layout and migrates its legacy preference name to respect Spotify naming rules.

[Spotify’s December 8 announcement](https://developer.spotify.com/blog/2026-12-08-updates-to-spotify-for-developers) maps Development Mode to Personal and states that updated terms take effect for existing developers on January 7, 2027. The [tier comparison](https://developer.spotify.com/personal/documentation/web-api/concepts/access-tiers) specifies Premium for the owner and up to five additional users via User Management. Check the dashboard for the actual grant. Follow the [developer policy](https://developer.spotify.com/policy) including restrictions on content analysis, cross-service integration, branding, games, synchronization, attribution and deletion. Do not treat access as approval of this product or use the API for derived listening metrics. Do not publicly deploy.

## ListenBrainz free route
The user authorized the free alternative after a Spotify API 403. [ListenBrainz submissions](https://listenbrainz.org/add-data/) are configured separately by the user. [Service connection rules](https://listenbrainz.readthedocs.io/en/latest/users/connect-music-services.html) leave authorization with ListenBrainz. EchoSphere uses only the existing [public listens API](https://listenbrainz.readthedocs.io/en/latest/users/api/core.html) and no third-party OAuth initiation or write scope. Listen history is public. With explicit checkbox consent the echo.refresh key stores one source name for foreground updates. No background polling. A Spotify access denial stays separate from this source. Test with node verify-free.mjs using a public profile in temporary browser contexts.

## Local YouTube integration · 2026-12-16

Local test users only. Read-only consent via https://developers.google.com/identity/protocols/oauth2/web-server with state, PKCE, HTTP-only local session, server memory (24h maximum), refresh where available and revocation of both grants on disconnect. Keep callback queries and signed URLs out of logs. Disconnect before switching accounts. No public deployment or approval implied.

YouTube v3 https://developers.google.com/youtube/v3/docs/videos/list and playlists.list, playlistItems.list, channels.list use youtube.readonly. Only owned playlists, likes and user-selected contents are requested, with up to five pages per batch and 50 IDs per metadata lookup. Counts cover loaded data only. Category 10 is Music. Topic is a channel label only. Missing categories require user review. No derived scores, listening analytics, inferred artist identities or play counts. See https://developers.google.com/youtube/terms/developer-policies and https://developers.google.com/youtube/terms/developer-policies-guide.

Separate activity copy via restricted dataportability.myactivity.youtube, no incremental authorization. See https://developers.google.com/data-portability/user-guide/configure-oauth and https://developers.google.com/data-portability/user-guide/scopes. Google account country must qualify under https://support.google.com/accounts/answer/14452558?hl=en (India absent), adult personal accounts only. External production requires verification and applicable restricted-scope assessment before release. Testing limits apply including seven-day token expiry. See https://developers.google.com/data-portability/user-guide/verify-app and https://developers.google.com/data-portability/policy.

On consent, initiate myactivity.youtube, check archiveJobs status every 30 seconds while open, parse JSON or ZIP in memory (32 MiB download, 96 MiB expanded ZIP). Only dated watch links survive. Deduplicate by video ID and instant. The user should select the same account for each grant. Read-only library permission supplies video categories. No manual file required. No watch duration inferred. No live account results until manual authorization.

## Provider library scenes
LibrarySpace uses the same Space, OrbitControls, shaders, flight controller, scene budgets and Canvas fallback as the original explorer. Chart is reserved for social features. The library drawer owns provider actions. Each authorized source stays in its own React tree. Source-specific metadata never enters the personal vault, playlists, exports or history analytics.

Each source entry has a provider-scoped recording ID. Duplicate entries collapse within one collection. Playlist appearances have their own scene indices and share that recording ID. A negative galaxy target means that a playlist has no loaded music. Selecting it requests authorized items on demand. Likes use supplied genres or Unclassified. YouTube category 10 is a content category, never a genre. Topic channel names are display labels only. Other channels retain an uploader label. A manual home selection applies to the current collection and session. No automatic ranking or activity inference is enabled.

Run node verify-library.mjs in a clean test profile against the production build. This test intercepts requests in that profile only and labels screenshots as synthetic. Verify live access separately after Google authorization. Do not capture personal library screenshots.

## Phase 6.1 · Coverage, navigation and Home
Starting checkpoint 1ff21e4. YouTube playlists.list mine=true returns owned playlists only (https://developers.google.com/youtube/v3/docs/playlists/list). Load all follows page tokens serially, including video metadata lookup by ID, with stop after batch and visible partial failures. Repeated video IDs are deduplicated within collections. Unavailable metadata, other categories and unclassified music are distinct. The combined genre view includes loaded music from likes and owned playlists. No listening rankings from YouTube API content. See https://developers.google.com/youtube/terms/developer-policies and https://developers.google.com/youtube/terms/developer-policies-guide.

Only user-entered recording MBIDs go to the rate-limited MusicBrainz lookup (https://musicbrainz.org/doc/MusicBrainz_API). Preview and confirm the edition. Do not infer roles from punctuation. Manual and MusicBrainz assignments are session annotations. Credits produce independent systems and shared links. Spotify enrichment remains off. Projection uses instanced distant systems, screen-space label budgets, full search and 18-planet orbit pages. Twelve nearby galaxies are detailed at once. Search or the Command Centre can bring the others into view.

Home includes independent Earth and Sun destinations. In Google library mode the two favourite references live in sessionStorage under an opaque per-grant profile key. Disconnect clears them and a new grant has a new key. No OAuth tokens enter browser storage. User annotations do not persist. Local imported favourites persist in localStorage, separate from demo preferences. Dated local listens use current UTC rolling calendar windows, with explicit observed bounds and no inferred missing days. Ties are unassigned. Manual selections override rankings until cleared.

Tests include npm test, verify-home.mjs, verify-library.mjs, verify-landing.mjs and verify-google.mjs. Performance captures are synthetic reduced-motion requestAnimationFrame samples, not GPU timing.

## Coverage correction
In a8fac59, Space.tsx lines 641–663 capped galaxy labels by the quality budget (cosmos.ts lines 43–56). Full system instancing already existed. The ten-row slice in youtube/page.tsx line 202 was for category review. Startup at lines 158–169 loaded only a first batch and selected playlists. Library startup now follows the complete owned-playlist and likes sequence with stop/resume and coverage status. The quota cost increases with the number of collections and pages. A failed or stopped import is partial.

Galaxy labels now use viewport collision checks and pointer priority. All systems opens a sorted, filterable directory built from the entire galaxy artist map. No minimum song count applies. Topic labels and uploader IDs are not independently verified artist identities. Run node verify-coverage.mjs for desktop and mobile pagination, single-song artists, complete directory membership and last-item travel at 10, 50, 100, 500 and 1000 systems. Screenshots use synthetic fixtures only.

## Phase 6.2 · Detail rendering and rights
The current library scene retains provider IDs, uploader labels, artwork URLs and original titles. Use the original linked image in details. Never pass provider imagery into the sphere shader. YouTube requires unaltered thumbnails (https://developers.google.com/youtube/terms/developer-policies-guide). Spotify artwork must remain intact (https://developer.spotify.com/documentation/design). Neither endpoint supplies general modification rights. No additional scopes. Hybrid and Artwork fall back to procedural rendering in those viewers. Session covers in the local/demo explorer are explicitly supplied by the user for a track, require modification rights and are never persisted or uploaded. GPU textures are limited to the current orbit page or selected planet and released on scene teardown.

A selected system builds only its central star and current orbit page. The previous dense-galaxy star instances bypassed the individual-star visibility pass, and the distant star update re-enabled hidden meshes. Planet focus now builds one song body, hides the central star and retains its screen label. The Home preview and playlist projections remain independently navigable.

Recording annotations remain opt-in. Only confirmed recording MBIDs can merge different YouTube video IDs. A possible duet in a title goes to the Command Centre review list. Neither a title, channel nor a remixer relationship is evidence for a shared lead credit. No bulk title queries or external transmission of library titles. MusicBrainz recording relationships use the reverse remix relation for children (https://musicbrainz.org/relationships/recording-recording). Only already present editions appear. Manual credits indicate user confirmation.

Run node verify-surfaces.mjs and node verify-library.mjs with the existing regression scripts. Only synthetic data belongs in screenshots.
