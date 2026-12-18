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
  homeScene,
  fallback,
}: SceneProps) {
  const { scene, camera, gl } = useThree();
  const [earth, cloud] = useLoader(T.TextureLoader, [
    "/earth.jpg",
    "/clouds.jpg",
  ]);
  const update = useRef<(dt: number) => void>(() => {});
  const current = useRef({ view, go, burst, mission, homeScene });
  current.current = { view, go, burst, mission, homeScene };
  const selected = galaxies.find((g) => g.ids.includes(view.index));
  const cap = limits[quality];
  const rebuild =
    galaxies.length > 12 ||
    galaxies.some((g) => g.artists.size > cap.systems || g.ids.length > 18);
  const detailLevel = view.level === "system" || view.level === "planet";
  const windowIndex = detailLevel ? view.index : -1;
  const activeDisk =
    view.level === "overview" || view.level === "home" ? undefined : selected;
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
    let disposed = false;
    const textures: T.Texture[] = [];
    async function paint(mat: T.ShaderMaterial, file: File) {
      try {
        const image = await createImageBitmap(file);
        if (disposed) {
          image.close();
          return;
        }
        const size =
          view.level === "planet"
            ? quality === "Low"
              ? 512
              : 1024
            : quality === "High"
              ? 256
              : 128;
        const factor = Math.min(1, size / Math.max(image.width, image.height));
        const tile = document.createElement("canvas");
        tile.width = Math.max(1, Math.round(factor * image.width));
        tile.height = Math.max(1, Math.round(factor * image.height));
        tile.getContext("2d")!.drawImage(image, 0, 0, tile.width, tile.height);
        image.close();
        const texture = new T.CanvasTexture(tile);
        textures.push(texture);
        mat.uniforms.cover.value = texture;
        mat.uniforms.ratio.value = tile.width / tile.height;

        labels.setAttribute("data-textures", String(textures.length));
      } catch {
        /* Leave procedural material active for unreadable files. */
      }
    }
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
        kind === 0
          ? cap.segments * 2
          : kind === 1
            ? 24
            : mission.atmosphere
              ? 64
              : cap.segments;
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

    if (view.level === "home" && homeScene) {
      const portrait = canvas.clientWidth < canvas.clientHeight;
      home.position.set(portrait ? -3 : -5, portrait ? 3 : 0, 0);
      home.scale.setScalar(2.55);
      const earth = nodes[0];
      earth.name =
        homeScene.earth >= 0
          ? "Earth · " + tracks[homeScene.earth].title
          : "Earth";
      home.userData.place = "earth";
      const starGroup = new T.Group();
      root.add(starGroup);
      starGroup.position.set(portrait ? 3 : 5, portrait ? -1 : 0, 0);
      const sun = body(
        starGroup,
        1.18,
        1,
        "#ffae53",
        { level: "home", index: -1 },
        homeScene.sun >= 0
          ? "Sun · " + tracks[homeScene.sun].artist
          : "Sun · Unassigned",
        7,
      );
      sun.userData.place = "sun";
      const ids = homeScene.orbit.slice(0, 18);
      ids.forEach((id, k) => {
        const orbit = new T.Group();
        const d = 2.15 + (2.3 * (k + 1)) / ids.length;
        orbit.rotation.z = k * 2.4 + 0.3;
        const ring = new T.Mesh(
          new T.RingGeometry(d - 0.012, d + 0.012, 90),
          new T.MeshBasicMaterial({
            color: "#ffecc7",
            transparent: true,
            opacity: 0.28,
            side: T.DoubleSide,
            depthWrite: false,
          }),
        );
        orbit.add(ring);
        starGroup.add(orbit);
        spins.push(orbit);
        const planet = body(
          orbit,
          0.21,
          2,
          hue(tracks[id].uid),
          { level: "home", index: -2 - k },
          tracks[id].title,
          2,
        );
        planet.position.x = d;
        planet.userData.place = "planet";
        planet.userData.id = id;
      });
      starGroup.rotation.x = 0.75;
    }
    function activate(n: Node) {
      if (n.object.userData.place)
        current.current.homeScene?.pick(
          n.object.userData.place,
          n.object.userData.id,
        );
      else if (
        current.current.view.level === "system" &&
        n.view.level === "system" &&
        current.current.mission.scopedLinks
      )
        current.current.mission.open("Credits");
      else current.current.go(n.view);
    }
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

      const artists = [...g.artists.values()];
      const focusDisk = activeDisk === g;
      const dense = artists.length > cap.systems;
      const direct = !focusDisk && rebuild ? 0 : dense ? 0 : artists.length;
      const positions = artists.map((ids, k) => {
        const a = k * 2.39996 + 0.6,
          r = 2.3 + 7.3 * Math.sqrt((k + 1) / artists.length);
        return new T.Vector3(
          Math.cos(a) * r,
          Math.sin(a) * r,
          0.6 + Math.sin(k * 0.7) * 0.4,
        );
      });
      const cheap = detailLevel
        ? []
        : artists.map((ids, k) => k).filter((k) => k >= direct);
      if (cheap.length) {
        const points = new T.InstancedMesh(
          new T.SphereGeometry(1, 8, 6),
          new T.MeshBasicMaterial({ color: "#fff1c2" }),
          cheap.length,
        );
        const matrix = new T.Matrix4();
        const size = Math.min(0.23, 3 / Math.sqrt(artists.length));
        cheap.forEach((k, i) => {
          points.setMatrixAt(
            i,
            matrix.makeScale(size, size, size).setPosition(positions[k]),
          );
          if ((!focusDisk || detailLevel) && !mission.list) return;
          const proxy = new T.Object3D();
          proxy.position.copy(positions[k]);
          disk.add(proxy);
          nodes.push({
            object: proxy,
            view: { level: "system", index: artists[k][0] },
            name: tracks[artists[k][0]].artist,
            distance: 8.7,
          });
        });
        points.computeBoundingSphere();
        disk.add(points);
      }
      artists.forEach((ids, k) => {
        if (
          detailLevel ? !(focusDisk && ids.includes(windowIndex)) : k >= direct
        )
          return;
        const system = new T.Group();
        system.position.copy(positions[k]);
        disk.add(system);
        system.userData.tracks = ids;
        const i = ids[0],
          star = body(
            system,
            0.45,
            1,
            ["#ffac44", "#80caff", "#ff7345"][k % 3],
            {
              level: "system",
              index:
                view.level === "system" && ids.includes(view.index)
                  ? view.index
                  : i,
            },
            tracks[i].artist,
            8.7,
          );
        farStars.push(star);
        star.add(glow("#fff6cd", 6.2, halo, 0.85));
        if (!detailLevel || !focusDisk || !ids.includes(view.index)) return;
        const start =
          Math.floor(Math.max(0, ids.indexOf(view.index)) / 18) * 18;
        const planets =
          view.level === "planet" ? [view.index] : ids.slice(start, start + 18);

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
          if (view.level === "planet" && mission.atmosphere) {
            const mode = mission.atmosphere;
            planet.material.uniforms.atmosphere.value = mode;
            const haloSprite = planet.children[0] as T.Sprite;
            haloSprite.material.color.set(
              ["", "#ffc672", "#64ccff", "#ad79ff"][mode],
            );
            haloSprite.scale.setScalar(4.8);
          }
          const cover = mission.covers?.get(tracks[id].uid);
          if (cover && mission.surface !== "Realistic")
            void paint(planet.material, cover);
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
      if (n.view.level === "planet") {
        el.setAttribute("aria-label", n.name);
        el.title = n.name + " · " + tracks[n.view.index].artist;
        const sub = document.createElement("small");
        sub.textContent = tracks[n.view.index].artist;
        el.append(sub);
        el.className = "songTag";
      }
      el.hidden = true;
      el.onclick = () => activate(n);
      labels.appendChild(el);
      return el;
    });
    const tagMap = new Map(nodes.map((n, i) => [n, tags[i]]));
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

    const pointer = new T.Vector2(-1000, -1000);
    function point(e: PointerEvent) {
      pointer.set(e.offsetX, e.offsetY);
    }
    function leave() {
      pointer.set(-1000, -1000);
    }
    canvas.addEventListener("pointermove", point);
    canvas.addEventListener("pointerleave", leave);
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
              ? n.object.userData.place === "planet"
                ? 0.32
                : n.object.userData.place === "sun"
                  ? 1.3
                  : 3.6
              : n.view.level === "system"
                ? 0.75
                : 0.35;
        if (d < limit && d / limit < score) {
          best = n;
          score = d / limit;
        }
      }
      if (best) activate(best);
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
      maps.forEach((m) => {
        m.uniforms.t.value = t;
        if (m.uniforms.cover.value)
          m.uniforms.strength.value = current.current.mission.blend ?? 0.85;
      });
      dust.forEach((o) => {
        o.material.uniforms.scale.value = canvas.height * root.scale.x;
        o.material.uniforms.fade.value =
          v.level === "planet" ? 0.035 : v.level === "system" ? 0.13 : 1;
      });
      root.updateMatrixWorld(true);
      const active = nodes.find(
        (n) => n.view.level === v.level && n.view.index === v.index,
      );
      if (v.level === "home" && homeScene) to.set(0, 0, 0);
      else if (active) active.object.getWorldPosition(to);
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
          v.level === "home"
            ? !!n.object.userData.place
            : v.level === "overview"
              ? ["home", "galaxy"].includes(n.view.level)
              : v.level === "galaxy"
                ? n.view.level === "system" &&
                  (n.object.parent?.parent === active?.object ||
                    n.object.parent === active?.object)
                : v.level === "system"
                  ? n === active ||
                    (n.view.level === "planet" &&
                      n.object.parent?.parent === active?.object.parent)
                  : v.level === "planet" && n === active,
        );
        const visibleSet = new Set(visible);
        nodes.forEach((n, i) => {
          tags[i].hidden = !visibleSet.has(n);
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
        (v.level === "home" && homeScene
          ? aspect < 1
            ? 17
            : 23
          : active?.distance || (wide ? 86 : 56)) *
        Math.max(
          1,
          (v.level === "overview"
            ? canvas.clientHeight > canvas.clientWidth
              ? 0.9
              : 1.27
            : mission.atmosphere
              ? 0.78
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
        star.visible = !far && v.level !== "planet";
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

      const width = canvas.clientWidth,
        height = canvas.clientHeight;
      function light(object: T.Object3D, img: HTMLImageElement) {
        const mode = current.current.mission.automatic
          ? Number(img.dataset.theme) || 1
          : (current.current.mission.atmosphere ?? 1);
        const mat = (object as T.Mesh<T.SphereGeometry, T.ShaderMaterial>)
          .material;
        mat.uniforms.atmosphere.value = mode;
        mat.uniforms.wideImage.value =
          img.naturalWidth > 1.6 * img.naturalHeight ? 1 : 0;
        const sprite = object.children[0] as T.Sprite;
        if (sprite.userData.light !== mode) {
          sprite.material.color.set(
            ["", "#ffc672", "#64ccff", "#ad79ff"][mode],
          );
          sprite.userData.light = mode;
        }
        return mode;
      }
      if (v.level === "system" && mission.scopedLinks) {
        const buttons =
          parent.parentElement?.querySelectorAll<HTMLButtonElement>(
            ".orbitArt",
          );
        buttons?.forEach((button) => {
          const img = button.querySelector("img");
          const n = visible.find(
            (n) =>
              n.view.level === "planet" &&
              n.view.index === Number(button.dataset.orbit),
          );
          if (!n || !img?.naturalWidth || moving || piloting) {
            button.hidden = true;
            return;
          }
          const pt = projected.setFromMatrixPosition(n.object.matrixWorld);
          const distance = pt.distanceTo(camera.position);
          pt.project(camera);
          const x = ((1 + pt.x) * width) / 2,
            y = ((1 - pt.y) * height) / 2;
          const ratio = img.naturalHeight / img.naturalWidth;
          const w = Math.floor(
            Math.min(
              256,
              (n.object.scale.x *
                height *
                camera.projectionMatrix.elements[5] *
                0.87) /
                (distance * Math.hypot(1, ratio)),
            ),
          );
          light(n.object, img);
          button.hidden =
            w < 6 ||
            Math.abs(pt.z) > 1 ||
            x < w / 2 ||
            x > width - w / 2 ||
            y < (w * ratio) / 2 ||
            y > height - (w * ratio) / 2;
          button.style.width = w + "px";
          button.style.transform =
            "translate(" + x + "px," + y + "px) translate(-50%,-50%)";
        });
      }
      // Keep provider pixels outside the lit, rotating material. Project only
      // the selected body's centre and size into the viewer's HUD.
      const anchor =
        parent.parentElement?.querySelector<HTMLElement>(".planetArtwork");
      if (anchor && active && v.level === "planet") {
        projected
          .setFromMatrixPosition(active.object.matrixWorld)
          .project(camera);
        const x = ((1 + projected.x) * width) / 2;
        const y = ((1 - projected.y) * height) / 2;
        const diameter =
          (active.object.scale.x *
            height *
            camera.projectionMatrix.elements[5]) /
          Math.max(0.001, camera.position.distanceTo(to));
        const img = anchor.querySelector("img");
        const mode = img ? light(active.object, img) : 1;
        const aspectRatio =
          img?.naturalWidth && img.naturalHeight
            ? img.naturalWidth / img.naturalHeight
            : 4 / 3;
        const shift = [0, 0, -0.085, 0.114][mode];
        // Inscribe the entire image, including all four corners, at any zoom.
        const inset = 0.46 - Math.abs(shift);
        const safeWidth = (2 * inset) / Math.hypot(1, 1 / aspectRatio);

        const w = Math.floor(
          Math.min(
            img?.naturalWidth || 320,
            diameter * Math.min(safeWidth, [0, 0.79, 0.66, 0.58][mode]),
            width * 0.72,
            height * .55 * aspectRatio,
          ),
        );
        anchor.hidden =
          moving ||
          piloting ||
          Math.abs(projected.z) > 1 ||
          w < 60 ||
          x < w / 2 ||
          x > width - w / 2 ||
          y + diameter * shift < w / (2 * aspectRatio) ||
          y + diameter * shift > height - w / (2 * aspectRatio);
        anchor.style.width = w + "px";
        anchor.style.transform =
          "translate(" +
          Math.round(x) +
          "px," +
          Math.round(y + diameter * shift) +
          "px) translate(-50%,-50%)";
      }
      let starLabelY = -1000;
      const candidates = new Map<
        number,
        { tag: HTMLButtonElement; x: number; y: number; score: number }
      >();
      const cellWidth = Math.min(132, width * 0.31),
        cellHeight = 34;
      const columns = Math.ceil(width / cellWidth);
      const galaxy = v.level === "galaxy" || v.level === "system";
      if (detailLevel)
        labels.setAttribute(
          "data-planets",
          String(visible.filter((n) => n.view.level === "planet").length),
        );
      if (
        galaxy &&
        labels.getAttribute("data-rendered") !== String(visible.length)
      )
        labels.setAttribute("data-rendered", String(visible.length));
      function place(tag: HTMLButtonElement, x: number, y: number) {
        tag.hidden = false;
        tag.style.transform =
          "translate(-50%,0) translate(" +
          Math.round(x) +
          "px," +
          Math.round(y) +
          "px)";
      }
      for (const n of visible) {
        const tag = tagMap.get(n)!;
        projected.setFromMatrixPosition(n.object.matrixWorld).project(camera);
        const x = ((projected.x + 1) * width) / 2,
          y = ((1 - projected.y) * height) / 2;
        if (
          bang < 0.5 ||
          Math.abs(projected.z) > 1 ||
          y < 5 ||
          y > height ||
          x < 0 ||
          x > width ||
          (v.level === "home" && n.object.userData.place === "planet")
        ) {
          tag.hidden = true;
          continue;
        }
        if (detailLevel && n === active) {
          tag.classList.add("focusTag");
          const radius =
            (n.object.scale.x * height * camera.projectionMatrix.elements[5]) /
            (2 * Math.max(0.001, camera.position.distanceTo(to)));
          starLabelY = Math.min(height - 98, y + radius + 10);
          place(
            tag,
            x,
            v.level === "system"
              ? starLabelY
              : Math.max(105, y - radius - (mission.atmosphere ? 78 : 52)),
          );
          continue;
        }
        if (!galaxy) {
          place(tag, x, y + (v.level === "overview" ? 32 : 18));
          continue;
        }
        // One label per screen cell. Hovering promotes the nearest star regardless of API order.
        const col = Math.floor(x / cellWidth),
          row = Math.floor(y / cellHeight);
        const key = row * columns + col;
        const distance = (x - pointer.x) ** 2 + (y - pointer.y) ** 2;
        if (v.level === "system") {
          tag.classList.toggle("nearTag", distance < 900);
          n.object.children[0].scale.setScalar(distance < 900 ? 4.6 : 3.4);
        }
        const score =
          distance < 900
            ? distance - 900
            : (x / cellWidth - col - 0.5) ** 2 +
              (y / cellHeight - row - 0.5) ** 2;
        const old = candidates.get(key);
        if (old && old.score <= score) {
          tag.hidden = true;
          continue;
        }
        if (old) old.tag.hidden = true;
        candidates.set(key, { tag, x, y, score });
      }
      const occupied = new Map<number, { x: number; y: number }[]>();
      for (const { tag, x, y, score } of [...candidates.values()].sort(
        (a, b) => a.score - b.score,
      )) {
        const col = Math.floor(x / cellWidth),
          row = Math.floor(y / cellHeight);
        let overlaps = false;
        for (let dx = -1; dx <= 1; dx++)
          for (let dy = -1; dy <= 1; dy++) {
            if (
              occupied
                .get((row + dy) * columns + col + dx)
                ?.some(
                  (o) =>
                    Math.abs(x - o.x) < cellWidth * 0.87 &&
                    Math.abs(y - o.y) < 27,
                )
            )
              overlaps = true;
          }
        if (overlaps) {
          tag.hidden = true;
          continue;
        }
        occupied.set(row * columns + col, [{ x, y }]);
        place(
          tag,
          x,
          v.level === "system" &&
            Math.abs(x - width / 2) < cellWidth &&
            Math.abs(y - 46 - starLabelY) < 36 &&
            score >= 0
            ? y + 18
            : y + (v.level === "system" ? (score < 0 ? -70 : -46) : 14),
        );
      }
    };
    return () => {
      disposed = true;
      textures.forEach((t) => t.dispose());
      labels.removeAttribute("data-textures");
      labels.removeAttribute("data-planets");
      labels.removeAttribute("data-rendered");
      scene.remove(lod);
      lod.geometry.dispose();
      lod.material.dispose();
      extra.dispose();
      lastTarget.current.copy(controls.target);
      canvas.removeEventListener("pointermove", point);
      canvas.removeEventListener("pointerleave", leave);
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
            if (obj instanceof T.InstancedMesh) obj.dispose();
            if (!(obj instanceof T.Sprite)) obj.geometry.dispose();
            obj.material.dispose();
          }
        });
      halo.dispose();
    };
  }, [
    view.level === "home",
    homeScene?.earth,
    homeScene?.sun,
    homeScene?.orbit.join(","),
    mission.list,
    mission.surface,
    mission.covers,
    mission.atmosphere,
    tracks,
    quality,
    windowIndex,
    activeDisk,
    detailLevel,
  ]);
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
