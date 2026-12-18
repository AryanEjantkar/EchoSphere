import type { Atlas, EventItem } from "./atlas";
import type { View } from "./cosmos";
export type Settings = {
  panel: string;
  list: string;
  speed: number;
  free: boolean;
  event?: EventItem;
  portal?: number;
  album?: string;
};
export const initial: Settings = { panel: "", list: "", speed: 8, free: false };
export type Mission = Settings & {
  scopedLinks?: boolean;
  surface?: "Hybrid" | "Artwork" | "Realistic";
  automatic?: boolean;
  atmosphere?: number;
  blend?: number;
  covers?: Map<string, File>;
  inspect?: (to: number) => void;
  data: Atlas;
  open: (name: string) => void;
  jump: (v: View) => void;
  hold: Set<string>;
  change: (p: Partial<Settings>) => void;
};
