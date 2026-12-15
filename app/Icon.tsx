import { Library, Plus, FileMusic } from "lucide-react";
import { platforms as p } from "./music";
export function Icon({ name }: { name: string }) {
  const i = p.indexOf(name.split(" · ")[0]);
  if (i === 14) return null;
  if (i < 0 || i > 16)
    return i === 17 ? <Library /> : i === 21 ? <Plus /> : <FileMusic />;
  return <img width="30" height="30" src={"/" + i + ".svg"} alt="" />;
}
