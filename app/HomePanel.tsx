import { useEffect, useState } from "react";
import { periods } from "./home";
import type { rankHome } from "./home";
import type { Track, View } from "./cosmos";
import "./home.css";
export function usePreference<T>(key: string | undefined, session = false) {
  const storage = () => (session ? sessionStorage : localStorage);
  const [value, set] = useState<T | undefined>(() => {
    try {
      return key
        ? (JSON.parse(storage().getItem(key) || "null") ?? undefined)
        : undefined;
    } catch {
      return undefined;
    }
  });
  useEffect(() => {
    if (!key) return;
    try {
      if (value === undefined) storage().removeItem(key);
      else storage().setItem(key, JSON.stringify(value));
    } catch {}
  }, [value, key]);
  return [value, set] as const;
}
export default function HomePanel({
  tracks,
  earth,
  sun,
  go,
  rank,
  period,
  setPeriod,
  manualEarth,
  manualSun,
  clear,
}: {
  tracks: Track[];
  earth: number;
  sun: number;
  go: (v: View) => void;
  rank?: ReturnType<typeof rankHome>;
  period?: number;
  setPeriod?: (n: number) => void;
  manualEarth: boolean;
  manualSun: boolean;
  clear: () => void;
}) {
  return (
    <div className="homeDeck">
      <small>
        HOME · {rank?.last ? "Observed activity" : "Manual favourites only"}
      </small>
      {rank?.last ? (
        <>
          <select
            aria-label="Home period"
            value={period}
            onChange={(e) => setPeriod?.(Number(e.target.value))}
          >
            {periods.map((s, i) => (
              <option key={s} value={i}>
                {s}
              </option>
            ))}
          </select>
          <p>
            {new Date(rank.first).toLocaleDateString()} –{" "}
            {new Date(rank.last).toLocaleDateString()} · {rank.count} dated
            plays in range {rank.partial ? "· partial coverage" : ""}
          </p>
        </>
      ) : (
        <p>No eligible history. Select a song and an artist independently.</p>
      )}
      <div>
        <button
          disabled={earth < 0}
          onClick={() => go({ level: "planet", index: earth })}
        >
          Earth · {tracks[earth]?.title || "Unassigned"}
          {earth >= 0 && (manualEarth ? " · User-selected" : " · Most played")}
        </button>
        {earth >= 0 && (
          <button onClick={() => go({ level: "system", index: earth })}>
            Artist · {tracks[earth].artist}
          </button>
        )}
        <button
          disabled={sun < 0}
          onClick={() => go({ level: "system", index: sun })}
        >
          Sun · {tracks[sun]?.artist || "Unassigned"}
          {sun >= 0 && (manualSun ? " · User-selected" : " · Most listened")}
        </button>
        {(manualEarth || manualSun) && (
          <button onClick={clear}>Clear favourites</button>
        )}
        <button onClick={() => go({ level: "overview", index: 0 })}>
          Full universe
        </button>
      </div>
    </div>
  );
}
