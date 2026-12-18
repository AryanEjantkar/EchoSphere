import HomePanel, { usePreference } from "./HomePanel";
import { rankHome, artistKey } from "./home";
import { useVault } from "./vault";
import { Telescope } from "lucide-react";
import "./hub.css";
import Console from "./Console";
import { atlas, identity } from "./atlas";
import { initial, type Settings } from "./mission";
import {
  Component,
  useMemo,
  useState,
  useEffect,
  useRef,
  type ReactNode,
} from "react";
import dynamic from "next/dynamic";
import {
  ArrowLeft,
  Earth,
  Orbit,
  Search,
  Sparkles,
  Plus,
  Check,
  Download,
  X,
  Music2,
} from "lucide-react";
import { group, norm, type Song } from "./music";
import { cluster, type Quality, type View } from "./cosmos";
import { Icon } from "./Icon";
import Flat from "./FlatUniverse";
import Sky from "./Sky";
import "./universe.css";
const HistoryView = dynamic(() => import("./HistoryView"), { ssr: false });
const Hub = dynamic(() => import("./Hub"), { ssr: false });
const Space = dynamic(() => import("./Space"), { ssr: false });
const overview: View = { level: "overview", index: 0 };
class Guard extends Component<{ children: ReactNode; fail: () => void }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.fail();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}
export default function Universe({
  rows,
  demoMode,
}: {
  rows: Song[];
  demoMode: boolean;
}) {
  const [flat, setFlat] = useState(() => {
    try {
      const c = document.createElement("canvas").getContext("webgl2");
      c?.getExtension("WEBGL_lose_context")?.loseContext();
      return !c;
    } catch {
      return true;
    }
  });
  const [source, filter] = useState(""),
    [month, date] = useState(""),
    [hub, setHub] = useState(""),
    [query, search] = useState("");
  const [history, travel] = useState<View[]>([overview]),
    [quality, setQ] = useState<Quality>(innerWidth < 750 ? "Low" : "Medium"),
    [burst, explode] = useState(0),
    [open, show] = useState(false);
  const store = useVault(demoMode);
  const playlist = store.current.items,
    add = store.replace;
  const [settings, configure] = useState<Settings>(initial);
  const held = useRef(new Set<string>());
  function change(patch: Partial<Settings>) {
    configure((old) => ({ ...old, ...patch }));
  }
  const input = useRef<HTMLInputElement>(null);
  const view = history[history.length - 1];
  const sources = useMemo(
    () => [...new Set(rows.map((r) => r.source))],
    [rows],
  );
  const months = useMemo(
    () =>
      [
        ...new Set(
          rows
            .filter((r) => r.time)
            .map((r) => new Date(r.time).toISOString().slice(0, 7)),
        ),
      ].sort(),
    [rows],
  );
  const filtered = useMemo(
    () =>
      rows.filter(
        (r) =>
          (!source || source === r.source) &&
          (!month ||
            (r.time && new Date(r.time).toISOString().slice(0, 7) <= month)),
      ),
    [source, month, rows],
  );
  const tracks = useMemo(() => group(filtered), [filtered]);
  const [fav, setFav] = usePreference<{
    song?: string;
    artist?: string;
    period?: number;
  }>(demoMode ? "demo.home" : "personal.home");
  const period = fav?.period ?? 3;
  const rank = useMemo(
    () => rankHome(demoMode ? [] : tracks, period),
    [tracks, period, demoMode],
  );
  const earth = tracks.findIndex((t) => t.uid === (fav?.song || rank.earth));
  const sun = tracks.findIndex(
    (t) => artistKey(t) === (fav?.artist || rank.sun),
  );
  const orbit = tracks.flatMap((t, i) =>
    sun >= 0 && artistKey(t) === artistKey(tracks[sun]) ? [i] : [],
  );
  const homeScene = {
    earth,
    sun,
    orbit,
    pick: (key: string, id?: number) => {
      const i = key === "sun" ? sun : key === "earth" ? earth : (id ?? -1);
      if (i < 0) {
        find();
        return;
      }
      go({ level: key === "sun" ? "system" : "planet", index: i });
    },
  };
  const galaxies = useMemo(() => cluster(tracks), [tracks]);
  const track = tracks[view.index],
    g = galaxies.find((g) => g.ids.includes(view.index));
  const ids = g?.artists.get(norm(track?.artist || "")) || [];
  const data = useMemo(() => atlas(tracks, playlist), [tracks, playlist]);
  const [covers, setCovers] = useState(new Map<string, File>());
  const [surface, setSurface] = useState<"Hybrid" | "Artwork" | "Realistic">(
    "Hybrid",
  );
  const [intensity, setIntensity] = useState({ Hybrid: 85, Artwork: 100 });
  const mission = {
    blend: surface === "Realistic" ? 0 : intensity[surface] / 100,
    covers,
    surface,
    ...settings,
    data,
    change,
    hold: held.current,
    jump: go,
    open: (panel: string) => {
      show(false);
      change({ panel });
    },
  };
  useEffect(() => {
    if (settings.panel === "Station") store.earn(7);
  }, [settings.panel]);
  useEffect(() => {
    if (settings.portal) store.earn(3);
  }, [settings.portal]);
  useEffect(() => {
    if (settings.free) store.earn(8);
  }, [settings.free]);
  const visited = useRef(view);
  useEffect(() => {
    if (visited.current === view) return;
    const last = visited.current;
    visited.current = view;
    if (view.level === "home") store.earn(0);
    if (
      view.level === "system" &&
      tracks[view.index] &&
      (last.level !== "system" || last.index !== view.index)
    )
      store.earn(1, norm(tracks[view.index].artist));
    if (view.level === "galaxy" && g && g.name !== "Untagged")
      store.earn(
        2,
        norm(g.name),
        galaxies.filter((a) => a.name !== "Untagged").map((a) => norm(a.name)),
      );
  }, [view]);
  const [future, ahead] = useState<View[]>([]);
  function go(v: View) {
    ahead([]);
    change({
      free: false,
      panel: "",
      event: undefined,
      portal: undefined,
      album: undefined,
    });
    travel((h) => [...h.slice(-40), v]);
    show(false);
    search("");
  }
  function up() {
    go(
      view.level === "planet"
        ? { level: "system", index: ids[0] ?? view.index }
        : view.level === "system"
          ? { level: "galaxy", index: g?.ids[0] ?? view.index }
          : { ...overview },
    );
  }
  function back() {
    if (settings.panel || settings.free) {
      change({ panel: "", free: false });
      return;
    }
    change({ event: undefined, portal: undefined });
    if (open) {
      show(false);
      return;
    }
    if (history.length > 1) ahead((f) => [view, ...f]);
    travel((h) => (h.length > 1 ? h.slice(0, -1) : [overview]));
  }
  function reset() {
    ahead([]);
    configure(initial);
    travel([{ ...overview }]);
    search("");
  }
  function find() {
    change({ panel: "", free: false });
    show(true);
    requestAnimationFrame(() => input.current?.focus());
  }
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (hub) {
        if (e.key === "Escape") setHub("");
        return;
      }
      if (e.key === "Escape") {
        if (settings.panel || settings.free || open) back();
        else up();
        return;
      }
      if (
        (e.target as HTMLElement).matches("input,select,textarea") ||
        e.metaKey ||
        e.ctrlKey
      )
        return;
      if (e.key === "/") {
        e.preventDefault();
        find();
      }
      if (e.key === "h") go({ level: "home", index: 0 });
      if (e.key === "o") go({ ...overview });
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [open, settings, hub, view]);
  if (hub.startsWith("time:"))
    return (
      <HistoryView
        tracks={tracks}
        store={store}
        demo={demoMode}
        quality={quality}
        initial={hub.slice(5)}
        close={() => setHub("")}
      />
    );
  if (hub)
    return (
      <Hub
        filtered={filtered}
        store={store}
        initial={hub}
        rows={rows}
        tracks={tracks}
        isDemo={demoMode}
        quality={quality}
        close={() => setHub("")}
        navigate={(index) => {
          setHub("");
          go({ level: "planet", index });
        }}
        visualize={() => {
          setHub("");
          go({ ...overview });
          change({ list: "My playlist" });
        }}
      />
    );
  if (flat)
    return (
      <>
        <Sky />
        <div className="flatnote">Canvas 2D · WebGL unavailable</div>
        <button className="pill" onClick={() => setHub("Playlists")}>
          Playlists and sharing
        </button>
        <button className="pill" onClick={() => setFlat(false)}>
          Retry 3D
        </button>
        <button className="pill" onClick={() => setHub("time:Timeline")}>
          Music Time Machine
        </button>
        <Flat rows={rows} demoMode={demoMode} playlist={playlist} add={add} />
      </>
    );
  const { level } = view,
    star = level === "system",
    planet = level === "planet";
  const related = star ? ids.map((i) => tracks[i]) : track ? [track] : [];
  const listed = identity;
  const included = track && playlist.some((t) => listed(t) === listed(track));
  const results = tracks
    .map((t, i) => ({ t, i }))
    .filter(({ t }) =>
      norm(t.artist + " " + t.title + " " + (t.genre || "")).includes(
        norm(query),
      ),
    );
  return (
    <div className="voyage">
      <Guard fail={() => setFlat(true)}>
        <Space
          homeScene={homeScene}
          {...{ tracks, galaxies, quality, view, go, burst, mission }}
          fallback={() => setFlat(true)}
        />
      </Guard>
      <Console
        key={source + month}
        historyView={(v) => setHub("time:" + v)}
        mission={mission}
        tracks={tracks}
        view={view}
        galaxies={galaxies}
        demo={demoMode}
      />
      <button
        aria-label="Social exploration"
        className="socialLaunch"
        onClick={() => {
          show(false);
          change({ panel: "", free: false });
          setHub("Discovery");
        }}
      >
        <Telescope />
        Discover & compare
      </button>
      {store.error && (
        <p role="status" className="storeWarning">
          {store.error}
        </p>
      )}
      <nav>
        <button title="Zoom Out" aria-label="Zoom Out" onClick={up}>
          −
        </button>
        <button aria-label="Back" title="Back" onClick={back}>
          <ArrowLeft />
        </button>
        <button
          disabled={!future.length}
          aria-label="Forward"
          onClick={() => {
            travel((h) => [...h, future[0]]);
            ahead(future.slice(1));
          }}
        >
          →
        </button>
        <button
          aria-label="Reset Camera"
          onClick={() => {
            change({ free: false });
            travel((h) => [...h.slice(0, -1), { ...view }]);
          }}
        >
          ↺
        </button>
        <button
          aria-label="Home"
          title="Home (H)"
          onClick={() => go({ level: "home", index: 0 })}
        >
          <Earth />
          <span>Home</span>
        </button>
        <button
          aria-label="Universe Overview"
          title="Universe Overview (O)"
          onClick={() => go({ ...overview })}
        >
          <Orbit />
          <span>Overview</span>
        </button>
        <button aria-label="Search" title="Search (/)" onClick={find}>
          <Search />
          <span>Search</span>
        </button>
        <button
          aria-label="Replay Big Bang"
          title="Replay Big Bang"
          onClick={() => {
            go({ ...overview });
            explode((b) => b + 1);
          }}
        >
          <Sparkles />
        </button>
        <select
          aria-label="Graphics"
          value={quality}
          onChange={(e) => setQ(e.target.value as Quality)}
        >
          {["Low", "Medium", "High"].map((q) => (
            <option key={q}>{q}</option>
          ))}
        </select>
      </nav>
      <div className="scope">
        <select
          aria-label="Platform"
          value={source}
          onChange={(e) => {
            filter(e.target.value);
            reset();
          }}
        >
          <option value="">
            {demoMode ? "Demo universe" : "All platforms"}
          </option>
          {sources.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
        {!!months.length && (
          <select
            aria-label="Listening timeline"
            value={month}
            onChange={(e) => {
              date(e.target.value);
              reset();
            }}
          >
            <option value="">All time</option>
            {months.map((m) => (
              <option key={m} value={m}>
                Through {m}
              </option>
            ))}
          </select>
        )}
      </div>
      {level === "home" ? (
        <HomePanel
          {...{ tracks, earth, sun, rank, period, go }}
          manualEarth={!!fav?.song}
          manualSun={!!fav?.artist}
          setPeriod={(n) => setFav({ ...fav, period: n })}
          clear={() => setFav({ period })}
        />
      ) : (
        <div className="caption">
          <small>
            {
              {
                overview: "UNIVERSE OVERVIEW",
                galaxy: "GENRE GALAXY",
                home: "HOME PLANET",
                system: "ARTIST STAR",
                planet: "SONG PLANET",
              }[level]
            }
          </small>
          <h2>
            {level === "overview"
              ? demoMode
                ? "Demo universe"
                : "Your universe"
              : level === "galaxy"
                ? g?.name
                : star
                  ? track?.artist
                  : track?.title}
          </h2>
          {(planet || star) && track ? (
            <>
              <div className="icons">
                {planet ? (
                  <button
                    className="pickSun"
                    onClick={() => setFav({ ...fav, song: track.uid })}
                  >
                    {fav?.song === track.uid ? "Home planet" : "Set as home"}
                  </button>
                ) : (
                  <button
                    className="pickSun"
                    onClick={() => setFav({ ...fav, artist: artistKey(track) })}
                  >
                    {fav?.artist === artistKey(track)
                      ? "Favourite artist"
                      : "Set as Sun"}
                  </button>
                )}
                {planet && (
                  <button
                    onClick={() => go({ level: "system", index: ids[0] })}
                  >
                    {track.artist}
                  </button>
                )}
                {[...new Set(related.flatMap((t) => [...t.sources]))].map(
                  (s) => (
                    <span key={s} title={s}>
                      {s === "Demo" ? (
                        <Music2 />
                      ) : s === "Hungama Music" ? (
                        s
                      ) : (
                        <Icon name={s} />
                      )}
                    </span>
                  ),
                )}
                {related.reduce((a, t) => a + t.times.size, 0)} recorded plays
              </div>
              {planet && (
                <>
                  <p>{[...track.albums.values()].join(", ")}</p>
                  <details>
                    <summary>Planet surface · {surface}</summary>
                    <select
                      aria-label="Planet surface"
                      value={surface}
                      onChange={(e) =>
                        setSurface(e.target.value as typeof surface)
                      }
                    >
                      {["Hybrid", "Artwork", "Realistic"].map((x) => (
                        <option key={x} value={x}>
                          {x} Planets
                        </option>
                      ))}
                    </select>
                    {surface !== "Realistic" && (
                      <label style={{ display: "block" }}>
                        Artwork blend · {intensity[surface]}%
                        <input
                          type="range"
                          min="0"
                          max="100"
                          step="1"
                          aria-label="Artwork blend"
                          value={intensity[surface]}
                          onChange={(e) =>
                            setIntensity({
                              ...intensity,
                              [surface]: Number(e.target.value),
                            })
                          }
                        />
                      </label>
                    )}
                    <label>
                      Session cover · only artwork you may modify (up to 4 MB)
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        aria-label="Session cover"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (
                            f &&
                            f.size <= 4194304 &&
                            /^image\/(jpeg|png|webp)$/.test(f.type)
                          )
                            setCovers(new Map(covers).set(track.uid, f));
                        }}
                      />
                    </label>
                  </details>
                  <button
                    className="primary"
                    onClick={() =>
                      add(
                        included
                          ? playlist.filter((t) => listed(t) !== listed(track))
                          : [...playlist, track],
                      )
                    }
                  >
                    {included ? <Check /> : <Plus />}
                    {included ? "Remove from playlist" : "Add to playlist"}
                  </button>
                </>
              )}
            </>
          ) : (
            <p>
              {level === "galaxy"
                ? g?.artists.size + " artists · " + g?.ids.length + " songs"
                : galaxies.length + " galaxies · " + tracks.length + " songs"}
            </p>
          )}
          <div className="routes">
            {level === "overview" &&
              galaxies.map((g) => (
                <button
                  key={g.name}
                  onClick={() => go({ level: "galaxy", index: g.ids[0] })}
                >
                  {g.name}
                </button>
              ))}
            {level === "galaxy" &&
              g &&
              [...g.artists.values()].map(([i]) => (
                <button
                  key={i}
                  onClick={() => go({ level: "system", index: i })}
                >
                  {tracks[i].artist}
                </button>
              ))}
            {star &&
              ids.map((i) => (
                <button
                  key={i}
                  onClick={() => go({ level: "planet", index: i })}
                >
                  {tracks[i].title}
                </button>
              ))}
          </div>
        </div>
      )}
      <div className="hint">
        Drag to orbit · Scroll or pinch to zoom · / to search
      </div>
      {!!playlist.length && (
        <a
          className="export"
          download="EchoSphere.csv"
          href={
            "data:text/csv;charset=utf-8," +
            encodeURIComponent(
              "artist,title,album,isrc\n" +
                playlist
                  .map((t) =>
                    [t.artist, t.title, t.album, t.isrc]
                      .map(
                        (x) =>
                          '"' +
                          x.replace(/^[=+@-]/, "'$&").replaceAll('"', '""') +
                          '"',
                      )
                      .join(","),
                  )
                  .join("\n"),
            )
          }
        >
          <Download size={16} /> Export playlist ({playlist.length})
        </a>
      )}
      {open && (
        <aside className="finder panel">
          <button aria-label="Close search" onClick={() => show(false)}>
            <X />
          </button>
          <input
            ref={input}
            placeholder="Find artist or song"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
          <small>{results.length} songs</small>
          <div className="songs">
            {results.slice(0, 200).map(({ t, i }) => (
              <button key={i} onClick={() => go({ level: "planet", index: i })}>
                {t.title} · {t.artist}
              </button>
            ))}
          </div>
        </aside>
      )}
    </div>
  );
}
