import * as THREE from "three";
import { loadTable, PALETTE } from "./load";

/**
 * The workshop table. One long table, one object per project. Scrolling moves
 * the camera along it, and each object wakes up as it is reached.
 *
 * Kept as plain three.js (no React) so the page's text never waits on it and
 * the whole thing can be dropped for still pictures on devices that can't run it.
 */

export const OBJECTS = ["stall", "ember", "cake", "journal", "party", "plant", "books"] as const;
const GAP = 3.7;
const COUNT = OBJECTS.length;

export type TableOptions = {
  canvas: HTMLCanvasElement;
  dark: boolean;
  coarse: boolean;
  /** Called once the first real frame is on screen. */
  onReady: () => void;
  /** Called if this device can't keep up; the page swaps to still pictures. */
  onGiveUp: () => void;
  /** A tap or click on the object the camera is on. */
  onOpen: (index: number) => void;
};

const clamp = THREE.MathUtils.clamp;
const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const mix = THREE.MathUtils.lerp;

/** Shared GLSL: a soft window pattern of daylight, and a cheap value noise for grain. */
const COMMON = /* glsl */ `
  uniform float uWindow; uniform vec3 uSun; uniform float uTime; uniform vec2 uPool;
  float hash3(vec3 p){ p = fract(p*vec3(.1031,.1030,.0973)); p += dot(p,p.yxz+33.33); return fract((p.x+p.y)*p.z); }
  float noise3(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
    return mix(mix(mix(hash3(i),hash3(i+vec3(1,0,0)),f.x),mix(hash3(i+vec3(0,1,0)),hash3(i+vec3(1,1,0)),f.x),f.y),
               mix(mix(hash3(i+vec3(0,0,1)),hash3(i+vec3(1,0,1)),f.x),mix(hash3(i+vec3(0,1,1)),hash3(i+vec3(1,1,1)),f.x),f.y),f.z); }
  // Light through a tall window beside the table: bright panes, soft bars between them.
  float daylight(vec3 w){
    // At night, a lamp over whatever the camera is looking at; the rest of the table stays dim.
    vec2 away = w.xz - vec2(uPool.x, .1);
    float lamp = mix(.05, 1.3, exp(-dot(away,away)*uPool.y));
    if (uWindow <= 0.) return lamp;
    vec2 q = w.xz - uSun.xz/uSun.y*w.y;
    q = vec2(q.x*.94 + q.y*.34, q.y*.94 - q.x*.34);
    float px = abs(fract(q.x/2.35)-.5)*2.35, pz = abs(fract(q.y/2.1+.18)-.5)*2.1;
    float bars = smoothstep(.03,.15,px)*smoothstep(.03,.15,pz);
    float big = smoothstep(.0,.6,abs(fract(q.x/7.4+.13)-.5)*7.4-.35);
    return mix(lamp, mix(.4,1.14,bars*big), uWindow);
  }
`;

type Uniforms = Record<string, THREE.IUniform>;

