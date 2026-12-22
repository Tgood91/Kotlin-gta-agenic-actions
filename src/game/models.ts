import * as THREE from 'three';
import { ProceduralTextureSet } from './textures';
import { EnemyKind, enemyBody } from './rigs';

export { createOnFootPlayerRig, createTrafficCarModel, createVehicleRig } from './rigs';
export type { OnFootPlayerRig, TrafficCarRig, VehicleRig } from './rigs';

// =========================================================================
// COZY MOUNTAIN TOWN & CALGARY LANDMARK PROCEDURAL BUILDERS (3-12 PARTS)
// =========================================================================

export function createCozyCabin(
  textures: ProceduralTextureSet,
  roofColorHex = 0x5c3728,
  scale = 1,
): THREE.Group {
  const g = new THREE.Group();

  const stoneMat = new THREE.MeshStandardMaterial({
    map: textures.concreteSidewalk,
    bumpMap: textures.concreteBump,
    bumpScale: 0.09,
    color: 0x9ea5aa,
    roughness: 0.92,
    metalness: 0.04,
  });
  const timberMat = new THREE.MeshStandardMaterial({ map: textures.timberWall, roughness: 0.84, metalness: 0.04 });
  const roofMat = new THREE.MeshStandardMaterial({
    map: textures.slateRoof,
    bumpMap: textures.slateRoofBump,
    bumpScale: 0.14,
    color: roofColorHex,
    roughness: 0.74,
    metalness: 0.08,
  });
  const snowMat = new THREE.MeshStandardMaterial({ color: 0xedf2f6, roughness: 0.88, metalness: 0.02 });
  const windowMat = new THREE.MeshStandardMaterial({
    color: 0xffd584,
    emissive: 0xf09b36,
    emissiveIntensity: 1.15,
    roughness: 0.25,
  });

  // Stone foundation
  const base = new THREE.Mesh(new THREE.BoxGeometry(7.6, 1.1, 6.2), stoneMat);
  base.position.y = 0.55;
  base.castShadow = true;
  base.receiveShadow = true;
  g.add(base);

  // Main timber lodge body
  const walls = new THREE.Mesh(new THREE.BoxGeometry(7.2, 3.4, 5.8), timberMat);
  walls.position.y = 2.75;
  walls.castShadow = true;
  walls.receiveShadow = true;
  g.add(walls);

  // Pitched gable roof (extruded triangle prism)
  const roofShape = new THREE.Shape();
  roofShape.moveTo(-4.4, 0);
  roofShape.lineTo(0, 2.9);
  roofShape.lineTo(4.4, 0);
  roofShape.closePath();
  const roofGeo = new THREE.ExtrudeGeometry(roofShape, {
    depth: 6.8,
    bevelEnabled: true,
    bevelThickness: 0.14,
    bevelSize: 0.14,
    bevelSegments: 2,
  });
  roofGeo.translate(0, 0, -3.4);
  const roof = new THREE.Mesh(roofGeo, roofMat);
  roof.position.y = 4.35;
  roof.castShadow = true;
  roof.receiveShadow = true;
  g.add(roof);

  // Cozy snow blanket atop the roof
  const snowCap = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.26, 6.9), snowMat);
  snowCap.position.set(1.65, 5.98, 0);
  snowCap.rotation.z = -0.58;
  g.add(snowCap);
  const snowCapL = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.26, 6.9), snowMat);
  snowCapL.position.set(-1.65, 5.98, 0);
  snowCapL.rotation.z = 0.58;
  g.add(snowCapL);

  // Stone chimney
  const chimney = new THREE.Mesh(new THREE.BoxGeometry(1.05, 3.2, 1.05), stoneMat);
  chimney.position.set(2.2, 6.1, -1.1);
  chimney.castShadow = true;
  g.add(chimney);

  // Warm glowing cabin windows (front & sides)
  for (const sx of [-1.85, 1.85]) {
    const winF = new THREE.Mesh(new THREE.BoxGeometry(1.35, 1.15, 0.14), windowMat);
    winF.position.set(sx, 2.85, 2.94);
    g.add(winF);
    const winB = new THREE.Mesh(new THREE.BoxGeometry(1.35, 1.15, 0.14), windowMat);
    winB.position.set(sx, 2.85, -2.94);
    g.add(winB);
  }

  // Timber front porch overhang + door
  const door = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.1, 0.18), roofMat);
  door.position.set(0, 2.15, 2.93);
  g.add(door);
  const awning = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.24, 1.3), roofMat);
  awning.position.set(0, 3.45, 3.45);
  awning.rotation.x = 0.18;
  g.add(awning);

  g.scale.setScalar(scale);
  return g;
}

