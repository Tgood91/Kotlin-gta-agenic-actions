import * as THREE from 'three';
import { Baked, Kit, meshes, Pair, Surface } from './gear';
import { OnFootWeaponId } from './types';

/** Weapon shapes in metres. The origin is the web of the shooting hand and the barrel points along -Z. */
interface Weapon {
  baked: Baked;
  /** [forward, up] */
  muzzle: Pair;
  /** Where the other hand holds it. */
  support: Pair;
}

const guard = (k: Kit, s: Surface, f0: number, f1: number, y: number, drop = 0.034) => {
  k.strip(s, [[f0, y], [f0 + 0.006, y - drop], [f1 - 0.01, y - drop], [f1, y]], 0.004, 0.011);
  k.strip('stainless', [[(f0 + f1) / 2, y], [(f0 + f1) / 2 + 0.006, y - drop * 0.4], [(f0 + f1) / 2 + 0.002, y - drop * 0.75]], 0.004, 0.006);
};
const rail = (k: Kit, s: Surface, f0: number, f1: number, y: number) => {
  k.box(s, 0.02, 0.005, f1 - f0, 0, y, -(f0 + f1) / 2);
  for (let f = f0 + 0.006; f < f1; f += 0.0105) k.box(s, 0.0215, 0.0045, 0.0055, 0, y + 0.0045, -f);
};
const sight = (k: Kit, f: number, y: number, h = 0.007) => {
  k.box('black', 0.004, h, 0.008, 0, y + h / 2, -f);
  k.box('white', 0.0024, 0.0024, 0.0012, 0, y + h * 0.7, -f + 0.0045);
};
const scope = (k: Kit, f0: number, f1: number, y: number, r: number) => {
  const [a, b] = [f0 + (f1 - f0) * 0.24, f1 - (f1 - f0) * 0.26];
  k.tube('gunmetal', r * 0.72, r * 0.72, -a, -b, y);
  k.tube('gunmetal', r * 1.05, r * 0.72, -f0, -a, y).tube('gunmetal', r * 0.72, r * 1.25, -b, -f1, y);
  k.tube('lens', r * 0.92, r * 0.92, -f0 + 0.001, -f0 - 0.001, y).tube('lens', r * 1.1, r * 1.1, -f1 + 0.001, -f1 - 0.001, y);
  const m = (a + b) / 2;
  k.tube('black', r * 0.5, r * 0.5, -m + r * 0.5, -m - r * 0.5, y + r * 0.95).tube('black', r * 0.5, r * 0.5, -m + r * 0.5, -m - r * 0.5, y, r * 0.95);
  for (const f of [a + 0.02, b - 0.02]) k.tube('blued', r * 0.86, r * 0.86, -f + 0.008, -f - 0.008, y).box('blued', 0.014, r * 0.9, 0.014, 0, y - r * 0.95, -f);
};

/** A small tube sight on a rail mount. */
const redDot = (k: Kit, f: number, y: number, r = 0.0165) => {
  k.side('gunmetal', [[f - 0.018, y], [f - 0.014, y + 0.02], [f + 0.022, y + 0.02], [f + 0.026, y]], 0.022, 0, 0.002);
  const c = y + 0.02 + r;
  // One turned profile: out along the tube, round the lip and back through the bore, so you can see through it
  const lathe = [[0.88, -0.03], [1.1, -0.03], [1.1, -0.022], [1, -0.022], [1, 0.024], [1.1, 0.024], [1.1, 0.033], [0.88, 0.033], [0.88, -0.03]].map(([w, z]) => new THREE.Vector2(w * r, z));
  k.add('gunmetal', new THREE.LatheGeometry(lathe, 26).rotateX(-Math.PI / 2).translate(0, c, -f));
  k.tube('optic', r * 0.88, r * 0.88, -(f + 0.024), -(f + 0.025), c, 0, 22).add('dot', new THREE.SphereGeometry(0.0007, 8, 6).translate(0, c, -(f + 0.02))).tube('black', 0.0065, 0.0065, -f + 0.006, -f - 0.006, c + r * 0.95);
};
/** Slotted cage on the end of a barrel. */
const flashHider = (k: Kit, f: number, y: number, r = 0.011, s: Surface = 'blued') => {
  k.tube(s, r * 0.85, r * 0.85, -(f - 0.022), -f, y).tube(s, r, r, -f, -(f + 0.045), y);
  for (const x of [-r * 0.8, r * 0.8]) k.box('black', 0.004, 0.005, 0.03, x, y + 0.002, -(f + 0.024));
  k.box('black', 0.005, 0.004, 0.03, 0, y + r * 0.9, -(f + 0.024)).tube('black', r * 0.65, r * 0.65, -(f + 0.044), -(f + 0.0456), y);
};
const slots = (k: Kit, n: number, f0: number, step: number, y: number, w: number, h = 0.0085) => {
  for (let i = 0; i < n; i++) k.box('black', w, h, step * 0.7, 0, y, -(f0 + i * step));
};
/** Skeleton stock on a buffer tube, as on the carbine and the pump gun. */
const skeletonStock = (k: Kit, y: number) => {
  k.tube('gunmetal', 0.0125, 0.0125, 0.04, 0.12, y).tube('black', 0.0155, 0.0155, 0.055, 0.064, y);
  k.side('polymer', [[-0.1, y + 0.018], [-0.1, y - 0.02], [-0.135, y - 0.03], [-0.275, y - 0.012], [-0.285, y + 0.02], [-0.27, y + 0.024]], 0.033, 0, 0.005);
  k.strip('polymer', [[-0.115, y - 0.02], [-0.15, y - 0.062], [-0.262, y - 0.108]], 0.016, 0.026);
  k.side('polymer', [[-0.262, y + 0.024], [-0.254, y - 0.118], [-0.28, y - 0.126], [-0.294, y - 0.11], [-0.298, y + 0.02]], 0.034, 0, 0.005);
  k.side('black', [[-0.294, y + 0.02], [-0.288, y - 0.12], [-0.296, y - 0.12], [-0.304, y + 0.018]], 0.035, 0, 0.002);
  k.strip('polymer', [[-0.19, y - 0.02], [-0.215, y - 0.088]], 0.01, 0.02);
  for (const f of [-0.15, -0.23]) k.box('black', 0.0345, 0.006, 0.03, 0, y + 0.004, -f);
};
/** Straight-ish box magazine with pressed ribs. */
const boxMag = (k: Kit, s: Surface, f: number, y: number, drop: number, lean: number, w = 0.023) => {
  k.side(s, [[f, y], [f + 0.058, y], [f + 0.058 + lean * 0.45, y - drop * 0.5], [f + 0.058 + lean, y - drop], [f - 0.002 + lean, y - drop - 0.012], [f + lean * 0.42, y - drop * 0.5]], w, 0, 0.003);
  for (const d of [0.014, 0.029, 0.044]) k.side(s, [[f + d, y - 0.02], [f + d + 0.006, y - 0.02], [f + d + 0.006 + lean * 0.9, y - drop + 0.014], [f + d + lean * 0.9, y - drop + 0.012]], w + 0.003, 0, 0.001);
};