export function createTable(opts: TableOptions) {
  const { canvas, coarse } = opts;
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "high-performance" });
  const gl = renderer.getContext();
  const info = gl.getExtension("WEBGL_debug_renderer_info");
  const gpu = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : "";
  const forced = new URLSearchParams(location.search).has("3d");
  if (!forced && /swiftshader|llvmpipe|software|basic render/i.test(gpu)) {
    renderer.dispose();
    throw new Error("software renderer");
  }

  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.VSMShadowMap;
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(26, 1, 0.5, 60);
  const abort = new AbortController();
  const disposables: { dispose(): void }[] = [];
  const keep = <T extends { dispose(): void }>(x: T) => (disposables.push(x), x);

  // --- Light -----------------------------------------------------------------
  const sun = new THREE.DirectionalLight(0xffffff, 1);
  const sunDir = new THREE.Vector3(-0.6, 0.86, 0.56).normalize();
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(coarse ? 1024 : 2048);
  sun.shadow.radius = coarse ? 3.5 : 6;
  sun.shadow.blurSamples = coarse ? 8 : 16;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.012;
  const sc = sun.shadow.camera;
  sc.left = -4.6; sc.right = 4.6; sc.top = 3.6; sc.bottom = -3.6; sc.near = 1; sc.far = 18;
  scene.add(sun, sun.target);
  const glow = new THREE.PointLight(0xff6a2a, 0, 3.2, 2);
  scene.add(glow);
  const rim = new THREE.DirectionalLight(0xf9a8d4, 0);
  rim.position.set(3, 2.2, -4);
  scene.add(rim);

  const env = makeStudio(renderer);
  scene.environment = env.texture;
  keep(env);

  // --- Materials ---------------------------------------------------------------
  const shared: Uniforms = {
    uTime: { value: 0 },
    uWindow: { value: 1 },
    uSun: { value: sunDir },
    uPool: { value: new THREE.Vector2(0, 0.2) },
    uHeat: { value: 0 },
    uBulb: { value: 0 },
    uAo: { value: 1 },
  };
  const palColor: THREE.Color[] = [];
  const palLook: THREE.Vector3[] = [];

  /** Adds daylight, and optionally the palette and coal shaders, to a standard material. */
  function patch(m: THREE.MeshStandardMaterial, kind: "palette" | "coal" | "bulb" | "plain" | "wood" | "glass") {
    m.customProgramCacheKey = () => `table-${kind}`;
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, shared, { uCol: { value: palColor }, uLook: { value: palLook } });
      const usesLook = kind === "palette" || kind === "coal" || kind === "bulb";
      s.vertexShader = s.vertexShader
        .replace(
          "#include <common>",
          `#include <common>
          varying vec3 vW; varying vec3 vO; varying float vAo;
          ${usesLook ? `attribute vec4 look; uniform vec3 uCol[${palColor.length}]; uniform vec3 uLook[${palLook.length}]; varying vec3 vC; varying vec3 vL;` : ""}`,
        )
        .replace(
          "#include <project_vertex>",
          `#include <project_vertex>
          vW = (modelMatrix * vec4(transformed,1.)).xyz; vO = transformed; vAo = 1.;
          ${usesLook ? "int k=int(look.x+.5); vC=uCol[k]; vL=uLook[k]; vAo=look.y/255.;" : ""}`,
        );
      let f = s.fragmentShader.replace(
        "#include <common>",
        `#include <common>
        ${COMMON}
        uniform float uHeat; uniform float uBulb; uniform float uAo;
        varying vec3 vW; varying vec3 vO; varying float vAo; ${usesLook ? "varying vec3 vC; varying vec3 vL;" : ""}`,
      );
      if (usesLook)
        f = f
          .replace(
            "#include <color_fragment>",
            `float grain = noise3(vO*vec3(58.,64.,58.))*.6 + noise3(vO*17.)*.4;
             diffuseColor.rgb = vC * (1. + (grain-.5)*.2*vL.z);`,
          )
          .replace("#include <roughnessmap_fragment>", "float roughnessFactor = clamp(vL.x + (grain-.5)*.16*vL.z, .04, 1.);")
          .replace("#include <metalnessmap_fragment>", "float metalnessFactor = vL.y;");
      if (kind === "coal")
        f = f.replace(
          "#include <emissivemap_fragment>",
          `float n1 = noise3(vO*9. + vec3(0.,-uTime*.12,0.)), n2 = noise3(vO*23. + vec3(uTime*.1));
           float crack = 1.-abs(n1*2.-1.); crack = pow(crack, 5.);
           float low = smoothstep(.72,.36,vO.y - n2*.12);
           float h = clamp(crack*.8*n2 + low*.62*n2 + (1.-vAo)*.45 - .12, 0., 1.2) * (.72+.28*noise3(vec3(vO.xz*4., uTime*.9)));
           totalEmissiveRadiance = mix(vec3(.85,.05,.01), vec3(1.,.36,.06), smoothstep(.3,1.,h)) * h * h * uHeat;`,
        );
      if (kind === "bulb")
        f = f.replace("#include <emissivemap_fragment>", "totalEmissiveRadiance = vec3(1.,.72,.34) * uBulb;");
      // Daylight pattern on the key light only; baked occlusion on everything else.
      f = f
        .replace(
          "#include <lights_fragment_begin>",
          THREE.ShaderChunk.lights_fragment_begin.replace(
            "getDirectionalLightInfo( directionalLight, directLight );",
            "getDirectionalLightInfo( directionalLight, directLight );\n#if UNROLLED_LOOP_INDEX == 0\ndirectLight.color *= daylight(vW);\n#endif",
          ),
        )
        .replace(
          "#include <aomap_fragment>",
          `float occ = mix(1., vAo, uAo);
           reflectedLight.indirectDiffuse *= occ;
           reflectedLight.indirectSpecular *= mix(occ, 1., .15)*(1.+metalnessFactor*.9);
           reflectedLight.directDiffuse *= mix(1., occ, .35);`,
        );
      // The far side of the table melts into the page instead of ending in a hard line.
      if (kind === "wood")
        f = f.replace("#include <opaque_fragment>", `diffuseColor.a = smoothstep(-3.1, -1.15, vW.z) * smoothstep(${(-3.4).toFixed(1)}, -1.7, vW.x);\n#include <opaque_fragment>`);
      if (kind === "glass")
        f = f.replace(
          "#include <opaque_fragment>",
          `float fr = pow(1.-abs(dot(normalize(vViewPosition), normal)), 2.6);
           vec3 spec = reflectedLight.directSpecular + reflectedLight.indirectSpecular;
           float sl = max(spec.r,max(spec.g,spec.b));
           diffuseColor.a = clamp(.035 + fr*.42 + sl*.55, 0., .92);
           outgoingLight = mix(mix(vec3(.42,.45,.5), vec3(.3,.31,.34), 1.-uWindow), vec3(1.), clamp(sl*1.6,0.,1.));
           #include <opaque_fragment>`,
        );
      s.fragmentShader = f;
    };
    return keep(m);
  }

  const texLoader = new THREE.TextureLoader();
  const tex = (url: string, srgb = true) => {
    const t = keep(texLoader.load(url));
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = coarse ? 4 : 8;
    return t;
  };
  const wood = tex("/table/wood.webp");
  wood.wrapS = THREE.RepeatWrapping;
  const pages = tex("/table/pages.webp");
  const contact = tex("/table/contact.webp", false);

  // --- The table itself ----------------------------------------------------------
  const LEFT = -3.4;
  const RIGHT = (COUNT - 1) * GAP + 3.4;
  const DEPTH = 5.2;
  const top = keep(slab(RIGHT - LEFT, 0.17, DEPTH, 0.05));
  const woodMat = patch(new THREE.MeshStandardMaterial({ map: wood, roughness: 0.5, transparent: true }), "wood");
  const tableMesh = new THREE.Mesh(top, woodMat);
  tableMesh.position.set((LEFT + RIGHT) / 2, 0, -0.75);
  tableMesh.renderOrder = -1;
  tableMesh.receiveShadow = true;
  scene.add(tableMesh);

  // --- State ---------------------------------------------------------------------
  type Item = {
    root: THREE.Group;
    parts: Record<string, THREE.Object3D>;
    awake: number;
    vel: number;
    spin: number;
    spinVel: number;
    held: boolean;
    seen: boolean;
    shadow: THREE.Mesh;
  };
  const items: Item[] = [];
  let leaf: ReturnType<typeof makeLeaf> | null = null;
  let sparks: THREE.Points | null = null;
  let confetti: ReturnType<typeof makeConfetti> | null = null;
  const plantLeaves: THREE.Object3D[] = [];

  let target = 0; // where the scroll says the camera should be: 0 hero, 1..n projects
  let at = 0;
  let dark = opts.dark ? 1 : 0;
  let darkGoal = dark;
  let w = 1, h = 1, dpr = 1;
  let maxDpr = Math.min(window.devicePixelRatio || 1, coarse ? 1.6 : 2);
  let still = false;
  let visible = true, disposed = false, frame = 0, last = 0, time = 0, ready = false;
  const mouse = { x: 0, y: 0, sx: 0, sy: 0 };

  function applyMood(d: number) {
    sun.color.setRGB(1, mix(0.955, 0.8, d), mix(0.895, 0.58, d));
    sun.intensity = mix(3.5, 1.5, d);
    scene.environmentIntensity = mix(0.56, 0.1, d);
    shared.uWindow.value = 1 - d;
    rim.intensity = mix(0, 0.35, d);
    renderer.toneMappingExposure = mix(1.02, 1.05, d);
    shared.uAo.value = 1;
  }

  // --- Camera ----------------------------------------------------------------------
  const camPos = new THREE.Vector3();
  const camLook = new THREE.Vector3();
  const a = { p: new THREE.Vector3(), l: new THREE.Vector3(), sx: 0, sy: 0 };
  const b = { p: new THREE.Vector3(), l: new THREE.Vector3(), sx: 0, sy: 0 };
  const swing = [-0.3, -0.2, -0.22, -0.16, -0.26, -0.2, -0.24];
  const tilt = [0.32, 0.46, 0.36, 0.72, 0.44, 0.36, 0.42];
  const height = [0.8, 0.36, 0.62, 0.12, 0.42, 0.52, 0.32];
  const centre = [0.02, 0.2, 0.28, -0.12, 0.12, 0.3, 0.32];
  const reach = [1.12, 0.86, 1.2, 0.96, 0.98, 1.04, 0.98];

  function pose(i: number, out: typeof a) {
    const wide = w / h > 1.05;
    const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    if (i <= 0) {
      // Opening view: down the length of the table, first objects close, the rest running away.
      const r = wide ? 12.6 + Math.max(0, 1.55 - w / h) * 5 : 16.5 + Math.max(0, 0.46 - w / h) * 20;
      const az = -1.27;
      const el = wide ? 0.21 : 0.32;
      out.l.set(wide ? 4 : 2, 0.45, 0);
      out.p.set(out.l.x + Math.sin(az) * Math.cos(el) * r, out.l.y + Math.sin(el) * r, Math.cos(az) * Math.cos(el) * r);
      out.sx = wide ? 0.335 : 0;
      out.sy = wide ? 0.08 : 0.28;
      return;
    }
    const k = Math.min(COUNT, i) - 1;
    const x = k * GAP;
    // Far enough back that the object and its companions fit the free part of the screen.
    const need = 2.45 * reach[k];
    const freeW = still ? 0.92 : wide ? 0.56 : 0.98;
    const freeH = still ? 0.92 : wide ? 0.86 : 0.46;
    const dist = Math.max(need / (2 * tan * (w / h) * freeW), (2.05 * reach[k]) / (2 * tan * freeH));
    const az = swing[k];
    const el = tilt[k];
    out.l.set(x + centre[k], height[k], 0);
    out.p.set(out.l.x + Math.sin(az) * Math.cos(el) * dist, out.l.y + Math.sin(el) * dist, Math.cos(az) * Math.cos(el) * dist);
    out.sx = wide && !still ? 0.21 : 0;
    out.sy = wide ? 0.01 : -0.2;
  }

  function placeCamera() {
    const p = clamp(at, 0, COUNT + 0.4);
    const i = Math.min(COUNT - 1, Math.floor(p));
    const t = p - i;
    // Rest on each object, then travel: an eased step rather than a constant slide.
    const e = smooth(0.08, 0.92, t);
    pose(i, a);
    pose(i + 1, b);
    camPos.lerpVectors(a.p, b.p, e);
    camLook.lerpVectors(a.l, b.l, e);
    const lift = Math.sin(e * Math.PI) * 0.22;
    camPos.y += lift;
    const past = Math.max(0, p - COUNT);
    camPos.y += past * 1.5;
    camPos.z += past * 2;
    camPos.x += mouse.sx * 0.28;
    camPos.y += mouse.sy * -0.16;
    camera.position.copy(camPos);
    camera.lookAt(camLook);
    const sx = mix(a.sx, b.sx, e), sy = mix(a.sy, b.sy, e);
    camera.setViewOffset(w, h, -sx * w, -sy * h, w, h);
    const fx = camLook.x - Math.max(0, 1 - p) * 2.4;
    (shared.uPool.value as THREE.Vector2).set(fx + 0.2, mix(0.05, 0.42, smooth(0, 1, p)));
    sun.target.position.set(fx, 0, 0);
    sun.position.copy(sunDir).multiplyScalar(9).add(sun.target.position);
  }

  // --- Things that move ---------------------------------------------------------------
  function animate(dt: number) {
    const heat = 0.55 + 0.5 * (items[1]?.awake ?? 0);
    shared.uHeat.value = heat * (0.94 + 0.06 * Math.sin(time * 7.3) * Math.sin(time * 3.1)) * mix(1.7, 2.6, dark);
    glow.intensity = (0.8 + 1.7 * (items[1]?.awake ?? 0)) * mix(0.7, 0.95, dark) * (0.92 + 0.08 * Math.sin(time * 9));
    shared.uBulb.value = mix(0.25, 0.5, dark) + (items[0]?.awake ?? 0) * mix(1.1, 2.6, dark);

    // Once passed, an object slides back a little so it never sits behind the next one's words.
    const slip = (k: number) => (w / h > 1.05 && !still ? 1.7 * smooth(0.3, 0.95, at - (k + 1)) : 0);
    sparks?.position.setX(GAP - slip(1));
    glow.position.x = GAP - slip(1);
    confetti?.mesh.position.setX(4 * GAP - 0.16 - slip(4));

    items.forEach((it, k) => {
      it.root.position.x = k * GAP - slip(k);
      const near = Math.abs(at - (k + 1));
      const goal = near < 0.42 ? 1 : 0;
      // Critically damped spring: calm, no bounce.
      const w0 = 4.2;
      it.vel += (w0 * w0 * (goal - it.awake) - 2 * w0 * it.vel) * dt;
      it.awake += it.vel * dt;
      const o = it.awake;
      if (!it.held) {
        it.spin += it.spinVel * dt;
        it.spinVel *= Math.exp(-dt * 2.2);
        if (near > 0.5) it.spin *= Math.exp(-dt * 3);
      }
      // In the opening view everything is turned to face the camera, and straightens up on the way in.
      it.root.rotation.y = it.spin - 0.72 * (1 - smooth(0, 1, at));
      const show = Math.abs(at - 0.9 - k) < 4.6 || at < 0.6;
      it.root.visible = show;
      if (!show) return;
      const p = it.parts;
      switch (OBJECTS[k]) {
        case "stall":
          if (p.stall_bulbs) p.stall_bulbs.rotation.x = Math.sin(time * 1.1) * 0.012;
          break;
        case "cake":
          if (p.cake_dome) {
            const d = p.cake_dome;
            const u = d.userData.home as THREE.Vector3;
            d.position.set(u.x - 0.1 * o, u.y + 0.62 * o + Math.sin(time * 0.9) * 0.014 * o, u.z - 0.12 * o);
            d.rotation.set(-0.1 * o, 0, 0.2 * o);
          }
          break;
        case "journal":
          leaf?.turn(0.5 - 0.5 * Math.cos(Math.PI * clamp(o, 0, 1)));
          if (p.journal_gear) p.journal_gear.rotation.y = -time * 0.16 - o * 1.4;
          break;
        case "party":
          if (p.gift_lid) {
            const u = p.gift_lid.userData.home as THREE.Vector3;
            p.gift_lid.position.set(u.x + 0.16 * o, u.y + 0.3 * o, u.z - 0.1 * o);
            p.gift_lid.rotation.set(-0.16 * o, 0, -0.3 * o);
          }
          if (goal && !it.seen && o > 0.25) confetti?.burst();
          it.seen = goal === 1 && (it.seen || o > 0.25);
          break;
        case "plant":
          plantLeaves.forEach((l, j) => {
            const g = smooth(j * 0.06, 0.55 + j * 0.06, 0.35 + o * 0.75);
            l.scale.setScalar(mix(0.62, 1, g));
            l.rotation.z = Math.sin(time * 0.8 + j) * 0.012;
          });
          break;
        case "books":
          if (p.book_top) {
            const u = p.book_top.userData.home as THREE.Vector3;
            p.book_top.position.set(u.x + 0.05 * o, u.y + 0.2 * o + Math.sin(time) * 0.01 * o, u.z);
            p.book_top.rotation.set(0.16 * o, p.book_top.userData.ry - 0.35 * o, 0.05 * o);
          }
          break;
      }
    });
    if (sparks) (sparks.material as THREE.ShaderMaterial).uniforms.uAmount.value = 0.25 + (items[1]?.awake ?? 0) * 0.75;
    confetti?.step(dt);
  }

  // --- Loop, with a governor that trades sharpness for smoothness --------------------
  let slow = 0, warm = 0;
  function govern(ms: number) {
    if (forced || warm++ < 20 || ms > 250) return;
    if (ms > 24) slow++; else slow = Math.max(0, slow - 1);
    if (slow > 24) {
      slow = 0;
      if (dpr > 0.85) { maxDpr = Math.max(0.8, dpr * 0.8); size(); }
      else if (sun.shadow.mapSize.x > 512) { sun.shadow.mapSize.setScalar(512); sun.shadow.map?.dispose(); sun.shadow.map = null; }
      else if (ms > 60) opts.onGiveUp();
    }
  }

  function render() {
    renderer.render(scene, camera);
  }

  function tick(now: number) {
    frame = 0;
    if (disposed || !visible) return;
    const ms = last ? now - last : 16;
    const dt = Math.min(0.05, ms / 1000);
    last = now;
    time += dt;
    shared.uTime.value = time;
    at += (target - at) * (1 - Math.exp(-dt * 7.5));
    if (Math.abs(target - at) < 0.0002) at = target;
    mouse.sx += (mouse.x - mouse.sx) * (1 - Math.exp(-dt * 3));
    mouse.sy += (mouse.y - mouse.sy) * (1 - Math.exp(-dt * 3));
    if (dark !== darkGoal) {
      dark += (darkGoal - dark) * (1 - Math.exp(-dt * 5));
      if (Math.abs(dark - darkGoal) < 0.004) dark = darkGoal;
      applyMood(dark);
    }
    animate(dt);
    placeCamera();
    render();
    govern(ms);
    frame = requestAnimationFrame(tick);
  }
  const wake = () => {
    if (!frame && !disposed && visible && ready) {
      last = 0;
      frame = requestAnimationFrame(tick);
    }
  };

  function size() {
    const r = canvas.getBoundingClientRect();
    if (!r.width || !r.height) return;
    w = r.width; h = r.height;
    dpr = maxDpr;
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    if (ready) { placeCamera(); render(); }
  }

  // --- Touch and mouse: a sideways drag turns the object, up and down still scrolls ----
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  let drag: { id: number; x: number; y: number; px: number; moved: boolean; k: number; t: number } | null = null;
  const boxes: THREE.Box3[] = [];
  function hit(ev: PointerEvent) {
    const r = canvas.getBoundingClientRect();
    ndc.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    let best = -1, dist = Infinity;
    const v = new THREE.Vector3();
    boxes.forEach((bx, i) => {
      if (!items[i].root.visible) return;
      const q = ray.ray.intersectBox(bx, v);
      if (q) {
        const d = q.distanceTo(camera.position);
        if (d < dist) { dist = d; best = i; }
      }
    });
    return best;
  }
  const onDown = (ev: PointerEvent) => {
    const k = ready ? hit(ev) : -1;
    if (k < 0) return;
    drag = { id: ev.pointerId, x: ev.clientX, y: ev.clientY, px: ev.clientX, moved: false, k, t: performance.now() };
    if (ev.pointerType === "mouse") canvas.setPointerCapture(ev.pointerId);
  };
  const onMove = (ev: PointerEvent) => {
    if (ev.pointerType === "mouse") {
      mouse.x = (ev.clientX / window.innerWidth) * 2 - 1;
      mouse.y = (ev.clientY / window.innerHeight) * 2 - 1;
      if (!drag) canvas.style.cursor = ready && hit(ev) >= 0 ? "grab" : "";
    }
    if (!drag || ev.pointerId !== drag.id) return;
    if (!drag.moved && Math.hypot(ev.clientX - drag.x, ev.clientY - drag.y) > 7) drag.moved = true;
    if (!drag.moved) return;
    canvas.style.cursor = "grabbing";
    const it = items[drag.k];
    const now = performance.now();
    const d = ((ev.clientX - drag.px) / Math.min(w, 700)) * Math.PI * 1.5;
    it.held = true;
    it.spin += d;
    it.spinVel = clamp(d / Math.max(0.008, (now - drag.t) / 1000), -7, 7);
    drag.px = ev.clientX;
    drag.t = now;
  };
  const end = (ev: PointerEvent, open: boolean) => {
    if (!drag || ev.pointerId !== drag.id) return;
    const d = drag;
    drag = null;
    canvas.style.cursor = "";
    items[d.k].held = false;
    if (performance.now() - d.t > 90) items[d.k].spinVel = 0;
    if (open && !d.moved) opts.onOpen(d.k);
  };
  const onUp = (ev: PointerEvent) => end(ev, true);
  const onCancel = (ev: PointerEvent) => end(ev, false);
  canvas.addEventListener("pointerdown", onDown);
  canvas.addEventListener("pointermove", onMove);
  canvas.addEventListener("pointerup", onUp);
  canvas.addEventListener("pointercancel", onCancel);

  const onLost = (e: Event) => { e.preventDefault(); opts.onGiveUp(); };
  canvas.addEventListener("webglcontextlost", onLost);
  const ro = new ResizeObserver(size);
  ro.observe(canvas);
  const onVis = () => { visible = !document.hidden && inView; if (visible) wake(); };
  let inView = true;
  const io = new IntersectionObserver(([e]) => { inView = e.isIntersecting; onVis(); }, { rootMargin: "10% 0px" });
  io.observe(canvas);
  document.addEventListener("visibilitychange", onVis);

  // --- Build ------------------------------------------------------------------------
  async function build() {
    const data = await loadTable("/table/table.bin", abort.signal);
    if (disposed) return;
    for (const name of data.palette) {
      const [c, r, m, g] = PALETTE[name] ?? PALETTE.ivory;
      palColor.push(new THREE.Color(c));
      palLook.push(new THREE.Vector3(r, m, g));
    }
    const std = () => new THREE.MeshStandardMaterial();
    const opaque = patch(std(), "palette");
    const paper = patch(new THREE.MeshStandardMaterial({ map: pages, roughness: 0.9 }), "plain");
    const glassMat = patch(new THREE.MeshStandardMaterial({ roughness: 0.05, transparent: true, depthWrite: false, side: THREE.DoubleSide }), "glass");
    const coal = patch(std(), "coal");
    const bulb = patch(std(), "bulb");
    const mats = [opaque, paper, glassMat, coal, bulb];

    data.objects.forEach((ob, k) => {
      const root = new THREE.Group();
      root.position.set(k * GAP, 0.001, 0);
      const parts: Record<string, THREE.Object3D> = {};
      const bounds = new THREE.Box3();
      for (const part of ob.parts) {
        if (part.name === "journal_leaf") continue;
        if (part.geometry.attributes.uv) {
          // Left page samples the left half of the spread, right page the right half.
          const uv = part.geometry.attributes.uv, pos = part.geometry.attributes.position;
          const out = new Float32Array(uv.count * 2);
          for (let i = 0; i < uv.count; i++) {
            out[i * 2] = uv.getX(i) * 0.5 + (pos.getX(i) > 0 ? 0.5 : 0);
            out[i * 2 + 1] = uv.getY(i);
          }
          part.geometry.setAttribute("uv", new THREE.BufferAttribute(out, 2));
        }
        keep(part.geometry);
        const mesh = new THREE.Mesh(part.geometry, mats);
        const clear = part.geometry.groups.some((g) => g.materialIndex === 2);
        mesh.castShadow = !clear;
        mesh.receiveShadow = !clear;
        if (clear) mesh.renderOrder = 3;
        mesh.position.copy(part.position);
        mesh.quaternion.copy(part.quaternion);
        mesh.userData.home = part.position.clone();
        mesh.userData.ry = new THREE.Euler().setFromQuaternion(part.quaternion, "YXZ").y;
        mesh.rotation.order = "YXZ";
        parts[part.name] = mesh;
        root.add(mesh);
      }
      // Baked contact shadow, so nothing looks like it is floating.
      const g = keep(new THREE.PlaneGeometry(3.6, 3.6));
      const uv = g.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setX(i, (k + uv.getX(i)) / COUNT);
      const cm = keep(new THREE.MeshBasicMaterial({ color: 0x2a1508, alphaMap: contact, transparent: true, opacity: 0.62, depthWrite: false, toneMapped: false }));
      const shadow = new THREE.Mesh(g, cm);
      shadow.rotation.x = -Math.PI / 2;
      shadow.position.y = 0.002;
      shadow.renderOrder = 1;
      root.add(shadow);
      scene.add(root);
      items.push({ root, parts, awake: 0, vel: 0, spin: 0, spinVel: 0, held: false, seen: false, shadow });
      root.updateMatrixWorld(true);
      Object.values(parts).forEach((m) => bounds.expandByObject(m));
      boxes.push(bounds);
    });

    // The plant's leaves grow one by one; split them out of the merged part by where they attach.
    if (items[5]?.parts.plant_leaves) plantLeaves.push(items[5].parts.plant_leaves);

    leaf = makeLeaf(paper);
    items[3].root.add(leaf.mesh);
    keep(leaf.mesh.geometry);
    sparks = makeSparks();
    sparks.position.set(GAP, 0.45, 0);
    scene.add(sparks);
    keep(sparks.geometry);
    keep(sparks.material as THREE.Material);
    confetti = makeConfetti(patch(new THREE.MeshStandardMaterial({ roughness: 0.6, side: THREE.DoubleSide }), "plain"));
    confetti.mesh.position.set(4 * GAP - 0.16, 0.6, -0.06);
    scene.add(confetti.mesh);
    glow.position.set(GAP, 0.62, 0);

    applyMood(dark);
    at = target;
    size();
    placeCamera();
    animate(0.016);
    await Promise.all([renderer.compileAsync(scene, camera), wood.image ? 0 : new Promise((r) => setTimeout(r, 250))]).catch(() => {});
    if (disposed) return;
    ready = true;
    render();
    opts.onReady();
    wake();
  }
  build().catch((e) => { if (!disposed) { console.warn(e); opts.onGiveUp(); } });

  return {
    /** 0 is the opening view, 1 to n are the projects. Fractions travel between them. */
    setProgress(p: number) { target = p; wake(); },
    setDark(d: boolean) { darkGoal = d ? 1 : 0; wake(); },
    /** Used to take the fallback pictures and by tests: jump straight to a moment. */
    snap(p: number, awake = 1, picture = false) {
      still = picture;
      target = at = p;
      items.forEach((it, k) => { it.awake = Math.abs(p - k - 1) < 0.42 ? awake : 0; it.vel = 0; });
      dark = darkGoal; applyMood(dark);
      animate(0.0001); placeCamera(); render();
    },
    dispose() {
      disposed = true;
      abort.abort();
      cancelAnimationFrame(frame);
      ro.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", onVis);
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("pointercancel", onCancel);
      canvas.removeEventListener("webglcontextlost", onLost);
      disposables.forEach((d) => d.dispose());
      sun.shadow.map?.dispose();
      renderer.dispose();
    },
  };
}

