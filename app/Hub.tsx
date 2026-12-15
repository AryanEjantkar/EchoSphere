import { useMemo, useState, useEffect, type ReactNode } from "react";
import dynamic from "next/dynamic";
import {
  ArrowLeft,
  Orbit,
  Telescope,
  Network,
  Share2,
  Award,
  Bookmark,
  GripVertical,
  ExternalLink,
  Plus,
  ChevronUp,
  ChevronDown,
} from "lucide-react";
import { norm, group, parse, demo, publicListens, type Song } from "./music";
import type { Track, Quality } from "./cosmos";
import type { Store } from "./vault";
import {
  clean,
  compare,
  compact,
  discover,
  defaults,
  profile,
  library,
  validate,
  move,
  exportList,
  same,
  titles,
  milestones,
  type Options,
  type Profile,
  type Suggestion,
  type Candidate,
  type Match,
} from "./social";

const Chart = dynamic(() => import("./Chart"), { ssr: false });
const tabs = ["Discovery", "Collision", "Playlists", "Missions", "Share"];
const icons = [Telescope, Orbit, Network, Award, Share2];
const percent = (v: number | null) =>
  v === null ? "Unavailable" : Math.round(v * 1000) / 10 + "%";
const label = (s: { title: string; artist: string }) =>
  s.title ? s.title + " · " + s.artist : s.artist;