function baretta(): Weapon {
  const k = new Kit();
  // Nickel slide, open along the top so the barrel shows
  k.side('stainless', [[-0.036, 0.02], [0.142, 0.02], [0.15, 0.026], [0.15, 0.05], [0.12, 0.054], [0.108, 0.043], [0.042, 0.043], [0.03, 0.055], [-0.03, 0.055], [-0.036, 0.048]], 0.027, 0, 0.003);
  k.tube('stainless', 0.0078, 0.0078, -0.02, -0.162, 0.0425).tube('black', 0.0048, 0.0048, -0.161, -0.1626, 0.0425);
  for (let i = 0; i < 10; i++) k.box('black', 0.0275, 0.022, 0.0011, 0, 0.0355, -(-0.022 + i * 0.0038));
  sight(k, 0.143, 0.053);
  k.box('stainless', 0.016, 0.007, 0.007, 0, 0.0585, 0.026);
  for (const x of [-1, 1]) k.box('stainless', 0.004, 0.006, 0.02, x * 0.0152, 0.046, 0.022, 0.3).tube('stripe', 0.0016, 0.0016, 0.012, 0.0108, 0.036, x * 0.0138, 8);
  k.side('stainless', [[-0.034, 0.02], [0.142, 0.02], [0.142, 0.008], [0.09, 0.002], [-0.03, 0.004]], 0.0245, 0, 0.002);
  k.tube('stainless', 0.006, 0.006, -0.05, -0.152, 0.0125);
  k.side('stainless', [[-0.05, 0.016], [-0.034, 0.004], [-0.032, -0.02], [-0.044, -0.06], [-0.058, -0.098], [0.002, -0.106], [0.012, -0.06], [0.019, -0.03], [0.022, 0.004]], 0.025, 0, 0.004);
  // Black chequered grips with two screws a side
  k.side('polymer', [[-0.024, 0.0], [-0.03, -0.024], [-0.041, -0.06], [-0.05, -0.09], [-0.002, -0.096], [0.007, -0.06], [0.013, -0.03], [0.016, -0.002]], 0.033, 0, 0.003);
  for (const x of [-0.0168, 0.0168]) for (const [f, y] of [[0.0, -0.012], [-0.022, -0.082]]) k.add('stainless', new THREE.CylinderGeometry(0.0042, 0.0042, 0.002, 14).rotateZ(Math.PI / 2).translate(x, y, -f));
  k.box('stainless', 0.027, 0.009, 0.066, 0, -0.108, 0.027, 0.13);
  guard(k, 'stainless', 0.02, 0.082, 0.005, 0.036);
  for (const f of [0.03, 0.055]) k.box('stainless', 0.0285, 0.006, 0.014, 0, 0.0165, -f);
  k.strip('stainless', [[-0.034, 0.03], [-0.046, 0.044], [-0.05, 0.044]], 0.007, 0.008);
  return { baked: k.bake(), muzzle: [0.17, 0.0425], support: [0.0, -0.058] };
}

