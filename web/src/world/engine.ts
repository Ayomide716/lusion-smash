import { clamp, compose, cross, lookAt, mix, mul, norm, project, rgb, smooth, sub, type M4, type V3 } from "./math";
import { loadModel, type Model } from "./model";
import { BASE, OBJECTS, ROOMS, STANDS, type ObjectName, type Stand } from "./rooms";
import { DEPTH_FRAG, objectFrag, POINT_FRAG, POINT_VERT, setFrag, VERT } from "./shaders";

/** The frames the still pictures are made in. The live picture is always a crop of one of these, so they line up. */
export const FRAME = { tall: 0.62, wide: 1.6 };
const FOV = 21;

type Mesh = { vao: WebGLVertexArrayObject; groups: [number, number, number][]; t: V3; q: number[]; name: string; M: M4 };
type Item = { name: ObjectName; slot: number; meshes: Mesh[]; mat: Float32Array; matB: Float32Array; awake: number; vel: number; spin: number; spinVel: number; held: boolean; burst: number };
type Prog = { p: WebGLProgram; u: Record<string, WebGLUniformLocation | null> };

/** Everything about a moment that can be blended: camera, light, colour. */
type Shot = {
  eye: V3; look: V3; sx: number; sy: number; x: number; room: V3; key: V3; from: V3; to: V3; cone: [number, number]; soft: number;
  back: number; fill: number; rim: number; glow: V3; glowAt: V3; halo: number; gloss: number; dim: number; on: number; wall: number;
};
export type Where = { a: string; b: string; t: number };
export type World = {
  /** Between which two places we are. */
  go(w: Where, jump?: boolean): void;
  /** A tap on the lamp or an object. */
  onTap?: (name: ObjectName) => void;
  lampOn(v: boolean): void;
  size(): void;
  still(w: Where, awake: number, confetti?: boolean): void;
  dispose(free?: boolean): void;
};

const rad = Math.PI / 180;
/** Space between objects: on a tall screen the next one is already coming into view as you leave the last. */
const SPACE = { tall: 3.3, wide: 5.9 };