export function createAlpineGarage(textures: ProceduralTextureSet): THREE.Group {
  const g = new THREE.Group();

  const wallMat = new THREE.MeshStandardMaterial({ color: 0x3b444c, roughness: 0.78, metalness: 0.18 });
  const timberMat = new THREE.MeshStandardMaterial({ map: textures.timberWall, roughness: 0.82 });
  const accentMat = new THREE.MeshStandardMaterial({ color: 0xd9872b, roughness: 0.42, metalness: 0.35 });
  const glowMat = new THREE.MeshStandardMaterial({
    color: 0xffd278,
    emissive: 0xe89b3c,
    emissiveIntensity: 1.4,
    roughness: 0.2,
  });

  // Main hangar workshop
  const main = new THREE.Mesh(new THREE.BoxGeometry(14, 5.4, 9.5), wallMat);
  main.position.set(0, 2.7, -3.5);
  main.castShadow = true;
  main.receiveShadow = true;
  g.add(main);

  // Cedar fascia & amber service stripe
  const fascia = new THREE.Mesh(new THREE.BoxGeometry(14.4, 1.2, 9.8), timberMat);
  fascia.position.set(0, 5.6, -3.5);
  fascia.castShadow = true;
  g.add(fascia);

  const stripe = new THREE.Mesh(new THREE.BoxGeometry(14.5, 0.42, 9.9), accentMat);
  stripe.position.set(0, 4.85, -3.5);
  g.add(stripe);

  // Illuminated workshop roller door opening
  const bayDoor = new THREE.Mesh(new THREE.BoxGeometry(6.8, 3.6, 0.3), glowMat);
  bayDoor.position.set(0, 1.9, 1.25);
  g.add(bayDoor);

  // Service canopy posts
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(11.5, 0.38, 6.2), wallMat);
  canopy.position.set(0, 4.5, 4.2);
  canopy.castShadow = true;
  g.add(canopy);
  for (const sx of [-5.2, 5.2]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.45, 4.5, 0.45), accentMat);
    post.position.set(sx, 2.25, 6.8);
    post.castShadow = true;
    g.add(post);
  }

  // Painted Garage Drive-In Apron
  const padMat = new THREE.MeshStandardMaterial({
    map: textures.garageBay,
    roughness: 0.8,
    metalness: 0.08,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  const pad = new THREE.Mesh(new THREE.PlaneGeometry(10.5, 8.2), padMat);
  pad.rotation.x = -Math.PI / 2;
  pad.position.set(0, 0.08, 5.4);
  pad.receiveShadow = true;
  g.add(pad);

  return g;
}

export function createCalgaryTower(): THREE.Group {
  const g = new THREE.Group();

  const concreteMat = new THREE.MeshStandardMaterial({ color: 0xd6d9dc, roughness: 0.65, metalness: 0.08 });
  const redRimMat = new THREE.MeshStandardMaterial({ color: 0xc2352d, roughness: 0.38, metalness: 0.3 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x385870,
    emissive: 0x203b52,
    emissiveIntensity: 0.55,
    roughness: 0.16,
    metalness: 0.85,
  });
  const flameMat = new THREE.MeshStandardMaterial({
    color: 0xffb347,
    emissive: 0xff7b1a,
    emissiveIntensity: 2.0,
    roughness: 0.2,
  });

  // Plaza plinth
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(8.5, 9.6, 2.4, 24), concreteMat);
  plinth.position.y = 1.2;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  g.add(plinth);

  // Tapered concrete shaft using LatheGeometry
  const shaftPoints = [
    new THREE.Vector2(4.6, 2.2),
    new THREE.Vector2(3.6, 8),
    new THREE.Vector2(3.1, 24),
    new THREE.Vector2(3.5, 32),
  ];
  const shaft = new THREE.Mesh(new THREE.LatheGeometry(shaftPoints, 24), concreteMat);
  shaft.castShadow = true;
  g.add(shaft);

  // Observation pod lower flare
  const podBot = new THREE.Mesh(new THREE.CylinderGeometry(7.2, 3.6, 2.6, 24), concreteMat);
  podBot.position.y = 33.2;
  podBot.castShadow = true;
  g.add(podBot);

  // Panoramic glass drum
  const podGlass = new THREE.Mesh(new THREE.CylinderGeometry(7.4, 7.2, 3.2, 24), glassMat);
  podGlass.position.y = 36.1;
  g.add(podGlass);

  // Iconic Calgary red crown ring
  const redRing = new THREE.Mesh(new THREE.CylinderGeometry(7.6, 7.6, 1.45, 24), redRimMat);
  redRing.position.y = 38.4;
  redRing.castShadow = true;
  g.add(redRing);

  // Upper dome & spire
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 7.2, 2.1, 24), concreteMat);
  cap.position.y = 40.1;
  g.add(cap);

  const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.65, 8.5, 12), concreteMat);
  spire.position.y = 45.2;
  g.add(spire);

  // Olympic cauldron flame beacon
  const flame = new THREE.Mesh(new THREE.ConeGeometry(1.15, 2.8, 10), flameMat);
  flame.position.y = 50.2;
  g.add(flame);

  return g;
}

export function createSaddledome(): THREE.Group {
  const g = new THREE.Group();

  const wallMat = new THREE.MeshStandardMaterial({ color: 0xcfd6dc, roughness: 0.72, metalness: 0.1 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0xe6ebef, roughness: 0.45, metalness: 0.16 });
  const accentMat = new THREE.MeshStandardMaterial({ color: 0xb8362e, roughness: 0.4, metalness: 0.25 });

  // Circular arena bowl
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(16, 14.5, 6.2, 28), wallMat);
  bowl.position.y = 3.1;
  bowl.castShadow = true;
  bowl.receiveShadow = true;
  g.add(bowl);

  // Crimson perimeter concourse ring
  const ring = new THREE.Mesh(new THREE.TorusGeometry(16.1, 0.45, 10, 32), accentMat);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 5.6;
  g.add(ring);

  // Signature hyperbolic paraboloid saddle roof (parametric grid)
  const roofGeo = new THREE.PlaneGeometry(34, 34, 24, 24);
  roofGeo.rotateX(-Math.PI / 2);
  const pos = roofGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const r = Math.hypot(x, z);
    if (r > 16.5) {
      const k = 16.5 / r;
      pos.setX(i, x * k);
      pos.setZ(i, z * k);
    }
    const nx = pos.getX(i) / 16.5;
    const nz = pos.getZ(i) / 16.5;
    // Saddle formula z^2 - x^2
    const y = 7.4 + (nx * nx - nz * nz) * 4.2;
    pos.setY(i, y);
  }
  roofGeo.computeVertexNormals();
  const roof = new THREE.Mesh(roofGeo, roofMat);
  roof.castShadow = true;
  roof.receiveShadow = true;
  g.add(roof);

  return g;
}