function glizzy(): Weapon {
  const k = new Kit();
  k.side('gunmetal', [[-0.034, 0.02], [0.148, 0.02], [0.148, 0.04], [0.14, 0.051], [-0.03, 0.051], [-0.034, 0.046]], 0.0262, 0, 0.0028);
  for (let i = 0; i < 6; i++) k.box('black', 0.0268, 0.024, 0.0022, 0, 0.0365, -(-0.026 + i * 0.0052), 0.12).box('black', 0.0268, 0.022, 0.0024, 0, 0.037, -(0.108 + i * 0.0056), 0.3);
  // Windows cut in the slide with the barrel behind them
  for (const x of [-0.0128, 0.0128]) k.box('black', 0.0016, 0.0095, 0.022, x, 0.04, -0.09).box('blued', 0.0018, 0.006, 0.019, x * 1.004, 0.04, -0.09).box('black', 0.0014, 0.006, 0.05, x, 0.035, -0.042);
  k.tube('gunmetal', 0.0062, 0.0062, -0.14, -0.158, 0.041).tube('black', 0.0082, 0.0082, -0.155, -0.17, 0.041, 0, 20).tube('blued', 0.0046, 0.0046, -0.1695, -0.1706, 0.041);
  k.side('polymer', [[-0.03, 0.02], [0.142, 0.02], [0.142, 0.008], [0.088, 0.002], [-0.02, 0.004]], 0.0245, 0, 0.002);
  k.side('polymer', [[-0.044, 0.02], [-0.03, 0.004], [-0.037, -0.03], [-0.053, -0.083], [0.0, -0.09], [0.006, -0.074], [0.004, -0.066], [0.012, -0.056], [0.01, -0.047], [0.018, -0.037], [0.017, -0.028], [0.026, 0.004]], 0.0302, 0, 0.005);
  k.side('black', [[-0.03, -0.012], [-0.045, -0.074], [-0.004, -0.08], [0.01, -0.03], [0.016, -0.008]], 0.0318, 0, 0.003);
  // Long magazine
  k.side('black', [[-0.045, -0.08], [-0.004, -0.086], [-0.012, -0.128], [-0.055, -0.121]], 0.023, 0, 0.002);
  k.side('polymer', [[-0.05, -0.104], [-0.002, -0.111], [-0.01, -0.146], [-0.066, -0.137]], 0.0285, 0, 0.004);
  // Weapon light under the rail
  k.side('black', [[0.07, 0.006], [0.128, 0.006], [0.128, -0.022], [0.082, -0.02], [0.07, -0.008]], 0.026, 0, 0.004).box('polymer', 0.029, 0.014, 0.022, 0, -0.004, -0.108);
  k.tube('black', 0.0125, 0.0142, -0.122, -0.15, -0.011, 0, 22).tube('head', 0.0115, 0.0115, -0.1495, -0.1512, -0.011, 0, 22);
  // Open red dot
  k.box('black', 0.024, 0.006, 0.044, 0, 0.054, -0.006);
  k.side('black', [[0.006, 0.056], [0.01, 0.08], [0.018, 0.08], [0.024, 0.056]], 0.004, -0.0112, 0.001).side('black', [[0.006, 0.056], [0.01, 0.08], [0.018, 0.08], [0.024, 0.056]], 0.004, 0.0112, 0.001);
  k.box('black', 0.026, 0.004, 0.01, 0, 0.081, -0.014).box('lens', 0.019, 0.021, 0.0012, 0, 0.0685, -0.015);
  sight(k, 0.14, 0.051, 0.009);
  k.box('stainless', 0.0275, 0.005, 0.011, 0, 0.0195, -0.002);
  guard(k, 'polymer', 0.024, 0.08, 0.005, 0.034);
  return { baked: k.bake(), muzzle: [0.175, 0.041], support: [0.0, -0.05] };
}

const pistolGrip = (k: Kit, s: Surface) => {
  k.side(s, [[-0.026, 0.004], [-0.044, -0.05], [-0.062, -0.1], [-0.018, -0.106], [0, -0.06], [0.024, 0.002]], 0.031, 0, 0.006);
  k.side('black', [[-0.03, -0.02], [-0.054, -0.09], [-0.02, -0.094], [0.006, -0.02]], 0.0325, 0, 0.003);
};

function shotgun(): Weapon {
  const k = new Kit();
  k.side('gunmetal', [[-0.05, 0.012], [-0.055, 0.036], [-0.02, 0.058], [0.165, 0.06], [0.17, 0.012], [0.12, 0.0], [0.02, -0.004]], 0.036, 0, 0.005);
  pistolGrip(k, 'polymer');
  skeletonStock(k, 0.028);
  // Barrel over the magazine tube
  k.tube('gunmetal', 0.0122, 0.0112, -0.165, -0.62, 0.046);
  flashHider(k, 0.625, 0.046, 0.0145, 'gunmetal');
  k.tube('gunmetal', 0.0125, 0.0125, -0.165, -0.545, 0.016).tube('black', 0.0142, 0.0142, -0.54, -0.575, 0.016, 0, 20);
  for (const f of [0.475, 0.535]) k.tube('gunmetal', 0.0142, 0.0142, -f, -f - 0.012, 0.016).tube('gunmetal', 0.0136, 0.0136, -f, -f - 0.012, 0.046).box('gunmetal', 0.01, 0.026, 0.012, 0, 0.031, -f - 0.006);
  // Polymer pump with finger ribs and slots
  k.side('polymer', [[0.25, -0.004], [0.262, 0.036], [0.4, 0.04], [0.43, 0.024], [0.436, -0.012], [0.42, -0.02], [0.27, -0.02]], 0.044, 0, 0.007);
  for (let i = 0; i < 7; i++) k.box('polymer', 0.047, 0.027, 0.009, 0, -0.006, -(0.284 + i * 0.02));
  slots(k, 3, 0.3, 0.036, 0.026, 0.0452, 0.007);
  for (const x of [-0.0115, 0.0115]) k.box('blued', 0.003, 0.008, 0.1, x, 0.018, -0.21);
  // Ejection port on the right, six shells on the left
  k.box('black', 0.004, 0.02, 0.07, 0.0168, 0.04, -0.1).box('blued', 0.0036, 0.016, 0.064, 0.0172, 0.04, -0.1);
  k.box('black', 0.005, 0.046, 0.154, -0.02, 0.031, -0.082);
  for (let i = 0; i < 6; i++) {
    const f = 0.02 + i * 0.0248;
    const shell = (r: number, h: number, y: number) => new THREE.CylinderGeometry(r, r, h, 16).translate(-0.0315, y, -f);
    k.add('stripe', shell(0.0102, 0.056, 0.038)).add('brass', shell(0.0108, 0.017, 0.006)).add('black', shell(0.0118, 0.021, 0.029));
  }
  rail(k, 'gunmetal', 0.0, 0.16, 0.062);
  k.side('gunmetal', [[-0.012, 0.07], [-0.008, 0.092], [0.004, 0.09], [0.016, 0.07]], 0.018, 0, 0.002);
  k.side('gunmetal', [[0.57, 0.056], [0.578, 0.08], [0.588, 0.08], [0.6, 0.056]], 0.012, 0, 0.002).box('white', 0.003, 0.004, 0.001, 0, 0.076, -0.577);
  guard(k, 'gunmetal', 0.03, 0.095, 0.0);
  return { baked: k.bake(), muzzle: [0.675, 0.046], support: [0.34, -0.012] };
}