export type Table = ReturnType<typeof createTable>;

/** A bright tent of softboxes, baked once into a small reflection map. */
function makeStudio(renderer: THREE.WebGLRenderer) {
  const s = new THREE.Scene();
  const box = new THREE.BoxGeometry(1, 1, 1);
  const wall = new THREE.MeshBasicMaterial({ side: THREE.BackSide, color: new THREE.Color(0.78, 0.76, 0.76) });
  const room = new THREE.Mesh(box, wall);
  room.scale.set(14, 9, 14);
  s.add(room);
  const panel = (x: number, y: number, z: number, sx: number, sy: number, sz: number, v: number, tint = 0xffffff) => {
    const m = new THREE.Mesh(box, new THREE.MeshBasicMaterial({ color: new THREE.Color(tint).multiplyScalar(v) }));
    m.position.set(x, y, z);
    m.scale.set(sx, sy, sz);
    s.add(m);
  };
  panel(-6.8, 1.6, 1.4, 0.2, 4.6, 2.4, 11, 0xfff6ea);
  panel(-6.8, 1.6, -1.8, 0.2, 4.6, 2.4, 11, 0xfff6ea);
  panel(1, 4.4, 0, 6, 0.2, 4, 2.6);
  panel(6.8, 1, 2, 0.2, 5, 5, 1.6, 0xfdeef4);
  panel(0, -4.4, 0, 14, 0.2, 14, 0.42, 0xd9b48c);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const rt = pmrem.fromScene(s, 0.035);
  pmrem.dispose();
  s.traverse((o) => { if (o instanceof THREE.Mesh) (o.material as THREE.Material).dispose(); });
  box.dispose();
  return rt;
}

