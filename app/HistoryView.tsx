import { trend } from "./trend";
import { useMemo, useState, useEffect, useRef } from "react";
import {
  day,
  iso,
  start,
  label,
  indexHistory,
  summarize,
  safe,
  validateSnap,
  type Frame,
  type Snap,
  type Span,
} from "./history";
import { compare, library } from "./social";
import type { Store } from "./vault";
import type { Track, Quality } from "./cosmos";
import Chart from "./Chart";
import Epoch from "./Epoch";
import Passport, { layouts, shapes, json } from "./Passport";
import "./history.css";
const tabs = [
  "Timeline",
  "Evolution",
  "Archive",
  "Compare",
  "Rewind",
  "Passport",
  "Eclipse",
];
const units = ["Day", "Week", "Month", "Year"];
const blank = {
  version: 5,
  unit: "Month",
  speed: 1,
  cumulative: false,
  name: "",
  layout: layouts[0],
  shape: shapes[0],
  preview: true,
  hide: ["Achievements", "Playful title"],
  a: "",
  b: "",
  pace: 6,
  snaps: [] as Snap[],
};
const emptyStars = [];
function readStorage(id: string, demo: boolean) {
  try {
    const raw = localStorage.getItem(id);
    if (!raw) return blank;
    const x = JSON.parse(raw);
    if (x?.layout === "Music Wrapped") x.layout = "Music Mosaic";
    if (
      Object.keys(x).sort().join() !== Object.keys(blank).sort().join() ||
      x.version !== 5 ||
      !units.includes(x.unit) ||
      ![0.5, 1, 2, 4].includes(x.speed) ||
      ![3, 6, 10].includes(x.pace) ||
      !layouts.includes(x.layout) ||
      !shapes.includes(x.shape) ||
      ![x.name, x.a, x.b].every(safe) ||
      ![x.preview, x.cumulative].every((v) => typeof v === "boolean") ||
      !Array.isArray(x.hide) ||
      !x.hide.every(safe) ||
      !Array.isArray(x.snaps)
    )
      throw Error();
    x.snaps.forEach((s) => validateSnap(s, demo));
    return x as typeof blank;
  } catch {
    return null;
  }
}
function Summary({ f }: { f: Frame }) {
  const s = useMemo(() => summarize(f), [f]);
  return (
    <>
      <div className="facts4">
        <span>
          <b>{s.galaxies}</b>galaxies
        </span>
        <span>
          <b>{s.systems}</b>systems
        </span>
        <span>
          <b>{f.items.length}</b>planets
        </span>
      </div>
      <p>
        {s.total} recorded plays ·{" "}
        {f.days.length
          ? f.days[0][0] +
            " to " +
            f.days.at(-1)[0] +
            " · " +
            f.days.length +
            " observed days"
          : "No dated observations"}
      </p>
      {s.total > 0 && (
        <p>
          Top artist · {s.artist}
          <br />
          Home song · {s.song.title}
          <br />
          Dominant genre · {s.genre || "Unknown"}
        </p>
      )}
    </>
  );
}
function asLibrary(f: Frame) {
  return library({ format: "EchoSphere/1", demo: false, songs: f.items });
}
function changes(f: Frame, prev: Frame) {
  const x = summarize(prev),
    y = summarize(f);
  const str = (a?: string, b?: string) =>
    (a || "Unknown") + " → " + (b || "Unknown");
  return (
    <>
      <p>
        Favourite artist · {str(x.artist, y.artist)}
        <br />
        Favourite song · {str(x.song?.title, y.song?.title)}
      </p>
      {[...new Set([...x.genres, ...y.genres].map(([k]) => k))]
        .slice(0, 20)
        .map((k) => {
          function pct(s: typeof x) {
            return s.known
              ? Math.round(
                  (100 * (s.genres.find(([g]) => g === k)?.[1] || 0)) / s.known,
                ) + "%"
              : "—";
          }
          return (
            <p key={k}>
              {k} · {pct(x)} → {pct(y)}
            </p>
          );
        })}
    </>
  );
}
export default function History({
  tracks,
  store,
  demo,
  quality,
  initial,
  close,
}: {
  tracks: Track[];
  store: Store;
  demo: boolean;
  quality: Quality;
  initial: string;
  close: () => void;
}) {
  const id = demo ? "echo.demo.v5" : "echo.local.v5";
  const [saved] = useState(() => readStorage(id, demo));
  const [p, pref] = useState(saved || blank),
    [error, warn] = useState(
      saved
        ? ""
        : "Invalid or unavailable storage. Clear history settings to enable saving.",
    ),
    [tab, open] = useState(initial),
    [flat, fail] = useState(false);
  const [pos, seek] = useState(-1),
    [range, custom] = useState<Span>(),
    [snap, restore] = useState<Snap>(),
    [focus, select] = useState(""),
    [playing, play] = useState(false),
    [step, scene] = useState(0),
    [pulse, replay] = useState(0),
    [name, rename] = useState(""),
    [note, say] = useState("");
  const index = useMemo(() => indexHistory(tracks), [tracks]),
    windows = index.spans(p.unit),
    last = windows.length - 1;
  const all: Span =
    last < 0
      ? [0, day]
      : [
          Math.floor(index.first / day) * day,
          (Math.floor(index.last / day) + 1) * day,
        ];
  const span: Span =
    range ||
    (pos < 0
      ? all
      : [p.cumulative ? all[0] : windows[pos][0], windows[pos][1]]);
  const f =
    snap?.frame ||
    index.read(
      span,
      !range && pos < 0 && tab !== "Rewind" && tab !== "Eclipse",
    );
  const s = useMemo(() => summarize(f), [f]);
  const [from, setFrom] = useState(iso(all[0])),
    [until, setUntil] = useState(iso(all[1] - 1));
  const box = useRef<HTMLElement>(null),
    timer = useRef<ReturnType<typeof setTimeout>>(undefined),
    locked = useRef(!saved);
  const [thumb, slide] = useState<number>();
  function update(v: Partial<typeof blank>) {
    const next = { ...p, ...v };
    pref({ ...next });
    if (!safe(next.name)) next.name = "";
    if (!locked.current)
      try {
        localStorage.setItem(id, JSON.stringify(next));
        warn("");
      } catch {
        warn(
          "Storage full or unavailable. Changes are temporary. Export before leaving.",
        );
      }
  }
  function reset() {
    clearTimeout(timer.current);
    replay(0);
    slide(undefined);
    select("");
    restore(undefined);
    custom(undefined);
    scene(0);
    play(false);
    say("");
  }
  function move(i: number) {
    reset();
    seek(Math.min(last, Math.max(-1, i)));
  }
  function go(v: string) {
    clearTimeout(timer.current);
    slide(undefined);
    play(false);
    scene(0);
    select("");
    say("");
    replay(0);
    open(v);
    box.current?.scrollTo(0, 0);
  }
  useEffect(() => () => clearTimeout(timer.current), []);
  const rewind = tab === "Rewind",
    collision = tab === "Compare";
  useEffect(() => {
    if (!playing) return;
    const timeout = setTimeout(
      () => {
        if (rewind) {
          if (step === 8) play(false);
          else scene(step + 1);
        } else if (pos >= last) play(false);
        else seek(pos + 1);
      },
      rewind ? p.pace * 1000 : 2200 / p.speed,
    );
    return () => clearTimeout(timeout);
  }, [playing, rewind, step, pos, last, p.speed, p.pace]);
  const prevSpan: Span = [span[0] - (span[1] - span[0]), span[0]];
  const prev = snap
    ? undefined
    : index.read(
        pos > 0 && !p.cumulative && !range ? windows[pos - 1] : prevSpan,
      );
  const choices = useMemo(
    () => [
      ...windows.map((w) => ({
        id: "t" + w[0],
        label: label(w),
        get: () => index.read(w),
      })),
      ...p.snaps.map((x) => ({
        id: "s" + x.created,
        label: x.name,
        get: () => x.frame,
      })),
    ],
    [windows, p.snaps, index],
  );
  const get = (k: string, i: number) =>
    choices.find((x) => x.id === k) || choices.at(i);
  const a = get(p.a, 0),
    b = get(p.b, -1);
  const match = useMemo(
    () =>
      collision && a && b && a !== b
        ? compare(asLibrary(a.get()), asLibrary(b.get()))
        : undefined,
    [collision, a, b],
  );
  const paths = useMemo(
    () =>
      store.state.lists.map((l) =>
        l.items.map((t) => JSON.stringify([t.artist, t.title])),
      ),
    [store.state.lists],
  );
  const lists = useMemo(() => {
    const titles = new Set(
      f.items.map((t) => JSON.stringify([t.artist, t.title])),
    );
    return paths
      .map((l, i) => ({
        name: store.state.lists[i].name,
        n: l.filter((k) => titles.has(k)).length,
      }))
      .filter((x) => x.n);
  }, [paths, f]);
  function add(x: Snap) {
    try {
      validateSnap(x, demo);
      if (
        p.snaps.some(
          (y) =>
            y.created === x.created ||
            JSON.stringify(y.frame) === JSON.stringify(x.frame),
        )
      )
        throw Error("This state is already archived.");
      update({ snaps: [...p.snaps, x] });
      rename("");
      say("Snapshot added.");
    } catch (e) {
      say(e.message);
    }
  }
  const [series, plot] = useState<ReturnType<typeof trend>>([]);
  useEffect(() => {
    plot([]);
    if (snap || (!rewind && tab !== "Evolution")) return;
    const data = tracks.map((t) => ({
      artist: t.artist,
      title: t.title,
      genre: t.genre || "",
      times: [...t.times],
    }));
    const calc = () => plot(trend(data, span[0], span[1]));
    if (s.total < 2000 || typeof Worker === "undefined") {
      calc();
      return;
    }
    try {
      const w = new Worker(new URL("./trend.worker.ts", import.meta.url));
      w.onmessage = (e) => {
        plot(e.data);
        w.terminate();
      };
      w.onerror = () => {
        w.terminate();
        calc();
      };
      w.postMessage({ data, span });
      return () => w.terminate();
    } catch {
      calc();
    }
  }, [tracks, snap, tab, span[0], span[1], s.total]);
  const heading = [
    "Your universe",
    s.genre || "Genre unknown",
    s.artist || "Artist unknown",
    s.song?.title || "Song unknown",
    "First encounters",
    "Biggest daily rise",
    "Constellations",
    "Musical evolution",
    "Cosmic Passport",
  ];
  const detail = [
    s.total + " recorded plays",
    s.known + " tagged plays",
    s.artists[0]?.[1] + " recorded plays",
    s.song?.plays + " recorded plays",
    f.discoveries.slice(0, 4).join(" · ") || "No new observations identified",
    s.spike,
    lists.map((x) => x.name + " · " + x.n).join(", ") ||
      "No matches in your current playlists",
    series.length > 1
      ? series[0].month +
        " · " +
        series[0].artist +
        " → " +
        series.at(-1).month +
        " · " +
        series.at(-1).artist
      : prev?.days.length
        ? summarize(prev).artist + " → " + s.artist
        : "No comparable preceding window",
    titlesForCard(),
  ];
  function titlesForCard() {
    return store.state.progress.done.length + " missions completed";
  }
  const head = rewind
    ? heading[step]
    : {
        Timeline: "Music Time Machine",
        Evolution: "Musical evolution",
        Archive: "Cosmic Archive",
        Compare: "Universe Collision",
        Passport: "Cosmic Passport",
        Eclipse: "Eclipse Mode",
      }[tab];
  const target = rewind
    ? [
        "",
        s.genre,
        s.artist,
        "Home",
        f.discoveries[0],
        s.genre,
        "",
        series.at(-1)?.artist,
        "Home",
      ][step] || ""
    : focus;
  const selector = (
    <>
      <div className="row4">
        <select
          aria-label="Interval"
          value={p.unit}
          onChange={(e) => {
            move(-1);
            update({ unit: e.target.value, a: "", b: "" });
          }}
        >
          {units.map((u) => (
            <option key={u}>{u}</option>
          ))}
        </select>
        {!collision && (
          <select
            aria-label="Universe mode"
            value={p.cumulative ? "Cumulative" : "Period"}
            onChange={(e) => {
              update({ cumulative: e.target.value === "Cumulative" });
              move(pos < 0 ? last : pos);
            }}
          >
            <option>Period</option>
            <option>Cumulative</option>
          </select>
        )}
      </div>
      {!collision && last >= 0 && (
        <>
          <select
            aria-label="Listening period"
            value={pos < 0 ? "" : pos}
            onChange={(e) => move(e.target.value === "" ? -1 : +e.target.value)}
          >
            <option value="">All available history</option>
            {windows.map((w, i) => (
              <option key={i} value={i}>
                {label(w)}
              </option>
            ))}
          </select>
          <details>
            <summary>Custom dates · UTC</summary>
            <input
              aria-label="Start date"
              type="date"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
            />
            <input
              aria-label="End date"
              type="date"
              value={until}
              onChange={(e) => setUntil(e.target.value)}
            />
            <button
              onClick={() => {
                if (!(start(from) >= 0 && start(until) >= start(from)))
                  return say("Check date order.");
                move(-1);
                custom([start(from), start(until) + day]);
              }}
            >
              Apply dates
            </button>
          </details>
        </>
      )}
    </>
  );
  const passport = <Passport {...{ f, p, store, demo }} set={update} />;
  return (
    <div className="hub4 h5" data-period={label(f.span)}>
      <nav className="bar4">
        <button aria-label="Leave history" onClick={close}>
          ← Universe
        </button>
        {tabs.map((v) => (
          <button key={v} aria-pressed={tab === v} onClick={() => go(v)}>
            {v}
          </button>
        ))}
      </nav>
      <div className="body4">
        <div className="stage4">
          {flat ? (
            <p>3D unavailable · use the historical lists</p>
          ) : match ? (
            <Chart
              mode="Collision"
              stars={emptyStars}
              match={match}
              quality={quality}
              select={(v) => say(v)}
              fail={() => fail(true)}
            />
          ) : (
            <Epoch
              data={f}
              focus={target}
              eclipse={tab === "Eclipse" && s.eclipse ? pulse : 0}
              select={select}
              quality={quality}
              paths={paths}
              fail={() => fail(true)}
            />
          )}
          <div className="head4">
            <small>
              {demo ? "SYNTHETIC DEMO" : "PRIVATE"} ·{" "}
              {collision
                ? "SELF COMPARISON"
                : snap
                  ? "ARCHIVED"
                  : rewind
                    ? "REWIND / 0" + (step + 1)
                    : "SPACE STATION"}
            </small>
            <h2>{head}</h2>
          </div>
          <div className="legend4">
            {collision
              ? "A · blue  /  B · pink"
              : rewind && s.total
                ? detail[step]
                : focus ||
                  (!s.total ? "No dated plays" : label(f.span) + " · UTC")}
          </div>
        </div>
        <aside className="tools4" ref={box}>
          {error && <p role="alert">{error}</p>}
          {note && <p role="status">{note}</p>}
          {snap && (
            <button onClick={() => move(-1)}>
              Exit snapshot · {snap.name}
            </button>
          )}
          {last < 0 && !snap && (
            <p>
              Historical playback unavailable. Add listening records with
              timestamps. Playlist entries alone cannot establish plays.
            </p>
          )}
          {tab === "Timeline" && (
            <>
              <h3>
                {snap
                  ? snap.name
                  : range
                    ? "Custom range"
                    : pos < 0
                      ? "Present"
                      : label(windows[pos])}
              </h3>
              {last >= 0 && (
                <>
                  {selector}
                  <input
                    aria-label="Scrub history"
                    type="range"
                    min={0}
                    max={last}
                    value={thumb ?? (pos < 0 ? last : pos)}
                    onChange={(e) => {
                      const i = +e.target.value;
                      play(false);
                      slide(i);
                      clearTimeout(timer.current);
                      timer.current = setTimeout(() => move(i), 110);
                    }}
                  />
                  <div className="row4">
                    <button
                      aria-label="Previous period"
                      disabled={pos === 0}
                      onClick={() =>
                        move(pos < 0 ? Math.max(0, last - 1) : pos - 1)
                      }
                    >
                      ◀
                    </button>
                    <button
                      onClick={() => {
                        if (!playing) {
                          reset();
                          if (pos < 0 || pos === last) seek(0);
                        }
                        play(!playing);
                      }}
                    >
                      {playing ? "Pause" : "Play"}
                    </button>
                    <button
                      aria-label="Next period"
                      disabled={pos === last}
                      onClick={() => move(pos + 1)}
                    >
                      ▶
                    </button>
                    <select
                      aria-label="Speed"
                      value={p.speed}
                      onChange={(e) => update({ speed: +e.target.value })}
                    >
                      {[0.5, 1, 2, 4].map((n) => (
                        <option key={n} value={n}>
                          {n}×
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="row4">
                    <button onClick={() => move(-1)}>Present</button>
                    <button
                      disabled={!s.song}
                      onClick={() => select(focus ? "" : "Home")}
                    >
                      {focus ? "Overview" : "Visit home"}
                    </button>
                  </div>
                  <p>
                    Within the current explorer filters. Gaps mean unknown
                    coverage.
                  </p>
                </>
              )}
              <Summary f={f} />
              {prev?.days.length > 0 && s.total > 0 && (
                <p>
                  {s.total - prev.items.reduce((n, t) => n + t.plays, 0)} plays
                  vs {label(prev.span)} · {summarize(prev).artist} → {s.artist}
                </p>
              )}
              {s.eclipse && (
                <button onClick={() => go("Eclipse")}>
                  Eclipse · {s.eclipse}
                </button>
              )}
            </>
          )}
          {tab === "Archive" && (
            <>
              <h3>Save this sky</h3>
              <input
                aria-label="Snapshot name"
                placeholder="Name your snapshot"
                maxLength={70}
                value={name}
                onChange={(e) => rename(e.target.value)}
              />
              <button
                disabled={!f.items.length}
                onClick={() =>
                  add({
                    name: name.trim() || "Sky " + (p.snaps.length + 1),
                    version: 5,
                    created: Date.now(),
                    frame: f,
                    demo,
                  })
                }
              >
                Save snapshot
              </button>
              <p>
                Local summaries include song names, day counts and provider
                names. Export only to trusted recipients.
              </p>
              <label>
                Import
                <input
                  aria-label="Import snapshot"
                  type="file"
                  accept=".json"
                  onChange={async (e) => {
                    const file = e.target.files[0];
                    if (!file) return;
                    try {
                      if (file.size > 8000000) throw Error();
                      add(JSON.parse(await file.text()));
                    } catch {
                      say("Invalid file or over 8 MB.");
                    }
                  }}
                />
              </label>
              {p.snaps.map((x) => (
                <div className="card4" key={x.created}>
                  <b>{x.name}</b>
                  <p>{new Date(x.created).toLocaleString()}</p>
                  <Summary f={x.frame} />
                  <div className="row4">
                    <button
                      onClick={() => {
                        move(-1);
                        restore(x);
                        go("Timeline");
                      }}
                    >
                      Restore
                    </button>
                    <button onClick={() => json("Snapshot", x)}>Export</button>
                    <button
                      onClick={() => {
                        if (confirm("Delete this snapshot?")) {
                          if (snap === x) move(-1);
                          update({ snaps: p.snaps.filter((y) => y !== x) });
                        }
                      }}
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))}
              <button
                onClick={() => {
                  if (
                    confirm(
                      "Erase this mode’s snapshots and Phase 5 preferences? Your music and playlists remain.",
                    )
                  ) {
                    try {
                      localStorage.removeItem(id);
                      locked.current = false;
                      warn("");
                      pref(blank);
                      move(-1);
                    } catch {
                      warn("Cannot clear local storage.");
                    }
                  }
                }}
              >
                Clear archive & preferences
              </button>
            </>
          )}
          {collision && (
            <>
              <h3>Historical self-comparison</h3>
              {selector}
              {[a, b].map((x, i) => (
                <label key={i}>
                  {i ? "B" : "A"}
                  <select
                    aria-label={"Period " + (i ? "B" : "A")}
                    value={x?.id || ""}
                    onChange={(e) =>
                      update({ [i ? "b" : "a"]: e.target.value })
                    }
                  >
                    {choices.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
              {match ? (
                <>
                  <h3>
                    {match.score === null
                      ? "Unavailable"
                      : Math.round(match.score * 100) + "% similarity"}
                  </h3>
                  <p>
                    Jaccard · artists 40%, songs 35%, genres 25%. Missing
                    dimensions excluded and weights rescaled. Order A before B.
                  </p>
                  {[
                    [
                      "Shared artists",
                      match.artists.shared.map((k) => match.a.artists.get(k)),
                    ],
                    [
                      "New in B",
                      match.artists.right.map((k) => match.b.artists.get(k)),
                    ],
                    [
                      "Absent in B",
                      match.artists.left.map((k) => match.a.artists.get(k)),
                    ],
                    [
                      "Shared songs",
                      match.songs.shared.map(
                        (k) => match.a.songs.get(k)?.title,
                      ),
                    ],
                  ].map(([title, names]: [string, string[]]) => (
                    <details key={title}>
                      <summary>
                        {title} · {names.length}
                      </summary>
                      {names.slice(0, 200).join(", ")}
                    </details>
                  ))}
                  {changes(b.get(), a.get())}
                </>
              ) : (
                <p>Select two distinct periods or snapshots.</p>
              )}
            </>
          )}
          {tab === "Evolution" && (
            <>
              <h3>Recorded activity</h3>
              {series.length > 0 && (
                <details>
                  <summary>
                    Monthly leaders · {series.length} observed months
                  </summary>
                  {series.map((r) => (
                    <p key={r.month}>
                      {r.month} · {r.plays} plays
                      <br />
                      {r.genre || "Unknown genre"} · {r.artist}
                      <br />
                      {r.song}
                    </p>
                  ))}
                </details>
              )}
              <Summary f={f} />
              <div className="bars5">
                {f.days.slice(-90).map(([d, n]) => (
                  <button
                    key={d}
                    title={d + " · " + n}
                    aria-label={d + " · " + n}
                    style={{ height: Math.max(6, (n / s.peak[1]) * 100) + "%" }}
                    onClick={() => {
                      move(-1);
                      custom([start(d), start(d) + day]);
                      go("Timeline");
                    }}
                  />
                ))}
              </div>
              <p>
                Last 90 observed days · gaps omitted.{" "}
                {s.peak && "Peak " + s.peak.join(" · ")}
                <br />
                {s.spike}
              </p>
              {s.total > 0 && (
                <>
                  <p>
                    {s.streak} consecutive UTC days observed at most ·{" "}
                    {s.repeats} repeat plays within selection
                  </p>
                  <p>
                    {f.newArtists.length} artists first observed ·{" "}
                    {s.artists.filter((a) => a[1] > 0).length -
                      f.newArtists.length}{" "}
                    returning · {f.discoveries.length} songs first observed (
                    {(f.discoveries.length / f.days.length).toFixed(2)} per
                    observed day)
                  </p>
                  {!!f.measured && (
                    <p>
                      {Math.round(f.ms / 1000)} seconds measured across{" "}
                      {f.measured} plays
                    </p>
                  )}
                  <h4>
                    Genre diversity ·{" "}
                    {s.entropy == null ? "Unavailable" : s.entropy + "/100"}
                  </h4>
                  <p>
                    100 × −Σ p ln(p) / ln(number of known genres). Single genre
                    scores 0. Based on {s.known} tagged plays, excluding{" "}
                    {s.total - s.known} unknown. Measures genre balance only.
                    Tags and coverage vary. Higher does not mean better.
                  </p>
                  <details>
                    <summary>Playful music title</summary>
                    {s.personality}
                  </details>
                  <details>
                    <summary>Platforms · overlaps possible</summary>
                    {f.sources.map(([k, n]) => (
                      <p key={k}>
                        {k} · {n}
                      </p>
                    ))}
                  </details>
                  {prev?.days.length > 0 && (
                    <>
                      {changes(f, prev)}
                      <p>Rank vs {label(prev.span)}</p>
                    </>
                  )}
                  {["Artists", "Songs", "Genres"].map((k, i) => {
                    const rows = (q: typeof s, r: Frame): [string, number][] =>
                      i === 0
                        ? q.artists
                        : i === 1
                          ? r.items
                              .filter((t) => t.plays)
                              .map((t) => [t.title + " · " + t.artist, t.plays])
                          : q.genres;
                    const old = prev?.days.length
                      ? rows(summarize(prev), prev)
                      : [];
                    return (
                      <details key={k}>
                        <summary>{k}</summary>
                        {rows(s, f)
                          .slice(0, 20)
                          .map(([v, n], j) => {
                            const prior = old.findIndex((x) => x[0] === v);
                            return (
                              <p key={j}>
                                {j + 1}. {v} · {n} plays{" "}
                                {prior >= 0
                                  ? " · previously #" + (prior + 1)
                                  : ""}
                              </p>
                            );
                          })}
                      </details>
                    );
                  })}
                </>
              )}
            </>
          )}
          {tab === "Passport" && passport}
          {tab === "Eclipse" && (
            <>
              <h3>Dominance signal</h3>
              {!snap && selector}
              <p>
                One artist or song must account for at least 60% of 20 or more
                plays across at least three observed UTC days. Compared with all
                plays in this selection.
              </p>
              {s.eclipse ? (
                <>
                  <p>{s.eclipse}</p>
                  <button
                    onClick={() => {
                      select("Home");
                      replay((n) => n + 1);
                    }}
                  >
                    Replay eclipse
                  </button>
                </>
              ) : (
                <p>No qualifying eclipse in this window.</p>
              )}
            </>
          )}
          {rewind && (
            <>
              <h3>EchoSphere Rewind</h3>
              {!snap && selector}
              {s.total ? (
                <>
                  <p>
                    {step + 1} / 9 · {heading[step]}
                  </p>
                  <p>{detail[step]}</p>
                  <div className="row4">
                    <button disabled={!step} onClick={() => scene(step - 1)}>
                      Back
                    </button>
                    <button onClick={() => play(!playing)}>
                      {playing ? "Pause" : "Play"}
                    </button>
                    <button
                      disabled={step === 8}
                      onClick={() => scene(step + 1)}
                    >
                      Skip
                    </button>
                    <button
                      onClick={() => {
                        scene(0);
                        play(true);
                      }}
                    >
                      Replay
                    </button>
                  </div>
                  <select
                    aria-label="Scene length"
                    value={p.pace}
                    onChange={(e) => update({ pace: +e.target.value })}
                  >
                    {[3, 6, 10].map((n) => (
                      <option key={n} value={n}>
                        {n} seconds
                      </option>
                    ))}
                  </select>
                  {step === 8
                    ? passport
                    : heading.map((v, i) => (
                        <button
                          className="chapter5"
                          aria-pressed={step === i}
                          key={i}
                          onClick={() => scene(i)}
                        >
                          {i + 1} · {v}
                        </button>
                      ))}
                </>
              ) : (
                <p>No timestamped observations for this selection.</p>
              )}
            </>
          )}
        </aside>
      </div>
    </div>
  );
}
