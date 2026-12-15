import { useEffect, useRef } from "react";
import * as T from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { particles, glow, haloTexture, globe } from "./materials";
import type { Match, Suggestion } from "./social";
import type { Quality } from "./cosmos";

export default function Chart({
  mode,
  match,
  stars,
  quality,
  select,
  fail,
}: {
  mode: string;
  match?: Match;
  stars: Suggestion[];
  quality: Quality;
  select: (s: string, i?: number) => void;
  fail: () => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const cb = useRef(select);
  cb.current = select;
  useEffect(() => {
    const container = box.current!;
    const canvas = document.createElement("canvas");
    const lost = (e: Event) => {
      e.preventDefault();
      fail();
    };
    canvas.addEventListener("webglcontextlost", lost);
    let renderer: T.WebGLRenderer;
    try {
      renderer = new T.WebGLRenderer({
        canvas,
        alpha: true,
        powerPreference: "low-power",
        antialias: false,
      });
    } catch {
      fail();
      return;
    }
    container.appendChild(canvas);
    const low = quality === "Low",
      high = quality === "High",
      motion = !matchMedia("(prefers-reduced-motion: reduce)").matches;
    const scene = new T.Scene(),
      camera = new T.PerspectiveCamera(47, 1, 0.04, 600),
      controls = new OrbitControls(camera, canvas);
    const sides: T.Group[] = [],
      spins: T.Object3D[] = [],
      targets: T.Mesh[] = [],
      labels: { body: T.Object3D; el: HTMLButtonElement; half: number }[] = [];
    const halo = haloTexture(),
      sphere = new T.SphereGeometry(1, low ? 16 : 28, low ? 12 : 18);
    const materials = new Map<string, T.MeshStandardMaterial>();
    const lines: { a: T.Object3D; b: T.Object3D; line: T.Line }[] = [];
    const orbit = new T.RingGeometry(0.995, 1.006, 96),
      pathmat = new T.MeshBasicMaterial({
        color: "#b2ddff",
        transparent: true,
        opacity: 0.26,
        side: T.DoubleSide,
      });
    const loader = new T.TextureLoader();
    let earth: T.Texture | undefined, cloud: T.Texture | undefined;
    renderer.setPixelRatio(
      Math.min(devicePixelRatio, low ? 0.8 : high ? 1.4 : 1),
    );
    camera.position.set(0, 2, 32);
    controls.enablePan = false;
    controls.enableDamping = true;
    controls.minDistance = 8;
    controls.maxDistance = 90;
    const ambient = new T.HemisphereLight("#c7d6ff", "#4f437f", 1.1),
      sun = new T.DirectionalLight("#fff2ef", 3.3);
    sun.position.set(-5, 7, 3);
    scene.add(ambient, sun);
    scene.add(particles(low ? 700 : 1800, "#b4d6ff", 948, true));
    function size() {
      const w = container.clientWidth || 1,
        h = container.clientHeight || 1;
      renderer.setSize(w, h);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      camera.position.setLength(30 / Math.min(1, camera.aspect));
    }
    const resize = new ResizeObserver(size);
    resize.observe(container);
    size();
    const curves: T.Points<T.BufferGeometry, T.ShaderMaterial>[] = [];
    function cloudDisk(color: string, seed: number, scale: number) {
      const group = new T.Group();
      scene.add(group);
      sides.push(group);
      const points = particles(low ? 4200 : high ? 15500 : 8500, color, seed);
      points.rotation.x = 0.75;
      points.scale.setScalar(scale);
      group.add(points);
      curves.push(points);
      group.add(glow(color, 19 * scale, halo, 0.54));
      return group;
    }
    function label(body: T.Object3D, name: string, i?: number) {
      const el = document.createElement("button");
      el.textContent = name;
      el.onclick = () => cb.current(name, i);
      container.appendChild(el);
      labels.push({ body, el, half: el.offsetWidth / 2 + 5 });
    }
    function dot(
      parent: T.Object3D,
      name: string,
      color: string,
      r: number,
      x: number,
      y: number,
      z: number,
      star: boolean,
      i?: number,
    ) {
      const k = color + star;
      if (!materials.has(k))
        materials.set(
          k,
          new T.MeshStandardMaterial({
            color,
            emissive: star ? color : "#110a1b",
            emissiveIntensity: star ? 1.5 : 0.16,
            roughness: 0.6,
          }),
        );
      const obj = new T.Mesh(sphere, materials.get(k)!);
      obj.position.set(x, y, z);
      obj.scale.setScalar(r);
      obj.userData = { name, i };
      targets.push(obj);
      parent.add(obj);
      obj.add(glow(color, star ? 10 : 4.6, halo, star ? 0.94 : 0.57));
      return obj;
    }
    function connect(a: T.Object3D, b: T.Object3D, color: string) {
      const geometry = new T.BufferGeometry();
      geometry.setAttribute(
        "position",
        new T.Float32BufferAttribute([0, 0, 0, 0, 0, 0], 3),
      );
      const line = new T.Line(
        geometry,
        new T.LineBasicMaterial({ color, transparent: true, opacity: 0.74 }),
      );
      line.frustumCulled = false;
      lines.push({ a, b, line });
      scene.add(line);
    }
    const m = match;
    if (mode === "Collision" && m) {
      const left = cloudDisk("#4cbdff", 32, 0.71),
        right = cloudDisk("#ff6bb7", 44, 0.71);
      const colors = ["#68dfff", "#ff91b0"];
      for (const [j, side] of [left, right].entries()) {
        const lib = j ? m.b : m.a;
        const unique = j ? m.artists.right : m.artists.left;
        unique.slice(0, low ? 10 : 20).forEach((id, i) => {
          const a = 2.4 * i + 0.3,
            r = 3 + Math.sqrt(i) * 1.4;
          const star = dot(
            side,
            lib.artists.get(id)!,
            colors[j],
            0.2,
            Math.cos(a) * r,
            Math.sin(a) * r * 0.73,
            Math.sin(i) * 2,
            true,
          );
          const orbitGroup = new T.Group();
          star.add(orbitGroup);
          spins.push(orbitGroup);
          const path = new T.Mesh(orbit, pathmat);
          path.scale.setScalar(3.4);
          orbitGroup.add(path);
          const song = [...lib.songs.values()].find(
            (t) => t.artist === lib.artists.get(id),
          );
          if (song)
            dot(orbitGroup, song.title, colors[j], 0.57, 3.4, 0, 0, false);
        });
      }
      for (const [j, ids] of [m.artists.shared, m.songs.shared].entries()) {
        ids.slice(0, low ? 9 : 18).forEach((id, i) => {
          const a = i * 2.4 + j * 1.3,
            r = 1.5 + Math.sqrt(i) * 1.36;
          const name = j ? m.a.songs.get(id)!.title : m.a.artists.get(id)!;
          const [p, q] = [left, right].map((parent, k) =>
            dot(
              parent,
              name,
              j ? "#ffe4a2" : colors[k],
              j ? 0.27 : 0.36,
              Math.cos(a) * r * (k ? -1 : 1),
              Math.sin(a) * r * 0.8,
              (j ? 2 : -1) + Math.sin(a),
              !j,
            ),
          );
          connect(p, q, j ? "#ffdb86" : "#71f4ff");
          if (i === 0) label(j ? q : p, name);
          if (j) for (const x of [p, q]) x.add(glow("#ffbf55", 8, halo, 0.98));
        });
      }
      m.genres.shared.slice(0, 5).forEach((k, i) => {
        const nebula = glow("#c696ff", 10, halo, 0.58);
        nebula.position.set(Math.sin(i) * 2, Math.cos(i) * 3, -2);
        scene.add(nebula);
        if (i === 0) label(nebula, m.a.genres.get(k)!);
      });
    } else if (mode === "Shared" && m) {
      cloudDisk("#8478fc", 66, 1.4);
      const center = m.topArtist || m.artists.shared[0];
      if (center) {
        const body = dot(
          scene,
          m.a.artists.get(center)!,
          "#ffc268",
          1.37,
          0,
          0,
          0,
          true,
        );
        label(body, body.userData.name);
      }
      let previous: T.Mesh | undefined;
      const system = new T.Group();
      system.rotation.x = 0.67;
      scene.add(system);
      m.songs.shared.slice(0, low ? 12 : 28).forEach((id, i) => {
        const ring = new T.Group();
        system.add(ring);
        ring.rotation.z = i * 2.4 + 0.32;
        spins.push(ring);
        const r =
          3 +
          7 * Math.sqrt(i / Math.max(1, Math.min(28, m.songs.shared.length)));
        const path = new T.Mesh(orbit, pathmat);
        path.scale.setScalar(r);
        ring.add(path);
        const fav = id === m.topSong;
        const body = dot(
          ring,
          m.a.songs.get(id)!.title,
          "#5fbff9",
          fav ? 0.88 : 0.43,
          r,
          0,
          0,
          false,
        );
        if (fav) {
          earth = loader.load("/earth.jpg");
          cloud = loader.load("/clouds.jpg");
          const material = globe(earth, cloud, 0, "#48cdff");
          (body as T.Mesh).material = material;
          label(body, body.userData.name);
        }
        if (previous) connect(previous, body, "#a8faff");
        previous = body;
      });
      [...m.songs.left.slice(0, 4), ...m.songs.right.slice(0, 4)].forEach(
        (id, i) => {
          const a = i * 2.4;
          dot(
            scene,
            (m.a.songs.get(id) || m.b.songs.get(id))!.title,
            "#ec86fc",
            0.23,
            Math.cos(a) * 10,
            Math.sin(a) * 8,
            -1,
            true,
          );
        },
      );
    } else {
      const disk = cloudDisk("#9e72ff", 39, 1.12);
      disk.rotation.z = 0.31;
      for (let i = 0; i < 11; i++) {
        const fog = glow(i % 2 ? "#16afff" : "#f062cf", 10, halo, 0.48);
        fog.position.set(Math.sin(i * 4) * 7, Math.sin(i * 3) * 4, -3);
        scene.add(fog);
      }
      let prev: T.Mesh | undefined;
      stars.slice(0, low ? 22 : 42).forEach((s, i) => {
        const angle = i * 2.4 - 0.25,
          r =
            2.4 + 7.6 * Math.sqrt(i / Math.max(1, Math.min(42, stars.length)));
        const star = s.kind === "artist",
          name = star ? s.artist : s.title;
        const b = dot(
          scene,
          name,
          star ? "#ffbf80" : "#69dcff",
          star ? 0.46 : 0.62,
          r * Math.cos(angle),
          r * Math.sin(angle) * 0.83,
          Math.sin(angle) * 1.4,
          star,
          i,
        );
        if (i < 6) label(b, name, i);
        if (prev && mode === "Playlists") connect(prev, b, "#92faff");
        prev = b;
      });
    }
    const ray = new T.Raycaster(),
      screen = new T.Vector2();
    let x = 0,
      y = 0;
    canvas.onpointerdown = (e) => {
      x = e.clientX;
      y = e.clientY;
    };
    canvas.onpointerup = (e) => {
      if (Math.hypot(x - e.clientX, y - e.clientY) > 6) return;
      const rect = canvas.getBoundingClientRect();
      screen.set(
        (2 * (e.clientX - rect.left)) / rect.width - 1,
        1 - (2 * (e.clientY - rect.top)) / rect.height,
      );
      ray.setFromCamera(screen, camera);
      const hit = ray.intersectObjects(targets, false)[0]?.object;
      if (hit) cb.current(hit.userData.name, hit.userData.i);
    };
    const start = performance.now(),
      v = new T.Vector3(),
      w = new T.Vector3();
    let frame = 0;
    function render(now: number) {
      const t = motion ? Math.max(0, (now - start) / 1000) : 0;
      const end = motion ? Math.min(t / 4.2, 1) : 1;
      if (mode === "Collision" && m)
        sides.forEach((s, i) => {
          s.position.set(
            (i ? 1 : -1) * (5.45 + 7 * (1 - end) ** 3),
            (i ? 1 : -1) * Math.sin(end * Math.PI) * 2,
            0,
          );
        });
      curves.forEach((p, i) => {
        p.rotation.z = t * 0.052 * (i ? -1 : 1);
        p.material.uniforms.scale.value = canvas.height * 0.75;
      });
      spins.forEach(
        (o, i) => (o.rotation.z = i * 2.4 + 0.32 + t * (0.08 + (i % 4) * 0.04)),
      );
      controls.update();
      camera.updateMatrixWorld();
      for (const { a, b, line } of lines) {
        a.getWorldPosition(v);
        b.getWorldPosition(w);
        const p = line.geometry.getAttribute("position");
        p.setXYZ(0, v.x, v.y, v.z);
        p.setXYZ(1, w.x, w.y, w.z);
        p.needsUpdate = true;
      }
      const shown: { x: number; y: number; half: number }[] = [];
      const viewWidth = container.clientWidth,
        h = container.clientHeight;
      for (const { body, el, half } of labels) {
        body.getWorldPosition(v).project(camera);
        const x = ((1 + v.x) * viewWidth) / 2,
          y = ((1 - v.y) * h) / 2;
        el.hidden =
          v.z > 1 ||
          v.z < -1 ||
          x < half ||
          x > viewWidth - half ||
          shown.some(
            (b) => Math.abs(b.y - y) < 34 && Math.abs(b.x - x) < b.half + half,
          );
        if (el.hidden) continue;
        shown.push({ x, y, half });
        el.style.left = (1 + v.x) * 50 + "%";
        el.style.top = (1 - v.y) * 50 + "%";
      }
      renderer.render(scene, camera);
      frame = requestAnimationFrame(render);
    }
    frame = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      controls.dispose();
      canvas.removeEventListener("webglcontextlost", lost);
      const cleanup = new Set<T.Material | T.BufferGeometry>([
        sphere,
        orbit,
        pathmat,
        ...materials.values(),
      ]);
      scene.traverse((obj) => {
        if (
          obj instanceof T.Mesh ||
          obj instanceof T.Line ||
          obj instanceof T.Points ||
          obj instanceof T.Sprite
        ) {
          if (!(obj instanceof T.Sprite)) cleanup.add(obj.geometry);
          cleanup.add(obj.material);
        }
      });
      cleanup.forEach((r) => r.dispose());
      halo.dispose();
      earth?.dispose();
      cloud?.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      labels.forEach((l) => l.el.remove());
      canvas.remove();
    };
  }, [mode, match, stars, quality]);
  return <div className="map4" ref={box} />;
}