export function createPeaceBridge(length = 34): THREE.Group {
  const g = new THREE.Group();

  const redMat = new THREE.MeshStandardMaterial({ color: 0xc6322b, roughness: 0.36, metalness: 0.42 });
  const deckMat = new THREE.MeshStandardMaterial({ color: 0x3b434b, roughness: 0.85, metalness: 0.08 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xb7d8eb,
    roughness: 0.15,
    metalness: 0.3,
    transparent: true,
    opacity: 0.55,
  });

  // Road / bridge deck
  const deck = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.7, length), deckMat);
  deck.position.y = 0.25;
  deck.receiveShadow = true;
  deck.castShadow = true;
  g.add(deck);

  // Signature crimson tubular ribs curving over the deck
  const ribCount = 7;
  for (let i = 0; i < ribCount; i++) {
    const z = -length / 2 + 2.5 + (i / (ribCount - 1)) * (length - 5);
    const arch = new THREE.Mesh(new THREE.TorusGeometry(5.5, 0.34, 8, 20, Math.PI), redMat);
    arch.position.set(0, 0.4, z);
    arch.castShadow = true;
    g.add(arch);
  }

  // Longitudinal red chord beams
  for (const sx of [-5.4, 5.4]) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.65, length), redMat);
    beam.position.set(sx, 0.75, 0);
    g.add(beam);
  }
  const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, length - 4, 8), redMat);
  crown.rotation.x = Math.PI / 2;
  crown.position.set(0, 5.9, 0);
  g.add(crown);

  // Glass canopy strip
  const glassArc = new THREE.Mesh(
    new THREE.CylinderGeometry(5.2, 5.2, length - 5, 16, 1, true, -Math.PI * 0.32, Math.PI * 0.64),
    glassMat,
  );
  glassArc.rotation.x = Math.PI / 2;
  glassArc.position.set(0, 0.4, 0);
  g.add(glassArc);

  return g;
}

export function createDowntownTower(w: number, h: number, d: number, tintHex: number): THREE.Group {
  const g = new THREE.Group();
  const glassMat = new THREE.MeshStandardMaterial({
    color: tintHex,
    roughness: 0.24,
    metalness: 0.65,
  });
  const frameMat = new THREE.MeshStandardMaterial({
    color: 0x2c343d,
    roughness: 0.52,
    metalness: 0.45,
  });
  const glowMat = new THREE.MeshStandardMaterial({
    color: 0xffd599,
    emissive: 0xe6a14c,
    emissiveIntensity: 0.75,
    roughness: 0.3,
  });

  // Podium base
  const podium = new THREE.Mesh(new THREE.BoxGeometry(w + 1.4, 3.2, d + 1.4), frameMat);
  podium.position.y = 1.6;
  podium.castShadow = true;
  podium.receiveShadow = true;
  g.add(podium);

  // Main tower shaft
  const shaft = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), glassMat);
  shaft.position.y = 3.2 + h / 2;
  shaft.castShadow = true;
  shaft.receiveShadow = true;
  g.add(shaft);

  // Horizontal warm illuminated floor bands
  const bands = Math.max(2, Math.floor(h / 5));
  for (let i = 0; i < bands; i++) {
    const band = new THREE.Mesh(new THREE.BoxGeometry(w + 0.16, 0.45, d + 0.16), glowMat);
    band.position.y = 5.4 + i * 4.8;
    g.add(band);
  }

  // Stepped architectural crown
  const crown = new THREE.Mesh(new THREE.BoxGeometry(w * 0.72, 1.8, d * 0.72), frameMat);
  crown.position.y = 3.2 + h + 0.9;
  g.add(crown);

  return g;
}

export function createRadarStation(): THREE.Group {
  const g = new THREE.Group();
  const baseMat = new THREE.MeshStandardMaterial({ color: 0x4b555f, roughness: 0.65, metalness: 0.35 });
  const domeMat = new THREE.MeshStandardMaterial({ color: 0xe7ecef, roughness: 0.42, metalness: 0.15 });
  const redMat = new THREE.MeshStandardMaterial({ color: 0xd9483b, roughness: 0.35 });

  const bunker = new THREE.Mesh(new THREE.BoxGeometry(8, 3.8, 7), baseMat);
  bunker.position.y = 1.9;
  bunker.castShadow = true;
  bunker.receiveShadow = true;
  g.add(bunker);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.8, 3.4, 12), baseMat);
  neck.position.y = 5.2;
  g.add(neck);

  const dome = new THREE.Mesh(new THREE.IcosahedronGeometry(3.2, 1), domeMat);
  dome.position.y = 8.4;
  dome.castShadow = true;
  g.add(dome);

  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 5.2, 8), redMat);
  mast.position.set(2.8, 6.2, -1.8);
  g.add(mast);

  return g;
}

// =========================================================================
// CHICAGO 312, ATLANTA 1017 & ISLAND CORRIDOR COMPOSITE LANDMARKS
// =========================================================================

export function createWillisTower(): THREE.Group {
  const g = new THREE.Group();
  const obsidianMat = new THREE.MeshStandardMaterial({
    color: 0x1b2026,
    roughness: 0.25,
    metalness: 0.72,
  });
  const bandMat = new THREE.MeshStandardMaterial({
    color: 0xffd58a,
    emissive: 0xe8a245,
    emissiveIntensity: 0.6,
    roughness: 0.3,
  });
  const antennaMat = new THREE.MeshStandardMaterial({
    color: 0xe6edf2,
    roughness: 0.35,
    metalness: 0.65,
  });

  // Iconic bundled-tube 3x3 stepped skyscraper silhouette
  const tubes: Array<[number, number, number]> = [
    [-4.2, -4.2, 26],
    [0, -4.2, 36],
    [4.2, -4.2, 26],
    [-4.2, 0, 36],
    [0, 0, 52],
    [4.2, 0, 44],
    [-4.2, 4.2, 26],
    [0, 4.2, 44],
    [4.2, 4.2, 52],
  ];
  for (const [tx, tz, h] of tubes) {
    const col = new THREE.Mesh(new THREE.BoxGeometry(4.0, h, 4.0), obsidianMat);
    col.position.set(tx, h / 2, tz);
    col.castShadow = true;
    col.receiveShadow = true;
    g.add(col);
  }

  // Skydeck illuminated bands
  const skydeck = new THREE.Mesh(new THREE.BoxGeometry(12.8, 0.9, 12.8), bandMat);
  skydeck.position.y = 24;
  g.add(skydeck);

  // Twin white broadcast spires
  for (const sx of [-1.4, 2.8]) {
    const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.55, 16, 8), antennaMat);
    spire.position.set(sx, 59, sx > 0 ? 2.4 : 0);
    g.add(spire);
  }

  return g;
}

