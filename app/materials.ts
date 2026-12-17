import * as T from "three";
export function random(seed: number) {
  return () =>
    ((seed = Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
}
export function particles(
  count: number,
  color: string,
  seed: number,
  background = false,
) {
  const rand = random(seed),
    xyz = [],
    rgb = [],
    sizes = [];
  const base = new T.Color(color),
    white = new T.Color("#fff6e5");
  for (let i = 0; i < count; i++) {
    const r = rand() ** 1.19 * 12,
      a =
        (i % 3) * 2.094 +
        r * 0.42 +
        (rand() + rand() + rand() - 1.5) *
          ((i % 6 === 0 ? 0.9 : 0.19) + 0.73 / (r + 1));
    if (background) {
      const v = new T.Vector3().setFromSphericalCoords(
        230 + rand() * 180,
        Math.acos(rand() * 2 - 1),
        rand() * 6.28,
      );
      xyz.push(...v.toArray());
    } else
      xyz.push(
        r * Math.cos(a),
        r * Math.sin(a),
        (rand() + rand() - 1) * (0.25 + 1.3 * Math.exp(-r * 0.35)),
      );
    const tone = base
      .clone()
      .lerp(white, Math.max(0, 1 - r * 0.31) + rand() * 0.12);
    if (i % 17 === 0) tone.set("#ffe2c6");
    rgb.push(...tone.multiplyScalar(0.3 + rand() * 0.95).toArray());
    sizes.push(
      background
        ? 1 + rand() ** 5 * 4
        : i % 13 === 0
          ? 0.75 + rand() * 0.6
          : 0.083 + rand() ** 5 * 0.22,
    );
  }
  const geometry = new T.BufferGeometry();
  for (const [key, values, dim] of [
    ["position", xyz, 3],
    ["tint", rgb, 3],
    ["radius", sizes, 1],
  ] as const)
    geometry.setAttribute(key, new T.Float32BufferAttribute(values, dim));
  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    uniforms: { fade: { value: 1 }, scale: { value: 1 } },
    vertexShader: `attribute vec3 tint;attribute float radius;varying vec3 c;varying float alpha;uniform float scale;
 void main(){vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;c=tint;
 gl_PointSize=${background ? "radius" : "clamp(radius*scale/max(.1,-p.z),1.,68.)"};
 alpha=${background ? "0.84" : "(radius>.6?.048:.79)*smoothstep(.9,10.,-p.z)"};}`,
    fragmentShader: `varying vec3 c;varying float alpha;uniform float fade;
 void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(sqrt(c),pow(max(0.,1.-d),2.)*alpha*fade);}`,
  });
  const points = new T.Points(geometry, mat);
  points.raycast = () => {};
  return points;
}
export function globe(
  map: T.Texture,
  clouds: T.Texture,
  kind: number,
  color: string,
) {
  return new T.ShaderMaterial({
    uniforms: {
      surface: { value: map },
      cover: { value: null },
      ratio: { value: 1 },
      strength: { value: 0 },
      clouds: { value: clouds },
      t: { value: 0 },
      tint: { value: new T.Color(color) },
    },
    defines: { KIND: kind },
    vertexShader: `varying vec3 n;varying vec3 eye;varying vec2 st;
 void main(){st=uv;n=normalMatrix*normal;vec4 p=modelViewMatrix*vec4(position,1.);eye=-p.xyz;gl_Position=projectionMatrix*p;}`,
    fragmentShader: `varying vec3 n;varying vec3 eye;varying vec2 st;
 uniform sampler2D cover;uniform float ratio,strength; uniform sampler2D surface;uniform sampler2D clouds;uniform float t;uniform vec3 tint;
 void main(){
 vec3 N=normalize(n),V=normalize(eye),L=normalize(vec3(-.85,.58,.37));
 float light=dot(N,L),rim=pow(1.-max(0.,dot(N,V)),3.);
 float vapor=texture2D(clouds,st+vec2(t*.004,0.)).r;
 vec3 col;
 #if KIND == 0
 vec3 land=texture2D(surface,st).rgb;
 float spec=pow(max(0.,dot(reflect(-L,N),V)),38.)*smoothstep(.04,.16,land.b-land.r);
 col=mix(land,vec3(.96,.98,1.),vapor*.91)*(.045+1.18*max(light,0.))+spec*.46;
 col+=vec3(.2,.64,1.)*rim*(.27+max(0.,light)) +vec3(.008,.018,.06);
 #elif KIND == 1
 float fire=texture2D(clouds,st*vec2(3.,2.)+vapor*.07).r;
 col=mix(sqrt(tint),vec3(1.),.18+.48*fire+.27*vapor+.24*(1.-rim));
 #else
 float stripe=sin(st.y*74.+vapor*2.+sin(st.x*12.56)*.7);
 col=mix(sqrt(tint),vec3(.97,.91,.81),.31+.22*stripe+.19*vapor)*(.13+.98*max(light,0.))+sqrt(tint)*rim*.55;
 if(strength>0.){
 // Project on the visible hemisphere, preserving image aspect at the centre.
 vec2 p=N.xy*vec2(max(1.,1./ratio),max(1.,ratio));
 p.x+=.035*sin(t*.24);
 vec2 uv=p*.54+.5;
 float edge=1.-smoothstep(.86,.93,max(abs(p.x),abs(p.y)));
 vec3 art=texture2D(cover,clamp(uv,0.,1.)).rgb;
 col=mix(col,art*(.79+.27*max(light,0.))+.18*rim,edge*strength*(1.-rim));
 }
 #endif
 gl_FragColor=vec4(col,1.);}`,
  });
}
export function glow(
  color: string,
  size: number,
  texture: T.Texture,
  opacity: number,
) {
  const sprite = new T.Sprite(
    new T.SpriteMaterial({
      map: texture,
      color,
      blending: T.AdditiveBlending,
      depthWrite: false,
      opacity,
      transparent: true,
      toneMapped: false,
    }),
  );
  sprite.scale.setScalar(size);
  sprite.raycast = () => {};
  return sprite;
}
export function haloTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const ctx = c.getContext("2d")!,
    g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
  for (const [x, a] of [
    [0, 1],
    [0.1, 0.88],
    [0.23, 0.43],
    [0.48, 0.13],
    [1, 0],
  ])
    g.addColorStop(x, "rgba(255,255,255," + a + ")");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  return new T.CanvasTexture(c);
}