function mini14(wood: boolean): Weapon {
  const k = new Kit();
  const metal: Surface = wood ? 'stainless' : 'gunmetal';
  k.side(metal, [[-0.055, 0.03], [-0.03, 0.058], [0.05, 0.058], [0.09, 0.05], [0.2, 0.05], [0.2, 0.026]], 0.031, 0, 0.003);
  k.side(wood ? 'walnut' : 'polymer', [[-0.06, 0.036], [-0.058, 0.006], [-0.02, -0.006], [0.08, -0.01], [0.2, -0.014], [0.3, -0.004], [0.43, 0.004], [0.434, 0.034], [0.2, 0.036]], 0.043, 0, 0.008);
  pistolGrip(k, 'polymer');
  // Side-folding stock: hinge, tube, strut and butt
  k.box(metal, 0.044, 0.036, 0.034, 0, 0.02, 0.066).tube(metal, 0.009, 0.009, 0.05, 0.086, 0.044, 0.018);
  k.tube(metal, 0.0095, 0.0095, 0.08, 0.27, 0.024);
  for (const f of [-0.14, -0.2]) k.box('black', 0.0196, 0.007, 0.014, 0, 0.024, -f);
  if (!wood) k.strip(metal, [[-0.08, 0.008], [-0.11, 0.004], [-0.272, -0.078]], 0.013, 0.013);
  k.add(metal, new THREE.CylinderGeometry(0.0165, 0.0165, 0.026, 20).rotateZ(Math.PI / 2).translate(0, 0.022, 0.278));
  k.side(metal, [[-0.268, 0.02], [-0.262, -0.07], [-0.272, -0.1], [-0.29, -0.1], [-0.292, 0.02]], 0.022, 0, 0.004);
  // Vented hand guard, gas block, barrel, sights
  k.side(wood ? 'black' : 'polymer', [[0.2, 0.036], [0.2, 0.06], [0.42, 0.056], [0.43, 0.036]], 0.032, 0, 0.007);
  for (let i = 0; i < 4; i++) k.box('black', 0.018, 0.003, 0.014, 0, 0.0605, -(0.33 + i * 0.025));
  k.box(metal, 0.034, 0.042, 0.016, 0, 0.026, -0.44).tube(metal, 0.0085, 0.0078, -0.43, -0.63, 0.046).tube(metal, 0.006, 0.006, -0.44, -0.55, 0.026);
  k.box(metal, 0.018, 0.034, 0.02, 0, 0.038, -0.545).side(metal, [[0.538, 0.056], [0.54, 0.086], [0.556, 0.086], [0.558, 0.056]], 0.013, 0, 0.003);
  flashHider(k, 0.635, 0.046);
  k.box(metal, 0.022, 0.007, 0.014, 0.024, 0.044, -0.1).box('black', 0.0325, 0.012, 0.08, 0, 0.045, -0.14);
  boxMag(k, wood ? 'stainless' : 'blued', 0.095, 0.0, wood ? 0.1 : 0.135, 0.022);
  k.add(metal, new THREE.CylinderGeometry(0.0065, 0.0065, 0.0465, 14).rotateZ(Math.PI / 2).translate(0, 0.014, -0.03));
  if (wood) k.box(metal, 0.02, 0.024, 0.014, 0, 0.068, 0.02).tube('black', 0.004, 0.004, 0.028, 0.012, 0.072);
  else {
    rail(k, 'gunmetal', 0.0, 0.3, 0.064);
    redDot(k, 0.06, 0.07);
  }
  guard(k, metal, 0.022, 0.088, 0.0);
  return { baked: k.bake(), muzzle: [0.69, 0.046], support: [0.3, -0.008] };
}

