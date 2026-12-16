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
import { buildScene, type Collection } from "./libraryScene";
import { atlas } from "./atlas";
import { initial } from "./mission";
import { type View, type Quality } from "./cosmos";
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
export type Target = { collection: string; id?: string };
export default function LibrarySpace({
  provider,
  collections,
  choose,
  target,
  children,
  status,
  activity = false,
  warning,
}: {
  provider: string;
  collections: Collection[];
  choose: (id: string) => void;
  target?: Target;
  children: ReactNode;
  status: string;
  activity?: boolean;
  warning?: string;
}) {
  const { tracks, entries, galaxies } = useMemo(
    () => buildScene(provider, collections),
    [provider, collections],
  );
  const [focus, setFocus] = useState<{
    collection: string;
    id?: string;
    level: View["level"];
  }>();
  const [panel, show] = useState(""),
    [q, search] = useState(""),
    [free, fly] = useState(false),
    [home, save] = useState<Target>(),
    [limit, extend] = useState(100),
    [quality, preset] = useState<Quality>(innerWidth < 750 ? "Low" : "Medium"),
    [flat, fail] = useState(false);
  const held = useRef(new Set<string>());
  const data = useMemo(() => atlas(tracks, []), [tracks]);
  const g = galaxies.find(
    (x) =>
      x.collection === focus?.collection &&
      (!focus.id || x.ids.some((i) => entries[i]?.id === focus.id)),
  );
  const index =
    g?.ids.find((i) => entries[i]?.id === focus?.id) ?? g?.ids[0] ?? 0;
  const item = entries[index],
    system = g?.artists.get(item?.system) || [];
  const level = focus?.level || "overview";
  const view = useMemo<View>(
    () =>
      level === "home"
        ? { level, index: 0 }
        : !g
          ? overview
          : {
              level,
              index:
                level === "galaxy"
                  ? g.ids[0]
                  : level === "system"
                    ? system[0]
                    : index,
            },
    [g, index, level, system[0]],
  );
  function go(v: View) {
    fly(false);
    show("");
    if (v.level === "overview") {
      setFocus(undefined);
      return;
    }
    if (v.level === "home") {
      const i =
        galaxies
          .find(
            (x) =>
              x.collection === home?.collection &&
              x.ids.some((i) => entries[i]?.id === home?.id),
          )
          ?.ids.find((i) => entries[i]?.id === home?.id) ?? -1;
      if (i >= 0) return go({ level: "planet", index: i });
      setFocus({ collection: "", level: "home" });
      return;
    }
    const galaxy = galaxies.find((x) => x.ids.includes(v.index));
    if (!galaxy) return;
    choose(galaxy.collection);
    setFocus({
      collection: galaxy.collection,
      id: entries[v.index]?.id,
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
  const back = () =>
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
        else back();
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });
  const mission = {
    ...initial,
    free,
    data,
    hold: held.current,
    jump: go,
    open: () => show("Library"),
    change: () => {},
  };
  const empty = !galaxies.length;
  const pending = !!g && index < 0;
  const drawer = panel || (empty ? "Library" : "");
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
  const matches =
    (level === "system"
      ? system
      : level === "galaxy"
        ? g?.ids
        : entries.map((_, i) => i)) || [];
  return (
    <div className="voyage librarySpace">
      {!empty && !flat && (
        <Guard fail={() => fail(true)}>
          <Space
            {...{ tracks, galaxies, view, go, quality, mission }}
            burst={0}
            fallback={() => fail(true)}
          />
        </Guard>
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
          aria-label="Back"
          disabled={level === "overview"}
          onClick={back}
        >
          <ChevronLeft />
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
        <button onClick={() => show(drawer ? "" : "Library")}>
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
              <p>{item.credit}</p>
            )}
            <div className="libRow">
              {level === "planet" && item && (
                <>
                  <a href={item.href} target="_blank" rel="noreferrer">
                    Open on {provider} ↗
                  </a>
                  <button
                    onClick={() =>
                      save({ collection: g!.collection, id: item.id })
                    }
                  >
                    {home?.id === item.id && home?.collection === g?.collection
                      ? "Home planet"
                      : "Set as home"}
                  </button>
                </>
              )}
              {level === "galaxy" && item && (
                <button onClick={() => go({ level: "system", index })}>
                  Enter system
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
      {drawer && (
        <aside className="libDrawer">
          <div className="libRow">
            <button onClick={() => show("Library")}>Library</button>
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
          {drawer === "Search" ? (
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
              {limit < entries.length && (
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
