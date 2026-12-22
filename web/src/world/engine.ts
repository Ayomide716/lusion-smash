import { clamp, compose, cross, lookAt, mix, mul, norm, project, rgb, smooth, sub, type M4, type V3 } from "./math";
import { load } from "./load";
import { loadModel, type Model } from "./model";
import { BASE, OBJECTS, ROOMS, type ObjectName } from "./rooms";
import { DEPTH_FRAG, objectFrag, POINT_FRAG, POINT_VERT, setFrag, VERT } from "./shaders";
import { backOf, between, DEEP, forward, FOV, FRAME, frontOf, placeOf, poseOf, ROOM, roomAt, spot, STROLL, type Pose, type Spot } from "./walk";

type Mesh = { vao: WebGLVertexArrayObject; groups: [number, number, number][]; t: V3; q: number[]; name: string; M: M4 };
type Item = { name: ObjectName; meshes: Mesh[]; mat: Float32Array; matB: Float32Array; awake: number; vel: number; since: number; spin: number; spinVel: number; held: boolean; burst: number };
type Prog = { p: WebGLProgram; u: Record<string, WebGLUniformLocation | null> };

/** The light in one room at this moment. */
type Light = {
  spot: Spot; room: V3; key: V3; from: V3; to: V3; cone: [number, number]; soft: number; back: number; fill: number; rim: number;
  glow: V3; glowAt: V3; halo: number; gloss: number; on: number; door: V3; next: V3; open: boolean;
};
/** Small things the page tells the room. */
export type News = { service?: number; quote?: number; writing?: number; sent?: boolean; file?: number; reading?: number; lift?: number };
export type World = {
  /** The places along this page, in order. */
  route(places: string[]): void;
  /** Where we are on it: 2.5 is halfway from the third place to the fourth. */
  go(at: number, jump?: boolean): void;
  tell(news: News): void;
  /** A tap on the lamp or an object. */
  onTap?: (name: ObjectName) => void;
  lampOn(v: boolean): void;
  size(): void;
  still(a: string, awake: number, b?: string, t?: number, seconds?: number): void;
  dispose(free?: boolean): void;
};

const rad = Math.PI / 180;
const NEAR = 0.12;
const LAYERS = 3;

