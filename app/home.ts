import type { Track } from "./cosmos";
export const periods = [
  "Past month",
  "Past six months",
  "Past year",
  "All available history",
];
export const artistKey = (t: Track) =>
  t.artistId || t.artist.normalize("NFKC").trim().toLowerCase();
export function rankHome(tracks: Track[], period: number, now = Date.now()) {
  const start = new Date(now);
  const day = start.getUTCDate();
  start.setUTCDate(1);
  start.setUTCMonth(start.getUTCMonth() - ([1, 6, 12, 0][period] || 0));
  start.setUTCDate(
    Math.min(
      day,
      new Date(
        Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 0),
      ).getUTCDate(),
    ),
  );
  const floor = period === 3 ? 0 : start.getTime();
  let first = Infinity,
    last = 0,
    count = 0;
  const songs = new Map<string, number>(),
    artists = new Map<string, number>();
  for (const t of tracks)
    for (const sec of t.times) {
      const stamp = sec * 1000;
      if (!(stamp > 0 && stamp <= now)) continue;
      first = Math.min(first, stamp);
      last = Math.max(last, stamp);
      if (stamp < floor) continue;
      count++;
      songs.set(t.uid, (songs.get(t.uid) || 0) + 1);
      const id = artistKey(t);
      artists.set(id, (artists.get(id) || 0) + 1);
    }
  function top(m: Map<string, number>) {
    let best = 0,
      winner: string | undefined;
    for (const [key, n] of m) {
      if (n > best) {
        best = n;
        winner = key;
      } else if (n === best) winner = undefined;
    }
    return winner;
  }
  return {
    earth: top(songs),
    sun: top(artists),
    count,
    first,
    last,
    partial: period !== 3 && first > floor,
  };
}
