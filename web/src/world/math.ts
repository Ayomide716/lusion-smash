/** The little bit of 3D maths the scene needs. Matrices are column-major, y is up. */
export type V3 = [number, number, number];
export type M4 = Float32Array;

export const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
export const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const norm = (a: V3): V3 => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};

export function mul(a: M4, b: M4, o: M4 = new Float32Array(16)): M4 {
  for (let c = 0; c < 4; c++)
    for (let r = 0; r < 4; r++)
      o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
  return o;
}

export function lookAt(eye: V3, at: V3): M4 {
  const z = norm(sub(eye, at));
  const x = norm(cross([0, 1, 0], z));
  const y = cross(z, x);
  return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, eye), -dot(y, eye), -dot(z, eye), 1]);
}

/** Perspective, then a 2D scale and shift of the finished picture (used to crop and place the frame). */
export function project(fovY: number, aspect: number, near: number, far: number, kx = 1, ky = 1, sx = 0, sy = 0): M4 {
  const f = 1 / Math.tan((fovY * Math.PI) / 360);
  const m = new Float32Array(16);
  m[0] = (f / aspect) * kx;
  m[5] = f * ky;
  m[8] = -sx * kx;
  m[9] = -sy * ky;
  m[10] = (far + near) / (near - far);
  m[11] = -1;
  m[14] = (2 * far * near) / (near - far);
  return m;
}

/** Translate, turn (quaternion, then x, y, z angles), scale. */
export function compose(t: V3, q: number[], e: V3, s: number, o: M4 = new Float32Array(16)): M4 {
  const [cx, sx, cy, sy, cz, sz] = [Math.cos(e[0]), Math.sin(e[0]), Math.cos(e[1]), Math.sin(e[1]), Math.cos(e[2]), Math.sin(e[2])];
  // R = Ry * Rx * Rz
  const r = [
    cy * cz + sy * sx * sz, cx * sz, -sy * cz + cy * sx * sz,
    -cy * sz + sy * sx * cz, cx * cz, sy * sz + cy * sx * cz,
    sy * cx, -sx, cy * cx,
  ];
  const [x, y, z, w] = q;
  const b = [
    1 - 2 * (y * y + z * z), 2 * (x * y + z * w), 2 * (x * z - y * w),
    2 * (x * y - z * w), 1 - 2 * (x * x + z * z), 2 * (y * z + x * w),
    2 * (x * z + y * w), 2 * (y * z - x * w), 1 - 2 * (x * x + y * y),
  ];
  for (let c = 0; c < 3; c++)
    for (let k = 0; k < 3; k++) o[c * 4 + k] = (b[k] * r[c * 3] + b[3 + k] * r[c * 3 + 1] + b[6 + k] * r[c * 3 + 2]) * s;
  o[3] = o[7] = o[11] = 0;
  o[12] = t[0]; o[13] = t[1]; o[14] = t[2]; o[15] = 1;
  return o;
}

/** "#rrggbb" to linear light. */
export function rgb(hex: string): V3 {
  const n = parseInt(hex.slice(1), 16);
  return [n >> 16, (n >> 8) & 255, n & 255].map((v) => {
    const c = v / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as V3;
}