function carbine(): Weapon {
  const k = new Kit();
  k.side('gunmetal', [[-0.05, 0.034], [-0.05, 0.062], [0.16, 0.062], [0.16, 0.034]], 0.03, 0, 0.004);
  k.side('gunmetal', [[-0.05, 0.034], [-0.045, 0.004], [0.075, 0.002], [0.08, -0.028], [0.15, -0.03], [0.158, 0.034]], 0.028, 0, 0.003);
  k.box('black', 0.0325, 0.013, 0.058, 0.0005, 0.046, -0.085).box('gunmetal', 0.034, 0.008, 0.02, 0, 0.024, 0.01);
  pistolGrip(k, 'polymer');
  skeletonStock(k, 0.046);
  boxMag(k, 'blued', 0.086, -0.02, 0.13, 0.034);
  // Slotted tube with rails top and bottom, and an angled fore grip
  k.side('gunmetal', [[0.16, 0.028], [0.16, 0.064], [0.42, 0.064], [0.428, 0.056], [0.42, 0.026]], 0.038, 0, 0.007);
  for (const y of [0.036, 0.054]) slots(k, 6, 0.2, 0.038, y, 0.0392);
  rail(k, 'gunmetal', -0.045, 0.42, 0.066);
  for (let f = 0.37; f < 0.42; f += 0.0105) k.box('gunmetal', 0.021, 0.006, 0.0055, 0, 0.022, -f);
  k.side('polymer', [[0.24, 0.022], [0.25, -0.03], [0.262, -0.034], [0.34, 0.014], [0.36, 0.022]], 0.026, 0, 0.004);
  k.tube('blued', 0.0088, 0.0088, -0.42, -0.53, 0.046).tube('blued', 0.0072, 0.0072, -0.53, -0.575, 0.046);
  flashHider(k, 0.58, 0.046);
  for (const f of [-0.03, 0.4]) k.box('black', 0.018, 0.009, 0.03, 0, 0.076, -f).box('black', 0.014, 0.007, 0.012, 0, 0.083, -f + 0.006);
  redDot(k, 0.06, 0.071);
  guard(k, 'gunmetal', 0.022, 0.078, 0.002);
  return { baked: k.bake(), muzzle: [0.635, 0.046], support: [0.31, 0.004] };
}

function draco(): Weapon {
  const k = new Kit();
  k.side('gunmetal', [[-0.05, 0.002], [-0.055, 0.044], [0.2, 0.044], [0.2, 0.004], [0.06, -0.004]], 0.034, 0, 0.003);
  k.side('gunmetal', [[-0.05, 0.044], [-0.036, 0.062], [0.13, 0.068], [0.15, 0.044]], 0.032, 0, 0.009);
  for (let i = 0; i < 4; i++) k.box('gunmetal', 0.0335, 0.022, 0.006, 0, 0.055, -(-0.01 + i * 0.036));
  // Gold scrolls let into the black steel, with gold rivets and edges
  for (const x of [-1, 1]) {
    k.side('inlay', [[-0.044, 0.008], [-0.047, 0.04], [0.194, 0.04], [0.194, 0.01], [0.06, 0.003]], 0.0016, x * 0.0174, 0.0006);
    k.strip('brass', [[-0.03, 0.0475], [0.125, 0.0495]], 0.0022, 0.002, x * 0.0168);
    for (const [f, y] of [[-0.04, 0.036], [-0.036, 0.01], [0.06, 0.006], [0.1, 0.034], [0.18, 0.034], [0.186, 0.014]]) k.add('brass', new THREE.SphereGeometry(0.0032, 10, 8).scale(0.5, 1, 1).translate(x * 0.0186, y, -f));
  }
  k.side('gunmetal', [[0.15, 0.044], [0.156, 0.072], [0.2, 0.07], [0.204, 0.044]], 0.028, 0, 0.003);
  k.box('gunmetal', 0.0385, 0.013, 0.09, -0.002, 0.021, 0.0 - 0.03).box('black', 0.0395, 0.005, 0.07, -0.002, 0.021, -0.03);
  // Two-storey slotted hand guard with rails
  k.side('gunmetal', [[0.2, 0.0], [0.2, 0.046], [0.375, 0.046], [0.385, 0.036], [0.375, 0.004]], 0.043, 0, 0.007).side('gunmetal', [[0.208, 0.048], [0.208, 0.078], [0.37, 0.078], [0.376, 0.068], [0.37, 0.048]], 0.034, 0, 0.006);
  for (const [y, w] of [[0.014, 0.0444], [0.034, 0.0444], [0.064, 0.0354]]) slots(k, 4, 0.234, 0.038, y, w);
  rail(k, 'gunmetal', 0.21, 0.37, 0.08);
  for (let f = 0.21; f < 0.36; f += 0.0105) k.box('gunmetal', 0.021, 0.006, 0.0055, 0, -0.003, -f);
  k.tube('brass', 0.0185, 0.0185, -0.374, -0.381, 0.063);
  k.tube('blued', 0.0088, 0.0088, -0.38, -0.455, 0.063).tube('blued', 0.0092, 0.0085, -0.38, -0.5, 0.034).tube('blued', 0.003, 0.003, -0.38, -0.47, 0.018);
  k.box('blued', 0.017, 0.052, 0.022, 0, 0.052, -0.458).side('blued', [[0.45, 0.072], [0.453, 0.108], [0.468, 0.108], [0.472, 0.072]], 0.014, 0, 0.003);
  flashHider(k, 0.505, 0.034, 0.0125);
  k.box('stainless', 0.032, 0.007, 0.01, 0.026, 0.047, -0.06);
  // Deep purple magazine with gold-worn ribs, built from slices along the curve
  for (let i = 0; i < 12; i++) {
    const a = i * 0.052;
    const [f, y] = [0.122 + 0.3 * (1 - Math.cos(a)), -0.006 - 0.3 * Math.sin(a)];
    k.add('purple', new THREE.BoxGeometry(0.025, 0.0192, 0.066).rotateX(a).translate(0, y, -f));
    if (i > 0) for (const d of [-0.022, -0.008, 0.006, 0.02]) k.add('purple', new THREE.BoxGeometry(0.0285, 0.0192, 0.0055).rotateX(a).translate(0, y + Math.sin(a) * d, -f + Math.cos(a) * d));
    k.add('brass', new THREE.BoxGeometry(0.0256, 0.0185, 0.0014).rotateX(a).translate(0, y - Math.sin(a) * 0.033, -f - Math.cos(a) * 0.033));
  }
  pistolGrip(k, 'polymer');
  rail(k, 'gunmetal', -0.03, 0.15, 0.07);
  redDot(k, 0.03, 0.076);
  guard(k, 'gunmetal', 0.022, 0.085, 0);
  k.strip('brass', [[0.05, -0.002], [0.056, -0.014], [0.052, -0.025]], 0.0045, 0.0066);
  return { baked: k.bake(), muzzle: [0.555, 0.034], support: [0.29, -0.004] };
}

