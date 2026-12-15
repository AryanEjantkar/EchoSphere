export type Sample = {
  artist: string;
  genre: string;
  title: string;
  times: number[];
};
export function trend(data: Sample[], start: number, end: number) {
  type Bin = {
    plays: number;
    artists: Map<string, number>;
    genres: Map<string, number>;
    songs: Map<string, number>;
  };
  const bins = new Map<string, Bin>();
  for (const s of data)
    for (const t of s.times) {
      if (t < start || t >= end) continue;
      const month = new Date(t * 1000).toISOString().slice(0, 7);
      if (!bins.has(month))
        bins.set(month, {
          plays: 0,
          artists: new Map(),
          genres: new Map(),
          songs: new Map(),
        });
      const bin = bins.get(month)!;
      bin.plays++;
      for (const [m, k] of [
        [bin.artists, s.artist],
        [bin.genres, s.genre],
        [bin.songs, s.title + " · " + s.artist],
      ] as const)
        if (k) m.set(k, (m.get(k) || 0) + 1);
    }
  function top(m: Map<string, number>) {
    let max = 0,
      best = "";
    for (const [k, n] of m)
      if (n > max || (n === max && k.localeCompare(best) < 0)) {
        best = k;
        max = n;
      }
    return best;
  }
  return [...bins]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, b]) => ({
      month,
      plays: b.plays,
      artist: top(b.artists),
      genre: top(b.genres),
      song: top(b.songs),
    }));
}
