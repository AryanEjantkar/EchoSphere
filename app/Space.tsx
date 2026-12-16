import { extras } from "./effects";
import { hue } from "./atlas";
import { Canvas, useFrame, useLoader, useThree } from "@react-three/fiber";
import { useEffect, useRef, Suspense } from "react";
import * as T from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { limits, type SceneProps, type View } from "./cosmos";
import { particles, globe, glow, haloTexture } from "./materials";

type Node = { object: T.Object3D; view: View; name: string; distance: number };
const origin = new T.Vector3();
function World({
  tracks,
  galaxies,
  view,
  go,
  quality,
  burst,
  mission,
  fallback,
}: SceneProps) {
  const { scene, camera, gl } = useThree();
  const [earth, cloud] = useLoader(T.TextureLoader, [
    "/earth.jpg",
    "/clouds.jpg",
  ]);
  const update = useRef<(dt: number) => void>(() => {});
  const current = useRef({ view, go, burst, mission });
  current.current = { view, go, burst, mission };
  const selected = galaxies.find((g) => g.ids.includes(view.index));
  const cap = limits[quality];
  const rebuild =
    galaxies.length > 12 ||
    galaxies.some((g) => g.artists.size > cap.systems || g.ids.length > 18);
  const windowIndex = rebuild ? view.index : 0;
  const expanded = useRef(false);
  const lastTarget = useRef(new T.Vector3());
  useEffect(() => {
    const canvas = gl.domElement,
      parent = canvas.closest(".cosmic")!,
      labels = parent.querySelector(".labels")!;
    const controls = new OrbitControls(camera, canvas);
    controls.target.copy(lastTarget.current);
    controls.enableDamping = true;
    controls.dampingFactor = 0.085;
    controls.enablePan = false;
    controls.zoomSpeed = 0.72;
    const root = new T.Group(),
      halo = haloTexture(),
      nodes: Node[] = [],
      spins: T.Object3D[] = [],
      rotors: T.Object3D[] = [],
      maps: T.ShaderMaterial[] = [],
      dust: ReturnType<typeof particles>[] = [];
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const sky = particles(cap.stars, "#bdcfff", 111, true);
    const flash = glow("#eccaff", 95, halo, 1);
    scene.add(root, sky, flash);
    cloud.wrapS = T.RepeatWrapping;
    cloud.wrapT = T.RepeatWrapping;
    const geometries = new Map<number, T.SphereGeometry>();
    const farStars: T.Mesh[] = [];
    function body(
      parent: T.Object3D,
      r: number,
      kind: number,
      color: string,
      target: View,
      name: string,
      distance: number,
    ) {
      const seg =
        kind === 0 ? cap.segments * 2 : kind === 1 ? 24 : cap.segments;
      const mat = globe(earth, cloud, kind, color);
      const object = new T.Mesh(
        geometries.get(seg) ?? new T.SphereGeometry(1, seg, seg / 2),
        mat,
      );
      geometries.set(seg, object.geometry);
      object.scale.setScalar(r);
      parent.add(object);
      maps.push(mat);
      rotors.push(object);
      object.add(
        glow(color, kind === 1 ? 12 : 3.4, halo, kind === 1 ? 0.99 : 0.75),
      );
      nodes.push({ object, view: target, name, distance });
      return object;
    }
    const home = body(
      root,
      3.6,
      0,
      "#469fff",
      { level: "home", index: 0 },
      "Home",
      11.8,
    );
    home.rotation.y = -1.9;
    home.rotation.z = -0.24;
    home.add(glow("#3278fc", 6.4, halo, 0.48));
    const shown = galaxies.slice(0, 12);
    if (selected && !shown.includes(selected)) shown[11] = selected;
    const wide = shown.length > 6;
    shown.forEach((g, j) => {
      const disk = new T.Group(),
        theta = (2 * Math.PI * j) / shown.length + 0.53;
      const portrait = canvas.clientHeight > canvas.clientWidth;
      const radius = wide ? 39 : 23;
      disk.position.set(
        Math.cos(theta) * radius * (portrait ? 0.64 : 1),
        Math.sin(theta) * radius * (portrait ? 1 : 0.64),
        -6 + Math.sin(j * 4) * 4,
      );
      disk.rotation.set(0.82 + Math.sin(j) * 0.25, 0.28 * Math.cos(j), theta);
      root.add(disk);
      const spiral = particles(
        Math.floor(cap.particles / shown.length),
        g.color,
        j + 36,
      );
      dust.push(spiral);
      disk.add(
        spiral,
        glow(g.color, 25, halo, 0.63),
        glow("#fff2da", 5, halo, 0.87),
      );
      nodes.push({
        object: disk,
        view: { level: "galaxy", index: g.ids[0] },
        name: g.name,
        distance: 26,
      });
      let artists = [...g.artists.values()];
      const found = artists.find((ids) => ids.includes(windowIndex));
      artists = artists.slice(0, cap.systems);
      if (found && !artists.includes(found))
        artists[artists.length - 1] = found;
      artists.forEach((ids, k) => {
        const system = new T.Group(),
          r = 3.6 + 5.6 * Math.sqrt(k / Math.max(1, artists.length - 1)),
          a = k * 2.4 + 0.6;
        system.position.set(Math.cos(a) * r, Math.sin(a) * r, 0.6);
        disk.add(system);
        system.userData.tracks = ids;
        const i = ids[0],
          star = body(
            system,
            0.45,
            1,
            ["#ffac44", "#80caff", "#ff7345"][k % 3],
            { level: "system", index: i },
            tracks[i].artist,
            8.7,
          );
        farStars.push(star);
        star.add(glow("#fff6cd", 6.2, halo, 0.85));
        if (rebuild && !ids.includes(windowIndex)) return;
        const planets = ids.slice(0, 18);
        if (ids.includes(windowIndex) && !planets.includes(windowIndex))
          planets[17] = windowIndex;
        planets.forEach((id, l) => {
          const orbit = new T.Group(),
            d = 1.28 + (l * 1.52) / Math.max(1, planets.length - 1);
          system.add(orbit);
          orbit.rotation.z = l * 2.4 + 0.15;
          spins.push(orbit);
          const path = new T.Mesh(
            new T.RingGeometry(d - 0.006, d + 0.006, 96),
            new T.MeshBasicMaterial({
              color: "#bdd5ff",
              transparent: true,
              opacity: 0.34,
              side: T.DoubleSide,
              depthWrite: false,
            }),
          );
          orbit.add(path);
          const size = Math.min(
            0.24,
            0.13 + Math.log1p(tracks[id].times.size) * 0.022,
          );
          const planet = body(
            orbit,
            size,
            2,
            hue(tracks[id].uid),
            { level: "planet", index: id },
            tracks[id].title,
            size * 4.25,
          );
          planet.position.x = d;
          planet.rotation.z =
            [...tracks[id].uid].reduce(
              (a, c) => (a * 31 + c.charCodeAt(0)) % 628,
              0,
            ) / 100;
          if (tracks[id].albums.size) {
            const ring = new T.Mesh(
              new T.RingGeometry(1.12, 1.28, 48),
              new T.MeshBasicMaterial({
                color: hue([...tracks[id].albums.values()][0]),
                side: T.DoubleSide,
                transparent: true,
                opacity: 0.67,
              }),
            );
            ring.name = "systemAlbum";
            ring.rotation.x = 1.12;
            planet.add(ring);
          }
        });
      });
    });
    const extra = extras(
      root,
      nodes,
      tracks,
      camera,
      canvas,
      halo,
      () => current.current.mission,
    );
    const tags = nodes.map((n) => {
      const el = document.createElement("button");
      el.textContent = n.name;
      el.hidden = true;
      el.onclick = () => current.current.go(n.view);
      labels.appendChild(el);
      return el;
    });
    let lastAspect = 0,
      t = 0,
      start = 0,
      lastBurst = current.current.burst,
      previous: View | undefined,
      flight = 0,
      moving = false,
      visible: Node[] = [];
    const from = new T.Vector3(),
      to = new T.Vector3(),
      target = new T.Vector3(),
      offset = new T.Vector3(),
      startTarget = new T.Vector3(),
      projected = new T.Vector3();
    const ray = new T.Raycaster(),
      mouse = new T.Vector2();
    let x = 0,
      y = 0;
    function down(e: PointerEvent) {
      x = e.clientX;
      y = e.clientY;
    }
    function hit(e: PointerEvent) {
      if (Math.hypot(x - e.clientX, y - e.clientY) > 6) return;
      if (extra.pick(e)) return;
      const rect = canvas.getBoundingClientRect();
      mouse.set(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        1 - ((e.clientY - rect.top) / rect.height) * 2,
      );
      ray.setFromCamera(mouse, camera);
      let best: Node | undefined,
        score = Infinity;
      for (const n of visible) {
        n.object.getWorldPosition(projected);
        const d = ray.ray.distanceToPoint(projected);
        const limit =
          n.view.level === "galaxy"
            ? 10
            : n.view.level === "home"
              ? 3.6
              : n.view.level === "system"
                ? 0.75
                : 0.35;
        if (d < limit && d / limit < score) {
          best = n;
          score = d / limit;
        }
      }
      if (best) current.current.go(best.view);
    }
    function key(e: KeyboardEvent) {
      if ((e.target as HTMLElement).matches("input,select,textarea")) return;
      const v = camera.position.clone().sub(controls.target);
      if (["ArrowRight", "ArrowLeft", "ArrowUp", "ArrowDown"].includes(e.key)) {
        v.applyAxisAngle(
          e.key.includes("ArrowL") || e.key === "ArrowRight"
            ? new T.Vector3(0, 1, 0)
            : new T.Vector3(1, 0, 0),
          ["ArrowRight", "ArrowUp"].includes(e.key) ? 0.12 : -0.12,
        );
      } else if (["+", "=", "-"].includes(e.key))
        v.multiplyScalar(e.key === "-" ? 1.15 : 0.87);
      else return;
      e.preventDefault();
      camera.position.copy(controls.target).add(v);
    }
    function lost(e: Event) {
      e.preventDefault();
      fallback();
    }
    canvas.addEventListener("webglcontextlost", lost);
    canvas.addEventListener("pointerdown", down);
    canvas.addEventListener("pointerup", hit);
    window.addEventListener("keydown", key);
    if (camera.position.lengthSq() === 0)
      camera.position.set(0, 0, wide ? 143 : 95);
    const pointsGeo = new T.BufferGeometry();
    const starPositionsBuffer = new T.BufferAttribute(
      new Float32Array(farStars.length * 3),
      3,
    );
    pointsGeo.setAttribute("position", starPositionsBuffer);
    const lod = new T.Points(
      pointsGeo,
      new T.PointsMaterial({
        size: 0.94,
        color: "#ffe7bd",
        transparent: true,
        map: halo,
        blending: T.AdditiveBlending,
        depthWrite: false,
      }),
    );
    lod.frustumCulled = false;
    lod.raycast = () => {};
    scene.add(lod);
    let delayed = 0;
    update.current = (dt) => {
      const { view: v, burst: b } = current.current;
      t += Math.min(dt, 0.1);
      if (b !== lastBurst) {
        start = t;
        lastBurst = b;
      }
      const bang =
        reduced || (expanded.current && b === 0)
          ? 1
          : Math.min(1, (t - start) / 2.15);
      if (bang === 1) expanded.current = true;
      flash.visible = bang < 0.85;
      flash.material.opacity = 2.5 * (1 - bang) ** 4;
      flash.scale.setScalar(40 + bang * 135);
      root.scale.setScalar(Math.max(0.001, 1 - (1 - bang) ** 4));
      if (!reduced) {
        for (const o of rotors) o.rotation.y += dt * 0.086;
        spins.forEach((o, i) => (o.rotation.z += dt * (0.12 + 0.04 * (i % 4))));
        dust.forEach((o) => (o.parent!.rotation.z += dt * 0.024));
      }
      maps.forEach((m) => (m.uniforms.t.value = t));
      dust.forEach((o) => {
        o.material.uniforms.scale.value = canvas.height * root.scale.x;
        o.material.uniforms.fade.value =
          v.level === "planet" ? 0.035 : v.level === "system" ? 0.13 : 1;
      });
      root.updateMatrixWorld(true);
      const active = nodes.find(
        (n) => n.view.level === v.level && n.view.index === v.index,
      );
      if (active) active.object.getWorldPosition(to);
      else to.copy(origin);
      const aspect = (camera as T.PerspectiveCamera).aspect;
      if (previous !== v || lastAspect !== aspect) {
        lastAspect = aspect;
        previous = v;
        flight = t;
        moving = true;
        from.copy(camera.position);
        startTarget.copy(controls.target);
        controls.enabled = false;
        controls.minDistance = 0.05;
        controls.maxDistance = 500;
        visible = nodes.filter((n) =>
          v.level === "overview"
            ? ["home", "galaxy"].includes(n.view.level)
            : v.level === "galaxy"
              ? n.view.level === "system" &&
                n.object.parent?.parent === active?.object
              : v.level === "system"
                ? n.view.level === "planet" &&
                  n.object.parent?.parent === active?.object.parent
                : false,
        );
        nodes.forEach((n, i) => {
          tags[i].hidden = !visible.includes(n);
          if (n.view.level === "galaxy") {
            for (const child of n.object.children)
              if (child instanceof T.Sprite) {
                child.material.opacity =
                  v.level === "planet"
                    ? 0.025
                    : v.level === "system"
                      ? 0.12
                      : child.scale.x > 10
                        ? 0.63
                        : 0.87;
              }
          }
          if (n.view.level === "system")
            n.object.visible = v.level !== "planet";
          if (n.view.level === "planet") {
            n.object.parent!.children[0].visible = v.level !== "planet";
            const band = n.object.getObjectByName("systemAlbum");
            if (band) band.visible = v.level === "system";
          }
          if (n.view.level === "planet")
            n.object.parent!.visible =
              ["system", "planet"].includes(v.level) &&
              n.object.parent!.parent ===
                (v.level === "system"
                  ? active?.object.parent
                  : active?.object.parent?.parent);
        });
      }
      const distance =
        (active?.distance || (wide ? 86 : 56)) *
        Math.max(
          1,
          (v.level === "overview"
            ? canvas.clientHeight > canvas.clientWidth
              ? 0.9
              : 1.27
            : 1) / aspect,
        );
      const piloting = extra.flight(Math.min(0.07, dt));
      if (piloting) {
        controls.enabled = false;
        moving = false;
        camera
          .getWorldDirection(controls.target)
          .multiplyScalar(4)
          .add(camera.position);
      } else if (!moving && !controls.enabled) {
        previous = undefined;
      } else if (moving) {
        const f = reduced ? 1 : Math.min(1, (t - flight) / 1.65),
          ease = f * f * (3 - 2 * f);
        target.copy(to);
        target.z += distance;
        camera.position.lerpVectors(from, target, ease);
        if (current.current.mission.portal && !reduced) {
          camera.position.y += Math.sin(f * Math.PI) * 3;
          flash.visible = true;
          flash.material.color.set("#60bbff");
          flash.material.opacity = Math.sin(f * Math.PI) ** 6;
          flash.position.copy(camera.position).lerp(to, 0.32);
          flash.scale.setScalar(distance * 1.7);
        } else {
          flash.position.set(0, 0, 0);
          flash.material.color.set("#eccaff");
        }
        controls.target.lerpVectors(startTarget, to, ease);
        if (f === 1) {
          moving = false;
          controls.enabled = true;
          controls.minDistance = distance * 0.49;
          controls.maxDistance = distance * 2.25;
        }
      } else {
        offset.subVectors(to, controls.target);
        controls.target.copy(to);
        camera.position.add(offset);
      }
      if ((!piloting && controls.enabled) || moving) controls.update();
      camera.updateMatrixWorld();
      const far =
        v.level === "overview" &&
        !current.current.mission.free &&
        camera.position.length() > 65 &&
        quality !== "High";
      lod.visible = far;
      farStars.forEach((star, i) => {
        star.visible = !far;
        if (far) {
          const p = star.matrixWorld.elements;
          starPositionsBuffer.setXYZ(i, p[12], p[13], p[14]);
        }
      });
      if (far) starPositionsBuffer.needsUpdate = true;
      if (dt > 0.038 && quality === "Medium" && ++delayed === 40) {
        gl.setPixelRatio(Math.min(0.84, gl.getPixelRatio()));
        dust.forEach((o) =>
          o.geometry.setDrawRange(
            0,
            Math.floor(o.geometry.attributes.position.count * 0.7),
          ),
        );
      }
      extra.draw(v, active, Math.min(0.1, dt), reduced, flight);
      visible.forEach((n) => {
        const tag = tags[nodes.indexOf(n)];
        n.object.getWorldPosition(projected).project(camera);
        const top = ((1 - projected.y) * canvas.clientHeight) / 2;
        tag.hidden =
          bang < 0.5 || projected.z > 1 || projected.z < -1 || top < 5;
        tag.style.transform =
          "translate(-50%,0) translate(" +
          Math.round(((projected.x + 1) * canvas.clientWidth) / 2) +
          "px," +
          Math.round(top + (v.level === "overview" ? 32 : 18)) +
          "px)";
      });
    };
    return () => {
      scene.remove(lod);
      lod.geometry.dispose();
      lod.material.dispose();
      extra.dispose();
      lastTarget.current.copy(controls.target);
      controls.dispose();
      canvas.removeEventListener("webglcontextlost", lost);
      canvas.removeEventListener("pointerdown", down);
      canvas.removeEventListener("pointerup", hit);
      window.removeEventListener("keydown", key);
      tags.forEach((e) => e.remove());
      scene.remove(root, sky, flash);
      flash.material.dispose();
      for (const tree of [root, sky])
        tree.traverse((obj) => {
          if (
            obj instanceof T.Mesh ||
            obj instanceof T.Points ||
            obj instanceof T.Sprite
          ) {
            if (!(obj instanceof T.Sprite)) obj.geometry.dispose();
            obj.material.dispose();
          }
        });
      halo.dispose();
    };
  }, [tracks, quality, windowIndex]);
  useFrame((_, dt) => update.current(dt));
  return null;
}
export default function Space(props: SceneProps) {
  return (
    <div className="cosmic">
      <div className="labels" />
      <Canvas
        dpr={Math.min(devicePixelRatio, limits[props.quality].pixels)}
        gl={{ alpha: true, antialias: false, powerPreference: "low-power" }}
        camera={{ position: [0, 0, 95], fov: 50, near: 0.015, far: 750 }}
      >
        <Suspense fallback={null}>
          <World {...props} />
        </Suspense>
      </Canvas>
    </div>
  );
}
