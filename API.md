# Spotify API
This is a private loopback integration. It requests user-library-read and playlist-read-private. No email, private account fields, playback control, write, collaborative listing, ranking or history permissions.

| Spotify Web API path | Scope or limitation | Behaviour |
| --- | --- | --- |
| GET /v1/me | User token, no additional scope for the Personal display name | Optional display name only |
| GET /v1/me/tracks | user-library-read | First saved tracks page on connection |
| GET /v1/me/albums | user-library-read | On selection |
| GET /v1/me/playlists | playlist-read-private | On selection |
| GET /v1/playlists/{id}/items | playlist-read-private where applicable | Selected playlist, subject to access. Editorial playlists can return 404. |
| GET /v1/me/top/artists and /v1/me/top/tracks | user-top-read | Documented, disabled |
| GET /v1/me/player/recently-played | user-read-recently-played | Documented, disabled |

The Personal API omits several private profile fields. user-read-private is unnecessary. playlist-read-collaborative is unnecessary for the default listing. Endpoint documentation is not evidence of access for a particular account. No approval for analysis or combining services is assumed.

## Local routes
Under /api/auth/spotify/ use GET status, POST start, GET callback, POST library and POST disconnect. Use the UI to submit these. Callback uses S256, a 10-minute one-use state bound to an HttpOnly SameSite=Lax cookie and server exchange. The session identifier rotates after consent. Requests are local-origin checked. One local Node process owns the in-memory session. The server handles expiry, rotating refresh tokens and one 401 recovery. Invalid grants require reconnection.

The library route accepts kind=profile, tracks, albums, playlists or a playlist ID and an optional integer offset. Fetch up to 50 entries per page. Load more uses the returned offset with a fixed Spotify host. Deduplicate Spotify IDs in order. Skip local, unavailable and non-track playlist items. Normalized music fields include artist, title, album, source and saved flag for saved tracks. Time is zero. No genre inference or conversion of saves to plays. Only 20 entries are drawn at once. The list remains usable without WebGL.

Requests time out after 12 seconds. A 429 suspends upstream calls for Retry-After, with no automatic quota retry. Recheck permissions, Premium and User Management after 403. Check exact redirect and client ID on authorization failure. An empty successful page is distinct from a denied or unavailable response.

References include [access tiers](https://developer.spotify.com/personal/documentation/web-api/concepts/access-tiers), [scopes](https://developer.spotify.com/documentation/web-api/concepts/scopes), [endpoint changes](https://developer.spotify.com/documentation/web-api/tutorials/february-2026-migration-guide), [redirects](https://developer.spotify.com/documentation/web-api/concepts/redirect_uri), [refresh](https://developer.spotify.com/documentation/web-api/tutorials/refreshing-tokens), [quotas](https://developer.spotify.com/documentation/web-api/concepts/quota-modes) and [policy](https://developer.spotify.com/policy).