function leverAction(): Weapon {
  const k = new Kit();
  k.side('blued', [[-0.05, 0.0], [-0.058, 0.03], [-0.03, 0.052], [0.16, 0.052], [0.165, -0.002], [0.05, -0.008]], 0.03, 0, 0.004);
  for (const x of [-0.0155, 0.0155]) k.side('inlay', [[-0.04, 0.004], [-0.046, 0.028], [-0.026, 0.045], [0.153, 0.045], [0.157, 0.004], [0.05, -0.002]], 0.002, x, 0.0008);
  k.side('walnut', [[-0.045, 0.036], [-0.05, 0.0], [-0.09, -0.022], [-0.15, -0.03], [-0.385, -0.092], [-0.395, 0.018], [-0.14, 0.026]], 0.036, 0, 0.009);
  k.side('black', [[-0.384, -0.094], [-0.392, -0.095], [-0.402, 0.019], [-0.394, 0.02]], 0.037, 0, 0.002);
  for (const f of [-0.115, -0.13]) k.side('crimson', [[f, -0.028], [f - 0.009, -0.0295], [f - 0.009, -0.012], [f, -0.012]], 0.039, 0, 0.003);
  k.side('walnut', [[0.165, -0.004], [0.165, 0.036], [0.38, 0.034], [0.38, 0.0]], 0.036, 0, 0.009);
  k.side('blued', [[0.378, -0.002], [0.378, 0.036], [0.392, 0.034], [0.392, 0.0]], 0.037, 0, 0.003);
  k.tube('blued', 0.0215, 0.0215, -0.372, -0.38, 0.0175);
  k.side('crimson', [[0.172, -0.006], [0.172, 0.038], [0.182, 0.038], [0.182, -0.006]], 0.039, 0, 0.003);
  // Eight-sided barrel over a magazine tube
  k.tube('blued', 0.0108, 0.0098, -0.16, -0.68, 0.043, 0, 8).tube('black', 0.0048, 0.0048, -0.679, -0.6808, 0.043);
  k.tube('blued', 0.0088, 0.0088, -0.38, -0.65, 0.018).tube('brass', 0.0095, 0.0095, -0.646, -0.656, 0.018);
  k.box('brass', 0.014, 0.034, 0.011, 0, 0.032, -0.62);
  k.side('blued', [[0.648, 0.052], [0.655, 0.068], [0.659, 0.068], [0.665, 0.052]], 0.004, 0, 0.0005).tube('brass', 0.002, 0.002, -0.652, -0.655, 0.068);
  k.box('blued', 0.012, 0.009, 0.018, 0, 0.057, -0.2);
  // Big loop lever and hammer
  k.strip('blued', [[0.09, -0.006], [0.085, -0.034], [0.03, -0.038], [0.0, -0.062], [-0.055, -0.078], [-0.092, -0.07], [-0.1, -0.048], [-0.085, -0.032]], 0.006, 0.013);
  k.strip('stainless', [[0.058, -0.006], [0.062, -0.018], [0.056, -0.028]], 0.004, 0.006);
  k.strip('blued', [[-0.03, 0.042], [-0.046, 0.062], [-0.056, 0.06]], 0.007, 0.008);
  return { baked: k.bake(), muzzle: [0.69, 0.043], support: [0.27, -0.004] };
}