export function createCloudGateBean(): THREE.Group {
  const g = new THREE.Group();
  const plazaMat = new THREE.MeshStandardMaterial({ color: 0xced5db, roughness: 0.72 });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xe8f0f6,
    roughness: 0.06,
    metalness: 0.98,
  });

  const plaza = new THREE.Mesh(new THREE.CylinderGeometry(11, 11.5, 0.4, 28), plazaMat);
  plaza.position.y = 0.2;
  plaza.receiveShadow = true;
  g.add(plaza);

  // Sculpted mirror-polished kidney bean arch (3 overlapping curved chrome lobes)
  const lobeL = new THREE.Mesh(new THREE.SphereGeometry(4.2, 20, 16), chromeMat);
  lobeL.scale.set(1.15, 0.92, 0.78);
  lobeL.position.set(-3.2, 3.6, 0);
  lobeL.castShadow = true;
  g.add(lobeL);

  const lobeR = new THREE.Mesh(new THREE.SphereGeometry(4.2, 20, 16), chromeMat);
  lobeR.scale.set(1.15, 0.92, 0.78);
  lobeR.position.set(3.2, 3.6, 0);
  lobeR.castShadow = true;
  g.add(lobeR);

  const archTop = new THREE.Mesh(new THREE.SphereGeometry(4.5, 20, 16), chromeMat);
  archTop.scale.set(1.45, 0.72, 0.75);
  archTop.position.set(0, 5.2, 0);
  archTop.castShadow = true;
  g.add(archTop);

  return g;
}

export function createNavyPierFerrisWheel(): THREE.Group {
  const g = new THREE.Group();
  const deckMat = new THREE.MeshStandardMaterial({ color: 0x9aa4ac, roughness: 0.8 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0xe5ecf2, roughness: 0.3, metalness: 0.75 });
  const rimGlow = new THREE.MeshStandardMaterial({
    color: 0xffd17a,
    emissive: 0xe89b3c,
    emissiveIntensity: 1.1,
    roughness: 0.25,
  });
  const cabinMat = new THREE.MeshStandardMaterial({ color: 0xc93b32, roughness: 0.4, metalness: 0.35 });

  // Pier boardwalk deck extending over Lake Michigan
  const pier = new THREE.Mesh(new THREE.BoxGeometry(44, 1.4, 16), deckMat);
  pier.position.set(0, 0.7, 0);
  pier.receiveShadow = true;
  pier.castShadow = true;
  g.add(pier);

  // Support A-frame legs
  for (const sz of [-2.2, 2.2]) {
    const legL = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.45, 13, 8), steelMat);
    legL.position.set(6, 7, sz);
    legL.rotation.z = 0.22;
    g.add(legL);
    const legR = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.45, 13, 8), steelMat);
    legR.position.set(10, 7, sz);
    legR.rotation.z = -0.22;
    g.add(legR);
  }

  // Centennial Ferris Wheel
  const wheel = new THREE.Group();
  wheel.position.set(8, 12.8, 0);
  wheel.name = 'ferrisWheelSpinner';

  const outerRim = new THREE.Mesh(new THREE.TorusGeometry(9.2, 0.32, 10, 28), rimGlow);
  wheel.add(outerRim);
  const innerRim = new THREE.Mesh(new THREE.TorusGeometry(5.2, 0.2, 8, 24), steelMat);
  wheel.add(innerRim);

  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 18.2, 6), steelMat);
    spoke.rotation.z = a;
    wheel.add(spoke);

    const gondola = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.3, 1.6), cabinMat);
    gondola.position.set(Math.cos(a) * 9.2, Math.sin(a) * 9.2, 0);
    wheel.add(gondola);
  }
  g.add(wheel);

  return g;
}

export function createStateCapitol(): THREE.Group {
  const g = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0xe3dfd5, roughness: 0.72 });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xe8b948,
    roughness: 0.22,
    metalness: 0.88,
  });

  const base = new THREE.Mesh(new THREE.BoxGeometry(20, 6.2, 15), stoneMat);
  base.position.y = 3.1;
  base.castShadow = true;
  base.receiveShadow = true;
  g.add(base);

  const drum = new THREE.Mesh(new THREE.CylinderGeometry(5.2, 5.6, 4.8, 18), stoneMat);
  drum.position.y = 8.4;
  drum.castShadow = true;
  g.add(drum);

  const dome = new THREE.Mesh(new THREE.SphereGeometry(5.1, 20, 14, 0, Math.PI * 2, 0, Math.PI / 2), goldMat);
  dome.position.y = 10.6;
  dome.castShadow = true;
  g.add(dome);

  const cupola = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 1.2, 3.6, 10), goldMat);
  cupola.position.y = 16.5;
  g.add(cupola);

  return g;
}

export function createGeorgiaAquarium(): THREE.Group {
  const g = new THREE.Group();
  const hullMat = new THREE.MeshStandardMaterial({ color: 0xdce5ec, roughness: 0.42, metalness: 0.28 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x2e82a8,
    emissive: 0x1a5b7a,
    emissiveIntensity: 0.65,
    roughness: 0.14,
    metalness: 0.75,
  });

  const main = new THREE.Mesh(new THREE.BoxGeometry(20, 6.4, 13), hullMat);
  main.position.y = 3.2;
  main.castShadow = true;
  main.receiveShadow = true;
  g.add(main);

  const prow = new THREE.Mesh(new THREE.CylinderGeometry(6.5, 6.5, 6.6, 16, 1, false, 0, Math.PI), glassMat);
  prow.position.set(10, 3.3, 0);
  g.add(prow);

  const waveRoof = new THREE.Mesh(new THREE.BoxGeometry(22, 1.2, 14), glassMat);
  waveRoof.position.y = 6.9;
  waveRoof.rotation.z = 0.06;
  g.add(waveRoof);

  return g;
}

