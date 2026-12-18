# EchoSphere
**Your Music. Your Universe.**

EchoSphere turns your music library into an interactive 3D universe built with Next.js and Three.js. Explore artist stars, orbiting song planets and playlist constellations. Start with **Explore demo** without signing in, or import your own music history.

## Quick start

With Node.js 24 installed, run the following from the project folder.

```sh
npm ci
npm run dev -- --hostname 127.0.0.1 --port 3101
```

Open [the local preview](http://127.0.0.1:3101). Account connections are optional. Keep credentials in `.env.local` and register callback URLs that match your local port. Library membership alone never counts as a play.

## Production build

Use Node 24, npm ci, npm run build, then npm start -- --hostname 127.0.0.1 --port 3100. Open [EchoSphere](http://127.0.0.1:3100). Keep the application local.

## Spotify account setup
1. In the [Developer Dashboard](https://developer.spotify.com/dashboard), select your Web API app. The Personal tier requires Premium for the owner. Check User Management before inviting additional users.
2. Add and save the exact redirect URI below. Use the numeric loopback address and no trailing slash.

       http://127.0.0.1:3100/api/auth/spotify/callback

3. If .env.local does not exist, copy .env.example to .env.local. Use a local text editor to set SPOTIFY_CLIENT_ID in that file. Leave SPOTIFY_CLIENT_SECRET empty. This implementation uses [Authorization Code with PKCE](https://developer.spotify.com/documentation/web-api/tutorials/code-pkce-flow). Keep SPOTIFY_REDIRECT_URI identical to the dashboard. Do not include credentials in issues, chat, screenshots or NEXT_PUBLIC variables. Restart the local server after configuration.
4. Choose Spotify and Connect Spotify Account. Complete consent on accounts.spotify.com. After the redirect, EchoSphere opens saved tracks in an isolated Spotify library. Select albums or playlists for additional collections. Choose a planet and Open on Spotify to play through Spotify. No file is required for this account path.
5. Refresh Music Data reloads the current collection. Disconnect Account clears the local session. Reconnect from the Spotify dialog. See [privacy](PRIVACY.md), [API limits](API.md) and [tests](TESTING.md).

Live Spotify content stays out of the multi-source engine, statistics, exports, discovery, games and Rewind. Spotify does not endorse this project. Local, independently provided files remain available as a separate optional workflow.

## Optional free listening history
From Spotify choose Free listening history via ListenBrainz or Use ListenBrainz. This is a separate public profile workflow. Read [ListenBrainz terms](https://listenbrainz.org/terms-of-service/) before enabling public submissions. Set up Spotify submission on [ListenBrainz](https://listenbrainz.org/add-data/) yourself. The service owns authorization. Never give EchoSphere a password or ListenBrainz token. No Spotify API library, private playlist or complete historical archive is implied.

Enter your ListenBrainz username and select Load public profile. Check Refresh this profile when I open my universe to update one profile on Create universe. EchoSphere merges the latest 100 observations using existing deduplication. Longer gaps can miss listens. To disable refresh, reload the same profile with the checkbox clear or remove that source. Removing data here does not remove ListenBrainz submissions. Manage those on ListenBrainz.