function magnum(): Weapon {
  const k = new Kit();
  k.side('walnut', [[-0.035, 0.026], [-0.03, -0.004], [-0.055, -0.04], [-0.1, -0.05], [-0.14, -0.034], [-0.385, -0.088], [-0.395, 0.03], [-0.24, 0.044], [-0.12, 0.026]], 0.042, 0, 0.011);
  k.side('leather', [[-0.386, -0.09], [-0.408, -0.09], [-0.416, 0.03], [-0.394, 0.032]], 0.043, 0, 0.006);
  k.side('walnut', [[-0.04, 0.028], [-0.03, -0.004], [0.2, -0.012], [0.36, 0.002], [0.4, 0.012], [0.4, 0.032], [0.2, 0.032]], 0.044, 0, 0.01);
  k.side('black', [[0.398, 0.01], [0.398, 0.033], [0.43, 0.032], [0.43, 0.018]], 0.04, 0, 0.008);
  for (let i = 0; i < 9; i++) for (const x of [-0.0221, 0.0221]) k.add('black', new THREE.BoxGeometry(0.0006, 0.024, 0.0012).rotateX(i % 2 ? 0.7 : -0.7).translate(x, 0.012, -(0.24 + i * 0.012)));
  k.tube('blued', 0.0165, 0.0165, 0.06, -0.17, 0.045).tube('blued', 0.0125, 0.0088, -0.17, -0.68, 0.045).tube('blued', 0.0105, 0.0105, -0.68, -0.72, 0.045).tube('black', 0.005, 0.005, -0.719, -0.7206, 0.045);
  k.side('blued', [[0.66, 0.053], [0.688, 0.075], [0.7, 0.075], [0.702, 0.053]], 0.006, 0, 0.001).add('blued', new THREE.TorusGeometry(0.009, 0.0015, 6, 16).translate(0, 0.075, -0.695)).box('blued', 0.012, 0.008, 0.02, 0, 0.06, -0.3);
  k.box('black', 0.014, 0.013, 0.07, 0.0115, 0.052, -0.07);
  k.tube('blued', 0.012, 0.012, 0.095, 0.05, 0.045);
  k.add('blued', new THREE.CylinderGeometry(0.004, 0.004, 0.056, 10).rotateZ(1.15).translate(0.036, 0.031, 0.03)).add('blued', new THREE.SphereGeometry(0.0098, 14, 10).translate(0.062, 0.02, 0.03));
  scope(k, -0.09, 0.24, 0.098, 0.022);
  guard(k, 'blued', 0.012, 0.08, -0.008, 0.03);
  k.side('gunmetal', [[0.085, -0.006], [0.085, -0.052], [0.16, -0.047], [0.16, -0.006]], 0.024, 0, 0.003).box('blued', 0.026, 0.03, 0.006, 0, -0.03, -0.128);
  return { baked: k.bake(), muzzle: [0.73, 0.045], support: [0.3, -0.008] };
}

function rocketLauncher(): Weapon {
  const k = new Kit();
  const y = 0.08;
  const round = (s: Surface, points: Pair[], x = 0) => {
    for (let i = 1; i < points.length; i++) k.tube(s, points[i - 1][1], points[i][1], -points[i - 1][0], -points[i][0], y, x, 28);
  };
  // Tube, bell and wooden heat guard behind the grips
  round('gunmetal', [[-0.08, 0.029], [0.1, 0.029], [0.11, 0.022], [0.36, 0.022], [0.37, 0.0245], [0.385, 0.0245]]);
  for (const f of [0.16, 0.22, 0.28]) round('blued', [[f, 0.0232], [f + 0.006, 0.0232]]);
  round('walnut', [[-0.33, 0.027], [-0.26, 0.029], [-0.2, 0.0365], [-0.11, 0.0365], [-0.085, 0.031]]);
  for (const f of [-0.32, -0.225, -0.095]) round('blued', [[f, 0.0385], [f + 0.009, 0.0385]]);
  round('gunmetal', [[-0.47, 0.054], [-0.44, 0.045], [-0.345, 0.028], [-0.33, 0.028]]);
  k.tube('gunmetal', 0.054, 0.045, 0.47, 0.44, y, 0, 28, true).add('stainless', new THREE.TorusGeometry(0.054, 0.0028, 8, 30).translate(0, y, 0.47)).tube('black', 0.05, 0.05, 0.4695, 0.4705, y, 0, 28);
  // Olive warhead with fins and a steel fuse
  round('olive', [[0.385, 0.02], [0.41, 0.024], [0.44, 0.031], [0.52, 0.046], [0.56, 0.047]]);
  round('blued', [[0.56, 0.0474], [0.566, 0.0474]]);
  round('olive', [[0.566, 0.047], [0.6, 0.044], [0.73, 0.017]]);
  round('stainless', [[0.73, 0.0135], [0.772, 0.0115]]);
  for (let i = 0; i < 6; i++) k.add('olive', new THREE.BoxGeometry(0.004, 0.017, 0.034).translate(0, 0.028, 0).rotateZ((i / 6) * Math.PI * 2).translate(0, y, -0.402));
  // Trigger unit in front, second grip behind
  k.side('gunmetal', [[-0.03, 0.004], [-0.034, 0.05], [0.05, 0.056], [0.05, 0.01], [0.02, 0.0]], 0.024, 0, 0.004);
  k.side('walnut', [[-0.022, 0.004], [-0.034, -0.05], [-0.042, -0.092], [-0.004, -0.096], [0.008, -0.05], [0.014, 0.002]], 0.029, 0, 0.007);
  k.side('walnut', [[-0.15, 0.05], [-0.166, -0.012], [-0.172, -0.05], [-0.134, -0.054], [-0.124, -0.012], [-0.112, 0.05]], 0.029, 0, 0.007);
  guard(k, 'gunmetal', 0.018, 0.066, 0.01, 0.036);
  // Iron sights and the prism scope on the left
  k.box('blued', 0.012, 0.014, 0.05, 0, y + 0.026, -0.27).strip('blued', [[0.29, y + 0.03], [0.292, y + 0.066]], 0.006, 0.008).add('blued', new THREE.TorusGeometry(0.008, 0.002, 6, 16).translate(0, y + 0.073, -0.292));
  k.box('gunmetal', 0.02, 0.022, 0.09, -0.032, y + 0.012, -0.01).side('gunmetal', [[-0.03, y + 0.02], [-0.016, y + 0.075], [0.022, y + 0.09], [0.04, y + 0.06], [0.02, y + 0.02]], 0.026, -0.046, 0.004);
  k.tube('gunmetal', 0.013, 0.013, 0.005, 0.035, y + 0.05, -0.046).tube('black', 0.014, 0.022, 0.035, 0.07, y + 0.05, -0.046, 18).tube('gunmetal', 0.0165, 0.0165, -0.015, -0.055, y + 0.077, -0.046).tube('lens', 0.0145, 0.0145, -0.0548, -0.0562, y + 0.077, -0.046);
  return { baked: k.bake(), muzzle: [0.79, y], support: [-0.143, 0.0] };
}

