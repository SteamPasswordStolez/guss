/** A camera's matrices: four columns of four numbers, as WebGPU has them. */
export type Mat = number[];

export function mul(a: Mat, b: Mat): Mat {
  const o: Mat = [];
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o.push(a[r]! * b[c * 4]! + a[4 + r]! * b[c * 4 + 1]! + a[8 + r]! * b[c * 4 + 2]! + a[12 + r]! * b[c * 4 + 3]!);
  return o;
}

export const NEAR = 0.1;
export const FAR = 500;

export interface Camera {
  eye: [number, number, number];
  /** From the world to clip space (depth 0 to 1) and back. */
  viewProj: Mat;
  back: Mat;
}

/** `yaw` 0 looks along -z; `tall`: how much of the world fits between top and bottom (radians). */
export function camera(eye: [number, number, number], yaw: number, pitch: number, tall: number, aspect: number): Camera {
  const [sy, cy, sp, cp] = [Math.sin(yaw), Math.cos(yaw), Math.sin(pitch), Math.cos(pitch)];
  const [right, up, behind] = [[cy, 0, sy], [-sy * sp, cp, cy * sp], [-sy * cp, -sp, cy * cp]] as const;
  const f = 1 / Math.tan(tall / 2);
  const [a, b] = [FAR / (NEAR - FAR), (NEAR * FAR) / (NEAR - FAR)];
  const away = (v: readonly number[]): number => -(v[0]! * eye[0] + v[1]! * eye[1] + v[2]! * eye[2]);
  const view = [right[0], up[0], behind[0], 0, right[1], up[1], behind[1], 0, right[2], up[2], behind[2], 0, away(right), away(up), away(behind), 1];
  const world = [...right, 0, ...up, 0, ...behind, 0, ...eye, 1];
  return {
    eye,
    viewProj: mul([f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, a, -1, 0, 0, b, 0], view),
    back: mul(world, [aspect / f, 0, 0, 0, 0, 1 / f, 0, 0, 0, 0, 0, 1 / b, 0, 0, -1, a / b]),
  };
}
