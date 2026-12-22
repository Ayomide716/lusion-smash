import * as THREE from "three";

/**
 * table.bin: every object on the table, gzipped (about 280 KB for ~100k
 * triangles). Written by tools/table/export.py. Vertices carry a palette index
 * and baked ambient occlusion instead of textures, so the colours stay
 * editable here and one material draws everything opaque.
 */

/** name: [colour, roughness, metalness, grain] */
export const PALETTE: Record<string, [string, number, number, number]> = {
  ivory: ["#f3e9da", 0.62, 0, 0.5],
  cream: ["#fbf3e6", 0.66, 0, 0.25],
  porcelain: ["#f7f3ee", 0.2, 0, 0],
  blush: ["#f4c6d5", 0.7, 0, 0.35],
  pink: ["#db2777", 0.45, 0, 0.3],
  satin: ["#d8246f", 0.32, 0, 0.1],
  ink: ["#1d2338", 0.6, 0, 0.5],
  navy: ["#182c54", 0.5, 0, 0.5],
  green: ["#2c7050", 0.78, 0, 0.6],
  leaf: ["#5b9150", 0.5, 0, 0.6],
  stem: ["#7ba35c", 0.6, 0, 0.3],
  clay: ["#bd6240", 0.86, 0, 1],
  claydark: ["#8f452c", 0.9, 0, 1],
  oak: ["#cfa473", 0.62, 0, 0.8],
  oakdark: ["#a0744a", 0.64, 0, 0.8],
  brass: ["#e2b260", 0.27, 1, 0],
  soil: ["#3b2b23", 0.95, 0, 1],
  ash: ["#8d857d", 0.98, 0, 1],
  coal: ["#1c1614", 0.92, 0, 1],
  sponge: ["#f0cc8c", 0.92, 0, 1],
  jam: ["#c2255c", 0.35, 0, 0],
  orange: ["#ee8b2c", 0.5, 0, 0.8],
  lime: ["#93b43d", 0.45, 0, 0.6],
  tomato: ["#dc4138", 0.3, 0, 0],
  paper: ["#fbf8f1", 0.85, 0, 0.2],
  pageside: ["#eee4d2", 0.9, 0, 0.6],
  amber: ["#dd9d33", 0.66, 0, 0.5],
  glass: ["#ffffff", 0.04, 0, 0],
  bulb: ["#ffe2a6", 0.4, 0, 0],
  kraft: ["#d8b68a", 0.85, 0, 0.5],
  page: ["#ffffff", 0.88, 0, 0],
  cherry: ["#b81550", 0.12, 0, 0],
};

type PartHeader = {
  n: string;
  v: number;
  i: number;
  g: [number, number][];
  uv: 0 | 1;
  lo: number[];
  sc: number[];
  t: number[];
  q: number[];
  off: number;
};
type Header = { mats: string[]; objs: { name: string; parts: PartHeader[] }[] };

export type Part = { name: string; geometry: THREE.BufferGeometry; position: THREE.Vector3; quaternion: THREE.Quaternion };
export type TableData = { palette: string[]; objects: { name: string; parts: Part[] }[] };

const unzig = (z: number) => (z >>> 1) ^ -(z & 1);

export async function loadTable(url: string, signal: AbortSignal): Promise<TableData> {
  const res = await fetch(url, { signal });
  if (!res.ok || !res.body) throw new Error(`table: ${res.status}`);
  const raw = await new Response(res.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
  const headLen = new DataView(raw).getUint32(0, true);
  const head = JSON.parse(new TextDecoder().decode(new Uint8Array(raw, 4, headLen))) as Header;
  const base = 4 + headLen;

  const part = (p: PartHeader): Part => {
    const bytes = new Uint8Array(raw, base + p.off);
    let o = 0;
    const plane = (n: number) => {
      const s = bytes.subarray(o, o + n);
      o += n;
      return s;
    };
    const pos = new Float32Array(p.v * 3);
    const nor = new Int8Array(p.v * 4);
    const look = new Uint8Array(p.v * 4);
    // Blender is z-up: (x, y, z) becomes (x, z, -y).
    const axis = [0, 2, 1];
    for (let a = 0; a < 3; a++) {
      const lo = plane(p.v);
      const hi = plane(p.v);
      let acc = 0;
      const sign = a === 1 ? -1 : 1;
      for (let i = 0; i < p.v; i++) {
        acc = (acc + unzig(lo[i] | (hi[i] << 8))) & 0xffff;
        pos[i * 3 + axis[a]] = sign * (p.lo[a] + (acc / 16380) * p.sc[a]);
      }
    }
    for (let a = 0; a < 3; a++) {
      const d = plane(p.v);
      let acc = 0;
      for (let i = 0; i < p.v; i++) {
        acc = (acc + d[i]) & 0xff;
        const s = acc > 127 ? acc - 256 : acc;
        nor[i * 4 + axis[a]] = a === 1 ? -s : s;
      }
    }
    const ao = plane(p.v);
    const mat = plane(p.v);
    let acc = 0;
    for (let i = 0; i < p.v; i++) {
      acc = (acc + ao[i]) & 0xff;
      look[i * 4] = mat[i];
      look[i * 4 + 1] = acc;
    }
    const i0 = plane(p.i);
    const i1 = plane(p.i);
    const i2 = plane(p.i);
    const index = new Uint16Array(p.i);
    let prev = 0;
    for (let i = 0; i < p.i; i++) {
      prev += unzig(i0[i] | (i1[i] << 8) | (i2[i] << 16));
      index[i] = prev;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("normal", new THREE.BufferAttribute(nor, 4, true));
    g.setAttribute("look", new THREE.BufferAttribute(look, 4));
    if (p.uv) {
      const uv = new Uint16Array(plane(p.v * 4).slice().buffer);
      g.setAttribute("uv", new THREE.BufferAttribute(uv, 2, true));
    }
    g.setIndex(new THREE.BufferAttribute(index, 1));
    let start = 0;
    for (const [kind, count] of p.g) {
      g.addGroup(start, count, kind);
      start += count;
    }
    g.computeBoundingSphere();
    g.computeBoundingBox();
    return {
      name: p.n,
      geometry: g,
      position: new THREE.Vector3(p.t[0], p.t[2], -p.t[1]),
      quaternion: new THREE.Quaternion(p.q[0], p.q[2], -p.q[1], p.q[3]),
    };
  };

  return { palette: head.mats, objects: head.objs.map((x) => ({ name: x.name, parts: x.parts.map(part) })) };
}