export function createAirportJet(): THREE.Group {
  const g = new THREE.Group();
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xeef2f5, roughness: 0.34, metalness: 0.35 });
  const accentMat = new THREE.MeshStandardMaterial({ color: 0xd9592b, roughness: 0.38, metalness: 0.3 });
  const engineMat = new THREE.MeshStandardMaterial({ color: 0x3b444d, roughness: 0.45, metalness: 0.72 });

  const fuselage = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 13.5, 14), whiteMat);
  fuselage.rotation.z = Math.PI / 2;
  fuselage.position.y = 2.0;
  fuselage.castShadow = true;
  g.add(fuselage);

  const nose = new THREE.Mesh(new THREE.SphereGeometry(1.2, 12, 12), whiteMat);
  nose.scale.set(1.6, 1, 1);
  nose.position.set(6.8, 2.0, 0);
  g.add(nose);

  const wings = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.32, 14.2), whiteMat);
  wings.position.set(0.5, 1.75, 0);
  wings.castShadow = true;
  g.add(wings);

  const tailFin = new THREE.Mesh(new THREE.BoxGeometry(2.6, 3.4, 0.35), accentMat);
  tailFin.position.set(-5.8, 3.8, 0);
  tailFin.rotation.z = 0.28;
  g.add(tailFin);

  const tailWing = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.24, 5.2), whiteMat);
  tailWing.position.set(-5.8, 2.2, 0);
  g.add(tailWing);

  for (const sz of [-3.4, 3.4]) {
    const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.52, 2.2, 10), engineMat);
    pod.rotation.z = Math.PI / 2;
    pod.position.set(1.2, 1.25, sz);
    g.add(pod);
  }

  return g;
}

export function createControlTower(): THREE.Group {
  const g = new THREE.Group();
  const concreteMat = new THREE.MeshStandardMaterial({ color: 0xd5dce2, roughness: 0.65 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x386985,
    emissive: 0x24495e,
    emissiveIntensity: 0.7,
    roughness: 0.14,
    metalness: 0.8,
  });

  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 2.4, 15, 12), concreteMat);
  shaft.position.y = 7.5;
  shaft.castShadow = true;
  g.add(shaft);

  const cab = new THREE.Mesh(new THREE.CylinderGeometry(3.8, 2.6, 3.2, 12), glassMat);
  cab.position.y = 16.4;
  g.add(cab);

  const roof = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.0, 0.8, 12), concreteMat);
  roof.position.y = 18.4;
  g.add(roof);

  return g;
}

export function createContainerCrane(): THREE.Group {
  const g = new THREE.Group();
  const craneRed = new THREE.MeshStandardMaterial({ color: 0xc9422e, roughness: 0.42, metalness: 0.45 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x3b444c, roughness: 0.5, metalness: 0.65 });

  // Quad gantry legs
  for (const sx of [-3.4, 3.4]) {
    for (const sz of [-2.4, 2.4]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.65, 13, 0.65), craneRed);
      leg.position.set(sx, 6.5, sz);
      leg.castShadow = true;
      g.add(leg);
    }
  }

  // High horizontal boom overhanging docks
  const boom = new THREE.Mesh(new THREE.BoxGeometry(22, 1.1, 2.4), craneRed);
  boom.position.set(2.5, 13.4, 0);
  boom.castShadow = true;
  g.add(boom);

  const trolley = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.4, 2.8), steelMat);
  trolley.position.set(6, 12.2, 0);
  g.add(trolley);

  // Stacked shipping containers beside crane
  const palette = [0x2f658a, 0xd47b2c, 0x38664b, 0xa8382f];
  for (let i = 0; i < 4; i++) {
    const cMat = new THREE.MeshStandardMaterial({ color: palette[i % palette.length], roughness: 0.68 });
    const box = new THREE.Mesh(new THREE.BoxGeometry(6.2, 2.4, 2.6), cMat);
    box.position.set(-7.5, 1.2 + (i >= 2 ? 2.45 : 0), (i % 2 === 0 ? -1.6 : 1.6));
    box.castShadow = true;
    box.receiveShadow = true;
    g.add(box);
  }

  return g;
}

// =========================================================================
// ENEMY, OPS TARGET & BARRICADE COMPOSITE MODELS
// =========================================================================

export interface EnemyMeshBundle {
  group: THREE.Group;
  bodyMat: THREE.MeshStandardMaterial;
  telegraphRing: THREE.Mesh;
  hpBarFill: THREE.Mesh;
}

function attachEnemyHudAndTelegraph(group: THREE.Group, barY: number, ringRadius: number): {
  telegraphRing: THREE.Mesh;
  hpBarFill: THREE.Mesh;
} {
  // Ground windup telegraph ring
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xff5a36,
    transparent: true,
    opacity: 0.0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const telegraphRing = new THREE.Mesh(new THREE.RingGeometry(ringRadius * 0.72, ringRadius, 24), ringMat);
  telegraphRing.rotation.x = -Math.PI / 2;
  telegraphRing.position.y = 0.18;
  group.add(telegraphRing);

  // Floating minimal health bar
  const bg = new THREE.Mesh(
    new THREE.PlaneGeometry(3.4, 0.38),
    new THREE.MeshBasicMaterial({ color: 0x11171c, side: THREE.DoubleSide }),
  );
  bg.position.y = barY;
  group.add(bg);

  const fillGeo = new THREE.PlaneGeometry(3.2, 0.24);
  fillGeo.translate(1.6, 0, 0); // anchor left
  const hpBarFill = new THREE.Mesh(
    fillGeo,
    new THREE.MeshBasicMaterial({ color: 0xe8483c, side: THREE.DoubleSide }),
  );
  hpBarFill.position.set(-1.6, barY, 0.02);
  group.add(hpBarFill);

  return { telegraphRing, hpBarFill };
}

