import { group, norm } from "./music";
export type Track = ReturnType<typeof group>[number];
export type View = {
  level: "overview" | "home" | "galaxy" | "system" | "planet";
  index: number;
};
export type Quality = "Low" | "Medium" | "High";
export type Galaxy = {
  name: string;
  color: string;
  ids: number[];
  artists: Map<string, number[]>;
};
export function cluster(tracks: Track[]) {
  const galaxies = new Map<string, Galaxy>();
  const palette = [
    "#7aacff",
    "#ff9277",
    "#b68aff",
    "#54efdc",
    "#ffd792",
    "#ed80ec",
  ];
  for (const [i, t] of tracks.entries()) {
    const name = t.genre || "Untagged",
      k = norm(name),
      artist = norm(t.artist);
    if (!galaxies.has(k))
      galaxies.set(k, {
        name,
        color: palette[galaxies.size % palette.length],
        ids: [],
        artists: new Map(),
      });
    const g = galaxies.get(k)!;
    g.ids.push(i);
    if (!g.artists.has(artist)) g.artists.set(artist, []);
    g.artists.get(artist)!.push(i);
  }
  return [...galaxies.values()];
}
export const limits = {
  Low: { pixels: 0.8, particles: 9500, segments: 32, stars: 800, systems: 12 },
  Medium: {
    pixels: 1,
    particles: 26000,
    segments: 56,
    stars: 2200,
    systems: 22,
  },
  High: {
    pixels: 1.5,
    particles: 58000,
    segments: 80,
    stars: 4500,
    systems: 34,
  },
};
export type SceneProps = {
  homeScene?: {
    earth: number;
    sun: number;
    orbit: number[];
    pick: (key: string, index?: number) => void;
  };
  mission: import("./mission").Mission;
  tracks: Track[];
  galaxies: Galaxy[];
  view: View;
  go: (v: View) => void;
  quality: Quality;
  burst: number;
  fallback: () => void;
};