/** The two marketplace rifles that are only shown in the showroom so far. */
export type WeaponModelId = OnFootWeaponId | 'carbine223' | 'mini14_wood';
const BUILD: Record<WeaponModelId, () => Weapon> = {
  baretta9: baretta,
  glizzy19: glizzy,
  mozzburg300: shotgun,
  mini14_223: () => mini14(false),
  black_draco_762: draco,
  stampede_3030: leverAction,
  winchesstar300: magnum,
  rpeeg: rocketLauncher,
  carbine223: carbine,
  mini14_wood: () => mini14(true),
};
const built = new Map<WeaponModelId, Weapon>();
const weapon = (id: WeaponModelId): Weapon => {
  let w = built.get(id);
  if (!w) built.set(id, (w = BUILD[id]()));
  return w;
};
export const WEAPON_IDS = Object.keys(BUILD) as WeaponModelId[];

export function createWeapon(id: WeaponModelId): { group: THREE.Group; muzzle: THREE.Object3D; support: Pair } {
  const w = weapon(id);
  const group = meshes(w.baked);
  const muzzle = new THREE.Object3D();
  muzzle.position.set(0, w.muzzle[1], -w.muzzle[0]);
  group.add(muzzle);
  return { group, muzzle, support: w.support };
}

/** A gloved hand wrapped round a grip, with the sleeve running back towards the elbow. */
function arm(k: Kit, at: THREE.Vector3, elbow: THREE.Vector3, under: boolean): void {
  const place = (g: THREE.BufferGeometry, x: number, y: number, z: number) => g.translate(at.x + x, at.y + y, at.z + z);
  const side = under ? -1 : 1;
  k.add('glove', place(new THREE.CapsuleGeometry(0.026, 0.05, 6, 12).scale(0.75, 1, 1.15), side * 0.02, under ? -0.018 : -0.045, 0.012));
  for (let i = 0; i < 4; i++) {
    const g = new THREE.CapsuleGeometry(0.0098, 0.046, 4, 9).rotateZ(Math.PI / 2);
    if (under) k.add('glove', place(g.rotateZ(-0.35), 0.004, -0.012 - Math.abs(i - 1.5) * 0.002, 0.028 - i * 0.021));
    else k.add('glove', place(g, -0.004, -0.024 - i * 0.02, -0.026 + i * 0.006));
  }
  k.add('glove', place(new THREE.CapsuleGeometry(0.011, 0.04, 4, 9).rotateX(1.2), side * -0.018, under ? 0.012 : 0.004, -0.004));
  const start = at.clone().add(new THREE.Vector3(side * 0.024, under ? -0.036 : -0.062, 0.032));
  const dir = elbow.clone().sub(start);
  const turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
  const along = (r0: number, r1: number, a: number, b: number) => {
    const mid = start.clone().addScaledVector(dir, (a + b) / 2);
    return new THREE.CylinderGeometry(r1, r0, dir.length() * (b - a), 16).applyQuaternion(turn).translate(mid.x, mid.y, mid.z);
  };
  k.add('glove', along(0.027, 0.034, -0.08, 0.14)).add('knit', along(0.037, 0.038, 0.12, 0.2)).add('jacket', along(0.043, 0.062, 0.19, 1));
}

const views = new Map<string, Baked>();
const REACH: [THREE.Vector3, THREE.Vector3] = [new THREE.Vector3(0.14, -0.3, 0.42), new THREE.Vector3(-0.26, -0.34, 0.3)];
/** The weapon with both forearms. `elbows` (right, left) are measured from the shooting hand; the default suits first person. */
export function createViewModel(id: WeaponModelId, elbows = REACH): { group: THREE.Group; muzzle: THREE.Object3D } {
  const { group, muzzle, support } = createWeapon(id);
  const key = `${id}${elbows === REACH}`;
  let arms = views.get(key);
  if (!arms) {
    const k = new Kit();
    arm(k, new THREE.Vector3(0, 0, 0), elbows[0], false);
    arm(k, new THREE.Vector3(0, support[1] - 0.012, -support[0]), elbows[1], true);
    views.set(key, (arms = k.bake()));
  }
  group.add(...meshes(arms).children.slice());
  return { group, muzzle };
}