export function createEnemyModel(kind: EnemyKind, textures: ProceduralTextureSet): EnemyMeshBundle {
  const { group, bodyMat, barY, ringR } = enemyBody(kind, textures);
  const { telegraphRing, hpBarFill } = attachEnemyHudAndTelegraph(group, barY, ringR);
  return { group, bodyMat, telegraphRing, hpBarFill };
}

export function createBarricadeModel(): THREE.Group {
  const g = new THREE.Group();
  const iceMat = new THREE.MeshStandardMaterial({ color: 0xaad4e6, roughness: 0.35, metalness: 0.15 });
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x626b73, roughness: 0.9 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0xe88b2c, roughness: 0.45 });

  const b1 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.45, 0), iceMat);
  b1.position.set(-1.1, 1.1, 0);
  b1.castShadow = true;
  g.add(b1);

  const b2 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.7, 0), rockMat);
  b2.position.set(0.85, 1.25, 0.2);
  b2.castShadow = true;
  g.add(b2);

  const plank = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.42, 0.32), stripeMat);
  plank.position.set(0, 1.65, -0.95);
  plank.rotation.z = 0.08;
  g.add(plank);

  return g;
}

// =========================================================================
// INSTANCED SPRUCE FOREST & ROCKY MOUNTAIN PERIMETER HELPERS
// =========================================================================

export function createInstancedSpruceForest(
  positions: Array<{ x: number; z: number; scale: number }>,
): THREE.Group {
  const group = new THREE.Group();
  const count = positions.length;
  if (count === 0) return group;

  const trunkGeo = new THREE.CylinderGeometry(0.24, 0.38, 2.2, 6);
  trunkGeo.translate(0, 1.1, 0);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c402c, roughness: 0.92 });

  const tier1Geo = new THREE.ConeGeometry(2.1, 4.2, 7);
  tier1Geo.translate(0, 3.6, 0);
  const tier2Geo = new THREE.ConeGeometry(1.55, 3.6, 7);
  tier2Geo.translate(0, 5.7, 0);
  const snowTipGeo = new THREE.ConeGeometry(0.95, 2.1, 7);
  snowTipGeo.translate(0, 7.2, 0);

  const foliageMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, metalness: 0.02 });
  const snowMat = new THREE.MeshStandardMaterial({ color: 0xe6eff5, roughness: 0.88 });

  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, count);
  const tier1 = new THREE.InstancedMesh(tier1Geo, foliageMat, count);
  const tier2 = new THREE.InstancedMesh(tier2Geo, foliageMat, count);
  const snowTips = new THREE.InstancedMesh(snowTipGeo, snowMat, count);

  trunks.castShadow = true;
  tier1.castShadow = true;
  tier2.castShadow = true;
  tier1.receiveShadow = true;

  const dummy = new THREE.Object3D();
  const tint = new THREE.Color();
  const palette = [0x2c4e3d, 0x355b46, 0x244235, 0x3c634d];

  for (let i = 0; i < count; i++) {
    const p = positions[i];
    dummy.position.set(p.x, 0, p.z);
    dummy.rotation.set(0, (i * 1.7) % (Math.PI * 2), 0);
    dummy.scale.setScalar(p.scale);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);
    tier1.setMatrixAt(i, dummy.matrix);
    tier2.setMatrixAt(i, dummy.matrix);
    snowTips.setMatrixAt(i, dummy.matrix);

    tint.setHex(palette[i % palette.length]);
    tier1.setColorAt(i, tint);
    tint.offsetHSL(0, 0, 0.04);
    tier2.setColorAt(i, tint);
  }

  trunks.instanceMatrix.needsUpdate = true;
  tier1.instanceMatrix.needsUpdate = true;
  tier2.instanceMatrix.needsUpdate = true;
  snowTips.instanceMatrix.needsUpdate = true;
  if (tier1.instanceColor) tier1.instanceColor.needsUpdate = true;
  if (tier2.instanceColor) tier2.instanceColor.needsUpdate = true;

  trunks.computeBoundingSphere();
  tier1.computeBoundingSphere();
  tier2.computeBoundingSphere();
  snowTips.computeBoundingSphere();

  group.add(trunks, tier1, tier2, snowTips);
  return group;
}

// =========================================================================
// HOUSES, TOWNHOUSES, CITY CORNER BLOCKS & GLIZZYS DEPOT BUILDINGS
// =========================================================================

