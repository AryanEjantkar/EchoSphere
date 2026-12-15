# EchoSphere
Your Music. Your Universe.

Next.js App Router, TypeScript, Three.js WebGL2 via React Three Fiber with Canvas 2D fallback. The music mark is the supplied animation. The reference's two slides are consolidated into a responsive profile picker over procedural star dust. Ambient sound is synthesized locally on request.

Use Node 24 with npm ci and npm run dev. For production use npm run build followed by npm start. No credentials required. LocalStorage holds imported metadata on this device. Remove a source with its × button. The demo uses illustrative listens. CSV playlist exports contain metadata only.

## Provider review — 2026-12-15

Only the ListenBrainz public read path is active by default. Official [listen data](https://listenbrainz.readthedocs.io/en/latest/users/api/core.html) are [public CC0](https://listenbrainz.org/terms-of-service/). Optional identity verification uses [MusicBrainz OAuth](https://musicbrainz.org/doc/Development/OAuth2) with online profile scope, server-side exchange and immediate revocation. This is a local personal application. Unknown pricing does not mean free. No paid subscriptions, paid APIs, scraping or unofficial clients. Re-check terms before expanding access.

| # | Source | Access, price and decision |
|---|---|---|
|1|Spotify|Import only. [User data](https://support.spotify.com/sg-en/article/understanding-your-data/) including extended history. [Development mode](https://developer.spotify.com/personal/blog/2026-02-06-update-on-developer-access-and-platform-security) requires Premium and limits users. OAuth user-read-recently-played cannot override the [analysis prohibition](https://developer.spotify.com/business/documentation/policy).|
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

All services can label compatible files supplied by the user. This does not guarantee a native export. No provider except ListenBrainz is contacted for listening data.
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
