import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rockiesAt } from './rockies';
import { pbr, texture } from './downtownWorld';

/**
 * Open country west of downtown Calgary: Bow Trail leaves through a gap in the west wall and climbs a valley into the Rockies.
 * The mountains are the same height map and textures as the backdrop range, so the peaks you drive into are the ones you saw from town.
 * Only the player goes out here; traffic and police stay in the city.
 */
const DEPTH = 3000; // metres west of the wall
const HALF = 1400; // metres either side of the gap
const TILE = 760; // one mountain from the height map
const CELL = 12;
const ROAD = 7; // half the road's width
const ROAD_END = 2380; // where the road stops, in the high valley
export const PASS_GAP = 13; // half the opening in the wall

const clamp01 = (t: number) => Math.max(0, Math.min(1, t));
const smooth = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

export interface MountainPass {
  group: THREE.Group;
  /** Height of the ground; 0 anywhere that isn't the valley. */
  groundAt(x: number, z: number): number;
  /** Whether a backdrop mountain at (x, z) with radius r would stand in the valley. */
  overlaps(x: number, z: number, r: number): boolean;
  depth: number;
  half: number;
}

/** Close-up ground layers, tiled every few metres, laid over the mountain-scale textures so the ground isn't smeared near the player. */
export interface GroundLayers {
  /** Flat ground: meadow. */
  grass: THREE.Texture;
  /** Steep or high ground: stony scree. */
  scree: THREE.Texture;
  /** Fine bumps, as a tangent-space normal map. */
  bumps?: THREE.Texture;
}

const repeat = (t: THREE.Texture) => {
  const c = t.clone();
  c.wrapS = c.wrapT = THREE.RepeatWrapping;
  c.needsUpdate = true;
  return c;
};

export function createMountainPass(edgeX: number, gapZ: number, layers: GroundLayers): MountainPass {
  /** The road winds gently and climbs about 120 m, never steeper than 1 in 13. */
  const roadZ = (d: number) => gapZ + 170 * Math.sin(Math.min(d, ROAD_END) / 430) * smooth(0, 350, d);
  const roadY = (d: number) => 120 * smooth(60, 2500, Math.min(d, ROAD_END));

  const groundAt = (x: number, z: number): number => {
    const d = edgeX - x;
    if (d <= 0 || d >= DEPTH || Math.abs(z - gapZ) >= HALF) return 0;
    // Distance from the road, rounding off past its end so the valley closes in a bowl
    const side = d <= ROAD_END ? Math.abs(z - roadZ(d)) : Math.hypot(d - ROAD_END, z - roadZ(ROAD_END));
    const off = smooth(ROAD + 14, 260, side); // 0 on and beside the road, 1 well away from it
    const sideAbs = Math.abs(z - gapZ);
    const fade = (1 - smooth(HALF - 180, HALF, sideAbs)) * (1 - smooth(DEPTH - 180, DEPTH, d)); // down to the prairie at the very edge
    const start = smooth(0, 260, d); // flat where it meets the city
    const peaks = rockiesAt((x - edgeX) / TILE, (z - gapZ) / TILE) * (40 + 330 * smooth(120, 1300, d));
    const rolls = 18 * (0.5 + 0.5 * Math.sin(x / 97) * Math.sin(z / 131));
    // A ridge all round the edge, so the valley is closed in by mountains
    const ridge = 260 * Math.max(smooth(HALF - 700, HALF - 260, sideAbs), smooth(DEPTH - 760, DEPTH - 300, d));
    return roadY(d) * fade + off * start * fade * (rolls + peaks + ridge);
  };

  const group = new THREE.Group();
  group.name = 'mountain-pass';

  // ---- Ground: one grid, green in the valleys and snowy rock up high ----
  const [nx, nz] = [Math.round(DEPTH / CELL), Math.round((HALF * 2) / CELL)];
  const ground = new THREE.PlaneGeometry(DEPTH, HALF * 2, nx, nz).rotateX(-Math.PI / 2).translate(edgeX - DEPTH / 2, 0, gapZ);
  const { position: p, uv } = ground.attributes;
  const snow = new Float32Array(p.count);
  for (let i = 0; i < p.count; i++) {
    const [x, z] = [p.getX(i), p.getZ(i)];
    const y = groundAt(x, z);
    p.setY(i, y + 0.03);
    // The same u and v the height map was read with, so the painted gullies sit on the real ones
    uv.setXY(i, (x - edgeX) / TILE, -(z - gapZ) / TILE);
    snow[i] = smooth(190, 340, y);
  }
  ground.setAttribute('snow', new THREE.BufferAttribute(snow, 1));
  ground.computeVertexNormals();
  // Steep ground is bare rock and scree, whatever its height
  const n = ground.attributes.normal;
  const rocky = new Float32Array(p.count);
  for (let i = 0; i < p.count; i++) rocky[i] = smooth(0.14, 0.42, 1 - n.getY(i));
  ground.setAttribute('rocky', new THREE.BufferAttribute(rocky, 1));
  const look = pbr('rockies', 1, { vertexColors: false, normalScale: new THREE.Vector2(0.75, 0.75), metalness: 0 });
  const rock = look.map!;
  look.map = texture('foothills', 'color', 1);
  // Three layers: the mountain-scale paint, then close-up meadow or scree in its colours, then fine bumps on its normals
  const [grass, scree] = [repeat(layers.grass), repeat(layers.scree)];
  const bumps = layers.bumps ? repeat(layers.bumps) : null;
  look.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { snowMap: { value: rock }, grassMap: { value: grass }, screeMap: { value: scree }, bumpDetail: { value: bumps } });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float snow;\nattribute float rocky;\nvarying float vSnow;\nvarying float vRocky;\nvarying vec3 vGround;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSnow = snow;\nvRocky = rocky;\nvGround = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
