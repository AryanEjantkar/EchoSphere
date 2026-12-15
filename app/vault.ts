import { useState, useCallback, useEffect, useRef } from "react";
import {
  advance,
  empty,
  compact,
  insert,
  type List,
  type Progress,
  type Suggestion,
} from "./social";
import type { Song } from "./music";

type Vault = {
  lists: List[];
  active: number;
  progress: Progress;
  saved: Suggestion[];
};
const fresh = (): Vault => ({
  lists: [{ name: "My playlist", items: [] }],
  active: 0,
  progress: empty,
  saved: [],
});
export function useVault(demo: boolean) {
  const key = demo ? "echo.demo.v4" : "echo.local.v4";
  const [state, set] = useState<Vault>(() => {
    try {
      const x = JSON.parse(localStorage.getItem(key) || "null");
      if (
        x &&
        x.lists?.[x.active] &&
        Array.isArray(x.saved) &&
        Array.isArray(x.progress?.done) &&
        x.lists.every((l: List) => Array.isArray(l.items))
      )
        return x;
    } catch {}
    return fresh();
  });
  const [error, fail] = useState("");
  const last = useRef(state);
  useEffect(() => {
    if (last.current === state) return;
    try {
      localStorage.setItem(key, JSON.stringify(state));
      last.current = state;
      fail("");
    } catch {
      fail("Storage unavailable. Changes are temporary.");
    }
  }, [state, key]);
  const current = state.lists[state.active];
  const update = useCallback(
    (p: Partial<Vault>) => set((old) => ({ ...old, ...p })),
    [],
  );
  const earn = useCallback(
    (i: number, value = "", genres: string[] = []) =>
      set((old) => {
        if (!old.progress.enabled) return old;
        const progress = advance(old.progress, i, value, genres);
        return { ...old, progress };
      }),
    [],
  );
  function replace(items: Song[]) {
    const list = { ...current, items: items.map(compact) };
    update({
      lists: state.lists.map((l, i) => (state.active === i ? list : l)),
    });
    if (list.items.length) earn(4);
  }
  function create(name: string, items: Song[] = []) {
    if (
      !name.trim() ||
      state.lists.some(
        (l) => l.name.toLowerCase() === name.trim().toLowerCase(),
      )
    )
      return false;
    update({
      lists: [...state.lists, { name: name.trim(), items: items.map(compact) }],
      active: state.lists.length,
    });
    if (items.length) earn(4);
    return true;
  }
  function remove() {
    const lists = state.lists.filter((_, i) => state.active !== i);
    update({ lists: lists.length ? lists : fresh().lists, active: 0 });
  }
  return {
    state,
    current,
    error,
    earn,
    update,
    replace,
    create,
    remove,
    append: (s: Song) => replace(insert(current.items, s)),
  };
}
export type Store = ReturnType<typeof useVault>;
