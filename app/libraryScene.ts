import { group, norm } from "./music";
import type { Galaxy, Track } from "./cosmos";
export type Credit = { name: string; id?: string; role: string };
export type Annotation = {
  title?: string;
  artists: Credit[];
  genre?: string;
  album?: string;
  date?: string;
  mbid?: string;
  remixes?: string[];
};
// Punctuation is a review hint only. It never produces credits.
export function candidate(title: string) {
  return (
    /\b(?:feat(?:uring)?|ft)\.?\s+\S/i.test(title) ||
    /\S\s+(?:&|x|and|×)\s+\S/i.test(title.split(/\s+[-–—]\s+/)[0])
  );
}
export type Entry = {
  images?: { size: string; url: string }[];
  artwork?: string;
  aliases?: string[];
  annotation?: Annotation;
  original?: string;
  topic?: boolean;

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
export function buildScene(
  provider: string,
  collections: Collection[],
  notes: Record<string, Annotation> = {},
) {
  const tracks: Track[] = [],
    entries: Entry[] = [],
    galaxies: (Galaxy & { collection: string })[] = [];
  for (const c of collections) {
    const bins = new Map<string, Entry[]>();
    if (c.playlist) bins.set(c.name, []);
    for (const e of new Map(c.entries.map((e) => [e.id, e])).values()) {
      const note = notes[e.id];
      const name = c.playlist
        ? c.name
        : note?.genre || e.genre || "Unclassified";
      if (!bins.has(name)) bins.set(name, []);
      const primary = note?.artists.filter((a) => a.role !== "Remixer");
      const credits = primary?.length ? primary : [undefined];
      for (const credit of credits)
        bins.get(name)!.push({
          ...e,
          annotation: note,
          original: e.title,
          title: note?.title || e.title,
          album: note?.album || e.album,
          genre: note?.genre || e.genre,
          artist: credit?.name || e.artist,
          system: credit ? credit.id || "local:" + norm(credit.name) : e.system,
          credit: credit
            ? credit.role +
              " · " +
              (credit.id ? "MusicBrainz" : "Manual") +
              " · " +
              e.credit
            : e.credit,
        });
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
      const grouped = items.map(
        (e) =>
          group([
            {
              artist: e.artist,
              title: e.title,
              album: e.album || "",
              genre: e.genre,
              source: provider,
              recordingId: provider + ":" + (e.annotation?.mbid || e.id),
              time: 0,
              isrc: "",
            },
          ])[0],
      );
      const seen = new Map<string, Entry>();
      grouped.forEach((track, i) => {
        const entry = items[i],
          key = entry.system || norm(entry.artist);
        const identity = JSON.stringify([key, track.uid]);
        const prior = seen.get(identity);
        if (prior) {
          prior.aliases!.push(entry.id);
          return;
        }
        entry.aliases = [entry.id];
        seen.set(identity, entry);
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
  const links = new Map<number, { to: number; song: number }[]>();
  for (const g of galaxies) {
    const shared = new Map<string, number[]>();
    for (const i of g.ids) {
      if (!entries[i]?.annotation?.artists.length) continue;
      const id = tracks[i].uid;
      if (!shared.has(id)) shared.set(id, []);
      shared.get(id)!.push(i);
    }
    for (const ids of shared.values())
      for (const i of ids) {
        const from = g.artists.get(entries[i].system)![0];
        for (const j of ids) {
          const to = g.artists.get(entries[j].system)![0];
          if (from === to) continue;
          if (!links.has(from)) links.set(from, []);
          links.get(from)!.push({ to, song: i });
        }
      }
  }
  const moons = new Map<number, number[]>();
  for (const g of galaxies) {
    const byId = new Map<string, number>();
    for (const i of g.ids) {
      const id = entries[i]?.annotation?.mbid;
      if (id) byId.set(id, i);
    }
    for (const [id, i] of byId) {
      const ids = (entries[i].annotation?.remixes ?? []).flatMap((x) =>
        x !== id && byId.has(x) ? [byId.get(x)!] : [],
      );
      if (ids.length)
        for (const j of g.ids)
          if (entries[j].annotation?.mbid === id) moons.set(j, ids);
    }
  }
  return { galaxies, tracks, entries, links, moons };
}
