# EchoSphere
Your Music. Your Universe.

Next.js App Router, TypeScript, Three.js WebGL2 via React Three Fiber with Canvas 2D fallback. The music mark is the supplied animation. The reference's two slides are consolidated into a responsive profile picker over procedural star dust. Ambient sound is synthesized locally on request.

Use Node 24 with npm ci and npm run dev. For production use npm run build followed by npm start. No credentials required. LocalStorage holds imported metadata on this device. Remove a source with its × button. The demo uses illustrative listens. CSV playlist exports contain metadata only.

## Provider review
Statuses describe this app. Unsupported means no verified direct adapter here. Any named service can label a compatible user-supplied file. This does not establish native export support. Recheck permissions before release.

| Service | Status and evidence |
|---|---|
| ListenBrainz | Direct connection available. [Public listens](https://listenbrainz.readthedocs.io/en/latest/users/api/core.html), [terms](https://listenbrainz.org/terms-of-service/). One public GET per submission, no credentials, up to 100 listens. No ongoing sync or account verification. |
| Spotify | Listening-history import available via [extended streaming history](https://support.spotify.com/sg-en/article/understanding-your-data/). [OAuth scope](https://developer.spotify.com/personal/documentation/web-api/concepts/scopes) alone does not clear analytics usage. No API access. |
| Apple Music | Planned. [Personalized requests](https://developer.apple.com/documentation/applemusicapi/get-recently-played-stations) require authorization. |
| YouTube Music | Planned for playlists only. [Watch history unavailable](https://developers.google.com/youtube/data/revision_history). |
| Amazon Music | Currently unsupported. [Business access](https://developer.amazon.com/docs/music/API_web_LWA.html). |
| SoundCloud | Planned. [OAuth limits](https://developers.soundcloud.com/docs/api/rate-limits.html). |
| Deezer | Planned pending [developer portal](https://developers.deezer.com/) review. |
| TIDAL | Planned pending [authorization](https://developer.tidal.com/documentation/api-sdk/api-sdk-authorization) and data rights review. |
| Pandora | Currently unsupported. [Partner access](https://developer.pandora.com/docs/key-concepts/developers/). |
| Qobuz | Currently unsupported. [API terms](https://static.qobuz.com/apps/api/QobuzAPI-TermsofUse.pdf) require review. |
| Audiomack | Currently unsupported. [API](https://audiomack.com/data-api/docs) access and rights unconfirmed. |
| Bandcamp | Currently unsupported. No verified listener API. |
| Napster | Currently unsupported. [API signup](https://help.napster.com/hc/en-us/articles/48150182551053-Getting-Started-with-the-Napster-API-Self-Serve-Signup) does not establish history access. |
| JioSaavn, Gaana, Hungama Music | Currently unsupported. No verified authorization for listening data. [Hungama terms](https://www.hungama.com/musicapp/terms-and-conditions/). |
| Last.fm | Planned. [Recent tracks](https://www.last.fm/api/show/user.getRecentTracks) requires API key and usage review. |
| JSON, CSV | Listening-history import available. |
| Local library, M3U, M3U8 | Playlist import available. Local audio tags read in browser. |
| Manual | Create playlist one song at a time. |

Third-party brand marks from Simple Icons where available. Amazon Music, Qobuz, JioSaavn, Gaana and ListenBrainz use recolored [Arcticons](https://github.com/Arcticons-Team/Arcticons) by Donnnno and contributors under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Adapted SVGs retain that license. Hungama Music uses its name pending a licensed asset. Review brand permissions before publication.


## Phase 1.5 renderer
The initial explorer used Three.js vectors projected onto Canvas 2D. It remains available when WebGL2 fails. The landing page retains its CSS galaxy, animated canvas star field, SVG controls and video. Both PDF reference pages were checked against the centered emblem, title and profile prompt. The responsive composition intentionally combines the slides and follows the later branding instructions.

Universe owns navigation, playlist and filtered data. Cosmos groups the existing deduplicated songs by normalized genre and artist. Space uses a perspective camera, OrbitControls, scene graph, sprite halos, point clouds, ring meshes and rotating spheres. Materials contains GLSL for galactic dust, oceans, clouds, stars and gas giants. Home uses [Natural Earth](https://www.naturalearthdata.com/about/terms-of-use/) public-domain land geometry via world-atlas 50m, with synthetic terrain and cloud cover. The large nebula backdrop is pre-rendered. Galaxies rotate in real time. The expansion animates the scene hierarchy itself. Reduced motion skips expansion, automatic orbit and flight easing.

Drag or use arrows to orbit. Pinch, wheel or use +/- to zoom. H opens Earth, O opens overview, / opens search and Escape goes back. Select a labeled object or a route beneath the current title. The sparkle button replays the expansion. The graphics selector controls pixel ratio, particle budget and mesh resolution. Low, Medium and High cap pixel ratios at 0.8, 1 and 1.5. Budgeted galaxy points total 9,500, 26,000 and 58,000 respectively, plus background stars. Sphere geometries are shared. No postprocessing buffers are used. Mobile starts on Low.

Use the same origin as prior sessions to retain browser-local imports. Metadata is not transferred between ports. WebGL context loss switches to the independent flat explorer and resets transient selection and playlist state.
