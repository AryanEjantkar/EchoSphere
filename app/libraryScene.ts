import { group, norm } from "./music";
import type { Galaxy, Track } from "./cosmos";
export type Entry = {
  id: string;
  title: string;
  artist: string;
  system: string;
  credit: string;
  href: string;
  genre?: string;
  album?: string;
};
export type Collection = {
  id: string;
  name: string;
  entries: Entry[];
  playlist?: boolean;
};
export function buildScene(provider: string, collections: Collection[]) {
  const tracks: Track[] = [],
    entries: Entry[] = [],
    galaxies: (Galaxy & { collection: string })[] = [];
  for (const c of collections) {
    const bins = new Map<string, Entry[]>();
    if (c.playlist) bins.set(c.name, []);
    for (const e of new Map(c.entries.map((e) => [e.id, e])).values()) {
      const name = c.playlist ? c.name : e.genre || "Unclassified";
      if (!bins.has(name)) bins.set(name, []);
      bins.get(name)!.push(e);
    }
    for (const [name, items] of bins) {
      const g = {
        name,
        color: [
          "#87baff",
          "#ffae74",
          "#c595ff",
          "#50ecdd",
          "#ff88ba",
          "#ffd996",
        ][galaxies.length % 6],
        collection: c.id,
        ids: [] as number[],
        artists: new Map<string, number[]>(),
      };
      const grouped = group(
        items.map((e) => ({
          artist: e.artist,
          title: e.title,
          album: e.album || "",
          genre: e.genre,
          source: provider,
          recordingId: provider + ":" + e.id,
          time: 0,
          isrc: "",
        })),
      );
      grouped.forEach((track, i) => {
        const entry = items[i],
          key = entry.system || norm(entry.artist);
        if (!g.artists.has(key)) g.artists.set(key, []);
        g.artists.get(key)!.push(tracks.length);
        g.ids.push(tracks.length);
        tracks.push(track);
        entries.push(entry);
      });
      // Negative targets represent real playlist metadata awaiting a contents request.
      if (!g.ids.length) g.ids.push(-1 - galaxies.length);
      galaxies.push(g);
    }
  }
  return { galaxies, tracks, entries };
}
