import { useState } from "react";
import type { Annotation, Entry, Credit } from "./libraryScene";
export default function Credits({
  entry,
  apply,
}: {
  entry: Entry;
  apply: (n?: Annotation) => void;
}) {
  const note = entry.annotation;
  const [preview, set] = useState<Annotation>(),
    [message, say] = useState(""),
    [id, input] = useState(note?.mbid || "");
  async function lookup() {
    set(undefined);
    say("Looking up recording…");
    try {
      const r = await fetch(
        "/api/recording?id=" + encodeURIComponent(id.trim()),
      );
      const d = await r.json();
      if (!r.ok || !d.artists?.length)
        throw Error(d.message || "No credited artist returned.");
      const artists: Credit[] = d.artists.map((a: Credit, i: number) => ({
        ...a,
        role: i ? "Co-credit" : "Lead credit",
      }));
      for (const a of d.remixers || [])
        if (!artists.some((x) => x.id === a.id))
          artists.push({ ...a, role: "Remixer" });
      const release = d.releases?.length === 1 ? d.releases[0] : undefined;
      set({
        mbid: d.id,
        remixes: d.remixes,
        title: d.title,
        artists,
        genre: d.genres?.length === 1 ? d.genres[0] : undefined,
        album: release?.title,
        date: release?.date,
      });
      say(d.summary);
    } catch (e) {
      say((e as Error).message);
    }
  }
  return (
    <section>
      <h3>Recording credits</h3>
      <p>
        {entry.original} · {entry.credit}
      </p>
      <small>
        Private session notes only. YouTube supplies a video title and uploader.
        Artist identity and collaboration are unavailable without separate
        evidence. Title hints are unverified. Remixer roles remain separate.
      </small>
      <h4>MusicBrainz recording</h4>
      <p>
        Only the recording ID you enter goes to MusicBrainz. Check the exact
        edition before linking. The match is your selection.
      </p>
      <input
        aria-label="Recording MBID"
        value={id}
        onChange={(e) => {
          input(e.target.value);
          set(undefined);
        }}
        placeholder="Recording MBID"
      />
      <button onClick={lookup}>Look up credits</button>
      <a href="https://musicbrainz.org" target="_blank" rel="noreferrer">
        MusicBrainz ↗
      </a>
      <p style={{ whiteSpace: "pre-line" }}>{message}</p>
      {preview && (
        <button onClick={() => apply(preview)}>Confirm this recording</button>
      )}
      <h4>Manual correction</h4>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget),
            field = (k: string) => String(f.get(k) || "").trim();
          const artists: Credit[] = [];
          for (const role of ["Primary", "Collaborator", "Featured", "Remixer"])
            for (const name of field(role)
              .split(";")
              .map((x) => x.trim())
              .filter(Boolean))
              if (
                !artists.some(
                  (a) => a.name.toLowerCase() === name.toLowerCase(),
                )
              )
                artists.push({ name, role });
          apply({
            artists,
            title: field("Title"),
            album: field("Album"),
            genre: field("Genre"),
            date: field("Release"),
          });
        }}
      >
        <small>
          Separate multiple credits with semicolons. Corrections remain user
          supplied.
        </small>
        {[
          "Title",
          "Primary",
          "Collaborator",
          "Featured",
          "Remixer",
          "Album",
          "Genre",
          "Release",
        ].map((k) => (
          <label key={k}>
            {k}
            <input
              name={k}
              maxLength={240}
              defaultValue={
                k === "Title"
                  ? entry.title
                  : k === "Genre"
                    ? note?.genre
                    : k === "Album"
                      ? note?.album
                      : k === "Release"
                        ? note?.date
                        : note?.artists
                            .filter((a) => a.role === k)
                            .map((a) => a.name)
                            .join("; ")
              }
            />
          </label>
        ))}
        <button>Save session credits</button>
        {note && (
          <button type="button" onClick={() => apply()}>
            Remove corrections
          </button>
        )}
      </form>
    </section>
  );
}
