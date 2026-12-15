import { trend } from "./trend";
self.onmessage = ({ data: { data, span } }) =>
  self.postMessage(trend(data, span[0], span[1]));
