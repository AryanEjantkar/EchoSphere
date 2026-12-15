import { useRef, useEffect } from "react";
import * as T from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { particles, globe, glow, haloTexture } from "./materials";
import { summarize, type Frame } from "./history";
import type { Quality } from "./cosmos";
const colors = [
  "#75d7ff",
  "#ffae75",
  "#c192ff",
  "#79e4cd",
  "#ff81af",
  "#8ba1ff",
];
function hash(s: string) {
  let n = 5381;
  for (const c of s) n = (n * 33 + c.charCodeAt(0)) >>> 0;
  return n;
}
type Props = {
  data: Frame;
  quality: Quality;
  focus: string;
  eclipse: number;
  select: (s: string) => void;
  fail: () => void;
  paths: string[][];
};
export default function Epoch(props: Props) {
  const host = useRef<HTMLDivElement>(null),
    ref = useRef(props);
  ref.current = props;
  useEffect(() => {
    const el = host.current!,
      canvas = document.createElement("canvas");
    let gl: T.WebGLRenderer;
    try {
      gl = new T.WebGLRenderer({ canvas, alpha: true, antialias: false });
    } catch {
      props.fail();
      return;
    }
    el.append(canvas);
    const scene = new T.Scene(),
      cam = new T.PerspectiveCamera(45, 1, 0.05, 600),
      ctrl = new OrbitControls(cam, canvas),
      low = props.quality === "Low",
      reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    ctrl.enablePan = false;
    ctrl.minDistance = 3;
    ctrl.maxDistance = 140;
    const halo = haloTexture(),
      loader = new T.TextureLoader(),
      earth = loader.load("/earth.jpg"),
      cloud = loader.load("/clouds.jpg");
    const sphere = new T.SphereGeometry(1, low ? 18 : 32, 20),
      sun = globe(earth, cloud, 1, "#ffcb72"),
      home = globe(earth, cloud, 0, "#86d7ff"),
      world = globe(earth, cloud, 2, "#95aeff");
    const sky = particles(low ? 750 : 1900, "#e1e6ff", 111, true);
    scene.add(sky);
    const budget = low ? 1200 : props.quality === "High" ? 4300 : 2400;
    const spirals = colors.map((color, i) => {
      const p = particles(budget, color, 50 + i);
      p.rotation.set(0.85, 0.15, i * 1.4);
      p.add(glow(color, 23, halo, 0.72), glow("#ffe5fa", 4, halo, 0.9));
      p.scale.setScalar(0.001);
      scene.add(p);
      return p;
    });
    const slots = new Map<string, number>(),
      nodes = new Map<string, T.Mesh>(),
      labels = new Map<T.Object3D, HTMLButtonElement>();
    const corona = glow("#ffd688", 6, halo, 0.99),
      shade = new T.Mesh(sphere, new T.MeshBasicMaterial({ color: 0x080519 }));
    shade.add(glow("#ff9466", 5, halo, 0.58));
    scene.add(shade);
    const line = new T.LineSegments(
      new T.BufferGeometry(),
      new T.LineBasicMaterial({
        color: 0xa3fdff,
        transparent: true,
        opacity: 0.9,
      }),
    );
    line.frustumCulled = false;
    scene.add(line);
    function tag(body: T.Object3D, name: string) {
      let e = labels.get(body);
      if (!e) {
        e = document.createElement("button");
        el.append(e);
        labels.set(body, e);
      }
      e.textContent = name;
      e.onclick = () => ref.current.select(name);
    }
    const dest = new T.Vector3(),
      to = new T.Vector3(),
      tmp = new T.Vector3();
    let last: Frame,
      focus = "",
      anim = 0,
      stamp = 0,
      pulse = 0,
      token = 0,
      frame = 0,
      slow = 0,
      wide = 60,
      eclipseBody: T.Mesh | undefined,
      homeBody: T.Mesh | undefined;
    function resize() {
      cam.aspect = el.clientWidth / Math.max(1, el.clientHeight);
      wide = 56 / Math.min(1, cam.aspect / 1.36);
      cam.updateProjectionMatrix();
      gl.setPixelRatio(Math.min(low ? 0.85 : 1, devicePixelRatio));
      gl.setSize(el.clientWidth, el.clientHeight);
      focus = "resize";
    }
    resize();
    cam.position.z = wide;
    const ro = new ResizeObserver(resize);
    ro.observe(el);
    function refresh(data: Frame) {
      last = data;
      focus = "refresh";
      eclipseBody = undefined;
      homeBody = undefined;
      const s = summarize(data),
        groups = new Map<string, number>();
      nodes.forEach((b) => (b.userData.size = 0));
      spirals.forEach((p) => {
        p.userData.size = 0;
        const e = labels.get(p);
        if (e) e.hidden = true;
      });
      for (const t of data.items) {
        const g = t.genre || "Untagged";
        groups.set(g, (groups.get(g) || 0) + Math.max(1, t.plays));
      }
      const top = [...groups].sort((a, b) => b[1] - a[1]).slice(0, low ? 4 : 6);
      for (const k of slots.keys())
        if (!top.some(([name]) => name === k)) slots.delete(k);
      const featured = [
        s.song,
        data.items.find((t) => t.artist === s.artist),
      ].filter(Boolean);
      for (const song of featured) {
        const k = song.genre || "Untagged";
        if (!top.some(([g]) => g === k)) {
          const remove = top.findLastIndex(
            ([g]) => !featured.some((t) => (t.genre || "Untagged") === g),
          );
          if (remove >= 0) top[remove] = [k, groups.get(k)];
        }
      }
      for (const k of slots.keys())
        if (!top.some(([name]) => name === k)) slots.delete(k);
      for (const [name, n] of top) {
        if (!slots.has(name))
          slots.set(
            name,
            spirals.findIndex((_, i) => ![...slots.values()].includes(i)),
          );
        const i = slots.get(name)!,
          p = spirals[i],
          a = [0.55, 3.69, 5.56, 2.43, 0, 3.14][i];
        p.position.set(
          Math.cos(a) * (i > 3 ? 24 : 15),
          Math.sin(a) * 16,
          -6 + i * 0.4,
        );
        p.userData.size = 0.68 + Math.min(0.54, Math.log1p(n) * 0.095);
        tag(p, name);
      }
      function body(
        id: string,
        name: string,
        pos: T.Vector3,
        size: number,
        mat: T.ShaderMaterial,
      ) {
        let b = nodes.get(id);
        if (!b) {
          b = new T.Mesh(sphere, mat);
          b.scale.setScalar(0.001);
          nodes.set(id, b);
          scene.add(b);
        }
        b.material = mat;
        b.userData = { size, name };
        b.position.copy(pos);
        return b;
      }
      const systems = new Map<string, T.Mesh>(),
        points = new Map<string, T.Vector3>();
      for (const t of new Set([...featured, ...data.items])) {
        const g = t.genre || "Untagged",
          i = slots.get(g);
        if (i === undefined) continue;
        const id = JSON.stringify([g, t.artist]),
          h = hash(id),
          r = 2 + (h % 55) / 10;
        let star = systems.get(id);
        if (!star) {
          if (systems.size >= (low ? 16 : 34)) continue;
          const p = spirals[i].position
            .clone()
            .add(
              new T.Vector3(
                Math.cos(h) * r,
                Math.sin(h) * r * 0.62,
                1 + (h % 4),
              ),
            );
          star = body(
            id,
            t.artist,
            p,
            0.39 +
              Math.min(
                0.68,
                Math.log1p(s.artists.find((a) => a[0] === t.artist)?.[1] || 0) *
                  0.14,
              ),
            sun,
          );
          if (!star.children.length) star.add(corona.clone());
          systems.set(id, star);
        }
        const song = JSON.stringify([t.artist, t.title]),
          k = hash(song),
          isHome = t === s.song;
        const b = body(
          id + song,
          t.title,
          star.position
            .clone()
            .add(new T.Vector3(1.9 * Math.cos(k), 1.9 * Math.sin(k), 1.3)),
          isHome ? 0.83 : 0.19 + Math.min(0.42, Math.log1p(t.plays) * 0.09),
          isHome ? home : world,
        );
        if (isHome) homeBody = b;
        if (s.eclipse && !eclipseBody) {
          if (s.song.plays >= s.total * 0.6) eclipseBody = homeBody;
          else if (t.artist === s.artist) eclipseBody = star;
        }
        points.set(song, b.position);
        if (points.size >= (low ? 30 : 75)) break;
      }
      const coords: number[] = [];
      for (const list of ref.current.paths) {
        let prev: T.Vector3;
        for (const title of list) {
          const p = points.get(title);
          if (!p) continue;
          if (prev) coords.push(...prev.toArray(), ...p.toArray());
          prev = p;
        }
      }
      line.geometry.dispose();
      line.geometry = new T.BufferGeometry();
      line.geometry.setAttribute(
        "position",
        new T.Float32BufferAttribute(coords, 3),
      );
      for (const [id, b] of nodes)
        if (!b.userData.size && nodes.size > 165) {
          scene.remove(b);
          nodes.delete(id);
        }
    }
    const ray = new T.Raycaster();
    function hit(e: MouseEvent) {
      const r = canvas.getBoundingClientRect();
      ray.setFromCamera(
        new T.Vector2(
          ((e.clientX - r.left) / r.width) * 2 - 1,
          1 - ((e.clientY - r.top) / r.height) * 2,
        ),
        cam,
      );
      const b = ray.intersectObjects(
        [...nodes.values()].filter((b) => b.userData.size),
        false,
      )[0]?.object;
      ref.current.select(b?.userData.name || "");
    }
    canvas.addEventListener("click", hit);
    const lost = (e: Event) => {
      e.preventDefault();
      props.fail();
    };
    canvas.addEventListener("webglcontextlost", lost);
    function render(now: number) {
      const p = ref.current,
        dt = Math.min(0.1, (now - stamp) / 1000);
      stamp = now;
      if (last !== p.data) refresh(p.data);
      if (p.eclipse !== token) {
        pulse = now;
        token = p.eclipse;
        focus = "replay";
      }
      const phase = (now - pulse) / 5000,
        active = token > 0 && phase < 1;
      if (focus !== p.focus) {
        focus = p.focus;
        const obj = active
          ? eclipseBody
          : focus === "Home"
            ? homeBody
            : slots.has(focus)
              ? spirals[slots.get(focus)!]
              : [...nodes.values()].find(
                  (n) => n.userData.size && n.userData.name === focus,
                );
        to.copy(obj?.position || new T.Vector3());
        dest.copy(to);
        dest.z += obj ? (obj instanceof T.Mesh ? 6 : 27) : wide;
        anim = 1;
      }
      if (anim > 0) {
        const step = reduce ? 1 : Math.min(1, dt * 5);
        cam.position.lerp(dest, step);
        ctrl.target.lerp(to, step);
        anim -= reduce ? 1 : dt;
      }
      ctrl.update();
      shade.visible = !!active && !!eclipseBody;
      if (shade.visible) {
        shade.position.copy(eclipseBody.position);
        shade.position.z += 1.3;
        shade.position.x += reduce ? 0 : (phase - 0.5) * 4;
        shade.scale.setScalar(0.81 * eclipseBody.scale.x);
      }
      for (const mat of [home, sun, world])
        if (!reduce) mat.uniforms.t.value = now * 0.001;
      const ease = reduce ? 1 : Math.min(1, dt * 4);
      function scale(b: T.Object3D) {
        const n = b.scale.x + (b.userData.size - b.scale.x) * ease;
        b.scale.setScalar(n);
        b.visible = n > 0.01;
      }
      nodes.forEach((b) => {
        scale(b);
        if (!reduce) b.rotation.y += dt * 0.15;
      });
      if (dt > 0.037 && slow < 40) slow++;
      for (const b of spirals) {
        scale(b);
        if (!reduce) b.rotation.z += dt * 0.038;
        b.geometry.setDrawRange(0, slow >= 40 ? budget * 0.55 : budget);
        b.material.uniforms.scale.value = canvas.height * b.scale.x * 1.65;
      }
      gl.render(scene, cam);
      for (const [b, e] of labels) {
        tmp.copy(b.position).project(cam);
        e.hidden =
          !b.userData.size ||
          Math.abs(tmp.x) > 0.86 ||
          Math.abs(tmp.y) > 0.72 ||
          tmp.z > 1 ||
          tmp.z < -1 ||
          !!focus;
        if (!e.hidden) {
          e.style.left = (1 + tmp.x) * 50 + "%";
          e.style.top = (1 - tmp.y) * 50 + "%";
        }
      }
      frame = requestAnimationFrame(render);
    }
    frame = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(frame);
      ro.disconnect();
      canvas.removeEventListener("webglcontextlost", lost);
      canvas.removeEventListener("click", hit);
      ctrl.dispose();
      const resources = new Set<any>([
        sphere,
        sun,
        home,
        world,
        halo,
        earth,
        cloud,
        corona.material,
      ]);
      scene.traverse((o: any) => {
        if (o.geometry) resources.add(o.geometry);
        if (o.material) resources.add(o.material);
      });
      resources.forEach((x) => x.dispose());
      labels.forEach((e) => e.remove());
      gl.dispose();
      gl.forceContextLoss();
      canvas.remove();
    };
  }, [props.quality]);
  return <div className="map4" ref={host} />;
}