uniform sampler2D snowMap;
uniform sampler2D grassMap;
uniform sampler2D screeMap;
${bumps ? 'uniform sampler2D bumpDetail;' : ''}
varying float vSnow;
varying float vRocky;
varying vec3 vGround;`,
      )
      .replace(
        '#include <map_fragment>',
        `// 1. Mountain scale: green foothills, giving way to snowy rock up high and on steep faces
vec4 macro = mix(texture2D(map, vMapUv), texture2D(snowMap, vMapUv), max(vSnow, vRocky * 0.85));
// 2. Close up: meadow on the flat, scree on the steep, every 9 m
vec2 fineUv = vec2(vGround.x, -vGround.z) / 9.0;
float stony = max(vRocky, vSnow);
vec3 fine = mix(texture2D(grassMap, fineUv).rgb, texture2D(screeMap, fineUv * 0.7 + 0.37).rgb, stony);
vec3 fineAverage = mix(texture2D(grassMap, fineUv, 9.0).rgb, texture2D(screeMap, fineUv * 0.7 + 0.37, 9.0).rgb, stony);
const vec3 LUMA = vec3(0.299, 0.587, 0.114);
float nearby = 1.0 - smoothstep(25.0, 240.0, length(vViewPosition));
// Its grain in the mountain's colours, and near the player some of its own colour too
vec3 grain = macro.rgb * clamp(dot(fine, LUMA) / max(dot(fineAverage, LUMA), 0.02), 0.55, 1.6);
diffuseColor.rgb *= mix(macro.rgb, mix(grain, fine * dot(macro.rgb, LUMA) / max(dot(fineAverage, LUMA), 0.02), 0.35), nearby);
diffuseColor.a *= macro.a;`,
      );
    // 3. Fine bumps, blended with the mountain's own normals
    if (bumps) {
      // The chunk is filled in after this hook, so put in our own copy of it, changed
      const LINE = 'vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;';
      if (!THREE.ShaderChunk.normal_fragment_maps.includes(LINE)) return;
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <normal_fragment_maps>',
        THREE.ShaderChunk.normal_fragment_maps.replace(
        LINE,
        `vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;
vec3 fineN = texture2D( bumpDetail, vec2(vGround.x, -vGround.z) / 6.0 ).xyz * 2.0 - 1.0;
mapN = normalize( vec3( mapN.xy + fineN.xy * ( 0.3 + 0.7 * nearby ), mapN.z * fineN.z ) );`,
        ),
      );
    }
  };
  look.customProgramCacheKey = () => 'mountain-pass';
  const land = new THREE.Mesh(ground, look);
  land.receiveShadow = true;
  group.add(land);

  // ---- The road, with a dashed centre line ----
  const strip: number[] = [];
  const dashes: THREE.BufferGeometry[] = [];
  const at = (d: number) => new THREE.Vector3(edgeX - d, roadY(d), roadZ(d));
  const index: number[] = [];
  const uvs: number[] = [];
  for (let d = -2, k = 0; d <= ROAD_END; d += 6, k++) {
    const [a, b] = [at(d), at(d + 1)];
    const across = new THREE.Vector3(-(b.z - a.z), 0, b.x - a.x).normalize().multiplyScalar(ROAD);
    strip.push(a.x + across.x, a.y + 0.25, a.z + across.z, a.x - across.x, a.y + 0.25, a.z - across.z);
    uvs.push(0, d / 14, 1, d / 14);
    if (k) index.push(2 * k - 2, 2 * k, 2 * k - 1, 2 * k - 1, 2 * k, 2 * k + 1); // wound to face up
    if (k % 2 === 0 && d > 4) {
      const c = at(d + 3);
      dashes.push(new THREE.BoxGeometry(0.22, 0.02, 6).rotateY(Math.atan2(b.x - a.x, b.z - a.z)).translate(c.x, c.y + 0.27, c.z));
    }
  }
  const road = new THREE.BufferGeometry();
  road.setAttribute('position', new THREE.Float32BufferAttribute(strip, 3));
  road.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  road.setIndex(index);
  road.computeVertexNormals();
  // The texture is drawn near white and tinted; the city tints it with vertex colours, this road with one colour of the same grey
  const asphalt = pbr('asphalt', 1, { vertexColors: false, color: 0x5f6368, polygonOffset: true, polygonOffsetFactor: -2 });
  const roadMesh = new THREE.Mesh(road, asphalt);
  roadMesh.receiveShadow = true;
  group.add(roadMesh, new THREE.Mesh(mergeGeometries(dashes), new THREE.MeshStandardMaterial({ color: 0xe8c547, roughness: 0.7 })));

  return {
    group,
    groundAt,
    overlaps: (x, z, r) => x + r > edgeX - DEPTH && x - r < edgeX && Math.abs(z - gapZ) < HALF + r,
    depth: DEPTH,
    half: HALF,
  };
}
