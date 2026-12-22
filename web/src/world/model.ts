/**
 * Reads the object files in public/world (written by tools/table/export.py).
 * Each is gzipped: positions, normals, a material number and baked soft shadow
 * per vertex, stored as differences so they squeeze small.
 */
export type Part = {
  name: string;
  position: Float32Array;
  normal: Int8Array;
  /** material number, soft shadow */
  look: Uint8Array;
  uv: Uint16Array | null;
  index: Uint16Array;
  /** runs of [kind, count]; kind 2 is glass and draws last */
  groups: [number, number][];
  t: [number, number, number];
  q: [number, number, number, number];
};
export type Model = { name: string; mats: string[]; parts: Part[] };

type Head = {
  name: string;
  mats: string[];
  parts: { n: string; v: number; i: number; g: [number, number][]; uv: 0 | 1; lo: number[]; sc: number[]; t: number[]; q: number[]; off: number }[];
};

const unzig = (z: number) => (z >>> 1) ^ -(z & 1);

export async function loadModel(name: string, signal?: AbortSignal): Promise<Model> {
  const res = await fetch(`/world/${name}.bin`, { signal });
  if (!res.ok || !res.body) throw new Error(`${name}: ${res.status}`);
  const raw = await new Response(res.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
  const headLen = new DataView(raw).getUint32(0, true);
  const head = JSON.parse(new TextDecoder().decode(new Uint8Array(raw, 4, headLen))) as Head;
  // Blender is z-up: (x, y, z) becomes (x, z, -y).
  const axis = [0, 2, 1];
  const parts = head.parts.map((p): Part => {
    const bytes = new Uint8Array(raw, 4 + headLen + p.off);
    let o = 0;
    const plane = (n: number) => bytes.subarray(o, (o += n));
    const position = new Float32Array(p.v * 3);
    const normal = new Int8Array(p.v * 4);
    const look = new Uint8Array(p.v * 4);
    for (let a = 0; a < 3; a++) {
      const lo = plane(p.v);
      const hi = plane(p.v);
      const k = ((a === 1 ? -1 : 1) * p.sc[a]) / 16380;
      const b = (a === 1 ? -1 : 1) * p.lo[a];
      for (let i = 0, acc = 0; i < p.v; i++) {
        acc = (acc + unzig(lo[i] | (hi[i] << 8))) & 0xffff;
        position[i * 3 + axis[a]] = b + acc * k;
      }
    }
    for (let a = 0; a < 3; a++) {
      const d = plane(p.v);
      for (let i = 0, acc = 0; i < p.v; i++) {
        acc = (acc + d[i]) & 0xff;
        const s = acc > 127 ? acc - 256 : acc;
        normal[i * 4 + axis[a]] = a === 1 ? -s : s;
      }
    }
    const ao = plane(p.v);
    const mat = plane(p.v);
    for (let i = 0, acc = 0; i < p.v; i++) {
      acc = (acc + ao[i]) & 0xff;
      look[i * 4] = mat[i];
      look[i * 4 + 1] = acc;
    }
    const [i0, i1, i2] = [plane(p.i), plane(p.i), plane(p.i)];
    const index = new Uint16Array(p.i);
    for (let i = 0, prev = 0; i < p.i; i++) index[i] = prev += unzig(i0[i] | (i1[i] << 8) | (i2[i] << 16));
    return {
      name: p.n,
      position,
      normal,
      look,
      uv: p.uv ? new Uint16Array(plane(p.v * 4).slice().buffer) : null,
      index,
      groups: p.g,
      t: [p.t[0], p.t[2], -p.t[1]],
      q: [p.q[0], p.q[2], -p.q[1], p.q[3]],
    };
  });
  return { name: head.name, mats: head.mats, parts };
}
