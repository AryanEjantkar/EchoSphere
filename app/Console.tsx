import { useState } from "react";
import type { Track, View, Galaxy } from "./cosmos";
import { hue } from "./atlas";
import type { Mission } from "./mission";
import { norm } from "./music";
import { Satellite, Orbit, Rocket, Activity, X } from "lucide-react";
import "./explore.css";

export default function Console({
  historyView,
  mission: m,
  view,
  tracks,
  galaxies,
  demo,
}: {
  historyView: (v: string) => void;
  mission: Mission;
  view: View;
  tracks: Track[];
  galaxies: Galaxy[];
  demo: boolean;
}) {
  const [target, setTarget] = useState("home:0"),
    [info, update] = useState("");
  const { data: a, change, jump } = m,
    t = tracks[view.index],
    planet = view.level === "planet",
    system = view.level === "system";
  const play = (index: number) => jump({ level: "planet", index });
  const systems = new Map<string, number>();
  tracks.forEach((s, i) => {
    if (!systems.has(norm(s.artist))) systems.set(norm(s.artist), i);
  });
  const artist = (i: number) => systems.get(norm(tracks[i].artist))!;
  const links = t ? a.links.get(artist(view.index)) || [] : [];
  const route = a.lists.get(m.list);
  const toggle = (panel: string) => m.open(m.panel === panel ? "" : panel);
  const ranks = (label: string, items: typeof a.artists) =>
    items.length > 0 && (
      <>
        <h4>{label}</h4>
        {items.slice(0, 5).map((r) => (
          <button
            key={r.label}
            onClick={() =>
              label === "Genres"
                ? jump({
                    level: "galaxy",
                    index: galaxies.find((g) => g.ids.includes(r.i))!.ids[0],
                  })
                : jump({ level: "system", index: r.i })
            }
          >
            {r.label}
            <b>{r.count}</b>
          </button>
        ))}
      </>
    );
  async function lookup() {
    update("Loading public metadata…");
    try {
      const res = await fetch("/api/recording?id=" + t.recordingId);
      if (!res.ok)
        throw Error(
          res.status === 429
            ? "Wait before the next lookup."
            : "Metadata unavailable. Try later.",
        );
      const json = await res.json();
      const exact =
        json.id === t.recordingId &&
        norm(json.title) === norm(t.title) &&
        json.artists?.some(
          (a: { name: string }) => norm(a.name) === norm(t.artist),
        );
      update(
        (json.cached ? "Cached" : "Live") +
          " · " +
          (exact
            ? "ID, artist and title match"
            : "ID lookup only. Text match uncertain.") +
          "\n" +
          (json.relationshipCount
            ? "Documented links returned"
            : "No verified relationships returned") +
          "\n" +
          json.summary,
      );
    } catch (e) {
      update((e as Error).message);
    }
  }
  return (
    <div className="exp">
      <div className="dock">
        <button aria-label="Space station" onClick={() => toggle("Station")}>
          <Satellite /> Station
        </button>
        <button
          aria-label="Constellations"
          onClick={() => toggle("Constellations")}
        >
          <Orbit /> Lists
        </button>
        <button aria-label="Cosmic events" onClick={() => toggle("Events")}>
          <Activity /> Events
        </button>
        <button aria-label="Flight controls" onClick={() => toggle("Flight")}>
          <Rocket /> Fly
        </button>
      </div>
      {demo && <small className="sample">DEMO DATA</small>}
      {m.free && (
        <div className="hud">
          <span data-flight />{" "}
          <button onClick={() => jump({ level: "home", index: 0 })}>
            Home
          </button>
          <button onClick={() => change({ free: false })}>Guided</button>
          {["w", "a", "s", "d"].map((k) => (
            <button
              key={k}
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                m.hold.add(k);
              }}
              onLostPointerCapture={() => m.hold.delete(k)}
            >
              {k.toUpperCase()}
            </button>
          ))}
        </div>
      )}
      {!m.panel && (
        <div className="related">
          {m.list && route && (
            <button onClick={() => toggle("Constellations")}>
              ✧ {m.list} · {route.length}
            </button>
          )}
          {m.event && (
            <button onClick={() => change({ event: undefined })}>
              {m.event.type} · {m.event.name} ×
            </button>
          )}
          {(planet || system) && t && (
            <button
              onClick={() => {
                update("");
                toggle("Connections");
              }}
            >
              Connections {links.length ? "· " + links.length + " portals" : ""}
            </button>
          )}
          {planet && t?.saved && <span>✦ Saved</span>}
        </div>
      )}
      {m.panel && (
        <aside className="bay">
          <div>
            <small>{demo ? "DEMO · " : ""}ECHOSPHERE</small>
            <button aria-label="Close console" onClick={() => m.open("")}>
              <X />
            </button>
          </div>
          <h3>{m.panel === "Station" ? "Space station" : m.panel}</h3>
          {m.panel === "Station" && (
            <>
              <button onClick={() => historyView("Timeline")}>
                Music Time Machine
              </button>
              <button onClick={() => historyView("Evolution")}>
                Musical evolution
              </button>
              <button onClick={() => historyView("Passport")}>
                Cosmic Passport
              </button>
              <p>
                {tracks.length} songs · {galaxies.length} galaxies
              </p>
              {a.total > 0 ? (
                <>
                  <strong>{a.total.toLocaleString()} recorded plays</strong>
                  {ranks("Top artists", a.artists)}
                  <h4>Top songs</h4>
                  {tracks
                    .filter((t) => t.times.size)
                    .slice(0, 5)
                    .map((t, i) => (
                      <button key={t.uid} onClick={() => play(i)}>
                        {t.title}
                        <b>{t.times.size}</b>
                      </button>
                    ))}
                  {ranks("Genres", a.genres)}
                  <h4>Plays by source</h4>
                  {a.platforms.map((r) => (
                    <p key={r.label}>
                      {r.label} · {r.count}
                    </p>
                  ))}
                  <p>Shared plays appear under each reporting source.</p>
                  <h4>Latest first listens</h4>
                  {a.recent.map(({ i, time }) => (
                    <button key={i} onClick={() => play(i)}>
                      {tracks[i].title}
                      <small>
                        {new Date(time * 1000).toISOString().slice(0, 10)}
                      </small>
                    </button>
                  ))}
                </>
              ) : (
                <p>No dated listens for this selection.</p>
              )}
              <h4>Navigation</h4>
              <button onClick={() => toggle("Constellations")}>
                Constellations · {a.lists.size}
              </button>
              <button onClick={() => jump({ level: "home", index: 0 })}>
                Return Home
              </button>
              <button onClick={() => jump({ level: "overview", index: 0 })}>
                Overview
              </button>
            </>
          )}
          {m.panel === "Constellations" && (
            <>
              {!a.lists.size && (
                <p>
                  Add planets to your playlist or import an M3U playlist to
                  trace a constellation.
                </p>
              )}
              {[...a.lists].map(([name, ids]) => (
                <button
                  key={name}
                  onClick={() => {
                    jump({ level: "overview", index: 0 });
                    change({ list: name });
                  }}
                >
                  {name}
                  <b>{ids.length}</b>
                </button>
              ))}
              {route && (
                <>
                  <h4>{m.list}</h4>
                  <button onClick={() => change({ list: "" })}>
                    Hide constellation
                  </button>
                  {route.map((i) => (
                    <button key={i} onClick={() => play(i)}>
                      {tracks[i].artist} · {tracks[i].title}
                    </button>
                  ))}
                </>
              )}
            </>
          )}
          {m.panel === "Events" && (
            <>
              <button onClick={() => historyView("Eclipse")}>
                Eclipse Mode
              </button>
              <p>
                {!a.history
                  ? "Requires dated listens spanning at least 14 days."
                  : a.events.length
                    ? "Select a signal to replay it. Latest seven days compared with the preceding week. Discovery means first seen in this selection."
                    : "No changes met the event thresholds."}
              </p>
              {a.events.slice(0, 80).map((ev, j) => (
                <button
                  key={j}
                  onClick={() => {
                    const galaxy = galaxies.find((g) => g.ids.includes(ev.i))!;
                    const level =
                      ev.type === "Comet"
                        ? "planet"
                        : ["Nebula", "Galaxy formation"].includes(ev.type)
                          ? "galaxy"
                          : "system";
                    jump({
                      level,
                      index:
                        level === "planet"
                          ? ev.i
                          : level === "system"
                            ? artist(ev.i)
                            : galaxy.ids[0],
                    });
                    change({ event: ev, list: "" });
                  }}
                >
                  <span>
                    {ev.type} · {ev.name}
                    <br />
                    <small>{ev.detail}</small>
                  </span>
                </button>
              ))}
            </>
          )}

          {m.panel === "Flight" && (
            <>
              <p>
                Drag to steer. WASD moves, Shift boosts and Space brakes. Choose
                a destination for guided arrival.
              </p>
              <label>
                Speed · {m.speed} units/s
                <input
                  aria-label="Travel speed"
                  type="range"
                  min="1"
                  max="32"
                  value={m.speed}
                  onChange={(e) => change({ speed: Number(e.target.value) })}
                />
              </label>
              <button onClick={() => change({ free: !m.free, panel: "" })}>
                {m.free ? "Resume guided view" : "Start free flight"}
              </button>
              <h4>Destination</h4>
              <select
                aria-label="Destination"
                value={target}
                onChange={(e) => setTarget(e.target.value)}
              >
                <option value="home:0">Earth</option>
                {galaxies.map((g) => (
                  <option key={g.name} value={"galaxy:" + g.ids[0]}>
                    {g.name} galaxy
                  </option>
                ))}
                {[...systems.values()].slice(0, 200).map((i) => (
                  <option key={i} value={"system:" + i}>
                    {tracks[i].artist}
                  </option>
                ))}
                {tracks.slice(0, 200).map((t, i) => (
                  <option key={t.uid} value={"planet:" + i}>
                    {t.title}
                  </option>
                ))}
              </select>
              <button
                onClick={() => {
                  const [level, index] = target.split(":");
                  jump({ level: level as View["level"], index: +index });
                }}
              >
                Autopilot
              </button>
              <button onClick={() => jump({ level: "home", index: 0 })}>
                Return Home
              </button>
            </>
          )}
          {m.panel === "Connections" && t && (
            <>
              <p>{planet ? t.title : t.artist}</p>
              {planet &&
                [...t.albums].map(([k, name]) => (
                  <div key={k} className="release">
                    <button
                      style={{ color: hue(name) }}
                      onClick={() => change({ album: k })}
                    >
                      ◯ {name}
                    </button>
                    {m.album === k && (
                      <>
                        <p>
                          {name} · {t.artist} · Library tracks
                        </p>
                        {tracks.map((s, i) =>
                          s.albums.has(k) &&
                          norm(s.artist) === norm(t.artist) ? (
                            <button key={i} onClick={() => play(i)}>
                              {s.title}
                            </button>
                          ) : null,
                        )}
                      </>
                    )}
                  </div>
                ))}
              {planet &&
                a.moons.get(view.index)?.map((i) => (
                  <button key={i} onClick={() => play(i)}>
                    Moon · {tracks[i].versionType} · {tracks[i].title}
                  </button>
                ))}
              {planet &&
                [...a.moons].map(([base, other]) =>
                  other.includes(view.index) ? (
                    <button key={base} onClick={() => play(base)}>
                      Original · {tracks[base].title}
                    </button>
                  ) : null,
                )}
              {links.map((l) => (
                <button
                  key={l.to + "-" + l.song}
                  onClick={() => {
                    jump({ level: "system", index: artist(l.to) });
                    change({ portal: Date.now() });
                  }}
                >
                  Wormhole to {tracks[l.to].artist} · {tracks[l.song].title}
                </button>
              ))}
              {!links.length && (
                <p>No matching credited collaborators in this selection.</p>
              )}
              {planet && t.recordingId && (
                <>
                  <button onClick={lookup}>
                    Look up recording on MusicBrainz
                  </button>
                  <p>{info}</p>
                  <a
                    href={"https://musicbrainz.org/recording/" + t.recordingId}
                    target="_blank"
                    rel="noreferrer"
                  >
                    MusicBrainz · CC0 / CC BY-NC-SA
                  </a>
                </>
              )}
            </>
          )}
        </aside>
      )}
    </div>
  );
}