export function createSuburbanHouse(
  textures: ProceduralTextureSet,
  wallHex = 0xd8cfc2,
  roofHex = 0x3b4854,
  scale = 1,
): THREE.Group {
  const g = new THREE.Group();
  const foundationMat = new THREE.MeshStandardMaterial({
    map: textures.concreteSidewalk,
    bumpMap: textures.concreteBump,
    bumpScale: 0.08,
    color: 0x9aa0a4,
    roughness: 0.9,
    metalness: 0.04,
  });
  const wallMat = new THREE.MeshStandardMaterial({ color: wallHex, roughness: 0.78, metalness: 0.04 });
  const roofMat = new THREE.MeshStandardMaterial({
    map: textures.slateRoof,
    bumpMap: textures.slateRoofBump,
    bumpScale: 0.14,
    color: roofHex === 0x3b4854 ? 0xb4bec7 : roofHex,
    roughness: 0.74,
    metalness: 0.08,
  });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0xf0ede6, roughness: 0.65, metalness: 0.05 });
  const garageDoorMat = new THREE.MeshStandardMaterial({ map: textures.timberWall, color: 0xc2b8a8, roughness: 0.75 });
  const windowMat = new THREE.MeshStandardMaterial({
    color: 0xffd78c,
    emissive: 0xf2a33a,
    emissiveIntensity: 1.05,
    roughness: 0.22,
  });

  // Concrete foundation
  const base = new THREE.Mesh(new THREE.BoxGeometry(11.6, 0.9, 8.2), foundationMat);
  base.position.y = 0.45;
  base.receiveShadow = true;
  g.add(base);

  // Two-story main residential volume
  const mainBody = new THREE.Mesh(new THREE.BoxGeometry(7.4, 5.4, 7.6), wallMat);
  mainBody.position.set(-1.8, 3.6, 0);
  mainBody.castShadow = true;
  mainBody.receiveShadow = true;
  g.add(mainBody);

  // Pitched gable roof
  const roofShape = new THREE.Shape();
  roofShape.moveTo(-4.3, 0);
  roofShape.lineTo(0, 2.7);
  roofShape.lineTo(4.3, 0);
  roofShape.closePath();
  const roofGeo = new THREE.ExtrudeGeometry(roofShape, {
    depth: 8.4,
    bevelEnabled: false,
  });
  roofGeo.translate(0, 0, -4.2);
  const roof = new THREE.Mesh(roofGeo, roofMat);
  roof.position.set(-1.8, 6.25, 0);
  roof.castShadow = true;
  g.add(roof);

  // Attached side garage wing
  const garageWing = new THREE.Mesh(new THREE.BoxGeometry(4.2, 3.4, 6.6), wallMat);
  garageWing.position.set(3.6, 2.6, 0.3);
  garageWing.castShadow = true;
  garageWing.receiveShadow = true;
  g.add(garageWing);

  const garageRoof = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.55, 7.2), roofMat);
  garageRoof.position.set(3.6, 4.45, 0.3);
  garageRoof.rotation.z = -0.1;
  g.add(garageRoof);

  const garageDoor = new THREE.Mesh(new THREE.BoxGeometry(3.0, 2.4, 0.18), garageDoorMat);
  garageDoor.position.set(3.6, 2.05, 3.64);
  g.add(garageDoor);

  // Warm illuminated windows (front & back, 2 floors)
  for (const wy of [2.5, 4.85]) {
    for (const wx of [-3.6, -0.2]) {
      const wf = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.15, 0.14), windowMat);
      wf.position.set(wx, wy, 3.84);
      g.add(wf);
      const wb = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.15, 0.14), windowMat);
      wb.position.set(wx, wy, -3.84);
      g.add(wb);
    }
  }

  // Front entry porch + door
  const porchAwning = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.25, 1.5), trimMat);
  porchAwning.position.set(-1.9, 3.45, 4.45);
  g.add(porchAwning);
  const frontDoor = new THREE.Mesh(new THREE.BoxGeometry(1.05, 2.15, 0.16), roofMat);
  frontDoor.position.set(-1.9, 1.98, 3.84);
  g.add(frontDoor);

  // Brick chimney
  const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.95, 2.8, 0.95), foundationMat);
  chimney.position.set(-4.1, 7.6, -1.6);
  chimney.castShadow = true;
  g.add(chimney);

  g.scale.setScalar(scale);
  return g;
}

export function createTownhouseRow(
  textures: ProceduralTextureSet,
  paletteHexes: [number, number, number] = [0xa85542, 0x5c7285, 0xc7a77b],
): THREE.Group {
  const g = new THREE.Group();
  const trimMat = new THREE.MeshStandardMaterial({
    map: textures.brushedSteel,
    bumpMap: textures.brushedSteelBump,
    bumpScale: 0.08,
    color: 0x5c6670,
    roughness: 0.52,
    metalness: 0.52,
  });
  const stoopMat = new THREE.MeshStandardMaterial({
    map: textures.concreteSidewalk,
    bumpMap: textures.concreteBump,
    bumpScale: 0.09,
    color: 0xb2b8bd,
    roughness: 0.88,
  });
  const doorMat = new THREE.MeshStandardMaterial({ map: textures.timberWall, roughness: 0.8 });
  const windowMat = new THREE.MeshStandardMaterial({
    color: 0xffd584,
    emissive: 0xeb9c38,
    emissiveIntensity: 0.95,
    roughness: 0.22,
  });

  const heights = [7.6, 8.4, 7.2];
  for (let i = 0; i < 3; i++) {
    const ox = (i - 1) * 5.2;
    const h = heights[i];
    const facadeMat = new THREE.MeshStandardMaterial({
      map: textures.brickFacade,
      bumpMap: textures.brickBump,
      bumpScale: 0.14,
      color: paletteHexes[i],
      roughness: 0.82,
      metalness: 0.05,
    });

    const unit = new THREE.Mesh(new THREE.BoxGeometry(5.05, h, 7.6), facadeMat);
    unit.position.set(ox, h / 2, 0);
    unit.castShadow = true;
    unit.receiveShadow = true;
    g.add(unit);

    // Rooftop parapet cap
    const cap = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.45, 7.9), trimMat);
    cap.position.set(ox, h + 0.22, 0);
    g.add(cap);

    // Front entry stoop & door
    const stoop = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.7, 1.3), stoopMat);
    stoop.position.set(ox - 1.1, 0.35, 4.35);
    g.add(stoop);

    const door = new THREE.Mesh(new THREE.BoxGeometry(1.0, 2.1, 0.16), doorMat);
    door.position.set(ox - 1.1, 1.75, 3.84);
    g.add(door);

    // Glowing residential windows across 2 upper levels
    for (const wy of [2.5, 5.1]) {
      const winR = new THREE.Mesh(new THREE.BoxGeometry(1.35, 1.25, 0.14), windowMat);
      winR.position.set(ox + 1.15, wy, 3.84);
      g.add(winR);
      if (wy > 4) {
        const winL = new THREE.Mesh(new THREE.BoxGeometry(1.35, 1.25, 0.14), windowMat);
        winL.position.set(ox - 1.1, wy, 3.84);
        g.add(winL);
      }
    }
  }

  return g;
}

