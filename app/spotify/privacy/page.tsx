export default function Privacy() {
  return (
    <article
      style={{
        maxWidth: 700,
        margin: "10vh auto",
        padding: 24,
        lineHeight: 1.7,
      }}
    >
      <h1>Spotify library privacy</h1>
      <p>
        EchoSphere requests read access to saved songs and albums and private
        playlists. Your display name identifies this session. Music entries are
        used only for navigating your library and linking back to Spotify. No
        listening analysis, exports, advertising, account linking across
        services or sharing with other providers.
      </p>
      <p>
        Spotify handles login. This local server holds tokens and your display
        name in memory for up to eight hours. An HTTP-only cookie identifies the
        session. Music stays in the open viewer’s memory. No background
        synchronization. Optional file imports are separate, persist in this
        browser and can be removed from Music profiles.
      </p>
      <p>
        Select Disconnect Account in the library or Spotify dialog to remove
        this session immediately. Close other open viewer tabs. You can also
        revoke access on{" "}
        <a href="https://www.spotify.com/account/apps/" rel="noreferrer">
          Spotify’s apps page
        </a>
        .
      </p>
      <a href="/#spotify-open">Return to Spotify setup</a>
    </article>
  );
}