/** A table top with rounded edges; uv runs along the grain, one repeat every 9 units. */
function slab(length: number, thick: number, depth: number, r: number) {
  const pts: [number, number, number, number][] = [];
  const z = depth / 2;
  const push = (cx: number, cy: number, a0: number, a1: number) => {
    for (let i = 0; i <= 6; i++) {
      const a = mix(a0, a1, i / 6);
      pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r, Math.cos(a), Math.sin(a)]);
    }
  };
  push(z - r, -thick + r, -Math.PI / 2, 0);
  push(z - r, -r, 0, Math.PI / 2);
  push(-z + r, -r, Math.PI / 2, Math.PI);
  push(-z + r, -thick + r, Math.PI, Math.PI * 1.5);
  const n = pts.length;
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], idx: number[] = [];
  let run = 0;
  const run_: number[] = [0];
  for (let i = 1; i <= n; i++) {
    const p = pts[i % n], q = pts[i - 1];
    run += Math.hypot(p[0] - q[0], p[1] - q[1]);
    run_.push(run);
  }
  for (const s of [-1, 1])
    for (let i = 0; i <= n; i++) {
      const p = pts[i % n];
      pos.push((s * length) / 2, p[1], p[0]);
      nor.push(0, p[3], p[2]);
      uv.push((s * length) / 18, run_[i] / 3.6);
    }
  for (let i = 0; i < n; i++) idx.push(i, n + 1 + i, i + 1, i + 1, n + 1 + i, n + 2 + i);
  for (const s of [-1, 1]) {
    const o = pos.length / 3;
    for (const p of pts) { pos.push((s * length) / 2, p[1], p[0]); nor.push(s, 0, 0); uv.push(p[1] * 0.6, p[0] / 3.6); }
    for (let i = 1; i < n - 1; i++) idx.push(o, s > 0 ? o + i : o + i + 1, s > 0 ? o + i + 1 : o + i);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

/** One sheet of the journal, bent along its length as it turns. */
function makeLeaf(mat: THREE.Material) {
  const W = 0.77, D = 1.05, N = 26, M = 4;
  const g = new THREE.PlaneGeometry(1, 1, N, M);
  const pos = g.attributes.position as THREE.BufferAttribute;
  const uv = g.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) uv.setX(i, 0.5 + uv.getX(i) * 0.5);
  const mesh = new THREE.Mesh(g, (mat as THREE.MeshStandardMaterial).clone());
  const m2 = mesh.material as THREE.MeshStandardMaterial;
  m2.side = THREE.DoubleSide;
  m2.onBeforeCompile = mat.onBeforeCompile;
  m2.customProgramCacheKey = () => "table-leaf";
  mesh.castShadow = mesh.receiveShadow = true;
  // The curve of the open pages underneath (see journal() in tools/table/models.py).
  const top = (u: number) => 0.03 + 0.085 * (1 - Math.pow(1 - Math.min(1, u * 4.2), 3)) * (1 - 0.42 * u);
  const rest: number[] = [];
  for (let i = 0; i < N; i++) rest.push(Math.atan2(top((i + 1) / N) - top(i / N), W / N));
  let prev = -1;
  const turn = (t: number) => {
    if (Math.abs(t - prev) < 0.0005) return;
    prev = t;
    const xs = [0], ys = [0];
    for (let i = 0; i < N; i++) {
      const u = i / N;
      const k = smooth(0, 1, clamp(t * 1.55 - 0.55 * u, 0, 1));
      const ang = mix(rest[i], Math.PI - rest[i], k);
      xs.push(xs[i] + (Math.cos(ang) * W) / N);
      ys.push(ys[i] + (Math.sin(ang) * W) / N);
    }
    for (let j = 0; j <= M; j++)
      for (let i = 0; i <= N; i++) pos.setXYZ(j * (N + 1) + i, xs[i] + 0.004, ys[i] + 0.036, (j / M - 0.5) * D);
    pos.needsUpdate = true;
    g.computeVertexNormals();
  };
  turn(0);
  return { mesh, turn };
}