export function createCityCornerBlock(
  w = 13,
  h = 12,
  d = 11,
  brickHex = 0xc8a496,
  awningHex = 0x2f6b55,
  textures?: ProceduralTextureSet,
): THREE.Group {
  const g = new THREE.Group();
  const baseMat = new THREE.MeshStandardMaterial({
    map: textures?.brushedSteel,
    bumpMap: textures?.brushedSteelBump,
    bumpScale: 0.07,
    color: textures ? 0x626c75 : 0x333c45,
    roughness: 0.48,
    metalness: 0.56,
  });
  const brickMat = new THREE.MeshStandardMaterial({
    map: textures?.brickFacade,
    bumpMap: textures?.brickBump,
    bumpScale: 0.14,
    color: textures ? 0xd9c7be : brickHex,
    roughness: 0.84,
    metalness: 0.05,
  });
  const awningMat = new THREE.MeshStandardMaterial({
    map: textures?.tacticalTextile,
    color: awningHex,
    roughness: 0.68,
    metalness: 0.06,
  });
  const shopGlow = new THREE.MeshStandardMaterial({
    color: 0xffe2a8,
    emissive: 0xf0aa42,
    emissiveIntensity: 1.15,
    roughness: 0.2,
  });
  const aptGlow = new THREE.MeshStandardMaterial({
    color: 0xffd58f,
    emissive: 0xd98f36,
    emissiveIntensity: 0.72,
    roughness: 0.25,
  });

  // Ground-floor retail podium
  const groundFloor = new THREE.Mesh(new THREE.BoxGeometry(w + 0.4, 3.4, d + 0.4), baseMat);
  groundFloor.position.y = 1.7;
  groundFloor.castShadow = true;
  groundFloor.receiveShadow = true;
  g.add(groundFloor);

  // Illuminated retail storefront glass + angled canopy awning
  const storeWin = new THREE.Mesh(new THREE.BoxGeometry(w * 0.78, 2.1, 0.18), shopGlow);
  storeWin.position.set(0, 1.55, d / 2 + 0.22);
  g.add(storeWin);

  const awning = new THREE.Mesh(new THREE.BoxGeometry(w * 0.88, 0.28, 1.65), awningMat);
  awning.position.set(0, 3.1, d / 2 + 0.9);
  awning.rotation.x = 0.22;
  awning.castShadow = true;
  g.add(awning);

  // Upper brick apartments/offices
  const upperH = Math.max(5, h - 3.4);
  const upper = new THREE.Mesh(new THREE.BoxGeometry(w, upperH, d), brickMat);
  upper.position.y = 3.4 + upperH / 2;
  upper.castShadow = true;
  upper.receiveShadow = true;
  g.add(upper);

  // Upper floor illuminated window strips
  const floors = Math.max(2, Math.floor(upperH / 3.2));
  for (let i = 0; i < floors; i++) {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(w + 0.14, 0.85, d + 0.14), aptGlow);
    strip.position.y = 5.1 + i * 3.1;
    g.add(strip);
  }

  // Stone roof cornice + HVAC rooftop unit
  const cornice = new THREE.Mesh(new THREE.BoxGeometry(w + 0.7, 0.65, d + 0.7), baseMat);
  cornice.position.y = h + 0.3;
  g.add(cornice);

  const hvac = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.4, 2.6), baseMat);
  hvac.position.set(-w * 0.2, h + 1.25, -d * 0.15);
  g.add(hvac);

  return g;
}

export function createGasStationDepot(textures: ProceduralTextureSet): THREE.Group {
  const g = new THREE.Group();
  const storeMat = new THREE.MeshStandardMaterial({
    map: textures.brushedSteel,
    bumpMap: textures.brushedSteelBump,
    bumpScale: 0.08,
    color: 0x6d7782,
    roughness: 0.5,
    metalness: 0.52,
  });
  const canopyMat = new THREE.MeshStandardMaterial({
    map: textures.brushedSteel,
    color: 0xe6ebef,
    roughness: 0.42,
    metalness: 0.35,
  });
  const amberMat = new THREE.MeshStandardMaterial({
    color: 0xe89b3c,
    emissive: 0xc97316,
    emissiveIntensity: 0.65,
    roughness: 0.35,
  });
  const pumpMat = new THREE.MeshStandardMaterial({ color: 0xc93b32, roughness: 0.4, metalness: 0.35 });
  const glassGlow = new THREE.MeshStandardMaterial({
    color: 0xffdf99,
    emissive: 0xf0a63a,
    emissiveIntensity: 1.2,
    roughness: 0.2,
  });

  // Convenience store building ("Glizzys Depot")
  const store = new THREE.Mesh(new THREE.BoxGeometry(11.2, 4.2, 5.6), storeMat);
  store.position.set(0, 2.1, -4.6);
  store.castShadow = true;
  store.receiveShadow = true;
  g.add(store);

  const storeTrim = new THREE.Mesh(new THREE.BoxGeometry(11.5, 0.55, 5.9), amberMat);
  storeTrim.position.set(0, 4.25, -4.6);
  g.add(storeTrim);

  const storefront = new THREE.Mesh(new THREE.BoxGeometry(7.2, 2.4, 0.18), glassGlow);
  storefront.position.set(0, 1.5, -1.78);
  g.add(storefront);

  // Forecourt apron
  const apronMat = new THREE.MeshStandardMaterial({
    map: textures.asphaltRoad,
    color: 0x5c646c,
    roughness: 0.85,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  const apron = new THREE.Mesh(new THREE.PlaneGeometry(15, 9.5), apronMat);
  apron.rotation.x = -Math.PI / 2;
  apron.position.set(0, 0.06, 2.5);
  apron.receiveShadow = true;
  g.add(apron);

  // Illuminated fuel canopy + 4 support pillars + 2 fuel pump islands
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(13.2, 0.72, 6.2), canopyMat);
  canopy.position.set(0, 4.85, 3.2);
  canopy.castShadow = true;
  g.add(canopy);

  const fascia = new THREE.Mesh(new THREE.BoxGeometry(13.4, 0.36, 6.4), amberMat);
  fascia.position.set(0, 5.15, 3.2);
  g.add(fascia);

  for (const sx of [-4.2, 4.2]) {
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.45, 4.7, 0.45), canopyMat);
    col.position.set(sx, 2.35, 3.2);
    col.castShadow = true;
    g.add(col);

    const pump = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.75, 0.8), pumpMat);
    pump.position.set(sx * 0.55, 0.9, 3.2);
    pump.castShadow = true;
    g.add(pump);
  }

  return g;
}