function download(name: string, text: string) {
  const a = document.createElement("a");
  a.download = name.replace(/[\\/:*?"<>|]/g, "-");
  a.href = URL.createObjectURL(
    new Blob([text], { type: "application/octet-stream" }),
  );
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 3000);
}
const demoMusic = [
  "Slowdive|Sugar for the Pill|Dream Pop",
  "Cocteau Twins|Heaven or Las Vegas|Dream Pop",
  "Porter Robinson|Look at the Sky|Electronic",
  "Bonobo|Kerala|Electronic",
  "Radiohead|Weird Fishes/Arpeggi|Alternative",
  "The xx|Intro|Alternative",
  "Solange|Cranes in the Sky|R&B",
].map((s) => {
  const [artist, title, genre] = s.split("|");
  return { artist, title, genre, origin: "Demo catalog" };
});
const example = (n: number) =>
  profile(
    group(demo).slice(n ? 4 : 0, n ? 16 : 11),
    { ...defaults, statistics: true },
    true,
  );
const emptyChoices: Suggestion[] = [];
const showError = (e: unknown) =>
  e instanceof Error ? e.message : "Operation unavailable.";
function Side({
  rows,
  enabled,
  name,
  value,
  onChange,
}: {
  rows: Song[];
  enabled: boolean;
  name: string;
  value?: Profile;
  onChange: (p?: Profile) => void;
}) {
  const [kind, set] = useState(""),
    [user, write] = useState(""),
    [note, status] = useState("");
  const sources = [...new Set(rows.map((r) => r.source))];
  async function load(file?: File) {
    status("Loading…");
    onChange();
    try {
      let p: Profile;
      if (kind === "file" && file) {
        if (file.size > 16000000)
          throw Error("Select a file smaller than 16 MB.");
        const text = await file.text();
        const json = /\.json$/i.test(file.name) ? JSON.parse(text) : null;
        if (json?.format) p = validate(json);
        else
          p = profile(
            group(parse(text, file.name, "Temporary")),
            { ...defaults, statistics: true },
            false,
          );
      } else if (kind === "public")
        p = profile(
          group(await publicListens(user)),
          { ...defaults, statistics: true },
          false,
        );
      else
        p = profile(
          group(rows.filter((r) => r.source === kind.slice(4))),
          { ...defaults, statistics: true },
          kind === "src:Demo",
        );
      if (kind === "public" && !p.songs?.length)
        throw Error("No recent public listens. Choose another profile.");
      onChange(p);
      status("");
    } catch (e) {
      status(showError(e));
    }
  }
  return (
    <fieldset disabled={!enabled || note === "Loading…"}>
      <legend>Universe {name}</legend>
      <select
        aria-label={"Universe " + name}
        value={kind}
        onChange={(e) => {
          set(e.target.value);
          onChange();
          status("");
        }}
      >
        <option value="">Choose data</option>
        <option value="file">Library or shared profile</option>
        <option value="public">Public ListenBrainz profile</option>
        {sources.map((s) => (
          <option key={s} value={"src:" + s}>
            {s}
          </option>
        ))}
      </select>
      {kind === "file" ? (
        <input
          aria-label={"File " + name}
          type="file"
          accept=".csv,.json,.m3u,.m3u8"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) load(file);
            e.target.value = "";
          }}
        />
      ) : (
        kind && (
          <>
            {kind === "public" && (
              <input
                aria-label={"Username " + name}
                value={user}
                onChange={(e) => {
                  write(e.target.value);
                  onChange();
                }}
                placeholder="ListenBrainz username"
              />
            )}
            <button disabled={note === "Loading…"} onClick={() => load()}>
              Load {name}
            </button>
          </>
        )
      )}
      {note && <p>{note}</p>}
      {value && (
        <small>
          {value.demo ? "Demo · " : ""}
          {value.artists?.length || 0} artists · {value.songs?.length || 0}{" "}
          songs · {value.genres?.length || 0} genres
        </small>
      )}
    </fieldset>
  );
}
function Score({
  m,
  shared,
  onSave,
  toggle,
}: {
  m: Match;
  shared: boolean;
  onSave: () => void;
  toggle: () => void;
}) {
  const { artists, songs, genres, a, b } = m;
  const recommendations = songs.shared.slice(0, 20);
  const fresh = [
    ...songs.left.filter((k) =>
      b.genres.has(clean(a.songs.get(k)!.genre || "")),
    ),
    ...songs.right.filter((k) =>
      a.genres.has(clean(b.songs.get(k)!.genre || "")),
    ),
  ].slice(0, 5);
  return (
    <>
      <div className="pair4">
        <strong>{percent(m.score)}</strong>
        <small>Compatibility</small>
      </div>
      <div className="facts4">
        {[artists, songs, genres].map((part, i) => (
          <span key={i}>
            <b>{part.score === null ? "—" : part.shared.length}</b>
            {["Artists", "Songs", "Genres"][i]} shared
          </span>
        ))}
      </div>
      <button
        className="launch4"
        onClick={toggle}
        disabled={!shared && !artists.shared.length && !songs.shared.length}
      >
        {shared ? "Return to collision" : "Explore shared system"}
      </button>
      {artists.shared.length > 0 && (
        <p>
          {m.topArtist
            ? "Top shared artist · " + a.artists.get(m.topArtist)
            : "Top shared artist unavailable. The sun shows the first common artist."}
        </p>
      )}
      <p>
        Shared favourite ·{" "}
        {m.topSong ? label(a.songs.get(m.topSong)!) : "Unavailable"}
      </p>
      <p>
        Shared genres ·{" "}
        {genres.shared.map((k) => a.genres.get(k)).join(", ") ||
          "None available"}
      </p>
      <details>
        <summary>How compatibility works</summary>
        {m.parts.map((part, i) => (
          <p key={i}>
            {["Artists", "Songs", "Genres"][i]} · {percent(part.score)}{" "}
            {part.weight > 0
              ? "(" +
                part.shared.length +
                " shared / " +
                part.union +
                " total distinct, weight " +
                percent(part.weight / m.total) +
                ")"
              : " · insufficient data"}
          </p>
        ))}
        <p>
          Set overlap uses normalized names and artist + title pairs. The
          40/35/25 weights are redistributed across comparable fields only.
        </p>
        <p>
          Listening distribution · {percent(m.distribution)}. For each
          recording, divide plays by the library total. Divide the sum of
          smaller shares by the sum of larger shares. Shown separately.
          Favourites maximize the smaller play share.
        </p>
      </details>
      <details>
        <summary>Common ground and differences</summary>
        <p>
          Shared artists ·{" "}
          {artists.shared
            .slice(0, 60)
            .map((k) => a.artists.get(k))
            .join(", ") || "—"}
        </p>
        {(
          [
            ["A", a, artists.left, songs.left],
            ["B", b, artists.right, songs.right],
          ] as const
        ).map(([name, lib, ar, so]) => (
          <div key={name}>
            <p>
              {name} only ·{" "}
              {artists.score === null ? "unknown" : ar.length + " artists"} ·{" "}
              {songs.score === null ? "unknown" : so.length + " songs"}
            </p>
            {artists.score !== null && (
              <p>
                {ar
                  .slice(0, 30)
                  .map((k) => lib.artists.get(k))
                  .join(", ")}
              </p>
            )}
            {songs.score !== null && (
              <p>
                {so
                  .slice(0, 30)
                  .map((k) => lib.songs.get(k)!.title)
                  .join(", ")}
              </p>
            )}
          </div>
        ))}
      </details>
      {!!recommendations.length && (
        <>
          <h3>Listen together</h3>
          <p>In both libraries, ranked by mutual play share when available.</p>
          <button onClick={onSave}>
            Save shared playlist ({recommendations.length})
          </button>
          {recommendations.map((k) => (
            <p key={k}>{label(a.songs.get(k)!)}</p>
          ))}
        </>
      )}
      {fresh.length > 0 && (
        <>
          <h3>New to one of you</h3>
          {fresh.map((k) => {
            const s = (a.songs.get(k) || b.songs.get(k))!;
            return (
              <p key={k}>
                {label(s)} · {s.genre} appears in the other library.
              </p>
            );
          })}
        </>
      )}
    </>
  );
}
type Props = {
  store: Store;
  initial: string;
  rows: Song[];
  filtered: Song[];
  tracks: Track[];
  isDemo: boolean;
  quality: Quality;
  close: () => void;
  visualize: () => void;
  navigate: (i: number) => void;
};
export default function Hub({
  store,
  initial,
  rows,
  filtered,
  tracks,
  isDemo,
  quality,
  close,
  visualize,
  navigate,
}: Props) {
  const [tab, tabTo] = useState(initial),
    [flat, fail] = useState(false),
    [note, say] = useState(""),
    [selected, pick] = useState(-1);
  const [q, search] = useState(""),
    [genre, filter] = useState(""),
    [kind, kindTo] = useState("All"),
    [catalog, append] = useState<Candidate[]>([]),
    [savedOnly, saveFilter] = useState(false);
  const [consent, permit] = useState(false),
    [left, A] = useState<Profile>(),
    [right, B] = useState<Profile>(),
    [match, result] = useState<Match>(),
    [demoPair, tag] = useState(false),
    [shared, explore] = useState(false);
  const [fields, choose] = useState<Options>(defaults),
    [name, setName] = useState(""),
    [drag, grab] = useState(-1);
  const { state, current, earn, update } = store;
  const { saved, progress } = state;
  const collision = tab === "Collision";
  const demo = collision && match ? demoPair : isDemo;
  const sourceTracks = useMemo(() => {
    return isDemo
      ? tracks
      : group(
          filtered.filter((r) =>
            /^(ListenBrainz|Local music library|JSON listening-history import|CSV listening-history import|M3U\/M3U8 playlist import|Manual playlist creation)( · |$)/.test(
              r.source,
            ),
          ),
        );
  }, [tracks, filtered, isDemo]);
  const discoveries = useMemo(
    () => discover(sourceTracks, [...(isDemo ? demoMusic : []), ...catalog]),
    [sourceTracks, catalog, isDemo],
  );
  const display = useMemo(
    () =>
      (savedOnly ? saved : discoveries).filter(
        (s) =>
          (kind === "All" || kind === s.kind) &&
          (!genre || s.genre === genre) &&
          clean(label(s)).includes(clean(q)),
      ),
    [savedOnly, saved, discoveries, kind, genre, q],
  );
  const members = useMemo(
    () =>
      current.items.map((t) => ({
        ...t,
        origin: "Playlist",
        reason: "Playlist member",
        kind: "song" as const,
        score: 0,
      })),
    [current.items],
  );
  const available = useMemo(
    () => tracks.filter((t) => clean(label(t)).includes(clean(q))).slice(0, 50),
    [tracks, q],
  );
  const mode = collision && shared ? "Shared" : tab;
  const stars =
    tab === "Discovery"
      ? display
      : tab === "Playlists"
        ? members
        : emptyChoices;
  const [seed, selectSeed] = useState("");
  const candidates = sourceTracks
    .filter((t) => t.recordingId || t.artistId)
    .slice(0, 100);
  const [artistId, byArtist] = useState(""),
    [meta, status] = useState("");
  async function lookup() {
    const track = candidates.find((t) => t.uid === seed);
    if (!track) return;
    const id = artistId || track.artistId;
    status("Contacting MusicBrainz…");
    try {
      const response = await fetch(
        "/api/recording?" + (id ? "artist=" + id : "id=" + track.recordingId),
      );
      const data = await response.json();
      if (!response.ok) throw Error(data.message || "Metadata unavailable.");
      if (!id) {
        const credit = data.artists.find(
          (c: any) => clean(c.name) === clean(track.artist),
        );
        if (!credit || clean(data.title) !== clean(track.title))
          throw Error("Uncertain recording credit. No match applied.");
        byArtist(credit.id);
        status(
          "Exact ID, title and artist match. Browse credited recordings after 2 seconds.",
        );
        return;
      }
      const entries: Candidate[] = [];
      for (const row of data.recordings) {
        const credit = row.credits.find((c: any) => c.id === id);
        if (!credit || clean(credit.name) !== clean(track.artist)) continue;
        const names: string[] = row.credits.map((c: any) => c.name);
        for (const other of names)
          if (clean(other) !== clean(track.artist))
            entries.push({
              artist: other,
              title: "",
              credits: names,
              origin: "MusicBrainz co-credit · " + row.title,
              mbid: row.id,
            });
        entries.push({
          artist: credit.name,
          title: row.title,
          recordingId: row.id,
          credits: names,
          origin: "MusicBrainz exact artist credit",
          mbid: row.id,
        });
      }
      append((old) => [...old, ...entries]);
      status(
        entries.length
          ? "Verified artist credits checked · " +
              (data.cached ? "cached" : "live") +
              " · heard tracks excluded."
          : "No matching credits returned.",
      );
    } catch (e) {
      status(showError(e));
    }
  }
  function open(next: string) {
    say("");
    pick(-1);
    search("");
    tabTo(next);
    if (next === "Discovery") earn(5);
  }
  useEffect(() => {
    if (initial === "Discovery") earn(5);
  }, []);
  function compareNow(x: Profile, y: Profile) {
    result(compare(library(x), library(y)));
    tag(x.demo || y.demo);
    explore(false);
    say("");
    earn(6);
  }
  function reset() {
    result(undefined);
    explore(false);
    A(undefined);
    B(undefined);
    permit(false);
    tag(false);
    say("");
  }
  function create(items: Song[] = [], title = name) {
    if (!store.create(title, items))
      return say("Choose a unique playlist name.");
    setName("");
    open("Playlists");
  }
  function chooseObject(value: string, i?: number) {
    if (i != null) {
      pick(i);
      document.getElementById("rec-" + i)?.scrollIntoView({ block: "nearest" });
    }
    say(value);
  }
  function share() {
    try {
      if (!Object.values(fields).some(Boolean))
        throw Error("Select at least one field.");
      download(
        "EchoSphere-profile.json",
        JSON.stringify(profile(tracks, fields, isDemo, state.lists), null, 2),
      );
      say("Local profile exported.");
    } catch (e) {
      say(showError(e));
    }
  }
  const top =
    mode === "Shared"
      ? "Shared solar system"
      : tab === "Discovery"
        ? "Discovery Nebula"
        : collision
          ? "Universe Collision"
          : tab === "Missions"
            ? "Explorer log"
            : tab === "Playlists"
              ? "Constellation builder"
              : "Share your universe";
  return (
    <div className="hub4">
      <div className="bar4">
        <button onClick={close} aria-label="Return to universe">
          <ArrowLeft /> <span>Universe</span>
        </button>
        {tabs.map((value, i) => {
          const Icon = icons[i];
          return (
            <button
              title={value}
              aria-label={value}
              key={value}
              aria-pressed={tab === value}
              onClick={() => open(value)}
            >
              <Icon />
              <span>{value}</span>
            </button>
          );
        })}
      </div>
      <div className="body4">
        <section className="stage4">
          {!flat && (
            <Chart
              mode={mode}
              match={collision ? match : undefined}
              stars={stars}
              quality={quality}
              select={chooseObject}
              fail={() => fail(true)}
            />
          )}
          <div className="head4">
            <small>
              {demo ? "SYNTHETIC DEMO · " : ""}
              {tab === "Discovery"
                ? "SUGGESTIONS ONLY"
                : collision
                  ? "PRIVATE COMPARISON"
                  : "ON THIS DEVICE"}
            </small>
            <h2>{top}</h2>
          </div>
          <div className="legend4">
            {flat
              ? "3D unavailable · list view"
              : collision && match
                ? shared
                  ? "Gold sun · blue shared songs · violet unique tracks"
                  : "Blue A · pink B · cyan artist links · gold song bridges"
                : tab === "Discovery"
                  ? "Gold artists · blue songs · no plays recorded"
                  : "Drag to orbit · pinch or scroll to zoom"}
          </div>
        </section>
        <aside className="tools4" key={tab}>
          {(note || store.error) && (
            <p className="notice4" role="status">
              {store.error || note}
            </p>
          )}
          {tab === "Discovery" && (
            <>
              <h3>Explore recommendations</h3>
              <p>
                Suggestions stay outside your history. Only local files,
                ListenBrainz and demo seeds are eligible.
              </p>
              <div className="row4">
                <button
                  aria-pressed={!savedOnly}
                  onClick={() => saveFilter(false)}
                >
                  For you
                </button>
                <button
                  aria-pressed={savedOnly}
                  onClick={() => saveFilter(true)}
                >
                  Saved ({saved.length})
                </button>
              </div>
              <input
                placeholder="Search recommendations"
                value={q}
                onChange={(e) => search(e.target.value)}
              />
              <div className="row4">
                <select
                  aria-label="Type"
                  value={kind}
                  onChange={(e) => kindTo(e.target.value)}
                >
                  <option>All</option>
                  <option value="artist">Artists</option>
                  <option value="song">Songs</option>
                </select>
                <select
                  aria-label="Genre"
                  value={genre}
                  onChange={(e) => filter(e.target.value)}
                >
                  <option value="">All genres</option>
                  {[
                    ...new Set(
                      [...discoveries, ...saved]
                        .map((s) => s.genre)
                        .filter(Boolean),
                    ),
                  ].map((g) => (
                    <option key={g}>{g}</option>
                  ))}
                </select>
              </div>
              <details open={!discoveries.length && !savedOnly}>
                <summary>Find more candidates</summary>
                <p>
                  Select a permitted local catalog with artist, title and genre.
                  It is used only for discovery.
                </p>
                <input
                  type="file"
                  aria-label="Candidate catalog"
                  accept=".csv,.json"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (f)
                      try {
                        if (f.size > 16000000)
                          throw Error("Use a file under 16 MB.");
                        const data = group(
                          parse(await f.text(), f.name, "Catalog"),
                        );
                        append(
                          data.map((t) => ({
                            ...compact(t),
                            credits: [...t.credits],
                            origin: "Local catalog",
                          })),
                        );
                        say(data.length + " candidates checked.");
                      } catch (e) {
                        say(showError(e));
                      }
                  }}
                />
                {candidates.length > 0 ? (
                  <>
                    <select
                      value={seed}
                      aria-label="Public metadata seed"
                      onChange={(e) => {
                        selectSeed(e.target.value);
                        byArtist("");
                        status("");
                      }}
                    >
                      <option value="">Choose a MusicBrainz seed</option>
                      {candidates.map((t) => (
                        <option key={t.uid} value={t.uid}>
                          {label(t)}
                        </option>
                      ))}
                    </select>
                    <button disabled={!seed} onClick={lookup}>
                      {artistId ? "Browse recordings" : "Check MusicBrainz"}
                    </button>
                    <p>{meta}</p>
                  </>
                ) : (
                  <p>
                    Public discovery needs recording_mbid or artist_mbid on an
                    eligible track.
                  </p>
                )}
              </details>
              {!display.length && (
                <p>
                  No matching recommendations yet. Add dated plays or saved
                  tracks with genre or collaboration evidence.
                </p>
              )}
              {display.slice(0, 100).map((s, i) => {
                const pinned = saved.some(
                  (a) => a.kind === s.kind && same(a, s),
                );
                return (
                  <div
                    className="card4"
                    key={s.kind + label(s)}
                    id={"rec-" + i}
                    data-selected={selected === i}
                  >
                    <small>
                      {s.kind} · {s.genre || "Genre unknown"}
                    </small>
                    <h4>{label(s)}</h4>
                    <p>{s.reason}</p>
                    <small>{s.origin}</small>
                    <div className="row4">
                      <button
                        aria-label={(pinned ? "Unsave " : "Save ") + label(s)}
                        onClick={() =>
                          update({
                            saved: pinned
                              ? saved.filter(
                                  (a) => a.kind !== s.kind || !same(a, s),
                                )
                              : [
                                  ...saved,
                                  { ...s, credits: undefined } as Suggestion,
                                ],
                          })
                        }
                      >
                        <Bookmark />
                        {pinned ? "Saved" : "Save"}
                      </button>
                      <a
                        href={
                          "https://music.youtube.com/search?q=" +
                          encodeURIComponent(label(s))
                        }
                        target="_blank"
                        rel="noreferrer"
                      >
                        YouTube Music <ExternalLink />
                      </a>
                      {s.mbid && (
                        <a
                          target="_blank"
                          rel="noreferrer"
                          href={"https://musicbrainz.org/recording/" + s.mbid}
                        >
                          MusicBrainz
                        </a>
                      )}
                    </div>
                  </div>
                );
              })}
            </>
          )}
          {collision &&
            (match ? (
              <>
                <button onClick={reset}>Clear comparison</button>
                <Score
                  m={match}
                  shared={shared}
                  toggle={() => explore(!shared)}
                  onSave={() => {
                    if (demoPair && !isDemo)
                      return say(
                        "Open Explore demo to save a synthetic playlist separately.",
                      );
                    if (
                      !confirm(
                        "Keep shared songs on this device as a local playlist?",
                      )
                    )
                      return;
                    create(
                      match.songs.shared
                        .slice(0, 20)
                        .map((k) => compact(match.a.songs.get(k)!)),
                      "Shared orbit " + (state.lists.length + 1),
                    );
                  }}
                />
              </>
            ) : (
              <>
                <h3>Compare two libraries</h3>
                <p>
                  Use data you have permission to compare. Files stay in this
                  tab. Public lookups send the username to ListenBrainz. Close
                  to discard both selections.
                </p>
                <button
                  className="launch4"
                  onClick={() => compareNow(example(0), example(1))}
                >
                  Try synthetic demo
                </button>
                <label>
                  <input
                    type="checkbox"
                    checked={consent}
                    onChange={(e) => {
                      permit(e.target.checked);
                      if (!e.target.checked) reset();
                    }}
                  />{" "}
                  I have permission for both datasets
                </label>
                {consent && (
                  <>
                    <Side
                      rows={rows}
                      enabled={consent}
                      name="A"
                      value={left}
                      onChange={A}
                    />
                    <Side
                      rows={rows}
                      enabled={consent}
                      name="B"
                      value={right}
                      onChange={B}
                    />
                  </>
                )}
                <button
                  className="launch4"
                  disabled={!consent || !left || !right}
                  onClick={() => left && right && compareNow(left, right)}
                >
                  Start collision
                </button>
              </>
            ))}
          {tab === "Playlists" && (
            <>
              <h3>Local playlists</h3>
              <select
                aria-label="Active playlist"
                value={state.active}
                onChange={(e) => {
                  update({ active: Number(e.target.value) });
                  setName("");
                  pick(-1);
                }}
              >
                {state.lists.map((l, i) => (
                  <option key={i} value={i}>
                    {l.name} ({l.items.length})
                  </option>
                ))}
              </select>
              <input
                maxLength={80}
                placeholder="Playlist name"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
              <div className="row4">
                <button onClick={() => create()}>New playlist</button>
                <button
                  onClick={() => {
                    if (
                      !name.trim() ||
                      state.lists.some((l) => clean(l.name) === clean(name))
                    )
                      return say("Enter a unique name.");
                    update({
                      lists: state.lists.map((l, i) =>
                        i === state.active ? { ...l, name: name.trim() } : l,
                      ),
                    });
                    setName("");
                    say("Renamed.");
                  }}
                >
                  Rename
                </button>
                <button
                  onClick={() => {
                    if (
                      confirm("Delete " + current.name + " from this device?")
                    )
                      store.remove();
                  }}
                >
                  Delete
                </button>
              </div>
              <p>
                Saved in this browser. Drag to reorder, or use the arrows. No
                provider sync.
              </p>
              <input
                placeholder="Search playlists and songs"
                value={q}
                onChange={(e) => search(e.target.value)}
              />
              {q &&
                state.lists.map((l, i) =>
                  clean(l.name).includes(clean(q)) ? (
                    <button
                      key={i}
                      onClick={() => {
                        update({ active: i });
                        search("");
                      }}
                    >
                      {l.name}
                    </button>
                  ) : null,
                )}
              {current.items.length > 0 && (
                <>
                  <button className="launch4" onClick={visualize}>
                    Trace constellation
                  </button>
                  <div className="row4">
                    {["json", "csv", "m3u"].map((type) => (
                      <button
                        key={type}
                        onClick={() =>
                          download(
                            current.name + "." + type,
                            exportList(current, type),
                          )
                        }
                      >
                        {type.toUpperCase()}
                      </button>
                    ))}
                  </div>
                  <small>
                    M3U contains metadata and search links, not audio streams.
                  </small>
                </>
              )}
              <h4>{current.name}</h4>
              {current.items.map((t, i) =>
                !clean(label(t)).includes(clean(q)) ? null : (
                  <div
                    className="entry4"
                    id={"rec-" + i}
                    key={i}
                    data-selected={selected === i}
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.setData("text/plain", String(i));
                      grab(i);
                    }}
                    onDragEnd={() => grab(-1)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault();
                      store.replace(move(current.items, drag, i));
                      grab(-1);
                    }}
                  >
                    <GripVertical />
                    <button
                      onClick={() => {
                        const id = tracks.findIndex((s) => same(t, s));
                        if (id < 0) say("Outside the active library filter.");
                        else navigate(id);
                      }}
                    >
                      {label(t)}
                    </button>
                    <button
                      aria-label={"Move up " + t.title}
                      onClick={() =>
                        store.replace(move(current.items, i, i - 1))
                      }
                    >
                      <ChevronUp />
                    </button>
                    <button
                      aria-label={"Move down " + t.title}
                      onClick={() =>
                        store.replace(move(current.items, i, i + 1))
                      }
                    >
                      <ChevronDown />
                    </button>
                    <button
                      aria-label={"Remove " + t.title}
                      onClick={() =>
                        store.replace(current.items.filter((_, j) => j !== i))
                      }
                    >
                      ×
                    </button>
                  </div>
                ),
              )}
              <h4>From your universe</h4>
              {available.map((t) => (
                <button
                  key={t.uid}
                  className="lib4"
                  disabled={current.items.some((s) => same(s, t))}
                  onClick={() => store.append(t)}
                >
                  <Plus />
                  {label(t)}
                </button>
              ))}
            </>
          )}
          {tab === "Missions" && (
            <>
              <h3>
                {titles[Math.min(5, Math.floor(progress.done.length / 2))]}
              </h3>
              <p>
                Exploration only. Each milestone awards 100 XP once, independent
                of listening.
              </p>
              <label>
                <input
                  type="checkbox"
                  checked={progress.enabled}
                  onChange={(e) =>
                    update({
                      progress: { ...progress, enabled: e.target.checked },
                    })
                  }
                />{" "}
                Track missions on this device
              </label>
              <div className="pair4">
                <strong>{progress.done.length * 100} XP</strong>
                <small>{progress.done.length} / 10</small>
              </div>
              <progress value={progress.done.length} max={10} />
              {milestones.map((s, i) => (
                <div
                  className="card4"
                  key={s}
                  data-selected={progress.done.includes(i)}
                >
                  {progress.done.includes(i) ? "✓ " : "○ "}
                  {s}
                </div>
              ))}
            </>
          )}
          {tab === "Share" && (
            <>
              <h3>Export a private profile</h3>
              <p>
                Uses your active platform and time filters. Choose exactly what
                to include. Files are not uploaded. Anyone who receives your
                file can read its contents.
              </p>
              {Object.keys(defaults).map((k) => (
                <label key={k}>
                  <input
                    type="checkbox"
                    checked={fields[k as keyof Options]}
                    onChange={(e) =>
                      choose({ ...fields, [k]: e.target.checked })
                    }
                  />
                  {k === "history"
                    ? "Historical timestamps (sensitive)"
                    : k === "statistics"
                      ? "Listening counts"
                      : k[0].toUpperCase() + k.slice(1)}
                </label>
              ))}
              <p>
                {fields.playlists
                  ? "Playlist names are visible. Check for personal details. Only included library songs are exported. "
                  : ""}
                No accounts, source labels, internal IDs or tokens. Songs
                without artist names are excluded from song matching.
              </p>
              <button className="launch4" onClick={share}>
                Download profile JSON
              </button>
              <p>
                Import this file through Collision with permission. No public
                link is created.
              </p>
            </>
          )}
        </aside>
      </div>
    </div>
  );
}