export function createWorld(canvas: HTMLCanvasElement, opts: { first: string; onReady: () => void; onFail: (why: string) => void; coarse: boolean; force?: boolean }): World {
  const gl = canvas.getContext("webgl2", { antialias: true, alpha: false, powerPreference: "high-performance", failIfMajorPerformanceCaveat: !opts.force }) as WebGL2RenderingContext;
  if (!gl) throw new Error("no webgl2");
  // No graphics chip: the processor would have to paint every frame, so keep the still.
  const chip = gl.getExtension("WEBGL_debug_renderer_info");
  const name = String(gl.getParameter(chip ? chip.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  if (!opts.force && /swiftshader|llvmpipe|softpipe|software|basic render/i.test(name)) throw new Error("software");
  const taps = opts.coarse ? 9 : 16;
  const par = gl.getExtension("KHR_parallel_shader_compile");
  gl.getExtension("EXT_color_buffer_float");

  // --- Programs: all start compiling at once, and are only read when they are done --------
  const compile = (vs: string, fs: string) => {
    const p = gl.createProgram()!;
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const) {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    return p;
  };
  const raw = { set: compile(VERT, setFrag(taps)), obj: compile(VERT, objectFrag(taps)), depth: compile(VERT, DEPTH_FRAG), pts: compile(POINT_VERT, POINT_FRAG) };
  const linked = async () => {
    if (par) while (!Object.values(raw).every((p) => gl.getProgramParameter(p, par.COMPLETION_STATUS_KHR))) await new Promise((r) => setTimeout(r, 8));
    const out = {} as Record<keyof typeof raw, Prog>;
    for (const k of Object.keys(raw) as (keyof typeof raw)[]) {
      const p = raw[k];
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
        const logs = gl.getAttachedShaders(p)!.map((s) => gl.getShaderInfoLog(s)).join("\n");
        throw new Error(`${k}: ${gl.getProgramInfoLog(p)} ${logs}`);
      }
      const u: Prog["u"] = {};
      const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) as number;
      for (let i = 0; i < n; i++) {
        const a = gl.getActiveUniform(p, i)!;
        const name = a.name.replace("[0]", "");
        u[name] = gl.getUniformLocation(p, a.name);
      }
      out[k] = { p, u };
    }
    return out;
  };
  let pr: Record<keyof typeof raw, Prog>;

  // --- Buffers ---------------------------------------------------------------------------
  const buf = (data: ArrayBufferView, target: number = gl.ARRAY_BUFFER) => {
    const b = gl.createBuffer();
    gl.bindBuffer(target, b);
    gl.bufferData(target, data, gl.STATIC_DRAW);
    return b;
  };
  const upload = (m: Model): Mesh[] =>
    m.parts.map((p) => {
      const vao = gl.createVertexArray()!;
      gl.bindVertexArray(vao);
      buf(p.position); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
      buf(p.normal); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.BYTE, true, 0, 0);
      buf(p.look); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, 0, 0);
      if (p.uv) { buf(p.uv); gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 2, gl.UNSIGNED_SHORT, true, 0, 0); }
      buf(p.index, gl.ELEMENT_ARRAY_BUFFER);
      let at = 0;
      const groups = p.groups.map(([kind, n]): [number, number, number] => { const g: [number, number, number] = [kind, at, n]; at += n; return g; });
      gl.bindVertexArray(null);
      return { vao, groups, t: p.t, q: p.q, name: p.name, M: new Float32Array(16) };
    });

  // The rooms, all in one buffer: floor, walls, ceiling and the thickness of the doorways.
  const shell = (() => {
    const pos: number[] = [], nor: number[] = [], look: number[] = [], idx: number[] = [], range: [number, number][] = [];
    const quad = (a: V3, b: V3, c: V3, d: V3, n: V3, kind = 0) => {
      const k = pos.length / 3;
      for (const p of [a, b, c, d]) { pos.push(...p); nor.push(n[0] * 127, n[1] * 127, n[2] * 127, 0); look.push(kind, 255, 0, 0); }
      idx.push(k, k + 1, k + 2, k, k + 2, k + 3);
    };
    const { half: X, high: Y, gate: [gx, gy] } = ROOM;
    const wall = (z: number, n: number) => {
      quad([-X, 0, z], [-gx, 0, z], [-gx, Y, z], [-X, Y, z], [0, 0, n]);
      quad([gx, 0, z], [X, 0, z], [X, Y, z], [gx, Y, z], [0, 0, n]);
      quad([-gx, gy, z], [gx, gy, z], [gx, Y, z], [-gx, Y, z], [0, 0, n]);
    };
    OBJECTS.forEach((name, i) => {
      const at = idx.length, open = ROOMS[name].open, zf = i && ROOMS[OBJECTS[i - 1]].open ? frontOf(i) : i ? frontOf(i) : 6, zb = open ? frontOf(i + 1) : backOf(i), zn = frontOf(i + 1);
      quad([-X, 0, zf], [X, 0, zf], [X, 0, zb], [-X, 0, zb], [0, 1, 0]);
      quad([-X, Y, zf], [X, Y, zf], [X, Y, zb], [-X, Y, zb], [0, -1, 0]);
      quad([-X, 0, zf], [-X, 0, zb], [-X, Y, zb], [-X, Y, zf], [1, 0, 0]);
      quad([X, 0, zf], [X, 0, zb], [X, Y, zb], [X, Y, zf], [-1, 0, 0]);
      if (i && !ROOMS[OBJECTS[i - 1]].open) wall(zf, -1);
      if (!open) {
        wall(zb, 1);
        quad([-gx, 0, zb], [gx, 0, zb], [gx, 0, zn], [-gx, 0, zn], [0, 1, 0], 1);
        quad([-gx, gy, zb], [gx, gy, zb], [gx, gy, zn], [-gx, gy, zn], [0, -1, 0], 1);
        quad([-gx, 0, zb], [-gx, 0, zn], [-gx, gy, zn], [-gx, gy, zb], [1, 0, 0], 1);
        quad([gx, 0, zb], [gx, 0, zn], [gx, gy, zn], [gx, gy, zb], [-1, 0, 0], 1);
      }
      range.push([at, idx.length - at]);
    });
    // Outside, past the last doorway: early morning.
    const at = idx.length, z = frontOf(OBJECTS.length) - 7;
    quad([-14, -3, z], [14, -3, z], [14, 12, z], [-14, 12, z], [0, 0, 1], 3);
    range.push([at, 6]);
    const vao = gl.createVertexArray()!;
    gl.bindVertexArray(vao);
    buf(new Float32Array(pos)); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    buf(new Int8Array(nor)); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.BYTE, true, 0, 0);
    buf(new Uint8Array(look)); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, 0, 0);
    buf(new Uint16Array(idx), gl.ELEMENT_ARRAY_BUFFER);
    gl.bindVertexArray(null);
    return { vao, range };
  })();
  const points = (() => {
    const vao = gl.createVertexArray()!;
    gl.bindVertexArray(vao);
    const s = new Float32Array(160 * 4);
    let r = 7;
    for (let i = 0; i < s.length; i++) { r = (r * 16807) % 2147483647; s[i] = r / 2147483647; }
    buf(s); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);
    return vao;
  })();

  // --- Textures --------------------------------------------------------------------------
  const tex = (fill: number[]) => {
    const t = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(fill));
    return t;
  };
  const stop = new AbortController();
  const picture = async (t: WebGLTexture, src: string) => {
    const b = await load(src, stop.signal, async (file) => createImageBitmap(await file.blob(), { colorSpaceConversion: "none" }));
    if (gone) return;
    gl.activeTexture(gl.TEXTURE7);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, b);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const an = gl.getExtension("EXT_texture_filter_anisotropic");
    if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 6);
    b.close();
    fresh.clear(); dirty = true;
    wake();
  };
  const white = () => tex([255, 255, 255, 255]);
  const pages: Partial<Record<ObjectName, WebGLTexture>> = { lamp: white(), journal: white(), letter: white() };
  const PICS: Partial<Record<ObjectName, string>> = { lamp: "sketch", journal: "pages", letter: "letter" };
  const contact = white();

  // Shadows: one sheet each for the three rooms nearest the camera, redrawn only when something in them moves.
  const SH = 1024;
  const depth = gl.createTexture()!;
  gl.bindTexture(gl.TEXTURE_2D_ARRAY, depth);
  gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1, gl.DEPTH_COMPONENT24, SH, SH, LAYERS);
  const sampler = (cmp: boolean) => {
    const s = gl.createSampler()!;
    const f = cmp ? gl.LINEAR : gl.NEAREST;
    gl.samplerParameteri(s, gl.TEXTURE_MIN_FILTER, f);
    gl.samplerParameteri(s, gl.TEXTURE_MAG_FILTER, f);
    gl.samplerParameteri(s, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.samplerParameteri(s, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    if (cmp) gl.samplerParameteri(s, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
    return s;
  };
  const sCmp = sampler(true), sRaw = sampler(false);
  const shadowFb = Array.from({ length: LAYERS }, (_, i) => {
    const fb = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, depth, 0, i);
    gl.drawBuffers([gl.NONE]);
    gl.readBuffer(gl.NONE);
    return fb;
  });
  /** Which room each sheet holds right now, and the light it was drawn from. */
  const fresh = new Map<number, string>();
  const SMs = new Map<number, M4>();

  const reflTex = gl.createTexture()!, reflDepth = gl.createRenderbuffer()!, reflFb = gl.createFramebuffer()!;
  let rw = 0, rh = 0;
  const reflSize = (w: number, h: number) => {
    rw = w; rh = h;
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, reflTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.bindRenderbuffer(gl.RENDERBUFFER, reflDepth);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, w, h);
    gl.bindFramebuffer(gl.FRAMEBUFFER, reflFb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, reflTex, 0);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, reflDepth);
  };

  // --- State -----------------------------------------------------------------------------
  const items = new Map<ObjectName, Item>();
  let ready = false, gone = false, frame = 0, last = 0, time = 2, dirty = true, idle = 0, lag = 0, rest = 0;
  /** Nothing is moving, so the picture is held and nothing is drawn. */
  let held = false;
  let w = 1, h = 1, wide = false, dpr = 1, maxDpr = Math.min(window.devicePixelRatio || 1, opts.coarse ? 1.75 : 2);
  const full = maxDpr;
  let places = [opts.first], poses: Pose[] = [], cur = 0, target = 0;
  let from: Pose | null = null, fromT = 1, turn = 0;
  let pose: Pose & { light: number }, active: ObjectName = placeOf(opts.first).name, leaving = 0;
  let lamp = 1, lampGoal = 1, draw = 1;
  let photo = false;
  const news: Required<News> = { service: -1, quote: 0, writing: 0, sent: false, file: 0, reading: 0, lift: 0 };
  let sentAt = -1;

  const addModel = (m: Model) => {
    const name = m.name as ObjectName;
    const over = ROOMS[name].mats ?? {};
    const mat = new Float32Array(44 * 4), matB = new Float32Array(44 * 4);
    m.mats.forEach((n, i) => {
      const [c, rough, metal = 0, grain = 0, glow = 0] = over[n] ?? BASE[n] ?? BASE.ivory;
      mat.set([...rgb(c), rough], i * 4);
      matB.set([metal, glow, grain, n === "page" ? 1 : 0], i * 4);
    });
    items.set(name, { name, meshes: upload(m), mat, matB, awake: 0, vel: 0, since: 0, spin: 0, spinVel: 0, held: false, burst: -1 });
    fresh.clear();
    dirty = true;
    wake();
  };

  // --- Light -----------------------------------------------------------------------------
  /** From an object's own space to the building. */
  const out = (s: Spot, v: V3, spin = 0): V3 => {
    const c = Math.cos(s.turn + spin), n = Math.sin(s.turn + spin), k = s.size;
    return [s.x + (v[0] * c + v[2] * n) * k, v[1] * k, s.z + (v[2] * c - v[0] * n) * k];
  };
  /** A room's colour as light: warmer and paler than its paint. */
  const asLight = (c: V3, k: number): V3 => {
    const m = Math.max(...c);
    return [mix(c[0] / m, 1, 0.55) * k, mix(c[1] / m, 0.74, 0.55) * k, mix(c[2] / m, 0.46, 0.55) * k];
  };
  const base = new Map<string, Light>();
  const lightOf = (name: ObjectName): Light => {
    const id = `${name}${wide}`, was = base.get(id);
    if (was) return was;
    const r = ROOMS[name], s = spot(name, wide), g = r.glow, k = r.key, own = name === "lamp";
    const after = OBJECTS[OBJECTS.indexOf(name) + 1];
    const next: V3 = after ? rgb(ROOMS[after].room) : [1, 0.6, 0.34];
    const near = (v: V3): V3 => [s.x + v[0], v[1] * (v[1] > 2 ? 0.86 : 1), s.z + v[2]];
    const l: Light = {
      spot: s, room: rgb(r.room), key: rgb(k.c).map((v) => v * k.i) as V3, from: own ? out(s, k.from) : near(k.from), to: own ? out(s, k.to) : near(k.to), cone: k.cone, soft: k.soft,
      back: r.back, fill: r.fill, rim: r.rim, glow: (g ? rgb(g.c).map((v) => v * g.i) : [0, 0, 0]) as V3, glowAt: out(s, g?.at ?? [0, 1, 0]), halo: g?.halo ?? 0, gloss: r.gloss ?? 1,
      on: own ? 1 : 0, door: asLight(next, (r.door ?? 1) * 1.5), next, open: !!r.open,
    };
    base.set(id, l);
    return l;
  };
  /** The same, as it is right now. */
  const lightNow = (name: ObjectName): Light => {
    let l = lightOf(name);
    const it = items.get(name);
    if (name === "lamp" && it) {
      // The lamp carries its light with it when it is turned.
      const spin = it.spin + whole(it);
      if (spin) l = { ...l, from: out(l.spot, ROOMS.lamp.key.from, spin), to: out(l.spot, ROOMS.lamp.key.to, spin), glowAt: out(l.spot, ROOMS.lamp.glow!.at, spin) };
    }
    if (name === "shelf") { const k = cubby(); l = { ...l, glowAt: out(l.spot, k.at), glow: l.glow.map((v) => v * k.on) as V3 }; }
    return l;
  };

  // --- Movement --------------------------------------------------------------------------
  /** Going into a project, its object makes one full turn; coming out, it turns back. */
  const whole = (it: Item) => (from && turn && it.name === active ? turn * Math.PI * 2 * (fromT * fromT * (3 - 2 * fromT)) : 0);
  /** Which opening of the shelf is lit: they take turns when you arrive, then follow your finger. */
  const SHELF: V3[] = [[-0.43, 1.32, 0.42], [0.43, 1.32, 0.42], [-0.43, 0.56, 0.42], [0.43, 0.56, 0.42]];
  const cub = [0, 0, 0, 0];
  let cubAt: V3 = [0, 0.95, 0.5], cubOn = 0.6;
  const cubby = () => ({ at: cubAt, on: cubOn });
  let needle = 0, page = 0;
  const files = [0, 0, 0];
  const turnBy = (q: number[], v: V3): V3 => {
    const [x, y, z, k] = q, a: V3 = [y * v[2] - z * v[1] + k * v[0], z * v[0] - x * v[2] + k * v[1], x * v[1] - y * v[0] + k * v[2]];
    return [v[0] + 2 * (y * a[2] - z * a[1]), v[1] + 2 * (z * a[0] - x * a[2]), v[2] + 2 * (x * a[1] - y * a[0])];
  };
  /** Paper in the air: from where it lies, along a line of points, nose first. */
  const fly = (M: M4, path: V3[], t: number, size: number, flat: boolean) => {
    const at = (u: number): V3 => {
      const f = clamp(u, 0, 0.9999) * (path.length - 1), i = Math.floor(f), k = f - i;
      const p = (j: number) => path[clamp(j, 0, path.length - 1)];
      return [0, 1, 2].map((a) => 0.5 * (2 * p(i)[a] + (p(i + 1)[a] - p(i - 1)[a]) * k + (2 * p(i - 1)[a] - 5 * p(i)[a] + 4 * p(i + 1)[a] - p(i + 2)[a]) * k * k + (3 * p(i)[a] - p(i - 1)[a] - 3 * p(i + 1)[a] + p(i + 2)[a]) * k ** 3)) as V3;
    };
    const P = at(t), d = norm(sub(at(t + 0.03), at(t - 0.03 < 0 ? 0 : t - 0.03)));
    const bank = Math.sin(t * 9) * 0.25 * (1 - t);
    const side = norm(cross(d, [bank, 1, 0])), up = cross(side, d), k = smooth(0, 0.22, t);
    // x is the nose (or the envelope's long side), y is up.
    const X = flat ? side : d, Y = flat ? norm([up[0] * 0.5 - d[0] * 0.8, up[1] * 0.5 - d[1] * 0.8 + 0.4, up[2] * 0.5 - d[2] * 0.8]) : up;
    const x0: V3 = [M[0], M[1], M[2]], y0: V3 = [M[4], M[5], M[6]], s = Math.hypot(...x0);
    const x = norm([0, 1, 2].map((a) => mix(x0[a] / s, X[a], k)) as V3);
    let y = [0, 1, 2].map((a) => mix(y0[a] / s, Y[a], k)) as V3;
    const dp = x[0] * y[0] + x[1] * y[1] + x[2] * y[2];
    y = norm([y[0] - x[0] * dp, y[1] - x[1] * dp, y[2] - x[2] * dp]);
    const z = cross(x, y);
    M.set([...x.map((v) => v * s * size), 0, ...y.map((v) => v * s * size), 0, ...z.map((v) => v * s * size), 0, P[0], P[1], P[2], 1]);
  };

  function poseParts(it: Item) {
    const s = lightOf(it.name).spot;
    const o = clamp(it.awake, 0, 1.2), T = it.since;
    const root = compose([s.x, 0.001, s.z], [0, 0, 0, 1], [0, s.turn + it.spin + whole(it), 0], s.size);
    const pulse = (at: number, len = 0.8) => { const k = (T - at) / len; return k > 0 && k < 1 ? Math.sin(Math.PI * k) ** 2 : 0; };
    let env: M4 | null = null;
    for (const m of it.meshes) {
      const t: V3 = [m.t[0], m.t[1], m.t[2]], e: V3 = [0, 0, 0];
      const by = (v: V3) => { const d = turnBy(m.q, v); t[0] += d[0]; t[1] += d[1]; t[2] += d[2]; };
      let k = 1;
      switch (m.name) {
        case "stall_bulbs": e[0] = Math.sin(time * 1.1) * 0.012; break;
        case "cake_dome": t[0] -= 0.1 * o; t[1] += 0.62 * o + Math.sin(time * 0.9) * 0.014 * o; t[2] -= 0.12 * o; e[0] = -0.1 * o; e[2] = 0.2 * o; break;
        case "journal_gear": e[1] = -time * 0.16 - o * 1.4; break;
        case "journal_leaf": e[2] = Math.PI * (0.5 - 0.5 * Math.cos(Math.PI * clamp(o, 0, 1))) * 0.97 + 0.02; by([0, 0.02 + 0.04 * Math.sin(Math.PI * clamp(o, 0, 1)), 0]); break;
        case "gift_lid": t[0] += 0.16 * o; t[1] += 0.3 * o; t[2] -= 0.1 * o; e[0] = -0.16 * o; e[2] = -0.3 * o; break;
        case "plant_leaves": k = mix(0.66, 1, smooth(0, 1, 0.35 + o * 0.65)); e[2] = Math.sin(time * 0.8) * 0.012; break;
        case "book_top": t[0] += 0.05 * o; t[1] += 0.2 * o + Math.sin(time) * 0.01 * o; e[0] = 0.16 * o; e[1] = -0.35 * o; e[2] = 0.05 * o; break;
        case "lamp_cord": e[0] = Math.sin(time * 1.3) * 0.03 + cord; e[2] = Math.sin(time * 0.9) * 0.02; break;
        case "phone_handset": t[1] += 0.2 * o + Math.sin(time * 1.1) * 0.012 * o; t[2] += 0.05 * o; e[2] = -0.22 * o; e[1] = 0.12 * o; break;
        case "phone_dial": e[1] = -1.7 * Math.sin(Math.PI * clamp(o, 0, 1)); break;
        // The shelf: each thing stirs as its opening lights up.
        case "shelf_sign": e[0] = Math.sin(time * 1.2) * 0.02 + 0.32 * Math.sin(cub[0] * 9) * (1 - clamp(cub[0], 0, 1)); by([0, 0, 0.1 * cub[0]]); break;
        case "shelf_basket": t[1] += 0.035 * Math.sin(Math.PI * clamp(cub[1], 0, 1)); by([0, 0, 0.08 * cub[1]]); e[1] = -0.5 * cub[1]; break;
        case "shelf_beads": t[0] -= 0.2 * cub[2]; break;
        case "shelf_phone": by([0, 0, 0.09 * cub[3]]); e[1] = 0.38 * cub[3]; break;
        // The steps: the sheet is written on, drawn on, folded, and ready to go.
        case "steps_note": by([0, 0.07 * pulse(0.2), 0]); break;
        case "steps_plan": by([0, 0.07 * pulse(0.75), 0]); break;
        case "steps_fold": t[1] += 0.1 * pulse(1.3); e[1] = 0.5 * pulse(1.3); break;
        case "steps_plane": t[1] += 0.09 * o + 0.02 * Math.sin(time * 1.4) * o; e[2] = -0.1 * o; break;
        // The radio: the needle finds whoever is speaking.
        case "radio_needle": t[0] += -0.13 + 0.26 * needle; break;
        case "radio_knob": e[1] = -needle * 4.4; break;
        case "cab_drawer": by([0, 0, 0.46 * page]); break;
        case "cab_f1": case "cab_f2": case "cab_f3": { const n = +m.name[5] - 1; by([0, 0.13 * files[n], 0.46 * page - 0.0]); e[0] = 0.1 * files[n] - 0.12 * (1 - files[n]) * page; break; }
      }
      if (it.name === "letter") {
        // Sent: fold in half, into the envelope, close it, and off through the door.
        const S = sentAt < 0 ? -1 : photo ? sentAt : time - sentAt, fold = smooth(0, 0.6, S), up = smooth(0.55, 1, S), into = smooth(1, 1.45, S), shut = smooth(1.5, 2, S);
        if (m.name === "letter_sheet" || m.name === "letter_half") {
          by([0.7 * up, 0.05 * up * (1 - into) + 0.004 * up, -(0.46 * up * (1 - into) + 0.03 * into)]);
          if (m.name === "letter_half") { e[0] = Math.PI * 0.985 * fold; by([0, 0.004 * fold, 0]); }
          if (S > 2) k = 0;
        }
        if (m.name === "letter_flap") { e[0] = Math.PI * 0.97 * shut; by([0, 0.012 * shut, 0]); }
        if (m.name === "letter_pen") { const wr = news.writing && news.writing < 1 ? 1 : 0; by([-0.1 + 0.03 * Math.sin(time * 9) * wr, 0.02 * wr, 0.36 * (news.writing - 0.5) * (S < 0 ? 1 : 0)]); }
        if (S > 4.7 && (m.name === "letter_env" || m.name === "letter_flap")) k = 0;
      }
      mul(root, compose(t, m.q, e, k), m.M);
      if (m.name === "steps_plane" && leaving > 0) {
        const z = backOf(9);
        fly(m.M, [[m.M[12], m.M[13], m.M[14]], [0.5, 1.75, s.z - 0.6], [0, 1.72, z - 0.1], [-0.15, 1.6, z - 4], [0, 1.7, z - DEEP], [0, 1.9, z - DEEP * 1.6]], leaving, 1, false);
      }
      if (m.name === "letter_env" && sentAt >= 0) {
        const f = clamp(((photo ? sentAt : time - sentAt) - 2.05) / 2.7, 0, 1);
        if (f > 0) {
          const was = m.M.slice() as M4, z = backOf(13);
          fly(m.M, [[was[12], was[13], was[14]], [was[12] * 0.82, 1.02, s.z + 0.36], [0.3, 0.96, s.z - 0.6], [0, 0.9, z], [0, 0.85, z - 2.6], [-0.2, 1.1, z - 6]], f * f * (3 - 2 * f) * 0.6 + f * 0.4, 1, true);
          env = m.M;
        }
      }
      // The flap goes where the envelope goes.
      if (m.name === "letter_flap" && env) { const b = it.meshes.find((q) => q.name === "letter_env")!; const r = turnBy([-b.q[0], -b.q[1], -b.q[2], b.q[3]], [m.t[0] - b.t[0], m.t[1] - b.t[1], m.t[2] - b.t[2]]); mul(env, compose([r[0], r[1] + 0.012, r[2]], [0, 0, 0, 1], [Math.PI * 0.97, 0, 0], 1), m.M); }
    }
  }
  let cord = 0, cordV = 0;

  function animate(dt: number) {
    let moving = false;
    const ease = (v: number, goal: number, rate = 7) => { const n = v + (goal - v) * (1 - Math.exp(-dt * rate)); if (Math.abs(goal - n) < 0.002) return goal; moving = true; return n; };
    for (const it of items.values()) {
      const near = active === it.name && (!from || fromT > 0.35);
      const goal = photo ? it.awake : near ? 1 : 0;
      const w0 = 4.4, v0 = it.vel, a0 = it.awake, s0 = it.spin;
      it.vel += (w0 * w0 * (goal - it.awake) - 2 * w0 * it.vel) * dt;
      it.awake += it.vel * dt;
      if (Math.abs(it.vel) < 0.002 && Math.abs(goal - it.awake) < 0.002) { it.vel = 0; it.awake = goal; }
      if (!photo) it.since = near ? it.since + dt : 0;
      if (!it.held) {
        it.spin += it.spinVel * dt;
        it.spinVel *= Math.exp(-dt * 2.2);
        if (Math.abs(it.spinVel) < 0.01) it.spinVel = 0;
        if (active !== it.name) it.spin *= Math.exp(-dt * 3);
        if (Math.abs(it.spin) < 0.001) it.spin = 0;
      }
      let stir = v0 !== it.vel || a0 !== it.awake || s0 !== it.spin || it.held;
      if (it.name === "party" && goal && it.burst < 0 && it.awake > 0.25) it.burst = 0;
      if (it.burst >= 0) { it.burst += dt; if (it.burst < 3.7) moving = true; }
      if (it.name === "party" && !goal && it.awake < 0.05) it.burst = -1;
      if (it.name === "lamp") {
        if (goal && draw < 1) { draw = Math.min(1, draw + dt * 0.42); moving = true; }
        cordV += (-90 * cord - 5 * cordV) * dt; cord += cordV * dt;
        if (Math.abs(cordV) > 0.02) stir = true;
      }
      if (near && it.name === "steps" && it.since < 2.4) stir = true;
      if (near && it.name === "shelf") {
        const turnOf = it.since > 0.5 ? Math.floor((it.since - 0.5) / 0.55) : -1, show = news.service >= 0 ? news.service : turnOf < 4 ? turnOf : -1;
        for (let i = 0; i < 4; i++) { const was = cub[i]; cub[i] = ease(was, show === i ? 1 : show < 0 && turnOf >= 4 ? 0.35 : 0, 5); if (was !== cub[i]) stir = true; }
        const aim: V3 = show >= 0 ? SHELF[show] : [0, 0.95, 0.75];
        cubAt = cubAt.map((v, i) => ease(v, aim[i], 6)) as V3; cubOn = ease(cubOn, show >= 0 ? 1.5 : 0.8, 5);
        if (it.since < 3) stir = true;
      }
      if (near && it.name === "radio") { const was = needle; needle = ease(needle, news.quote / 3, 4); if (was !== needle) stir = true; }
      if (it.name === "chair") {
        const was = page + files[0] * 3 + files[1] * 5 + files[2] * 7, open = places[Math.round(cur)]?.endsWith(":file");
        page = ease(page, near ? (open ? 1 : 0.62) : 0, 3.4);
        files.forEach((v, i) => { files[i] = ease(v, near && open && news.file === i ? 1 : 0, 5); });
        if (was !== page + files[0] * 3 + files[1] * 5 + files[2] * 7) stir = true;
      }
      if (it.name === "letter") {
        if (draw2 !== news.writing) { draw2 = ease(draw2, news.writing, 3); stir = true; }
        if (sentAt >= 0 && time - sentAt < 5) stir = true;
      }
      if (it.name === "steps" && leaving > 0 && leaving < 1) stir = true;
      if (stir) { moving = true; fresh.delete(OBJECTS.indexOf(it.name)); }
    }
    const l = lamp;
    lamp = ease(lamp, lampGoal, 9);
    if (l !== lamp) moving = true;
    return moving;
  }
  let draw2 = 0;

  // --- Drawing ---------------------------------------------------------------------------
  const pass = (p: Prog) => { gl.useProgram(p.p); return p.u; };
  const FAR = 22;
  /** Tell a program about one room and its light. */
  const enter = (u: Prog["u"], i: number, l: Light, eye: V3, mirror: number) => {
    const on = mix(1, lamp, l.on), dim = pose.dim;
    const d2 = Math.hypot(...sub(l.to, l.from)) ** 2, k = 1.75 * dim * on;
    gl.uniform3fv(u.uEye, eye); gl.uniform3fv(u.uKeyPos, l.from); gl.uniform3fv(u.uKeyDir, norm(sub(l.to, l.from)));
    gl.uniform3f(u.uKeyCol, l.key[0] * k, l.key[1] * k, l.key[2] * k);
    const r = l.room, bk = l.back * dim * mix(0.35, 1, on) * 0.95;
    gl.uniform3f(u.uBack, bk * 1.25, bk, bk * 0.8);
    gl.uniform3fv(u.uRoom, r);
    const f = l.fill * mix(0.55, 1, dim) * mix(0.5, 1, on) * 0.24;
    gl.uniform3f(u.uAmb, f, f, f);
    gl.uniform3fv(u.uGlowPos, l.glowAt);
    const fl = 0.94 + 0.06 * Math.sin(time * 7.3) * Math.sin(time * 3.1), heat = (OBJECTS[i] === "ember" ? fl * mix(0.45, 1, items.get("ember")?.awake ?? 0) : 1) * on * dim;
    gl.uniform3f(u.uGlowCol, l.glow[0] * heat, l.glow[1] * heat, l.glow[2] * heat);
    gl.uniform3f(u.uRim, (0.45 + r[0]) * l.rim * 0.5 * dim, (0.42 + r[1]) * l.rim * 0.5 * dim, (0.42 + r[2]) * l.rim * 0.5 * dim);
    gl.uniform4f(u.uCone, Math.cos(l.cone[0] * rad), Math.cos(l.cone[1] * rad), d2, 1);
    gl.uniform4f(u.uBox, ROOM.half, ROOM.high, frontOf(i), l.open ? backOf(i + 1) : backOf(i));
    gl.uniform3f(u.uGate, ROOM.gate[0], ROOM.gate[1], l.open ? 1 : 0);
    gl.uniform4f(u.uObj, l.spot.x, l.spot.z, l.spot.size, 1);
    gl.uniform3f(u.uDoor, l.door[0] * dim, l.door[1] * dim, l.door[2] * dim);
    gl.uniformMatrix4fv(u.uSM, false, SMs.get(i) ?? new Float32Array(16));
    gl.uniform1f(u.uLayer, i % LAYERS); gl.uniform1f(u.uFar, FAR);
    gl.uniform1f(u.uTime, photo ? 0 : time); gl.uniform1f(u.uSoft, l.soft * 0.12); gl.uniform1f(u.uExpo, pose.light); gl.uniform1f(u.uMirror, mirror);
    gl.uniform1i(u.uShadow, 0); gl.uniform1i(u.uDepth, 1);
  };

  function drawItem(u: Prog["u"], it: Item, glass: boolean) {
    gl.uniform4fv(u.uMat, it.mat); gl.uniform4fv(u.uMatB, it.matB);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, pages[it.name] ?? contact);
    gl.uniform1f(u.uDraw, it.name === "lamp" ? draw : it.name === "letter" ? draw2 : -1);
    gl.uniform1f(u.uHeat, (0.5 + 0.55 * it.awake) * (0.95 + 0.05 * Math.sin(time * 6.1)));
    for (const m of it.meshes) {
      gl.uniformMatrix4fv(u.uM, false, m.M);
      gl.bindVertexArray(m.vao);
      for (const [kind, at, n] of m.groups) if ((kind === 2) === glass) gl.drawElements(gl.TRIANGLES, n, gl.UNSIGNED_SHORT, at * 2);
    }
  }
  const ONE = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
  const FLIP = new Float32Array([1, 0, 0, 0, 0, -1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);

  function render() {
    const A = wide ? FRAME.wide : FRAME.tall, a = w / h, z0 = pose.zoom;
    const kx = (a < A ? A / a : 1) * z0, ky = (a < A ? 1 : a / A) * z0;
    const P = project(wide ? FOV.wide : FOV.tall, A, NEAR, 60, kx, ky, pose.sx / z0, pose.sy / z0);
    const eye: V3 = [pose.x, pose.y, pose.z], f = forward(pose);
    const VP = mul(P, lookAt(eye, [eye[0] + f[0], eye[1] + f[1], eye[2] + f[2]]));
    const cw = canvas.width, ch = canvas.height;

    // Which rooms can be seen, and through how much of the screen.
    const here = roomAt(pose.z);
    const rooms: { i: number; box: [number, number, number, number]; l: Light; it?: Item }[] = [];
    let box: [number, number, number, number] = [0, 0, cw, ch];
    for (let i = here; i < OBJECTS.length + 1 && rooms.length < 4; i++) {
      const it = i < OBJECTS.length ? items.get(OBJECTS[i]) : undefined;
      if (i < OBJECTS.length) rooms.push({ i, box, l: lightNow(OBJECTS[i]), it });
      else { rooms.push({ i, box, l: rooms[rooms.length - 1]?.l ?? lightNow("letter") }); break; }
      if (ROOMS[OBJECTS[i]].open) continue;
      const z = frontOf(i + 1), [gx, gy] = ROOM.gate;
      let x0 = 9, x1 = -9, y0 = 9, y1 = -9, near = false;
      for (const [x, y] of [[-gx, 0], [gx, 0], [gx, gy], [-gx, gy]]) {
        const q = VP[3] * x + VP[7] * y + VP[11] * z + VP[15];
        if (q < 0.15) { near = true; continue; }
        const X = (VP[0] * x + VP[4] * y + VP[8] * z + VP[12]) / q, Y = (VP[1] * x + VP[5] * y + VP[9] * z + VP[13]) / q;
        x0 = Math.min(x0, X); x1 = Math.max(x1, X); y0 = Math.min(y0, Y); y1 = Math.max(y1, Y);
      }
      if (!near) {
        const px = (v: number, n: number) => (v * 0.5 + 0.5) * n;
        const bx: [number, number, number, number] = [Math.max(box[0], Math.floor(px(x0, cw)) - 1), Math.max(box[1], Math.floor(px(y0, ch)) - 1), Math.min(box[2], Math.ceil(px(x1, cw)) + 1), Math.min(box[3], Math.ceil(px(y1, ch)) + 1)];
        if (bx[2] <= bx[0] || bx[3] <= bx[1]) break;
        box = bx;
      }
    }
    for (const r of rooms) if (r.it) poseParts(r.it);
    // While only small idle movement goes on, soft shadows and reflections can lag a frame or two.
    const now = photo || idle < 2 || ++lag % 3 === 0;

    // --- shadows
    let u: Prog["u"];
    let bound = false;
    for (const { i, l, it } of rooms.slice(0, LAYERS)) {
      if (!it) continue;
      const key = `${i}|${l.from.map((v) => v.toFixed(3))}|${l.cone[0].toFixed(2)}`, sheet = i % LAYERS;
      const own = [...fresh].some(([n, k]) => n === i && k === key);
      if (own && !(i === here && now && idle < 1e6)) continue;
      if (own && !now) continue;
      const down = Math.abs(norm(sub(l.to, l.from))[1]) > 0.97;
      const LV = down ? lookAt(l.from, [l.to[0], l.to[1], l.to[2] - 0.02]) : lookAt(l.from, l.to);
      const SM = mul(project(Math.min(120, l.cone[0] * 2 + 4), 1, 0.6, FAR), LV);
      SMs.set(i, SM);
      for (const n of [...fresh.keys()]) if (n % LAYERS === sheet) fresh.delete(n);
      fresh.set(i, key);
      if (!bound) {
        bound = true;
        gl.viewport(0, 0, SH, SH);
        gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.BLEND); gl.disable(gl.SCISSOR_TEST);
        gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 3);
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, shadowFb[sheet]);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      u = pass(pr.depth);
      gl.uniformMatrix4fv(u.uVP, false, SM);
      gl.uniform4f(u.uGrow, 1, 1, 1, 1);
      for (const m of it.meshes) {
        gl.uniformMatrix4fv(u.uM, false, m.M);
        gl.bindVertexArray(m.vao);
        for (const [kind, at, n] of m.groups) if (kind !== 2) gl.drawElements(gl.TRIANGLES, n, gl.UNSIGNED_SHORT, at * 2);
      }
    }
    if (bound) gl.disable(gl.POLYGON_OFFSET_FILL);
    gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.BLEND);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, depth); gl.bindSampler(0, sCmp);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D_ARRAY, depth); gl.bindSampler(1, sRaw);

    // --- the objects upside down, for the floor
    const ww = Math.max(2, cw >> 1), hh = Math.max(2, ch >> 1);
    const grown = ww !== rw || hh !== rh;
    if (grown) reflSize(ww, hh);
    const solid = rooms.filter((r) => r.it);
    if (now || grown) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, reflFb);
      gl.viewport(0, 0, rw, rh);
      gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      u = pass(pr.obj);
      gl.uniform1i(u.uPage, 2); gl.uniform4f(u.uGrow, 1, 1, 1, 1); gl.uniform1f(u.uGlass, 0);
      gl.uniformMatrix4fv(u.uVP, false, mul(VP, FLIP));
      for (const r of solid.slice(0, 2)) { enter(u, r.i, r.l, [eye[0], -eye[1], eye[2]], 1); drawItem(u, r.it!, false); }
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, reflTex); gl.generateMipmap(gl.TEXTURE_2D);
    }

    // --- the rooms, nearest first, each only through its doorway
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, cw, ch);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.SCISSOR_TEST);
    // Past the last room that is drawn, only its colour.
    const end = rooms[rooms.length - 1], dawn = end.i >= OBJECTS.length - 1 ? 0.85 : 0.36, deep = end.l.next.map((v) => (v * dawn * pose.dim * pose.light) ** (1 / 2.2));
    gl.scissor(box[0], box[1], box[2] - box[0], box[3] - box[1]);
    gl.clearColor(deep[0], deep[1], deep[2], 1); gl.clear(gl.COLOR_BUFFER_BIT);
    for (const r of rooms) {
      gl.scissor(r.box[0], r.box[1], r.box[2] - r.box[0], r.box[3] - r.box[1]);
      if (r.it) {
        u = pass(pr.obj);
        enter(u, r.i, r.l, eye, 0);
        gl.uniform1i(u.uPage, 2); gl.uniform4f(u.uGrow, 1, 1, 1, 1); gl.uniform1f(u.uGlass, 0);
        gl.uniformMatrix4fv(u.uVP, false, VP);
        drawItem(u, r.it, false);
      }
      u = pass(pr.set);
      enter(u, Math.min(r.i, OBJECTS.length - 1), r.l, eye, 0);
      gl.uniform1i(u.uRefl, 2); gl.uniform1i(u.uContact, 3);
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, reflTex);
      gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, contact);
      gl.uniform4f(u.uView, cw, ch, Math.log2(ch / 1500), 1 / OBJECTS.length); gl.uniform1f(u.uGloss, r.l.gloss);
      const s = r.l.spot, ang = s.turn + (r.it ? r.it.spin + whole(r.it) : 0);
      gl.uniform4f(u.uSpot, r.i, Math.cos(ang), Math.sin(ang), r.it ? 1 : 0);
      gl.uniform3fv(u.uNext, r.l.next); gl.uniform3f(u.uSky, 0.62 * pose.dim, 0.5 * pose.dim, 0.42 * pose.dim);
      gl.uniformMatrix4fv(u.uVP, false, VP); gl.uniformMatrix4fv(u.uM, false, ONE); gl.uniform4f(u.uGrow, 1, 1, 1, 1);
      gl.bindVertexArray(shell.vao);
      const [at, n] = shell.range[r.i];
      gl.drawElements(gl.TRIANGLES, n, gl.UNSIGNED_SHORT, at * 2);
    }

    // --- glass, sparks, dust, confetti, halo
    gl.enable(gl.BLEND); gl.depthMask(false);
    const px = ch * P[5];
    for (const r of rooms.slice(0, 2)) {
      if (!r.it) continue;
      gl.scissor(r.box[0], r.box[1], r.box[2] - r.box[0], r.box[3] - r.box[1]);
      const { l, it } = r, s = l.spot, on = mix(1, lamp, l.on) * pose.dim * pose.light;
      if (it.name === "cake") {
        u = pass(pr.obj);
        enter(u, r.i, l, eye, 0);
        gl.uniformMatrix4fv(u.uVP, false, VP); gl.uniform4f(u.uGrow, 1, 1, 1, 1);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        gl.uniform1f(u.uGlass, 1);
        drawItem(u, it, true);
      }
      u = pass(pr.pts);
      gl.bindVertexArray(points);
      gl.uniformMatrix4fv(u.uVP, false, VP);
      gl.uniform1f(u.uPx, px); gl.uniform2f(u.uRes, cw, ch);
      const pts = (kind: number, at: V3, amount: number, col: V3, n: number, t = time) => {
        gl.uniform1i(u.uKind, kind); gl.uniform3fv(u.uAt, at); gl.uniform1f(u.uAmount, amount); gl.uniform3fv(u.uCol, col); gl.uniform1f(u.uTime, t);
        if (kind === 3) gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        else gl.drawArrays(gl.POINTS, 0, n);
      };
      gl.blendFunc(gl.ONE, gl.ONE);
      if (l.halo > 0.02) pts(3, l.glowAt, l.halo * 1.1, l.glow.map((v) => v * 0.34 * on) as V3, 4);
      if (r.i === here) pts(1, [s.x, 0, s.z], 0.5 * on, l.key.map((v) => v * 0.55) as V3, 60);
      if (it.name === "ember") pts(0, [s.x, 0.45 * s.size, s.z], 0.25 + 0.75 * it.awake, [pose.light, 0.4 * pose.light, 0.1 * pose.light], 90);
      if (it.name === "party" && it.burst >= 0 && it.burst < 3.7) {
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        gl.uniform3fv(u.uCols, new Float32Array([0.9, 0.3, 0.5, 0.95, 0.62, 0.25, 0.96, 0.86, 0.76, 0.62, 0.16, 0.34]));
        pts(2, out(s, [-0.16, 0.6, -0.06]), 1, [1, 1, 1], 110, it.burst);
      }
    }
    gl.depthMask(true); gl.disable(gl.BLEND); gl.disable(gl.SCISSOR_TEST);
    gl.bindVertexArray(null);
    gl.bindSampler(0, null); gl.bindSampler(1, null);
  }

  // --- Loop ------------------------------------------------------------------------------
  let slow = 0, warm = 0, pace = 0, before = 0, settled = false;
  function govern(ms: number) {
    // The first frames include work that happens once. After that, a very slow frame counts for more.
    if (opts.force || settled || warm++ < 6) return;
    pace = pace ? pace * 0.85 + ms * 0.15 : ms;
    if (ms > 24) slow += ms > 90 ? 6 : ms > 45 ? 2 : 1; else slow = Math.max(0, slow - 1);
    if (slow < 24) return;
    // Fewer pixels didn't help and the pace is steady: the phone is saving power, not struggling.
    if (before && pace > before * 0.88 && pace < 40) { maxDpr = full; settled = true; size(); return; }
    slow = 0; before = pace; warm = 0;
    if (dpr > 0.9) { maxDpr = Math.max(0.85, dpr * (pace > 60 ? 0.6 : 0.8)); size(); }
    else if (pace > 80) opts.onFail("slow");
  }
  const plan = () => { poses = places.map((p) => poseOf(p, wide)); };
  /** Where the camera is at this point of the page. */
  const poseAt = (at: number) => {
    const i = clamp(Math.floor(at), 0, poses.length - 1), j = Math.min(i + 1, poses.length - 1);
    const here = (k: number): Pose => (places[k]?.endsWith(":read") ? { ...poses[k], sy: poses[k].sy + STROLL * stroll } : poses[k]);
    return between(here(i), here(j), i === j ? 0 : clamp(at - i, 0, 1));
  };
  /** Follow a goal with some weight: it picks up speed and slows down softly, and never overshoots. */
  const glide = (x: number, goal: number, v: number, dt: number, k: number): [number, number] => {
    const d = x - goal, a = v + k * d, q = Math.exp(-k * dt);
    return [goal + (d + a * dt) * q, (v - k * a * dt) * q];
  };
  let speed = 0, stroll = 0, strollV = 0;
  function settle(dt: number) {
    // Follow the scroll with a little weight. Just after a page change the browser may still be
    // putting the scroll back where it was, so take that as it comes.
    const c = cur;
    if (photo || (from && fromT < 0.3)) { cur = target; speed = 0; }
    else [cur, speed] = glide(cur, target, speed, dt, 8.5);
    if (Math.abs(cur - target) < 0.0006 && Math.abs(speed) < 0.004) { cur = target; speed = 0; }
    const s = stroll;
    if (photo) stroll = news.reading; else [stroll, strollV] = glide(stroll, news.reading, strollV, dt, 6);
    if (Math.abs(stroll - news.reading) < 0.0004 && Math.abs(strollV) < 0.002) { stroll = news.reading; strollV = 0; }
    let p = poseAt(cur);
    if (from) {
      fromT = Math.min(1, fromT + dt / (turn ? 1.35 : 1.05));
      const e = 1 - (1 - fromT) ** 2.4;
      const l = p.light;
      p = between(from, p, e);
      p.light *= mix(1, l, e);
      if (fromT >= 1) { from = null; p = poseAt(cur); }
    }
    if (news.lift) p.sy += news.lift * 2;
    pose = p;
    active = OBJECTS[clamp(Math.round(-p.z / DEEP - 0.25), 0, OBJECTS.length - 1)];
    // The paper plane leaves with you.
    const i = Math.floor(cur);
    leaving = placeOf(places[i] ?? "").name === "steps" && placeOf(places[i + 1] ?? "").name === "radio" ? smooth(0.02, 0.9, cur - i) : 0;
    return !!from || c !== cur || s !== stroll;
  }
  function tick(now: number) {
    frame = 0;
    if (gone || document.hidden) return;
    const ms = last ? now - last : 16;
    // Nothing is happening but a flicker: half speed is plenty.
    if (idle > 20 && ms < 30) { frame = requestAnimationFrame(tick); return; }
    last = now;
    // Small steps keep the springs steady when a frame comes late.
    let left = Math.min(opts.force ? 1 : 0.1, ms / 1000), going = false, moving = false, dt = 0;
    do {
      const d = Math.min(0.05, left);
      left -= d; dt += d; time += d;
      going = settle(d) || going;
      moving = animate(d) || moving;
    } while (left > 0.001);
    idle = going || moving || dirty ? 0 : idle + 1;
    rest = idle ? rest + dt : 0;
    dirty = false;
    render();
    // Hold the picture and stop drawing: straight away behind a page of text,
    // and after a while beside an object that nobody touches. Embers never quite stop.
    if (idle && cur % 1 === 0 && (places[cur]?.endsWith(":read") || (rest > 20 && active !== "ember"))) { held = true; return; }
    if (idle < 20) govern(ms);
    frame = requestAnimationFrame(tick);
  }
  const wake = () => { held = false; rest = 0; if (!frame && !gone && ready && !photo) { last = 0; frame = requestAnimationFrame(tick); } };
  const holder = canvas.parentElement!;
  let later = 0;
  function size() {
    const r = holder.getBoundingClientRect();
    if (!r.width || !r.height) return;
    w = r.width; h = r.height; wide = w / h >= 1; dpr = maxDpr;
    plan();
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    // The canvas keeps its own height, so a page that shrinks for a keyboard only covers it.
    canvas.style.height = `${h}px`;
    fresh.clear();
    if (ready && !photo) { settle(0); render(); if (!held) wake(); }
  }
  /** A new width counts at once. A new height is usually a keyboard or an address bar: never while typing, and only once it stops. */
  function resized() {
    const r = holder.getBoundingClientRect();
    if (!ready || Math.abs(r.width - w) > 1) return size();
    if (Math.abs(r.height - h) < 1) return;
    clearTimeout(later);
    if (opts.coarse && document.activeElement?.matches("input, textarea")) return;
    later = window.setTimeout(settleSize, 220);
  }
  const settleSize = () => { if (!gone) size(); };

  // --- Hands: a sideways drag turns the object, up and down still scrolls the page ---------
  const pick = (ev: PointerEvent) => {
    const a = w / h, A = wide ? FRAME.wide : FRAME.tall, f = 1 / Math.tan(((wide ? FOV.wide : FOV.tall) * rad) / 2);
    const kx = (a < A ? A / a : 1) * pose.zoom, ky = (a < A ? 1 : a / A) * pose.zoom;
    const nx = (ev.clientX / w) * 2 - 1, ny = 1 - (ev.clientY / h) * 2;
    const z = forward(pose), x = norm(cross(z, [0, 1, 0])), y = cross(x, z);
    const px = ((nx / kx - pose.sx / pose.zoom) * A) / f, py = (ny / ky - pose.sy / pose.zoom) / f;
    const d = norm([z[0] + x[0] * px + y[0] * py, z[1] + x[1] * px + y[1] * py, z[2] + x[2] * px + y[2] * py]);
    const it = items.get(active), s = lightOf(active).spot;
    if (!it) return;
    const o = sub([1.3, 0.7 * s.size, s.z], [pose.x, pose.y, pose.z]), along = o[0] * d[0] + o[1] * d[1] + o[2] * d[2];
    return along > 0 && Math.hypot(o[0] - d[0] * along, o[1] - d[1] * along, o[2] - d[2] * along) < 0.95 ? it : undefined;
  };
  let drag: { id: number; x: number; y: number; px: number; moved: boolean; it: Item; t: number } | null = null;
  const down = (ev: PointerEvent) => {
    const it = ready ? pick(ev) : undefined;
    if (!it) return;
    wake();
    drag = { id: ev.pointerId, x: ev.clientX, y: ev.clientY, px: ev.clientX, moved: false, it, t: performance.now() };
    if (ev.pointerType === "mouse") canvas.setPointerCapture(ev.pointerId);
  };
  const move = (ev: PointerEvent) => {
    if (!drag) { if (ev.pointerType === "mouse" && ready) canvas.style.cursor = pick(ev) ? "grab" : ""; return; }
    if (ev.pointerId !== drag.id) return;
    const dx = ev.clientX - drag.x, dy = ev.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) > 7) drag.moved = true;
    // Only a clearly sideways drag turns the object. A thumb on its way up or down never does.
    if (!drag.it.held) { if (Math.abs(dx) < 10 || Math.abs(dx) < Math.abs(dy) * 1.6) return; drag.px = ev.clientX; }
    canvas.style.cursor = "grabbing";
    const now = performance.now(), d = ((ev.clientX - drag.px) / Math.min(w, 700)) * Math.PI * 1.4;
    drag.it.held = true; drag.it.spin += d;
    drag.it.spinVel = clamp(d / Math.max(0.008, (now - drag.t) / 1000), -7, 7);
    drag.px = ev.clientX; drag.t = now; idle = 0;
  };
  const up = (ev: PointerEvent) => {
    if (!drag || ev.pointerId !== drag.id) return;
    const d = drag;
    drag = null; canvas.style.cursor = ""; d.it.held = false;
    if (performance.now() - d.t > 90 || ev.type === "pointercancel") d.it.spinVel = 0;
    if (ev.type === "pointerup" && !d.moved) api.onTap?.(d.it.name);
  };
  canvas.addEventListener("pointerdown", down);
  canvas.addEventListener("pointermove", move);
  canvas.addEventListener("pointerup", up);
  canvas.addEventListener("pointercancel", up);
  const lost = (e: Event) => { e.preventDefault(); opts.onFail("lost"); };
  canvas.addEventListener("webglcontextlost", lost);
  const ro = new ResizeObserver(resized);
  ro.observe(holder);
  document.addEventListener("focusout", resized);
  document.addEventListener("visibilitychange", wake);

  // --- Start: the room you are in and the one you can see into, then the rest while you look ---
  (async () => {
    size();
    // The page has said where it is by now, also when it was reloaded halfway down.
    await null;
    const first = placeOf(places[Math.round(target)] ?? opts.first).name, i0 = OBJECTS.indexOf(first);
    const fetchPic = (n: ObjectName) => { if (PICS[n]) picture(pages[n]!, `/world/${PICS[n]}.webp`).catch(() => {}); };
    /** An object that isn't here yet never holds up the others, and never takes the 3D away. */
    const bring = async (n: ObjectName) => { fetchPic(n); const m = await loadModel(n, stop.signal); if (!gone) { addModel(m); fresh.clear(); dirty = true; if (ready) wake(); } };
    const soon = (p: Promise<unknown>, ms: number) => Promise.race([p.catch(() => {}), new Promise((r) => setTimeout(r, ms))]);
    const next = OBJECTS[i0 + 1], shade = picture(contact, "/world/contact.webp"), second = next ? bring(next) : Promise.resolve();
    const [programs] = await Promise.all([linked(), bring(first)]);
    // What shows through the door, and the small shadows: a moment's grace, then start without them.
    await Promise.all([soon(shade, 1500), soon(second, 1500)]);
    if (gone) return;
    pr = programs;
    if (!photo) items.get(first)!.awake = 1;
    if (first === "chair") page = files[0] = 1;
    cur = target;
    ready = true;
    size();
    opts.onReady();
    wake();
    const left = new Set<ObjectName>(OBJECTS.filter((n) => n !== first && n !== next));
    await second.catch(() => {});
    while (left.size && !gone) {
      // The nearest room ahead of wherever the visitor is by now, then the ones behind.
      const at = OBJECTS.indexOf(active), far = (n: ObjectName) => { const k = OBJECTS.indexOf(n) - at; return k >= 0 ? k : 0.5 - k * 1.5; };
      const n = [...left].sort((p, q) => far(p) - far(q))[0];
      left.delete(n);
      await bring(n).catch((e) => { if (!gone) console.warn(e); });
      await new Promise((r) => setTimeout(r, 30));
    }
    if (gone) return;
    (canvas as HTMLCanvasElement & { full?: boolean }).full = true;
  })().catch((e) => { if (!gone) { console.warn(e); opts.onFail("start"); } });

  const api: World = {
    route(next) {
      if (next.join() === places.join()) return;
      if (pose) from = { ...pose };
      places = next;
      plan();
      stroll = strollV = speed = news.reading = 0;
      cur = target = clamp(target, 0, places.length - 1);
    },
    go(at, jump) {
      const to = placeOf(places[Math.round(at)] ?? "");
      if (jump && from) {
        const near = to.name === active && active !== "lamp";
        turn = near ? (to.mode === "close" ? 1 : to.mode ? 0 : -1) : 0;
        fromT = 0;
        cur = target = at;
      } else if (Math.abs(at - target) > 1.4 && pose) {
        // The menu, or a very big jump: the light goes down here and comes up there.
        from = { ...pose }; fromT = 0; turn = 0; speed = 0;
        cur = target = at;
      } else if (at === target) return;
      target = at;
      idle = 0;
      wake();
    },
    tell(n) {
      if (Object.entries(n).every(([k, v]) => news[k as keyof News] === v)) return;
      if (n.sent && !news.sent) sentAt = time;
      if (n.sent === false) sentAt = -1;
      Object.assign(news, n);
      if (n.service !== undefined && n.service < 0) { const it = items.get("shelf"); if (it) it.since = Math.max(it.since, 3); }
      idle = 0;
      dirty = true;
      wake();
    },
    lampOn(v) { lampGoal = v ? 1 : 0; cordV = 2.2; if (v) draw = 0; idle = 0; wake(); },
    size,
    still(a, awake, b = a, t = 0, seconds = 9) {
      photo = true; from = null; fromT = 1; places = [a, b]; plan(); cur = target = t; time = 2; lamp = lampGoal; draw = 1; draw2 = news.writing;
      cancelAnimationFrame(frame); frame = 0; fresh.clear();
      settle(0);
      items.forEach((i) => { i.awake = i.name === active ? awake : 0; i.vel = 0; i.since = i.name === active ? seconds : 0; });
      for (let k = 0; k < 60; k++) animate(0.05);
      items.forEach((i) => { i.awake = i.name === active ? awake : 0; i.burst = -1; });
      time = 2;
      fresh.clear();
      render();
    },
    dispose(free) {
      gone = true;
      stop.abort();
      cancelAnimationFrame(frame);
      ro.disconnect();
      clearTimeout(later);
      document.removeEventListener("focusout", resized);
      document.removeEventListener("visibilitychange", wake);
      canvas.removeEventListener("webglcontextlost", lost);
      if (free) gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
  return api;
}
