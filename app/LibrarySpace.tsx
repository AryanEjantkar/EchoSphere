"use client";
import {
  Component,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Search, Library, Rocket, ChevronLeft, X, House } from "lucide-react";
import { candidate, buildScene, type Collection } from "./libraryScene";
import { atlas } from "./atlas";
import { initial } from "./mission";
import { type View, type Quality } from "./cosmos";
import HomePanel, { usePreference } from "./HomePanel";
import Credits from "./Credits";
import Original from "./youtube/Original";
import type { Annotation } from "./libraryScene";
import { ChevronRight, ZoomOut, RotateCcw, Satellite } from "lucide-react";
import Space from "./Space";
import Flat from "./FlatUniverse";
import "./universe.css";
import "./library.css";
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
const overview: View = { level: "overview", index: 0 };
export type Target = { collection: string; id?: string; system?: string };
type Focus = Target & { level: View["level"] };
export default function LibrarySpace({
  provider,
  profile,
  collections,
  choose,
  target,
  children,
  status,
  activity = false,
  warning,
  connected,
  coverage,
}: {
  profile?: string;
  provider: string;
  collections: Collection[];
  choose: (id: string) => void;
  target?: Target;
  children: ReactNode;
  status: string;
  activity?: boolean;
  warning?: string;
  connected?: boolean;
  coverage?: ReactNode;
}) {
  const [notes, annotate] = useState<Record<string, Annotation>>({});
  const { tracks, entries, galaxies, links, moons } = useMemo(
    () => buildScene(provider, collections, notes),
    [provider, collections, notes],
  );
  const [focus, move] = useState<Focus>();
  const [past, remember] = useState<(Focus | undefined)[]>([]),
    [future, forward] = useState<(Focus | undefined)[]>([]);
  const [revision, reset] = useState(0),
    [portals, toggle] = useState(true),
    [portal, warp] = useState<number>();
  function setFocus(next?: Focus) {
    remember((p) => [...p, focus]);
    forward([]);
    move(next);
    warp(undefined);
  }
  function restore(ahead: boolean) {
    const stack = ahead ? future : past;
    if (!stack.length) return;
    const dest = stack[stack.length - 1];
    if (dest && dest.level !== "home") choose(dest.collection);
    if (ahead) {
      forward(stack.slice(0, -1));
      remember([...past, focus]);
    } else {
      remember(stack.slice(0, -1));
      forward([...future, focus]);
    }
    move(dest);
    show("");
    fly(false);
    warp(undefined);
  }
  const [panel, show] = useState(""),
    [q, search] = useState(""),
    [free, fly] = useState(false),
    [limit, extend] = useState(100),
    [quality, preset] = useState<Quality>(innerWidth < 750 ? "Low" : "Medium"),
    [flat, fail] = useState(false);
  const [choices, persist] = usePreference<{ song?: Target; artist?: Target }>(
    profile ? "home." + profile : undefined,
    true,
  );
  const home = choices?.song;
  const save = (song: Target) => persist({ ...choices, song });
  const held = useRef(new Set<string>());
  const data = useMemo(
    () => ({
      ...atlas([], []),
      moons,
      links: portals
        ? links
        : new Map<number, { to: number; song: number }[]>(),
    }),
    [links, portals, moons],
  );
  const g =
    focus?.level === "home"
      ? undefined
      : galaxies.find(
          (x) =>
            x.collection === focus?.collection &&
            (!focus.id ||
              x.ids.some((i) => entries[i]?.aliases?.includes(focus.id!))),
        );
  const index =
    g?.ids.find(
      (i) =>
        entries[i]?.aliases?.includes(focus?.id || "") &&
        entries[i]?.system === focus?.system,
    ) ??
    g?.ids.find((i) => entries[i]?.aliases?.includes(focus?.id || "")) ??
    g?.ids[0] ??
    0;
  const item = entries[index],
    system = g?.artists.get(item?.system) || [];
  const level =
    focus?.level === "home"
      ? "home"
      : g
        ? focus?.level || "overview"
        : "overview";
  const view = useMemo<View>(
    () =>
      level === "home"
        ? { level, index: 0 }
        : !g
          ? { ...overview }
          : {
              level,
              index: level === "galaxy" ? g.ids[0] : index,
            },
    [g, index, level, system[0], revision],
  );
  function go(v: View): void {
    fly(false);
    show("");
    if (v.level === "overview") {
      setFocus(undefined);
      return;
    }
    if (v.level === "home") {
      setFocus({ collection: "", level: "home" });
      return;
    }
    const galaxy = galaxies.find((x) => x.ids.includes(v.index));
    if (!galaxy) return;
    choose(galaxy.collection);
    setFocus({
      collection: galaxy.collection,
      id: entries[v.index]?.id,
      system: entries[v.index]?.system,
      level: v.level,
    });
  }
  useEffect(() => {
    if (target) {
      setFocus({ ...target, level: target.id ? "planet" : "galaxy" });
      show("");
      fly(false);
    }
  }, [target]);
  const up = () =>
    go({
      level:
        level === "planet"
          ? "system"
          : level === "system"
            ? "galaxy"
            : "overview",
      index,
    });
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (panel) show("");
        else if (free) fly(false);
        else up();
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });
  const [surface, setSurface] = useState<"Hybrid" | "Artwork" | "Realistic">(
    "Hybrid",
  );
  const [filter, query] = useState("");
  const [destination, inspect] = useState<number>();
  const [composition, setComposition] = useState(0);
  const atmospheric =
    provider === "YouTube" &&
    !!item?.artwork &&
    level === "planet" &&
    surface !== "Realistic" &&
    !flat;
  const mission = {
    atmosphere: atmospheric ? composition || 1 : undefined,
    automatic: composition === 0,
    surface,
    inspect: (to: number) => {
      inspect(to);
      query("");
      show("Portal");
    },
    ...initial,
    free,
    data,
    hold: held.current,
    scopedLinks: true,
    portal,
    jump: go,
    open: (name: string) => show(name === "Credits" ? "Credits" : "Station"),
    change: (patch: Partial<typeof initial>) => {
      if (patch.portal) warp(patch.portal);
      if (patch.album) show("Credits");
    },
  };
  const empty = !galaxies.length;
  const pending = !!g && index < 0;
  const drawer = panel || (empty && level !== "home" ? "Library" : "");
  const anchored =
    provider === "YouTube" &&
    item?.artwork &&
    level === "planet" &&
    surface !== "Realistic" &&
    !flat &&
    !free &&
    !drawer;
  function locate(t?: Target, artist = false) {
    if (!t) return -1;
    const available = galaxies.filter((x) => x.collection === t.collection);
    return (
      available
        .flatMap((x) => x.ids)
        .find(
          (i) =>
            entries[i] &&
            entries[i].aliases?.includes(t.id || "") &&
            (!artist || entries[i].system === t.system),
        ) ??
      entries.findIndex((e) => (artist ? e.system === t.system : e.id === t.id))
    );
  }
  const earth = locate(home),
    sun = locate(choices?.artist, true);
  const orbit = [
    ...new Map(
      entries.flatMap((e, i) =>
        sun >= 0 && e.system === entries[sun].system
          ? [[tracks[i].uid, i] as const]
          : [],
      ),
    ).values(),
  ];
  const homeScene = {
    earth,
    sun,
    orbit,
    pick: (key: string, id?: number) => {
      const i = key === "sun" ? sun : key === "earth" ? earth : (id ?? -1);
      if (i < 0) {
        show("Search");
        return;
      }
      go({ level: key === "sun" ? "system" : "planet", index: i });
    },
  };

  const caption =
    empty || pending
      ? status
      : level === "home"
        ? "Choose a planet and select Set as home"
        : level === "overview"
          ? "Select a galaxy"
          : level === "galaxy"
            ? g?.name
            : level === "system"
              ? item?.artist
              : item?.title;

  const outgoing = (links.get(system[0]) || []).filter(
    (x) => level !== "planet" || entries[x.song].id === item?.id,
  );
  const travel = (to: number) => {
    go({ level: "system", index: to });
    warp(Date.now());
  };
  const stats = useMemo(() => {
    const distinct = new Map(entries.map((e) => [e.system, e]));
    const credited = [...distinct.values()].filter((e) =>
      e.annotation?.artists.some((a) => a.role !== "Remixer"),
    );
    const unknown = [...distinct.values()].filter(
      (e) =>
        !e.topic && !e.annotation?.artists.some((a) => a.role !== "Remixer"),
    );
    const verified = new Set(
      entries
        .filter(
          (e) =>
            e.annotation?.mbid &&
            (e.annotation?.artists.filter((a) => a.role !== "Remixer").length ||
              0) > 1,
        )
        .map((e) => e.annotation!.mbid),
    );
    return {
      systems: distinct.size,
      credited: credited.length,
      unknown: unknown.length,
      verified: verified.size,
      unique: new Set(tracks.map((t) => t.uid)).size,
    };
  }, [entries, tracks]);
  const [displayed, measure] = useState(0);
  useEffect(() => {
    if (panel !== "Station") return;
    const read = () =>
      measure(
        document.querySelectorAll(".librarySpace .labels button:not([hidden])")
          .length,
      );
    read();
    const t = setInterval(read, 1000);
    return () => clearInterval(t);
  }, [panel]);

  const review = useMemo(
    () =>
      provider === "YouTube"
        ? [
            ...new Map(
              entries.flatMap((e, i) =>
                !e.annotation?.artists.length && candidate(e.title)
                  ? [[e.id, i] as const]
                  : [],
              ),
            ).values(),
          ]
        : [],
    [entries, provider],
  );
  const routes = useMemo(() => {
    const pairs = new Map<
      string,
      { from: number; to: number; songs: Map<string, number> }
    >();
    for (const [from, rows] of links)
      for (const { to, song } of rows) {
        if (from > to) continue;
        const key = JSON.stringify(
          [entries[from].system, entries[to].system].sort(),
        );
        const route = pairs.get(key) ?? {
          from,
          to,
          songs: new Map<string, number>(),
        };
        route.songs.set(tracks[song].uid, song);
        pairs.set(key, route);
      }
    return [...pairs.values()];
  }, [links, entries, tracks]);
  function art(i: number) {
    const e = entries[i];
    return e?.artwork ? (
      <a className="coverLink" href={e.href} target="_blank" rel="noreferrer">
        <img
          loading="lazy"
          src={e.artwork}
          alt=""
          onError={(e) => (e.currentTarget.hidden = true)}
        />
        {provider} · {e.original}
      </a>
    ) : null;
  }
  const destinations = [...new Set(outgoing.map((l) => l.to))];
  const graphControls = (
    <>
      <button aria-pressed={portals} onClick={() => toggle(!portals)}>
        Wormholes {portals ? "on" : "off"}
      </button>
      {portals &&
        destinations.map((to) => {
          if (panel === "Portal" && destination !== to) return null;
          const songs = (links.get(system[0]) ?? []).filter((l) => l.to === to);
          const all = routes.find(
            (r) =>
              [entries[r.from].system, entries[r.to].system].includes(
                item?.system,
              ) &&
              [entries[r.from].system, entries[r.to].system].includes(
                entries[to].system,
              ),
          );
          const shared = all
            ? [...all.songs.values()]
            : songs.map((l) => l.song);
          return (
            <section key={to}>
              <h4>{entries[to].artist}</h4>
              {shared.map((song) => (
                <div key={song}>{art(song) ?? entries[song].title}</div>
              ))}
              <button onClick={() => travel(to)}>
                Travel to {entries[to].artist}
              </button>
            </section>
          );
        })}
    </>
  );
  const systemIndex = useMemo(
    () =>
      [...(g?.artists.values() || [])]
        .map((ids) => ({ i: ids[0], size: ids.length }))
        .sort((a, b) => entries[a.i].artist.localeCompare(entries[b.i].artist)),
    [g, entries],
  );
  const matches =
    (level === "system"
      ? system
      : level === "galaxy"
        ? g?.ids
        : entries.map((_, i) => i)) || [];
  return (
    <div
      className="voyage librarySpace"
      data-light={atmospheric ? composition || 1 : undefined}
      data-level={level}
      data-systems={g?.artists.size ?? 0}
    >
      {(!empty || level === "home") && !flat && (
        <Guard fail={() => fail(true)}>
          <Space
            homeScene={homeScene}
            {...{ tracks, galaxies, view, go, quality, mission }}
            burst={0}
            fallback={() => fail(true)}
          />
        </Guard>
      )}
      {anchored && (
        <a
          aria-label={"Open on YouTube · " + item.original}
          className="planetArtwork"
          key={item.id}
          href={item.href}
          target="_blank"
          rel="noreferrer"
          hidden
        >
          <Original entry={item} focus />
        </a>
      )}
      {provider === "YouTube" &&
        level === "system" &&
        surface !== "Realistic" &&
        !drawer &&
        !free &&
        !flat &&
        system
          .slice(
            Math.floor(system.indexOf(index) / 18) * 18,
            Math.floor(system.indexOf(index) / 18) * 18 + 18,
          )
          .map((i) =>
            entries[i].artwork ? (
              <button
                key={i}
                hidden
                data-orbit={i}
                aria-label={"Focus " + entries[i].title}
                className="orbitArt"
                onClick={() => go({ level: "planet", index: i })}
              >
                <Original entry={entries[i]} focus={false} />
              </button>
            ) : null,
          )}
      {flat && tracks.length > 0 && (
        <div className="flatLib">
          <Flat
            rows={tracks}
            demoMode={false}
            playlist={[]}
            add={() => {}}
            isolated
          />
        </div>
      )}
      <div className="libTop">
        <a href="/" aria-label="Return to EchoSphere">
          ← EchoSphere
        </a>

        <button
          title="Zoom Out (Esc)"
          aria-label="Zoom Out"
          disabled={level === "overview"}
          onClick={up}
        >
          <ZoomOut />
          <span>Zoom Out</span>
        </button>
        <button
          aria-label="Back"
          title="Back"
          disabled={!past.length}
          onClick={() => restore(false)}
        >
          <ChevronLeft />
        </button>
        <button
          aria-label="Forward"
          title="Forward"
          disabled={!future.length}
          onClick={() => restore(true)}
        >
          <ChevronRight />
        </button>
        <button
          title="Reset Camera"
          aria-label="Reset Camera"
          onClick={() => {
            fly(false);
            reset((x) => x + 1);
          }}
        >
          <RotateCcw />
        </button>
        <button
          title="Command Centre"
          aria-label="Command Centre"
          onClick={() => show("Station")}
        >
          <Satellite />
        </button>
        <button
          aria-label="Home"
          onClick={() => go({ level: "home", index: 0 })}
        >
          <House />
        </button>
        <button aria-label="Search" onClick={() => show("Search")}>
          <Search />
        </button>
        <button
          aria-label="Free flight"
          aria-pressed={free}
          onClick={() => fly(!free)}
        >
          <Rocket />
        </button>
        <button
          aria-label="Library"
          onClick={() => show(drawer ? "" : "Library")}
        >
          <Library /> Library
        </button>
      </div>
      <div className="libTrail">
        <button onClick={() => go(overview)}>Universe</button>
        {g && (
          <button onClick={() => go({ level: "galaxy", index })}>
            › {g.name}
          </button>
        )}
        {item && (level === "system" || level === "planet") && (
          <button onClick={() => go({ level: "system", index })}>
            › {item.artist}
          </button>
        )}
        {level === "planet" && <span>› Planet</span>}
      </div>
      {level === "home" && !free ? (
        <HomePanel
          {...{ tracks, earth, sun, go }}
          manualEarth={!!home}
          manualSun={!!choices?.artist}
          clear={() => persist(undefined)}
        />
      ) : (
        <div className="libInfo">
          <small>
            {provider} · {activity ? "Watch activity" : "Library Universe"}{" "}
            {flat ? "· Canvas" : ""}
          </small>
          <h2>{free ? "Free flight" : caption}</h2>
          {warning && !drawer && <p role="status">{warning}</p>}
          {free ? (
            <>
              <p>WASD · Drag to steer · Shift boost · Space brake</p>
              <div className="libRow">
                {["a", "w", "s", "d"].map((k) => (
                  <button
                    key={k}
                    onPointerDown={(e) => {
                      e.currentTarget.setPointerCapture(e.pointerId);
                      held.current.add(k);
                    }}
                    onLostPointerCapture={() => held.current.delete(k)}
                  >
                    {k.toUpperCase()}
                  </button>
                ))}
                <button onClick={() => fly(false)}>Guided</button>
              </div>
            </>
          ) : (
            <>
              {item && (level === "planet" || level === "system") && (
                <>
                  <p>{item.credit}</p>
                  {level === "planet" && (
                    <>
                      {!anchored && art(index)}
                      {atmospheric && (
                        <div
                          className="composition"
                          role="group"
                          aria-label="Planet lighting"
                        >
                          {["Auto", "Amber", "Aurora", "Eclipse"].map(
                            (label, i) => (
                              <button
                                key={label}
                                aria-pressed={i === composition}
                                onClick={() => setComposition(i)}
                              >
                                {label}
                              </button>
                            ),
                          )}
                        </div>
                      )}
                      <button className="returnSystem" onClick={up}>
                        Return to {item.artist} ›
                      </button>
                    </>
                  )}
                </>
              )}
              <div className="libRow">
                {item && (level === "system" || level === "planet") && (
                  <button onClick={() => show("Credits")}>
                    Details · {destinations.length} links
                  </button>
                )}
                {level === "system" && system.length > 18 && (
                  <button
                    onClick={() =>
                      go({
                        level: "system",
                        index:
                          system[
                            (Math.floor(system.indexOf(index) / 18) + 1) * 18
                          ] ?? system[0],
                      })
                    }
                  >
                    Next orbits · {Math.floor(system.indexOf(index) / 18) + 1}/
                    {Math.ceil(system.length / 18)}
                  </button>
                )}
                {level === "planet" && item && (
                  <>
                    <a href={item.href} target="_blank" rel="noreferrer">
                      Open on {provider} ↗
                    </a>
                    <button
                      onClick={() =>
                        save({
                          collection: g!.collection,
                          id: item.id,
                          system: item.system,
                        })
                      }
                    >
                      {home?.id === item.id &&
                      home?.collection === g?.collection
                        ? "Home planet"
                        : "Set as home"}
                    </button>
                  </>
                )}
                {level === "galaxy" && item && (
                  <>
                    {" "}
                    <button onClick={() => go({ level: "system", index })}>
                      Enter system
                    </button>
                    <button
                      onClick={() => {
                        search("");
                        show("Systems");
                      }}
                    >
                      All systems · {systemIndex.length}
                    </button>
                  </>
                )}
                {level === "system" &&
                  item &&
                  (item.topic ||
                    item.annotation?.artists.some(
                      (a) => a.role !== "Remixer",
                    ) ||
                    provider === "Spotify") && (
                    <button
                      onClick={() =>
                        persist({
                          ...choices,
                          artist: {
                            collection: g!.collection,
                            id: item.id,
                            system: item.system,
                          },
                        })
                      }
                    >
                      {choices?.artist?.system === item.system
                        ? "Favourite artist"
                        : "Set as Sun"}
                    </button>
                  )}
                {level === "system" && item && (
                  <button onClick={() => go({ level: "planet", index })}>
                    Visit planet
                  </button>
                )}
                {!empty && (
                  <button onClick={() => show(pending ? "Library" : "Search")}>
                    {pending
                      ? "Library details"
                      : level === "overview"
                        ? "Explore galaxies"
                        : "Browse"}
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      )}
      {drawer && (
        <aside className="libDrawer">
          <div className="libRow">
            <button onClick={() => show("Library")}>Library</button>{" "}
            <button
              aria-label="Station terminal"
              onClick={() => show("Station")}
            >
              <Satellite />
            </button>
            <button onClick={() => show("Search")}>Search</button>
            <select
              aria-label="Graphics"
              value={quality}
              onChange={(e) => preset(e.target.value as Quality)}
            >
              {["Low", "Medium", "High"].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
            {!empty && (
              <button aria-label="Close panel" onClick={() => show("")}>
                <X />
              </button>
            )}
          </div>
          {drawer === "Station" ? (
            <section className="command">
              <a href="/">Exit to EchoSphere</a>
              <small>
                {provider} · {connected ? "Connected" : "No active connection"}
              </small>
              <h2>Command Centre</h2>
              <small>
                Flight deck · {quality} · {flat ? "Canvas" : "3D"}
              </small>
              <select
                aria-label="Planet surface"
                value={surface}
                onChange={(e) => setSurface(e.target.value as typeof surface)}
              >
                {["Hybrid", "Artwork", "Realistic"].map((x) => (
                  <option key={x} value={x}>
                    {x} Planets
                  </option>
                ))}
              </select>
              <p>
                {provider === "YouTube"
                  ? "Hybrid and Artwork show the full YouTube thumbnail on the selected planet. Realistic keeps it in details."
                  : "Spotify artwork stays unmodified in details."}
              </p>
              {sun >= 0 && (
                <button onClick={() => go({ level: "system", index: sun })}>
                  Sun · {entries[sun].artist}
                </button>
              )}
              <div className="holo" aria-label="Galaxy map">
                {galaxies.map((x, i) => {
                  const a = i * 2.39996,
                    r = 43 * Math.sqrt((i + 1) / galaxies.length);
                  return (
                    <button
                      key={x.ids[0]}
                      title={x.name}
                      aria-label={"Navigate to " + x.name}
                      onClick={() => go({ level: "galaxy", index: x.ids[0] })}
                      style={{
                        left: 50 + r * Math.cos(a) + "%",
                        top: 50 + r * Math.sin(a) + "%",
                        color: x.color,
                      }}
                    >
                      {i + 1}
                    </button>
                  );
                })}
              </div>
              <button onClick={() => go(overview)}>Return to Universe</button>
              <button onClick={() => go({ level: "home", index: 0 })}>
                Home planet
              </button>
              <button
                onClick={() => {
                  fly(!free);
                  show("");
                }}
              >
                {free ? "Guided exploration" : "Launch spacecraft"}
              </button>
              <button
                onClick={() => {
                  search("");
                  show("Search");
                }}
              >
                Find artists & songs
              </button>
              <h3>Galaxy terminal</h3>
              {galaxies.map((x, i) => (
                <button
                  className="terminalRow"
                  key={x.ids[0]}
                  onClick={() => go({ level: "galaxy", index: x.ids[0] })}
                >
                  {i + 1} · {x.name} · {x.artists.size} systems ·{" "}
                  {collections.find((c) => c.id === x.collection)?.playlist
                    ? "Playlist"
                    : x.name === "Unclassified"
                      ? "Unclassified"
                      : "Genre"}
                </button>
              ))}
              <h3>Scene coverage</h3>
              <p>
                Active labels {displayed} ·{" "}
                {flat
                  ? "Canvas fallback"
                  : level === "galaxy"
                    ? "Galaxy systems " + g?.artists.size
                    : "Select a galaxy to inspect its systems"}{" "}
                · Quality {quality}
              </p>
              <p>
                MusicBrainz artist IDs{" "}
                {
                  new Set(
                    entries.flatMap(
                      (e) =>
                        e.annotation?.artists.flatMap((a) =>
                          a.id ? [a.id] : [],
                        ) || [],
                    ),
                  ).size
                }{" "}
                · Recording IDs{" "}
                {
                  new Set(
                    entries.flatMap((e) =>
                      e.annotation?.mbid ? [e.annotation.mbid] : [],
                    ),
                  ).size
                }
              </p>
              <p>
                Unique library IDs {stats.unique} · Searchable systems{" "}
                {stats.systems} · Credited {stats.credited} · Unverified
                uploaders {stats.unknown} · Topic labels{" "}
                {stats.systems - stats.unknown - stats.credited}
              </p>
              <p>
                MusicBrainz collaborations {stats.verified} · Selected galaxy{" "}
                {g?.artists.size || 0} systems ·{" "}
                {level === "system"
                  ? Math.min(
                      18,
                      system.length -
                        Math.floor(system.indexOf(index) / 18) * 18,
                    )
                  : level === "planet"
                    ? 1
                    : 0}{" "}
                detailed planet targets
              </p>
              <h3>Collaboration explorer</h3>
              {graphControls}
              {provider === "Spotify" ? (
                <p>
                  External metadata and collaboration enrichment are disabled to
                  keep Spotify content isolated.
                </p>
              ) : (
                <p>
                  Use planet details to attach confirmed recording credits.
                  Uploader names alone cannot verify artists.
                </p>
              )}

              <p>
                {routes.length} distinct connections · {review.length}{" "}
                unresolved title candidates
              </p>
              <input
                aria-label="Filter collaborations"
                placeholder="Find collaborators or candidates"
                value={filter}
                onChange={(e) => query(e.target.value)}
              />
              {routes.map(({ from, to, songs }) => {
                const names = entries[from].artist + " ↔ " + entries[to].artist;
                if (!names.toLowerCase().includes(filter.toLowerCase()))
                  return null;
                return (
                  <button
                    key={from + "-" + to}
                    onClick={() => {
                      go({ level: "system", index: from });
                      inspect(to);
                      show("Portal");
                    }}
                  >
                    {names} · {songs.size} shared
                  </button>
                );
              })}
              <details>
                <summary>Review possible credits ({review.length})</summary>
                {review
                  .filter((i) =>
                    entries[i].title
                      .toLowerCase()
                      .includes(filter.toLowerCase()),
                  )
                  .map((i) => (
                    <button
                      key={i}
                      onClick={() => {
                        go({ level: "planet", index: i });
                        show("Credits");
                      }}
                    >
                      {entries[i].title}
                    </button>
                  ))}
              </details>
              {coverage}
            </section>
          ) : drawer === "Portal" ? (
            <section>
              <h3>Wormhole · {item?.artist}</h3>
              {graphControls}
            </section>
          ) : drawer === "Credits" && item ? (
            <section>
              <h3>{level === "system" ? item.artist : item.title}</h3>
              <p>{item.credit}</p>
              {level === "system" ? (
                <details open>
                  <summary>{system.length} songs</summary>
                  {system.map((i) => (
                    <button
                      key={i}
                      onClick={() => go({ level: "planet", index: i })}
                    >
                      {entries[i].title} {entries[i].album}
                    </button>
                  ))}
                </details>
              ) : (
                art(index)
              )}
              <p>
                {item.annotation?.mbid
                  ? "Confirmed MusicBrainz recording"
                  : item.annotation?.artists.length
                    ? "User-confirmed credits"
                    : "Recording identity uncertain · " + provider + " ID"}{" "}
                ·{" "}
                {item.annotation?.artists
                  .map((a) => a.name + " (" + a.role + ")")
                  .join(", ")}
              </p>
              <p>
                Playlists ·{" "}
                {collections
                  .filter(
                    (c) =>
                      c.playlist &&
                      c.entries.some((e) =>
                        (level === "system" ? system : [index]).some(
                          (i) =>
                            tracks[i].uid ===
                            provider + ":" + (notes[e.id]?.mbid || e.id),
                        ),
                      ),
                  )
                  .map((c) => c.name)
                  .join(", ") || "None loaded"}
              </p>
              <p>
                {item.artist} ·{" "}
                {item.annotation?.album || item.album || "Album unavailable"} ·{" "}
                {item.annotation?.date || "Release unavailable"} ·{" "}
                {item.genre || "Unclassified"}
              </p>
              {graphControls}
              {provider === "YouTube" ? (
                <Credits
                  key={item.id}
                  entry={item}
                  apply={(note) => {
                    const next = { ...notes };
                    if (note) next[item.id] = note;
                    else delete next[item.id];
                    annotate(next);
                    show("");
                    setFocus({
                      collection: g!.collection,
                      id: item.id,
                      level: "planet",
                    });
                  }}
                />
              ) : (
                <p>External credits unavailable for Spotify library content.</p>
              )}
            </section>
          ) : drawer === "Systems" ? (
            <section className="systemIndex">
              <h3>
                {g?.name} · {systemIndex.length} systems
              </h3>
              <p>
                Labels adapt to available space. Select any system to fly there.
              </p>
              <input
                aria-label="Find a system"
                placeholder="Filter artists and uploaders"
                value={q}
                onChange={(e) => search(e.target.value)}
              />
              {systemIndex
                .filter(({ i }) =>
                  entries[i].artist
                    .toLowerCase()
                    .includes(q.toLowerCase().trim()),
                )
                .map(({ i, size }) => (
                  <button
                    key={i}
                    onClick={() => go({ level: "system", index: i })}
                  >
                    <span>{entries[i].artist}</span>
                    <small>{size}</small>
                  </button>
                ))}
            </section>
          ) : drawer === "Search" ? (
            <>
              <input
                autoFocus
                value={q}
                onChange={(e) => search(e.target.value)}
                placeholder="Find a galaxy, artist or song"
              />
              {galaxies
                .filter((x) => x.name.toLowerCase().includes(q.toLowerCase()))
                .map((x) => (
                  <button
                    key={x.ids[0]}
                    onClick={() => go({ level: "galaxy", index: x.ids[0] })}
                  >
                    ✧ {x.name}
                  </button>
                ))}
              {(q ? entries.map((_, i) => i) : matches)
                .filter(
                  (i) =>
                    entries[i] &&
                    (entries[i].title + " " + entries[i].artist)
                      .toLowerCase()
                      .includes(q.toLowerCase()),
                )
                .slice(0, limit)
                .map((i) => (
                  <div className="libPair" key={i}>
                    <button onClick={() => go({ level: "system", index: i })}>
                      {entries[i].artist}
                    </button>
                    <button onClick={() => go({ level: "planet", index: i })}>
                      {entries[i].title}
                    </button>
                  </div>
                ))}
              {(limit < matches.length || (q && limit < entries.length)) && (
                <button onClick={() => extend(limit + 100)}>
                  Show more results
                </button>
              )}
            </>
          ) : (
            children
          )}
        </aside>
      )}
    </div>
  );
}