/** A few sparks lifting off the coals. */
function makeSparks() {
  const n = 34;
  const seed = new Float32Array(n * 3);
  for (let i = 0; i < seed.length; i++) seed[i] = Math.random();
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(seed, 3));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.6, 0), 1.6);
  const m = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uTime: { value: 0 }, uAmount: { value: 0 } },
    vertexShader: /* glsl */ `
      uniform float uTime, uAmount; varying float vA;
      void main(){
        float life = fract(position.x + uTime*(.1+.12*position.y));
        float a = position.z*6.283, r = .34*sqrt(position.y);
        vec3 p = vec3(cos(a)*r, life*1.5, sin(a)*r);
        p.x += sin(uTime*1.3 + position.x*20.)*.09*life + life*life*.18;
        p.z += cos(uTime*1.1 + position.y*20.)*.07*life;
        vA = smoothstep(0.,.08,life)*pow(1.-life,1.6)*step(position.z, uAmount);
        vec4 mv = modelViewMatrix*vec4(p,1.);
        gl_Position = projectionMatrix*mv;
        gl_PointSize = max(1.5,(projectionMatrix[1][1]*(.004+.007*position.y)*(1.-life*.5)/-mv.z)*900.);
      }`,
    fragmentShader: /* glsl */ `
      varying float vA;
      void main(){ float d=length(gl_PointCoord-.5)*2.; float a=smoothstep(1.,.2,d)*vA; if(a<.01)discard;
        gl_FragColor=vec4(mix(vec3(.95,.2,.02),vec3(1.,.5,.12),smoothstep(.6,.0,d)),a);
        #include <colorspace_fragment>
      }`,
  });
  const p = new THREE.Points(g, m);
  p.onBeforeRender = () => { m.uniforms.uTime.value = performance.now() / 1000; };
  p.renderOrder = 4;
  return p;
}

