/**
 * Four builds taken from the owner's clips 4543, 4542 and 4535 and stills 4528, 4536 and 4529.
 * The twin of lua/showroom.lua, which runs in Airogel. Both are checked against golden/showroom.golden.json:
 * run `npm run golden`. Never edit one side only to make it pass.
 */
export interface ShowroomBuild {
  id: string;
  name: string;
  /** The video and the photo it was taken from, where there is one. */
  clip: string;
  still: string;
  length: number;
  /** Width over the arches. */
  wide: number;
  height: number;
  wheelbase: number;
  /** Wheel radius with the tyre. */
  wheel: number;
  spokes: number;
  paint: number;
  /** How metallic the paint is, 0 to 1. */
  metallic: number;
  /** Red brake calipers. */
  caliper: boolean;
  carbonHood: boolean;
  tail: 'block' | 'panel' | 'round';
  exhaust: 'left' | 'right';
  /** [seconds, degrees]: 0 is the camera facing the nose, 90 the car's left side, 180 the tail. */
  path: [number, number][];
}

export const SHOWROOM_BUILDS: ShowroomBuild[] = [
  {
    id: 'silvia_s15', name: 'Nissan Silvia S15', clip: '4543', still: '4528',
    length: 4.445, wide: 1.8, height: 1.25, wheelbase: 2.525, wheel: 0.312, spokes: 12,
    paint: 0xe4e2dc, metallic: 0.15, caliper: true, carbonHood: false, tail: 'block', exhaust: 'right',
    path: [[0, 50], [0.75, 50], [1.5, 32], [2.2, 0], [3, -42], [4.2, -90], [5.25, -138], [6.05, -180], [7, -226], [8, -248], [9.3, -270], [10, -286], [11, -310], [12, -310]],
  },
  {
    id: '180sx_rps13', name: 'Nissan 180SX', clip: '4542', still: '4536',
    length: 4.52, wide: 1.84, height: 1.24, wheelbase: 2.475, wheel: 0.31, spokes: 12,
    paint: 0x8a5636, metallic: 0.7, caliper: true, carbonHood: true, tail: 'panel', exhaust: 'right',
    path: [[0, -42], [0.5, -42], [1, -34], [1.8, 0], [2.75, 42], [4.1, 90], [5.25, 132], [6.5, 180], [7.1, 180], [7.75, 150], [8.7, 90], [9.75, 44], [10.35, 0], [11.25, -40], [12, -42]],
  },
  {
    id: 'skyline_r34', name: 'Nissan Skyline R34', clip: '4535', still: '',
    length: 4.6, wide: 1.83, height: 1.32, wheelbase: 2.665, wheel: 0.32, spokes: 12,
    paint: 0xb0121b, metallic: 0.35, caliper: true, carbonHood: false, tail: 'round', exhaust: 'left',
    path: [[0, -48], [0.75, -48], [1.25, -42], [2.15, 0], [3, 46], [4.1, 90], [5.25, 130], [6.6, 180], [7.5, 212], [9, 270], [9.75, 292], [11, 312], [12, 312]],
  },
  {
    // From one still, so its camera path is a plain lap rather than a copy of a clip.
    id: 'lancer_evo_vi', name: 'Mitsubishi Lancer Evolution VI', clip: '', still: '4529',
    length: 4.35, wide: 1.8, height: 1.405, wheelbase: 2.51, wheel: 0.32, spokes: 12,
    paint: 0x6e0a14, metallic: 0.6, caliper: true, carbonHood: true, tail: 'block', exhaust: 'right',
    path: [[0, 50], [0.75, 50], [2, 0], [4, -90], [6, -180], [8, -270], [10, -310], [12, -310]],
  },
];

/** Camera distance is `near` beside the car, `far` at its nose or tail, and `corner` more in between; `eye` is its height and `aim` the height it looks at. */
export const SHOWROOM = { seconds: 12, fov: 16, near: 8.7, far: 8.4, corner: 0.9, eye: 1.3, aim: 0.58 } as const;

export const showroomBuild = (id: string): ShowroomBuild | undefined => SHOWROOM_BUILDS.find((b) => b.id === id);

/** Tangents of a monotone cubic: flat at the ends and at turns, so the camera eases through each key and never swings past one. */
function tangents(path: [number, number][]): number[] {
  const rise = path.slice(1).map(([t, a], i) => (a - path[i][1]) / (t - path[i][0]));
  return path.map((_, i) => {
    const [before, after] = [rise[i - 1] ?? 0, rise[i] ?? 0];
    return before * after > 0 ? 2 / (1 / before + 1 / after) : 0;
  });
}

/** Angle of the camera round the car, in degrees. The clip loops. */
export function showroomAngle(build: ShowroomBuild, seconds: number): number {
  const t = ((seconds % SHOWROOM.seconds) + SHOWROOM.seconds) % SHOWROOM.seconds;
  const next = Math.max(1, build.path.findIndex(([at]) => at > t));
  const [[t0, a0], [t1, a1]] = [build.path[next - 1], build.path[next]];
  const slopes = tangents(build.path);
  const [h, u] = [t1 - t0, (t - t0) / (t1 - t0)];
  const v = 1 - u;
  return a0 * v * v * (1 + 2 * u) + a1 * u * u * (3 - 2 * u) + h * u * v * (v * slopes[next - 1] - u * slopes[next]);
}

export interface CameraPose { angle: number; x: number; y: number; z: number; qx: number; qy: number; qz: number; qw: number }
/** Where the camera stands and how it is turned, with the car at the origin and its nose toward -z. */
export function showroomCamera(build: ShowroomBuild, seconds: number): CameraPose {
  const angle = showroomAngle(build, seconds);
  const a = (angle * Math.PI) / 180;
  const r = SHOWROOM.far - (SHOWROOM.far - SHOWROOM.near) * Math.sin(a) ** 2 + SHOWROOM.corner * 4 * (Math.sin(a) * Math.cos(a)) ** 2;
  const [yaw, pitch] = [(a + Math.PI) / 2, -Math.atan((SHOWROOM.eye - SHOWROOM.aim) / r) / 2];
  const [sy, cy, sp, cp] = [Math.sin(yaw), Math.cos(yaw), Math.sin(pitch), Math.cos(pitch)];
  return { angle, x: -Math.sin(a) * r, y: SHOWROOM.eye, z: -Math.cos(a) * r, qx: cy * sp, qy: sy * cp, qz: -sy * sp, qw: cy * cp };
}

/** Wheel centres: front left, front right, rear left, rear right. */
export function showroomWheels(b: ShowroomBuild): { x: number; y: number; z: number }[] {
  return [-1, 1].flatMap((end) => [-1, 1].map((s) => ({ x: s * (b.wide / 2 - 0.125), y: b.wheel, z: (end * b.wheelbase) / 2 })));
}