export function createWorld(canvas: HTMLCanvasElement, opts: { first: ObjectName; onReady: () => void; onFail: (why: string) => void; coarse: boolean; force?: boolean }): World {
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

  // The table curving up into the wall.
  const sheet = (() => {
    const P: number[][] = [];
    const R = 1.7, back = -2.5;
    for (const z of [13, 6, 3, 1.5, 0, -0.8]) P.push([z, 0, 0, 1]);
    for (let i = 0; i <= 14; i++) { const a = (i / 14) * (Math.PI / 2); P.push([back + R - R * Math.sin(a) , R - R * Math.cos(a), Math.sin(a), Math.cos(a)]); }
    P.push([back, 40, 1, 0]);
    const X = [-40, OBJECTS.length * SPACE.wide + 40];
    const pos: number[] = [], nor: number[] = [], idx: number[] = [];
    P.forEach(([z, y, nz, ny]) => X.forEach((x) => { pos.push(x, y, z); nor.push(0, Math.round(ny * 127), Math.round(nz * 127), 0); }));
    for (let i = 0; i < P.length - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    const vao = gl.createVertexArray()!;
    gl.bindVertexArray(vao);
    buf(new Float32Array(pos)); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    buf(new Int8Array(nor)); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.BYTE, true, 0, 0);
    buf(new Uint16Array(idx), gl.ELEMENT_ARRAY_BUFFER);
    gl.bindVertexArray(null);
    return { vao, n: idx.length };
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
  const picture = async (t: WebGLTexture, src: string) => {
    const b = await createImageBitmap(await (await fetch(src)).blob(), { colorSpaceConversion: "none" });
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
    dirty = true;
    if (held && !held.endsWith(":read")) wake();
  };
  const pages: Record<string, WebGLTexture> = { lamp: tex([255, 255, 255, 255]), journal: tex([255, 255, 255, 255]) };
  const contact = tex([255, 255, 255, 255]);

  const SH = 1024;
  const depth = gl.createTexture()!;
  gl.bindTexture(gl.TEXTURE_2D, depth);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SH, SH);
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
  const shadowFb = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, shadowFb);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depth, 0);
  gl.drawBuffers([gl.NONE]);
  gl.readBuffer(gl.NONE);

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
  const items: Item[] = [];
  let ready = false, gone = false, frame = 0, last = 0, time = 2, dirty = true, idle = 0, lag = 0, dirtyLight = true;
  /** The place whose picture is being held, while nothing is drawn. */
  let held = "", rest = 0;
  let gap = SPACE.tall;
  let w = 1, h = 1, dpr = 1, maxDpr = Math.min(window.devicePixelRatio || 1, opts.coarse ? 1.75 : 2);
  const full = maxDpr;
  let where: Where = { a: opts.first, b: opts.first, t: 0 };
  let target: Where = where;
  let from: Shot | null = null, fromT = 1, turn = 0;
  let shot: Shot, active: ObjectName = opts.first;
  let lamp = 1, lampGoal = 1, draw = 1;
  let photo = false;

  const addModel = (m: Model) => {
    const name = m.name as ObjectName;
    const over = ROOMS[name].mats ?? {};
    const mat = new Float32Array(44 * 4), matB = new Float32Array(44 * 4);
    m.mats.forEach((n, i) => {
      const [c, rough, metal = 0, grain = 0, glow = 0] = over[n] ?? BASE[n] ?? BASE.ivory;
      mat.set([...rgb(c), rough], i * 4);
      matB.set([metal, glow, grain, n === "page" ? 1 : 0], i * 4);
    });
    items.push({ name, slot: OBJECTS.indexOf(name), meshes: upload(m), mat, matB, awake: 0, vel: 0, spin: 0, spinVel: 0, held: false, burst: -1 });
    dirty = true;
    if (held && !held.endsWith(":read")) wake();
  };

  // --- From a place on the page to a camera and lights -----------------------------------
  const shotOf = (id: string): Shot => {
    const [name, mode] = id.split(":") as [ObjectName, string | undefined];
    const wide = w / h >= 1;
    const s: Stand = { ...STANDS[name][wide ? "wide" : "tall"] };
    const r = ROOMS[name];
    const x = s.slot * gap;
    if (mode === "close") { s.dist *= 0.86; s.el += 4; s.az += 12; }
    // The last screen of a project page also holds the footer, so the object moves up to make room.
    if (mode === "next" && !wide) { s.sy += 0.24; s.dist *= 1.1; }
    let wall = 1.15;
    if (mode === "read") { s.at = [0, 5.3, 0]; s.el = 3; s.az = 0; s.sx = 0; s.sy = 0; s.dim = 0.55; wall = 5.4; }
    if (mode === "desk") { s.at = wide ? [-0.05, 0.3, 0] : [0, 0.34, 0]; s.el = 34; s.az = 26; s.dist = wide ? 8.4 : 12.6; s.sy = wide ? 0 : 0.6; s.dim = 0.78; }
    const az = s.az * rad, el = s.el * rad;
    const look: V3 = [x + s.at[0], s.at[1], s.at[2]];
    const eye: V3 = [look[0] + Math.sin(az) * Math.cos(el) * s.dist, look[1] + Math.sin(el) * s.dist, look[2] + Math.cos(az) * Math.cos(el) * s.dist];
    const g = r.glow;
    const gc = g ? rgb(g.c) : ([0, 0, 0] as V3);
    const off = (v: V3): V3 => [v[0] + x, v[1], v[2]];
    return {
      eye, look, sx: s.sx, sy: s.sy, x, room: rgb(r.room), key: rgb(r.key.c).map((v) => v * r.key.i * s.light) as V3, from: off(r.key.from), to: off(r.key.to), cone: r.key.cone, soft: r.key.soft,
      back: r.back, fill: r.fill, rim: r.rim, glow: gc.map((v) => v * (g?.i ?? 0)) as V3, glowAt: off(g?.at ?? [0, 1, 0]), halo: g?.halo ?? 0, gloss: r.gloss ?? 1, dim: s.dim, on: name === "lamp" ? 1 : 0, wall,
    };
  };
  const blend = (a: Shot, b: Shot, t: number, dip: boolean): Shot => {
    const e = t * t * (3 - 2 * t);
    const m = (p: number, q: number) => mix(p, q, e);
    const v = (p: V3, q: V3): V3 => [m(p[0], q[0]), m(p[1], q[1]), m(p[2], q[2])];
    const o: Shot = {
      eye: v(a.eye, b.eye), look: v(a.look, b.look), sx: m(a.sx, b.sx), sy: m(a.sy, b.sy), x: m(a.x, b.x), room: v(a.room, b.room), key: v(a.key, b.key), from: v(a.from, b.from), to: v(a.to, b.to),
      cone: [m(a.cone[0], b.cone[0]), m(a.cone[1], b.cone[1])], soft: m(a.soft, b.soft), back: m(a.back, b.back), fill: m(a.fill, b.fill), rim: m(a.rim, b.rim), glow: v(a.glow, b.glow), glowAt: v(a.glowAt, b.glowAt),
      halo: m(a.halo, b.halo), gloss: m(a.gloss, b.gloss), dim: m(a.dim, b.dim), on: m(a.on, b.on), wall: m(a.wall, b.wall),
    };
    const far = Math.abs(a.x - b.x);
    if (dip && far > 0.5) {
      // Step back a little on the way, so one object leaves as the next arrives.
      const arc = Math.sin(Math.PI * t), k = 1 + (far < gap * 1.5 ? 0.24 : 0.5) * arc;
      o.eye = [0, 1, 2].map((i) => o.look[i] + (o.eye[i] - o.look[i]) * k) as V3;
      if (a.on !== b.on || far > gap * 1.5) {
        // The lamp is its own light: it goes down as the big one comes up.
        const near = t < 0.5 ? a : b;
        const d = smooth(0.5, 0.2, t) + smooth(0.5, 0.8, t);
        o.key = near.key.map((v) => v * d) as V3;
        o.from = near.from; o.to = near.to; o.cone = near.cone; o.soft = near.soft; o.glowAt = near.glowAt; o.x = near.x;
        o.glow = near.glow.map((v) => v * d) as V3;
        o.halo = near.halo * d;
      } else {
        o.cone = [o.cone[0] + 7 * arc, o.cone[1]];
        o.key = o.key.map((v) => v * (1 - 0.25 * arc)) as V3;
      }
    }
    return o;
  };

  // --- Movement --------------------------------------------------------------------------
  const partPose = (it: Item, m: Mesh, x: number) => {
    const o = clamp(it.awake, 0, 1.2);
    const t: V3 = [m.t[0], m.t[1], m.t[2]], e: V3 = [0, 0, 0];
    let s = 1;
    switch (m.name) {
      case "stall_bulbs": e[0] = Math.sin(time * 1.1) * 0.012; break;
      case "cake_dome": t[0] -= 0.1 * o; t[1] += 0.62 * o + Math.sin(time * 0.9) * 0.014 * o; t[2] -= 0.12 * o; e[0] = -0.1 * o; e[2] = 0.2 * o; break;
      case "journal_gear": e[1] = -time * 0.16 - o * 1.4; break;
      case "journal_leaf": e[2] = Math.PI * (0.5 - 0.5 * Math.cos(Math.PI * clamp(o, 0, 1))) * 0.97 + 0.02; t[1] += 0.02 + 0.04 * Math.sin(Math.PI * clamp(o, 0, 1)); break;
      case "gift_lid": t[0] += 0.16 * o; t[1] += 0.3 * o; t[2] -= 0.1 * o; e[0] = -0.16 * o; e[2] = -0.3 * o; break;
      case "plant_leaves": s = mix(0.66, 1, smooth(0, 1, 0.35 + o * 0.65)); e[2] = Math.sin(time * 0.8) * 0.012; break;
      case "book_top": t[0] += 0.05 * o; t[1] += 0.2 * o + Math.sin(time) * 0.01 * o; e[0] = 0.16 * o; e[1] = -0.35 * o; e[2] = 0.05 * o; break;
      case "lamp_cord": e[0] = Math.sin(time * 1.3) * 0.03 + cord; e[2] = Math.sin(time * 0.9) * 0.02; break;
      case "phone_handset": t[1] += 0.2 * o + Math.sin(time * 1.1) * 0.012 * o; t[2] += 0.05 * o; e[2] = -0.22 * o; e[1] = 0.12 * o; break;
      case "phone_dial": e[1] = -1.7 * Math.sin(Math.PI * clamp(o, 0, 1)); break;
    }
    // Going into a project, its object makes one full turn; coming out, it turns back.
    const whole = from && turn && it.name === active ? turn * Math.PI * 2 * (fromT * fromT * (3 - 2 * fromT)) : 0;
    const root = compose([x, 0.001, 0], [0, 0, 0, 1], [0, it.spin + whole, 0], 1);
    mul(root, compose(t, m.q, e, s), m.M);
  };
  let cord = 0, cordV = 0;

  function animate(dt: number) {
    let moving = false;
    for (const it of items) {
      const goal = photo ? it.awake : active === it.name && fromT > 0.35 ? 1 : 0;
      const w0 = 4.4;
      it.vel += (w0 * w0 * (goal - it.awake) - 2 * w0 * it.vel) * dt;
      it.awake += it.vel * dt;
      if (Math.abs(it.vel) > 0.002) moving = true;
      if (!it.held) {
        it.spin += it.spinVel * dt;
        it.spinVel *= Math.exp(-dt * 2.2);
        if (active !== it.name) it.spin *= Math.exp(-dt * 3);
        if (Math.abs(it.spinVel) > 0.01) moving = true;
      } else moving = true;
      if (it.name === "party" && goal && it.burst < 0 && it.awake > 0.25) it.burst = 0;
      if (it.burst >= 0) { it.burst += dt; if (it.burst < 3.7) moving = true; }
      if (it.name === "party" && !goal && it.awake < 0.05) it.burst = -1;
      if (it.name === "lamp") {
        if (goal && draw < 1) { draw = Math.min(1, draw + dt * 0.42); moving = true; }
        cordV += (-90 * cord - 5 * cordV) * dt; cord += cordV * dt;
      }
    }
    const l = lamp;
    lamp += (lampGoal - lamp) * (1 - Math.exp(-dt * 9));
    if (Math.abs(l - lamp) > 0.001) moving = true;
    return moving;
  }

  // --- Drawing ---------------------------------------------------------------------------
  const pass = (p: Prog) => { gl.useProgram(p.p); return p.u; };
  const bindShared = (u: Prog["u"], s: Shot, eye: V3, SM: M4, mirror: number) => {
    const on = mix(1, lamp, s.on);
    const dir = norm(sub(s.to, s.from));
    const d2 = Math.hypot(...sub(s.to, s.from)) ** 2;
    const k = 1.75 * s.dim * on;
    gl.uniform3fv(u.uEye, eye); gl.uniform3fv(u.uKeyPos, s.from); gl.uniform3fv(u.uKeyDir, dir);
    gl.uniform3f(u.uKeyCol, s.key[0] * k, s.key[1] * k, s.key[2] * k);
    const r = s.room, bk = s.back * s.dim * mix(0.35, 1, on) * 0.95;
    gl.uniform3f(u.uBack, bk * 1.25, bk, bk * 0.8);
    gl.uniform3fv(u.uRoom, r);
    const f = s.fill * mix(0.55, 1, s.dim) * mix(0.5, 1, on) * 0.24;
    gl.uniform3f(u.uAmb, f, f, f);
    gl.uniform3fv(u.uGlowPos, s.glowAt);
    const fl = 0.94 + 0.06 * Math.sin(time * 7.3) * Math.sin(time * 3.1), heat = s.glow[0] > s.glow[2] * 6 ? fl * mix(0.45, 1, it6()) : 1;
    gl.uniform3f(u.uGlowCol, s.glow[0] * on * heat * s.dim, s.glow[1] * on * heat * s.dim, s.glow[2] * on * heat * s.dim);
    gl.uniform3f(u.uRim, (0.45 + r[0]) * s.rim * 0.5 * s.dim, (0.42 + r[1]) * s.rim * 0.5 * s.dim, (0.42 + r[2]) * s.rim * 0.5 * s.dim);
    gl.uniform4f(u.uCone, Math.cos(s.cone[0] * rad), Math.cos(s.cone[1] * rad), d2, 1);
    gl.uniformMatrix4fv(u.uSM, false, SM);
    gl.uniform1f(u.uTime, photo ? 0 : time); gl.uniform1f(u.uSoft, s.soft * 0.12); gl.uniform1f(u.uExpo, 1); gl.uniform1f(u.uSlot, s.x); gl.uniform1f(u.uWall, s.wall); gl.uniform1f(u.uMirror, mirror);
    gl.uniform1i(u.uShadow, 0); gl.uniform1i(u.uDepth, 1);
  };
  const it6 = () => items.find((i) => i.name === "ember")?.awake ?? 0;
  const seen = (s: Shot) => items.filter((i) => Math.abs(i.slot * gap - s.look[0]) < gap * 1.25 || Math.abs(i.slot * gap - s.x) < 1);

  function drawItems(u: Prog["u"], list: Item[], glass: boolean) {
    for (const it of list) {
      gl.uniform4fv(u.uMat, it.mat); gl.uniform4fv(u.uMatB, it.matB);
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, pages[it.name] ?? contact);
      gl.uniform1f(u.uDraw, it.name === "lamp" ? draw : -1);
      gl.uniform1f(u.uHeat, (0.5 + 0.55 * it.awake) * (0.95 + 0.05 * Math.sin(time * 6.1)));
      for (const m of it.meshes) {
        gl.uniformMatrix4fv(u.uM, false, m.M);
        gl.bindVertexArray(m.vao);
        for (const [kind, at, n] of m.groups) if ((kind === 2) === glass) gl.drawElements(gl.TRIANGLES, n, gl.UNSIGNED_SHORT, at * 2);
      }
    }
  }

  function render() {
    const s = shot;
    const wide = w / h >= 1, A = wide ? FRAME.wide : FRAME.tall, a = w / h;
    const kx = a < A ? A / a : 1, ky = a < A ? 1 : a / A;
    const P = project(FOV, A, 1, 60, kx, ky, s.sx, s.sy);
    const V = lookAt(s.eye, s.look);
    const VP = mul(P, V);
    // Once the camera has risen to the bare wall, nothing on the table can show: leave it all out.
    const high = (px: number, py: number, pz: number) => { const cw = VP[3] * px + VP[7] * py + VP[11] * pz + VP[15]; return cw > 0 && (VP[1] * px + VP[5] * py + VP[9] * pz + VP[13]) / cw < -1.03; };
    const bare = high(s.look[0], 1.75, -2.5) && high(s.look[0], 1.8, 0) && high(s.look[0], 1.8, 1.2);
    const list = bare ? [] : seen(s);
    list.forEach((it) => it.meshes.forEach((m) => partPose(it, m, it.slot * gap)));
    // While nothing but small idle movement goes on, soft shadows and reflections can lag a frame or two.
    const fresh = photo || dirtyLight || idle < 20 || ++lag % 3 === 0;
    dirtyLight = false;

    // shadow
    const up = Math.abs(norm(sub(s.to, s.from))[1]) > 0.97;
    const LV = up ? lookAt([s.from[0], s.from[1], s.from[2]], [s.to[0], s.to[1], s.to[2] - 0.02]) : lookAt(s.from, s.to);
    const SM = mul(project(Math.min(120, s.cone[0] * 2 + 4), 1, 0.6, 12, 1, 1), LV);
    let u: Prog["u"];
    if (fresh && !bare) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, shadowFb);
    gl.viewport(0, 0, SH, SH);
    gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.BLEND);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 3);
    u = pass(pr.depth);
    gl.uniformMatrix4fv(u.uVP, false, SM);
    if (u.uGrow) gl.uniform4f(u.uGrow, 1, 1, 1, 1);
    for (const it of list) if (Math.abs(it.slot * gap - s.x) < gap * 0.8) for (const m of it.meshes) {
      gl.uniformMatrix4fv(u.uM, false, m.M);
      gl.bindVertexArray(m.vao);
      for (const [kind, at, n] of m.groups) if (kind !== 2) gl.drawElements(gl.TRIANGLES, n, gl.UNSIGNED_SHORT, at * 2);
    }
    gl.disable(gl.POLYGON_OFFSET_FILL);
    }

    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, depth); gl.bindSampler(0, sCmp);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, depth); gl.bindSampler(1, sRaw);

    // the table's reflection
    const F = new Float32Array([1, 0, 0, 0, 0, -1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
    const cw = canvas.width, ch = canvas.height;
    const ww = Math.max(2, cw >> 1), hh = Math.max(2, ch >> 1);
    if (ww !== rw || hh !== rh) reflSize(ww, hh);
    if (fresh && !bare) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, reflFb);
    gl.viewport(0, 0, rw, rh);
    gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    u = pass(pr.obj);
    bindShared(u, s, [s.eye[0], -s.eye[1], s.eye[2]], SM, 1);
    gl.uniform1i(u.uPage, 2); gl.uniform4f(u.uGrow, 1, 1, 1, 1); gl.uniform1f(u.uGlass, 0);
    gl.uniformMatrix4fv(u.uVP, false, mul(VP, F));
    drawItems(u, list.filter((i) => Math.abs(i.slot * gap - s.look[0]) < gap * 0.9), false);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, reflTex); gl.generateMipmap(gl.TEXTURE_2D);
    }
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, reflTex);

    // the room
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, cw, ch);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    u = pass(pr.set);
    bindShared(u, s, s.eye, SM, 0);
    gl.uniform1i(u.uRefl, 2); gl.uniform1i(u.uContact, 3);
    gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, contact);
    gl.uniform4f(u.uView, cw, ch, Math.log2(ch / 1500), 0); gl.uniform2f(u.uCount, OBJECTS.length, gap); gl.uniform1f(u.uGloss, s.gloss);
    gl.uniformMatrix4fv(u.uVP, false, VP); gl.uniformMatrix4fv(u.uM, false, new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]));
    gl.uniform4f(u.uGrow, 1, 1, 1, 1);
    gl.bindVertexArray(sheet.vao);
    gl.drawElements(gl.TRIANGLES, sheet.n, gl.UNSIGNED_SHORT, 0);

    // the objects
    if (!bare) {
    u = pass(pr.obj);
    bindShared(u, s, s.eye, SM, 0);
    gl.uniform1i(u.uPage, 2); gl.uniform4f(u.uGrow, 1, 1, 1, 1); gl.uniform1f(u.uGlass, 0);
    gl.uniformMatrix4fv(u.uVP, false, VP);
    drawItems(u, list, false);
    }
    gl.enable(gl.BLEND); gl.depthMask(false);
    if (list.some((i) => i.name === "cake")) {
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.uniform1f(u.uGlass, 1);
      drawItems(u, list, true);
    }

    // sparks, dust, confetti, halo
    u = pass(pr.pts);
    gl.bindVertexArray(points);
    gl.uniformMatrix4fv(u.uVP, false, VP);
    const px = (ch / 2) * P[5];
    gl.uniform1f(u.uPx, px * 2);
    gl.uniform2f(u.uRes, cw, ch);
    const pts = (kind: number, at: V3, amount: number, col: V3, n: number, t = time) => {
      gl.uniform1i(u.uKind, kind); gl.uniform3fv(u.uAt, at); gl.uniform1f(u.uAmount, amount); gl.uniform3fv(u.uCol, col); gl.uniform1f(u.uTime, t);
      if (kind === 3) gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      else gl.drawArrays(gl.POINTS, 0, n);
    };
    const on = mix(1, lamp, s.on);
    gl.blendFunc(gl.ONE, gl.ONE);
    if (s.halo > 0.02 && !bare) pts(3, s.glowAt, s.halo * 1.5, s.glow.map((v) => v * 0.34 * on * s.dim) as V3, 4);
    if (!bare) pts(1, [s.x, 0, 0], 0.5 * s.dim * on, s.key.map((v) => v * 0.55) as V3, 60);
    const em = items.find((i) => i.name === "ember");
    if (em && list.includes(em)) pts(0, [em.slot * gap, 0.45, 0], 0.25 + 0.75 * em.awake, [1, 0.4, 0.1], 90);
    const pa = items.find((i) => i.name === "party");
    if (pa && pa.burst >= 0 && pa.burst < 3.7) {
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.uniform3fv(u.uCols, new Float32Array([0.9, 0.3, 0.5, 0.95, 0.62, 0.25, 0.96, 0.86, 0.76, 0.62, 0.16, 0.34]));
      pts(2, [pa.slot * gap - 0.16, 0.6, -0.06], 1, [1, 1, 1], 110, pa.burst);
    }
    gl.depthMask(true); gl.disable(gl.BLEND);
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
    else if (pace > 60) opts.onFail("slow");
  }
  const same = (p: Where, q: Where) => p.a === q.a && p.b === q.b;
  function settle(dt: number) {
    // Follow the scroll with a little weight. Just after a page change the browser may still be
    // putting the scroll back where it was, so take that as it comes.
    if (from && fromT < 0.3) where = { ...target };
    if (same(where, target)) where = { ...target, t: where.t + (target.t - where.t) * (1 - Math.exp(-dt * 9)) };
    else {
      const order = (x: Where) => `${x.a}|${x.b}`;
      if (order(where) !== order(target)) where = { ...target, t: where.b === target.a ? 0 : where.a === target.b ? 1 : target.t };
    }
    if (Math.abs(where.t - target.t) < 0.0004) where = { ...target };
    // The wall looks the same behind the lamp and the telephone, so leave from whichever is nearer.
    const a = shotOf(where.a === "lamp:read" && where.b.startsWith("phone") ? "phone:read" : where.a), b = where.a === where.b ? a : shotOf(where.b);
    // Rest on each object, then travel.
    const t = clamp((where.t - 0.16) / 0.68, 0, 1);
    let s = a === b ? a : blend(a, b, t, true);
    if (from) {
      fromT = Math.min(1, fromT + dt / (turn ? 1.35 : 1.05));
      const e = 1 - (1 - fromT) ** 3;
      s = blend(from, s, e, true);
      if (fromT >= 1) from = null;
    }
    // The lamp carries its light with it when it is turned.
    const l = items.find((i) => i.name === "lamp");
    if (l && s.on > 0.5 && l.spin) {
      const c = Math.cos(l.spin), n = Math.sin(l.spin), x = l.slot * gap;
      const round = (p: V3): V3 => [x + (p[0] - x) * c + p[2] * n, p[1], p[2] * c - (p[0] - x) * n];
      s = { ...s, from: round(s.from), to: round(s.to), glowAt: round(s.glowAt) };
    }
    shot = s;
    active = (t < 0.5 ? where.a : where.b).split(":")[0] as ObjectName;
    return !!from || where.t !== target.t;
  }
  /** The place we stand still at, or nothing while travelling. */
  const at = (x: Where) => { const t = (x.t - 0.16) / 0.68; return x.a === x.b || t <= 0 ? x.a : t >= 1 ? x.b : ""; };
  function tick(now: number) {
    frame = 0;
    if (gone || document.hidden) return;
    const ms = last ? now - last : 16;
    // Nothing is happening but a flicker: half speed is plenty.
    if (idle > 20 && ms < 30) { frame = requestAnimationFrame(tick); return; }
    const dt = Math.min(0.05, ms / 1000);
    last = now;
    time += dt;
    const going = settle(dt);
    const moving = animate(dt);
    idle = going || moving || dirty ? 0 : idle + 1;
    rest = idle ? rest + dt : 0;
    if (dirty) dirtyLight = true;
    dirty = false;
    render();
    // Hold the picture and stop drawing: straight away behind text, where the wall is bare,
    // and after a while beside an object that nobody touches. Embers never quite stop.
    const here = at(where);
    if (!going && Math.abs(lamp - lampGoal) < 0.002 && (here.endsWith(":read") || (rest > 20 && !here.startsWith("ember")))) { held = here; return; }
    if (idle < 20) govern(ms);
    frame = requestAnimationFrame(tick);
  }
  const wake = () => { held = ""; rest = 0; if (!frame && !gone && ready && !photo) { last = 0; frame = requestAnimationFrame(tick); } };
  const box = canvas.parentElement!;
  let later = 0;
  function size() {
    const r = box.getBoundingClientRect();
    if (!r.width || !r.height) return;
    w = r.width; h = r.height; dpr = maxDpr;
    gap = w / h >= 1 ? SPACE.wide : SPACE.tall;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    // The canvas keeps its own height, so a page that shrinks for a keyboard only covers it.
    canvas.style.height = `${h}px`;
    dirtyLight = true;
    if (ready && !photo) { settle(0); render(); if (!held) wake(); }
  }
  /** A new width counts at once. A new height is usually a keyboard or an address bar: never while typing, and only once it stops. */
  function resized() {
    const r = box.getBoundingClientRect();
    if (!ready || Math.abs(r.width - w) > 1) return size();
    if (Math.abs(r.height - h) < 1) return;
    clearTimeout(later);
    if (opts.coarse && document.activeElement?.matches("input, textarea")) return;
    later = window.setTimeout(settleSize, 220);
  }
  const settleSize = () => { if (!gone) size(); };

  // --- Hands: a sideways drag turns the object, up and down still scrolls the page ---------
  const pick = (ev: PointerEvent) => {
    const a = w / h, A = a >= 1 ? FRAME.wide : FRAME.tall;
    const kx = a < A ? A / a : 1, ky = a < A ? 1 : a / A, f = 1 / Math.tan((FOV * rad) / 2);
    const nx = (ev.clientX / w) * 2 - 1, ny = 1 - (ev.clientY / h) * 2;
    const z = norm(sub(shot.look, shot.eye)), x = norm(cross(z, [0, 1, 0])), y = cross(x, z);
    const px = ((nx / kx - shot.sx) * A) / f, py = (ny / ky - shot.sy) / f;
    const d = norm([z[0] + x[0] * px + y[0] * py, z[1] + x[1] * px + y[1] * py, z[2] + x[2] * px + y[2] * py]);
    const c: V3 = [shot.x + 0.1, 0.7, 0];
    const o = sub(c, shot.eye), along = o[0] * d[0] + o[1] * d[1] + o[2] * d[2];
    return Math.hypot(o[0] - d[0] * along, o[1] - d[1] * along, o[2] - d[2] * along) < 1.05 ? items.find((i) => Math.abs(i.slot * gap - shot.x) < 1 && shot.wall < 2) : undefined;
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
    if (!drag.moved && Math.hypot(ev.clientX - drag.x, ev.clientY - drag.y) > 7) drag.moved = true;
    if (!drag.moved) return;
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
    if (performance.now() - d.t > 90) d.it.spinVel = 0;
    if (ev.type === "pointerup" && !d.moved) api.onTap?.(d.it.name);
  };
  canvas.addEventListener("pointerdown", down);
  canvas.addEventListener("pointermove", move);
  canvas.addEventListener("pointerup", up);
  canvas.addEventListener("pointercancel", up);
  const lost = (e: Event) => { e.preventDefault(); opts.onFail("lost"); };
  canvas.addEventListener("webglcontextlost", lost);
  const ro = new ResizeObserver(resized);
  ro.observe(box);
  document.addEventListener("focusout", resized);
  document.addEventListener("visibilitychange", wake);

  // --- Start: the first object only, then the neighbours while you look at it --------------
  const stop = new AbortController();
  (async () => {
    size();
    const first = loadModel(opts.first, stop.signal);
    const pics = [picture(contact, "/world/contact.webp")];
    if (opts.first === "lamp") pics.push(picture(pages.lamp, "/world/sketch.webp"));
    if (opts.first === "journal") pics.push(picture(pages.journal, "/world/pages.webp"));
    const [m, programs] = await Promise.all([first, linked(), ...pics]);
    if (gone) return;
    pr = programs;
    addModel(m);
    items[0].awake = photo ? items[0].awake : 1;
    ready = true;
    size();
    opts.onReady();
    wake();
    const i0 = OBJECTS.indexOf(opts.first);
    const rest = OBJECTS.filter((n) => n !== opts.first).sort((p, q) => Math.abs(OBJECTS.indexOf(p) - i0) - Math.abs(OBJECTS.indexOf(q) - i0));
    if (opts.first !== "journal") void picture(pages.journal, "/world/pages.webp");
    if (opts.first !== "lamp") void picture(pages.lamp, "/world/sketch.webp");
    for (const n of rest) {
      const mm = await loadModel(n, stop.signal);
      if (gone) return;
      addModel(mm);
      await new Promise((r) => setTimeout(r, 30));
    }
    (canvas as HTMLCanvasElement & { full?: boolean }).full = true;
  })().catch((e) => { if (!gone) { console.warn(e); opts.onFail("start"); } });

  const api: World = {
    go(next, jump) {
      if (jump && shot) {
        const [n, mode] = (next.t < 0.5 ? next.a : next.b).split(":");
        turn = n !== active || n === "lamp" ? 0 : mode === "close" ? 1 : -1;
        from = { ...shot };
        fromT = 0;
        where = { ...next };
      }
      // Reading on, with the same picture behind: nothing to draw.
      if (held && !jump && at(next) === held) { where = target = next; return; }
      if (!jump && same(next, target) && next.t === target.t) return;
      target = next;
      idle = 0;
      wake();
    },
    lampOn(v) { lampGoal = v ? 1 : 0; cordV = 2.2; if (v) draw = 0; idle = 0; wake(); },
    size,
    still(next, awake, confetti = true) {
      photo = true; from = null; fromT = 1; where = target = next; time = 2; lamp = lampGoal; draw = 1;
      cancelAnimationFrame(frame); frame = 0;
      const n = (next.t < 0.5 ? next.a : next.b).split(":")[0];
      items.forEach((i) => { i.awake = i.name === n ? awake : 0; i.burst = i.name === "party" && confetti ? 0.75 : -1; });
      settle(0); render();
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
