import * as T from "three";
import type { Mission } from "./mission";
import type { View, Track } from "./cosmos";
import { hue } from "./atlas";
import { glow } from "./materials";
import { norm } from "./music";

type Body = { object: T.Object3D; view: View; distance: number };
function mesh(
  parent: T.Object3D,
  geometry: T.BufferGeometry,
  color: string,
  alpha = 1,
) {
  const obj = new T.Mesh(
    geometry,
    new T.MeshBasicMaterial({
      color,
      transparent: alpha < 1,
      opacity: alpha,
      side: T.DoubleSide,
    }),
  );
  parent.add(obj);
  return obj;
}
function dispose(root: T.Object3D) {
  root.traverse((o) => {
    if (
      o instanceof T.Mesh ||
      o instanceof T.Points ||
      o instanceof T.Line ||
      o instanceof T.Sprite
    ) {
      if (!(o instanceof T.Sprite)) o.geometry.dispose();
      o.material.dispose();
    }
  });
  root.clear();
}
export function extras(
  root: T.Group,
  nodes: Body[],
  tracks: Track[],
  camera: T.Camera,
  canvas: HTMLCanvasElement,
  halo: T.Texture,
  read: () => Mission,
) {
  const station = new T.Group(),
    layer = new T.Group(),
    detail = new T.Group(),
    effect = new T.Group();
  root.add(station, layer, detail, effect);
  station.position.set(-10, 4, 5);
  station.rotation.x = 0.78;
  for (const r of [1.4, 1.7])
    mesh(station, new T.TorusGeometry(r, 0.066, 6, 60), "#96cbff");
  mesh(
    station,
    new T.CylinderGeometry(0.44, 0.44, 1.6, 10),
    "#bbcfee",
  ).rotation.x = Math.PI / 2;
  for (let i = 0; i < 6; i++) {
    const arm = new T.Group();
    station.add(arm);
    arm.rotation.z = (i * Math.PI) / 3;
    mesh(arm, new T.BoxGeometry(1.6, 0.11, 0.14), "#e1eaff").position.x = 0.77;
    mesh(arm, new T.BoxGeometry(0.55, 0.9, 0.23), "#5481cf").position.x = 1.64;
    const light = glow("#70efff", 1.5, halo, 1);
    light.position.x = 2;
    arm.add(light);
  }
  const label = document.createElement("button");
  label.textContent = "Station";
  label.setAttribute("aria-label", "Dock at station");
  label.onclick = () => read().open("Station");
  canvas.closest(".cosmic")!.querySelector(".labels")!.append(label);
  const stars = new Map<number, Body>(),
    planets = new Map<number, Body>();
  for (const n of nodes) {
    if (n.view.level === "system")
      for (const id of n.object.parent!.userData.tracks ?? [n.view.index])
        stars.set(id, n);
    if (n.view.level === "planet") planets.set(n.view.index, n);
  }
  const tunnel = new T.Group();
  root.add(tunnel);
  for (let i = 0; i < 10; i++)
    mesh(
      tunnel,
      new T.TorusGeometry(1, 0.016, 5, 50),
      i % 2 ? "#9d75ff" : "#76faff",
      0.65,
    );
  let transit = -1;
  let old: Mission | undefined,
    prev: View | undefined,
    clock = 0,
    phase = 0;
  let memberIds: number[] = [];
  let dots: T.InstancedMesh | undefined;
  const matrix = new T.Matrix4();
  let line: T.Line | undefined,
    markers: T.Points | undefined,
    anchors: T.Object3D[] = [];
  const point = new T.Vector3(),
    pos = new T.Vector3(),
    delta = new T.Vector3(),
    speed = new T.Vector3(),
    direction = new T.Vector3();
  const ray = new T.Raycaster(),
    aim = new T.Vector2();
  const actions = new Map<T.Object3D, () => void>();
  const keys = new Set<string>();
  let steering = false,
    free = false;
  function press(e: KeyboardEvent) {
    if (
      !read().free ||
      (e.target as HTMLElement).matches("input,select,textarea")
    )
      return;
    if (["w", "a", "s", "d", "shift", " "].includes(e.key.toLowerCase())) {
      e.preventDefault();
      keys.add(e.key.toLowerCase());
    }
  }
  function release(e: KeyboardEvent) {
    keys.delete(e.key.toLowerCase());
  }
  function clear() {
    keys.clear();
    read().hold.clear();
    steering = false;
  }
  function down() {
    steering = true;
  }
  function up() {
    steering = false;
  }
  function move(e: PointerEvent) {
    if (!read().free || !steering) return;
    const rotation = new T.Euler().setFromQuaternion(camera.quaternion, "YXZ");
    rotation.y -= e.movementX * 0.004;
    rotation.x = T.MathUtils.clamp(
      rotation.x - e.movementY * 0.004,
      -1.48,
      1.48,
    );
    camera.quaternion.setFromEuler(rotation);
  }
  window.addEventListener("keydown", press);
  window.addEventListener("keyup", release);
  window.addEventListener("blur", clear);
  canvas.addEventListener("pointerdown", down);
  canvas.addEventListener("pointermove", move);
  window.addEventListener("pointerup", up);
  window.addEventListener("pointercancel", up);
  function pick(e: PointerEvent) {
    const r = canvas.getBoundingClientRect();
    aim.set(
      ((e.clientX - r.left) / r.width) * 2 - 1,
      1 - ((e.clientY - r.top) / r.height) * 2,
    );
    ray.setFromCamera(aim, camera);
    if (dots && layer.visible) {
      const hit = ray.intersectObject(dots)[0];
      if (hit && hit.instanceId !== undefined) {
        read().jump({ level: "planet", index: memberIds[hit.instanceId] });
        return true;
      }
    }
    const hit = ray.intersectObjects([...actions.keys()], true)[0];
    if (!hit) return false;
    let obj: T.Object3D | null = hit.object;
    while (obj && !actions.has(obj)) obj = obj.parent;
    if (obj) actions.get(obj)!();
    return !!obj;
  }
  function flight(dt: number) {
    const m = read();
    if (!m.free) {
      if (free) {
        clear();
        speed.setScalar(0);
      }
      free = false;
      return false;
    }
    free = true;
    const held = (k: string) => Number(keys.has(k) || m.hold.has(k));
    direction
      .set(held("d") - held("a"), 0, held("s") - held("w"))
      .normalize()
      .applyQuaternion(camera.quaternion)
      .multiplyScalar(m.speed * (held("shift") ? 3 : 1));
    if (held(" ")) speed.setScalar(0);
    else speed.lerp(direction, 1 - Math.exp(-dt * 5));
    const steps = Math.min(
      48,
      Math.max(1, Math.ceil((dt * speed.length()) / 0.18)),
    );
    for (let j = 0; j < steps; j++) {
      camera.position.addScaledVector(speed, dt / steps).clampLength(0, 190);
      function avoid(body: T.Object3D, r: number) {
        body.getWorldPosition(pos);
        delta.subVectors(camera.position, pos);
        if (delta.lengthSq() < r * r) {
          if (!delta.lengthSq()) delta.z = 1;
          delta.normalize();
          camera.position.copy(pos).addScaledVector(delta, r);
          speed.addScaledVector(delta, -Math.min(0, speed.dot(delta)));
        }
      }
      avoid(station, 2.45);
      for (const n of nodes) {
        if (n.view.level === "home") avoid(n.object, 4.2);
        if (n.view.level === "system") avoid(n.object, 0.72);
        if (n.view.level === "planet" && n.object.parent!.visible)
          avoid(n.object, n.object.scale.x * 1.8);
      }
    }
    const meter = document.querySelector("[data-flight]");
    if (meter) meter.textContent = speed.length().toFixed(1) + " u/s";
    return true;
  }
  function trace(m: Mission) {
    dots?.dispose();
    dots = undefined;
    memberIds = [];
    dispose(layer);
    line = undefined;
    markers = undefined;
    anchors = [];
    const ids = m.data.lists.get(m.list) || [];
    for (const index of ids.slice(0, 128)) {
      const node = planets.get(index) || stars.get(index);
      if (node) {
        anchors.push(node.object);
        memberIds.push(index);
      }
    }
    if (!anchors.length) return;
    const geometry = new T.BufferGeometry();
    geometry.setAttribute(
      "position",
      new T.BufferAttribute(new Float32Array(anchors.length * 3), 3),
    );
    line = new T.Line(
      geometry,
      new T.LineBasicMaterial({
        color: "#92efff",
        transparent: true,
        opacity: 0.92,
        depthTest: false,
      }),
    );
    markers = new T.Points(
      geometry,
      new T.PointsMaterial({
        color: "#f5fbff",
        size: 7,
        map: halo,
        transparent: true,
        depthTest: false,
        sizeAttenuation: false,
      }),
    );
    line.frustumCulled = markers.frustumCulled = false;
    line.renderOrder = 8;
    markers.renderOrder = 9;
    layer.add(line, markers);
    dots = new T.InstancedMesh(
      new T.SphereGeometry(0.34, 12, 8),
      new T.MeshBasicMaterial({
        color: "#8efaff",
        depthTest: false,
        transparent: true,
      }),
      anchors.length,
    );
    dots.frustumCulled = false;
    dots.renderOrder = 10;
    layer.add(dots);
  }
  function redraw(m: Mission, v: View, active?: Body) {
    actions.clear();
    dispose(detail);
    dispose(effect);
    phase = clock;
    if (v.level === "overview" || v.level === "home")
      actions.set(station, () => m.open("Station"));
    if (!active) return;
    const t = tracks[v.index];
    if (v.level === "planet") {
      const s = active.object.scale.x;
      detail.scale.setScalar(s);
      for (const [i, [key, name]] of [...t.albums].slice(0, 6).entries()) {
        const ring = mesh(
          detail,
          new T.RingGeometry(1.11 + i * 0.115, 1.21 + i * 0.115, 96),
          hue(name),
          0.78,
        );
        ring.rotation.x = 1.13;
        ring.rotation.z = 0.21;
        actions.set(ring, () => m.change({ panel: "Connections", album: key }));
      }
      for (const [j, id] of (m.data.moons.get(v.index) || [])
        .slice(0, 8)
        .entries()) {
        const moon = mesh(
          detail,
          new T.SphereGeometry(0.16, 18, 12),
          hue(tracks[id].title),
        );
        moon.userData.orbit = 1 + j;
        actions.set(moon, () => m.jump({ level: "planet", index: id }));
      }
      if (t.saved) {
        const sat = new T.Group();
        detail.add(sat);
        sat.userData.orbit = -1;
        mesh(sat, new T.BoxGeometry(0.13, 0.15, 0.12), "#ffe583");
        for (const side of [-1, 1])
          mesh(
            sat,
            new T.BoxGeometry(0.18, 0.085, 0.04),
            "#50ddff",
          ).position.x = 0.16 * side;
        sat.add(glow("#ffca41", 0.65, halo, 0.85));
      }
    } else if (v.level === "system") {
      detail.scale.setScalar(1);
      const index = m.scopedLinks
        ? (active.object.parent?.userData.tracks?.[0] ?? v.index)
        : tracks.findIndex((s) => norm(s.artist) === norm(t.artist));
      const links = m.data.links.get(index) || [];
      [...new Map(links.map((l) => [l.to, l])).values()]
        .slice(0, 4)
        .forEach((link, j) => {
          const portal = new T.Group();
          detail.add(portal);
          portal.position.set((j % 2 ? 1 : -1) * 2.18, j > 1 ? -1.1 : 1.1, 0.6);
          for (let i = 0; i < 9; i++) {
            const band = mesh(
              portal,
              new T.TorusGeometry(0.41 - i * 0.032, 0.016, 5, 42),
              i % 2 ? "#24fafe" : "#c284ff",
              1 - i * 0.07,
            );
            band.position.z = -i * 0.07;
            band.position.x = 0.07 * Math.cos(i * 0.67);
            band.rotation.y = 0.26;
          }
          portal.add(glow("#792aff", 1.7, halo, 0.84));
          portal.userData.portal = true;
          actions.set(portal, () => {
            if (m.inspect) return m.inspect(link.to);
            m.jump({ level: "system", index: link.to });
            m.change({ portal: Date.now() });
          });
        });
    }
    const ev = m.event?.type;
    if (!ev) return;
    if (ev === "Shooting star" || ev === "Comet") {
      for (let i = 0; i < 24; i++) {
        const dot = glow(i ? "#7debff" : "#fff4ca", 0.23, halo, 1 - i / 24);
        dot.position.x = -i * 0.045;
        effect.add(dot);
      }
    } else if (ev === "Black hole") {
      mesh(effect, new T.SphereGeometry(0.27, 32, 24), "#000000");
      for (let i = 0; i < 6; i++)
        mesh(
          effect,
          new T.TorusGeometry(0.3 + i * 0.022, 0.012, 5, 56),
          "#ffac51",
          1 - i * 0.14,
        ).rotation.x = 1.13;
    } else if (ev === "Nebula") {
      for (let i = 0; i < 16; i++) {
        const gas = glow(i % 2 ? "#70bfff" : "#f166ff", 1.2, halo, 0.42);
        gas.position.set(Math.cos(i) * 0.64, Math.sin(i * 3) * 0.45, 0.2);
        effect.add(gas);
      }
    } else {
      effect.add(
        glow(ev === "Supernova" ? "#ffc795" : "#61cfff", 2.2, halo, 1),
      );
      for (let i = 0; i < 4; i++)
        mesh(
          effect,
          new T.TorusGeometry(0.33 + i * 0.12, 0.009, 4, 64),
          "#fff1cd",
          0.75,
        );
    }
  }

  function draw(
    v: View,
    active: Body | undefined,
    dt: number,
    reduced: boolean,
    _travel: number,
  ) {
    const m = read();
    clock += reduced ? 0 : dt;
    if (m.data !== old?.data || m.list !== old?.list) trace(m);
    if (m.portal && m.portal !== old?.portal) transit = clock;
    const f = (clock - transit) / 1.65;
    tunnel.visible = !!m.portal && !reduced && transit >= 0 && f < 1;
    if (tunnel.visible) {
      tunnel.position.copy(camera.position);
      tunnel.quaternion.copy(camera.quaternion);
      tunnel.children.forEach((o, i) => {
        o.position.z = -0.45 - ((10 + i - f * 10) % 10) * 0.68;
        o.scale.setScalar(0.8 + 0.12 * Math.cos(i + clock * 5));
        (o as T.Mesh<T.TorusGeometry, T.MeshBasicMaterial>).material.opacity =
          0.65 * Math.sin(f * Math.PI);
      });
    }
    if (prev !== v || old?.event !== m.event || m.data !== old?.data)
      redraw(m, v, active);
    old = m;
    prev = v;
    station.position.set(
      ...((v.level === "home" ? [0, 5.6, 0] : [-10, 4, 5]) as [
        number,
        number,
        number,
      ]),
    );
    station.visible = v.level === "overview" || v.level === "home" || m.free;
    station.rotation.y = clock * 0.21;
    station.getWorldPosition(point).project(camera);
    label.hidden =
      !station.visible || point.z > 1 || point.z < -1 || root.scale.x < 0.8;
    label.style.transform =
      "translate(-50%,0) translate(" +
      Math.round((1 + point.x) * canvas.clientWidth * 0.5) +
      "px," +
      Math.round((1 - point.y) * canvas.clientHeight * 0.5 + 15) +
      "px)";
    layer.visible = v.level === "overview" || v.level === "galaxy";
    if (layer.visible && line) {
      const attr = line.geometry.getAttribute("position");
      anchors.forEach((object, i) => {
        object.getWorldPosition(point).divideScalar(root.scale.x);
        if (!planets.has(memberIds[i])) {
          const angle = memberIds[i] * 2.4 + clock * 0.12;
          point.x += 1.45 * Math.cos(angle);
          point.y += 1.1 * Math.sin(angle);
        }
        attr.setXYZ(i, point.x, point.y, point.z);
        dots?.setMatrixAt(i, matrix.makeTranslation(point.x, point.y, point.z));
      });
      attr.needsUpdate = true;
      if (dots) {
        dots.instanceMatrix.needsUpdate = true;
        dots.boundingSphere = null;
      }
    }
    if (!active) return;
    active.object.getWorldPosition(pos).divideScalar(root.scale.x);
    detail.position.copy(pos);
    for (const obj of detail.children) {
      if (obj.userData.portal) {
        obj.rotation.z = clock * 1.6;
        obj.visible = camera.position.distanceTo(detail.position) < 18;
      }
      const n = obj.userData.orbit;
      if (n) {
        const angle = clock * (n < 0 ? -0.86 : 0.53) + n * 2.4;
        obj.position.set(
          1.46 * Math.cos(angle),
          1.22 * Math.sin(angle),
          0.65 * Math.cos(angle + 0.4),
        );
        obj.rotation.z = angle;
      }
    }
    const type = m.event?.type;
    if (type) {
      const size = active.distance * 0.29;
      const f = reduced ? 0.48 : ((clock - phase) % 4) / 4;
      effect.position.copy(pos);
      effect.scale.setScalar(size);
      if (type === "Comet" || type === "Shooting star") {
        effect.position.x += (f - 0.5) * size * 4;
        effect.position.y += (f - 0.2) * size;
        effect.position.z += size * 0.6;
        effect.rotation.z = 0.25;
      } else if (type === "Black hole") {
        effect.position.z += size * 0.4;
        effect.rotation.z = clock * 0.25;
      } else if (type === "Nebula") effect.rotation.z = clock * 0.21;
      else effect.scale.multiplyScalar(0.1 + f * 1.7);
    }
  }
  return {
    pick,
    flight,
    draw,
    dispose() {
      window.removeEventListener("keydown", press);
      window.removeEventListener("keyup", release);
      window.removeEventListener("blur", clear);
      canvas.removeEventListener("pointerdown", down);
      canvas.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      clear();
      label.remove();
      dots?.dispose();
      dispose(layer);
      layer.removeFromParent();
    },
  };
}