/** Paper confetti: thrown once when the gift opens, then it settles on the table. */
function makeConfetti(mat: THREE.Material) {
  const n = 90;
  const g = new THREE.CircleGeometry(0.022, 9);
  const mesh = new THREE.InstancedMesh(g, mat, n);
  mesh.castShadow = true;
  mesh.frustumCulled = false;
  mesh.visible = false;
  const colors = ["#db2777", "#dd9d33", "#1f7a4a", "#f4c6d5", "#182c54", "#fbf3e6"].map((c) => new THREE.Color(c));
  for (let i = 0; i < n; i++) mesh.setColorAt(i, colors[i % colors.length]);
  const pos = Array.from({ length: n }, () => new THREE.Vector3());
  const vel = Array.from({ length: n }, () => new THREE.Vector3());
  const rot = Array.from({ length: n }, () => new THREE.Euler());
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1);
  let live = false, age = 0;
  const floor = -0.592;
  const write = () => {
    for (let i = 0; i < n; i++) mesh.setMatrixAt(i, m4.compose(pos[i], q.setFromEuler(rot[i]), one));
    mesh.instanceMatrix.needsUpdate = true;
  };
  return {
    mesh,
    burst() {
      live = true; age = 0; mesh.visible = true;
      for (let i = 0; i < n; i++) {
        const a = Math.random() * 6.283, s = 0.25 + Math.random() * 1.15;
        pos[i].set((Math.random() - 0.5) * 0.3, 0, (Math.random() - 0.5) * 0.3);
        vel[i].set(Math.cos(a) * s, 2.3 + Math.random() * 1.9, Math.sin(a) * s * 0.9);
        rot[i].set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
      }
      write();
    },
    step(dt: number) {
      if (!live) return;
      age += dt;
      for (let i = 0; i < n; i++) {
        const p = pos[i], v = vel[i];
        if (p.y <= floor && v.y <= 0) { p.y = floor; rot[i].x = -Math.PI / 2; rot[i].y = 0; continue; }
        v.y -= 4.6 * dt;
        v.multiplyScalar(Math.exp(-dt * (v.y < 0 ? 2.4 : 1.1)));
        p.addScaledVector(v, dt);
        p.x += Math.sin(age * 5 + i) * 0.0016;
        rot[i].x += dt * (5 + (i % 5)); rot[i].z += dt * 3;
      }
      write();
      if (age > 6) live = false;
    },
  };
}
