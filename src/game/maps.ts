import * as THREE from 'three';
import { getMapInfo } from './catalog';
import {
  createAirportJet,
  createAlpineGarage,
  createCalgaryTower,
  createCityCornerBlock,
  createCloudGateBean,
  createContainerCrane,
  createControlTower,
  createCozyCabin,
  createDowntownTower,
  createGasStationDepot,
  createGeorgiaAquarium,
  createInstancedSpruceForest,
  createNavyPierFerrisWheel,
  createPeaceBridge,
  createRadarStation,
  createRockyMountainRing,
  createSaddledome,
  createStateCapitol,
  createSuburbanHouse,
  createTownhouseRow,
  createWillisTower,
} from './models';
import { ProceduralTextureSet } from './textures';
import { MapId } from './types';

export interface BoxCollider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface RoadSegment2D {
  x: number;
  z: number;
  w: number;
  l: number;
  rotY: number;
}

export interface MapLandmark {
  x: number;
  z: number;
  label: string;
}

export interface BuiltCalgaryMap {
  id: MapId;
  root: THREE.Group;
  waterMesh: THREE.Mesh | null;
  colliders: BoxCollider[];
  roads2D: RoadSegment2D[];
  riverBands: Array<{ z: number; halfWidth: number; bridgeXs: number[] }>;
  waypoints: Array<[number, number]>;
  patrolLoop: Array<[number, number]>;
  landmarks: MapLandmark[];
  garagePos: [number, number];
  spawnPos: [number, number];
  worldRadius: number;
}

function addRoadStrip(
  root: THREE.Group,
  roads2D: RoadSegment2D[],
  textures: ProceduralTextureSet,
  x: number,
  z: number,
  width: number,
  length: number,
  rotY = 0,
  yOffset = 0.05,
): void {
  const tex = textures.asphaltRoad.clone();
  tex.needsUpdate = true;
  tex.repeat.set(1, Math.max(1, Math.round(length / 16)));
  const mat = new THREE.MeshStandardMaterial({
    map: tex,
    roughness: 0.86,
    metalness: 0.04,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, length), mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.rotation.z = rotY;
  mesh.position.set(x, yOffset, z);
  mesh.receiveShadow = true;
  root.add(mesh);

  roads2D.push({ x, z, w: width, l: length, rotY });
}

function addIntersectionPad(root: THREE.Group, x: number, z: number, size: number): void {
  const mat = new THREE.MeshStandardMaterial({
    color: 0x343c44,
    roughness: 0.88,
    metalness: 0.04,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  const pad = new THREE.Mesh(new THREE.PlaneGeometry(size, size), mat);
  pad.rotation.x = -Math.PI / 2;
  pad.position.set(x, 0.065, z);
  pad.receiveShadow = true;
  root.add(pad);
}

function addBoxCollider(colliders: BoxCollider[], cx: number, cz: number, halfW: number, halfD: number): void {
  colliders.push({
    minX: cx - halfW,
    maxX: cx + halfW,
    minZ: cz - halfD,
    maxZ: cz + halfD,
  });
}

function isNearRoadOrCenter(
  x: number,
  z: number,
  roads: RoadSegment2D[],
  extraClear: Array<{ x: number; z: number; r: number }>,
): boolean {
  for (const c of extraClear) {
    if (Math.hypot(x - c.x, z - c.z) < c.r) return true;
  }
  for (const r of roads) {
    // Transform point into road local frame
    const dx = x - r.x;
    const dz = z - r.z;
    const cos = Math.cos(r.rotY);
    const sin = Math.sin(r.rotY);
    const lx = dx * cos - dz * sin;
    const lz = dx * sin + dz * cos;
    if (Math.abs(lx) < r.w * 0.5 + 7.5 && Math.abs(lz) < r.l * 0.5 + 7.5) {
      return true;
    }
  }
  return false;
}

export function buildCalgaryMap(mapId: MapId, textures: ProceduralTextureSet): BuiltCalgaryMap {
  const info = getMapInfo(mapId);
  const root = new THREE.Group();
  const colliders: BoxCollider[] = [];
  const roads2D: RoadSegment2D[] = [];
  const riverBands: Array<{ z: number; halfWidth: number; bridgeXs: number[] }> = [];
  const landmarks: MapLandmark[] = [];
  let waterMesh: THREE.Mesh | null = null;

  // Extended terrain plane beyond playable boundary layered with albedo + erosion normal + roughness
  const groundTex =
    mapId === 'bow_valley'
      ? textures.groundAlpine
      : mapId === 'downtown_calgary'
        ? textures.groundUrban
        : textures.groundPass;
  const groundMat = new THREE.MeshStandardMaterial({
    map: groundTex,
    normalMap: textures.terrainLayers.groundErosionNormal,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughnessMap: textures.terrainLayers.groundErosionRoughness,
    roughness: 0.94,
    metalness: 0.02,
  });
  const groundSize = Math.max(860, info.worldRadius * 4.2);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(groundSize, groundSize), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  root.add(ground);

  // Layered displaced Rocky Mountain & Foothills perimeter ranges (Snow Peaks + Eroded Green Foothills)
  const mountainBiome =
    mapId === 'kananaskis_pass'
      ? 'snow_peaks'
      : mapId === 'bow_valley'
        ? 'alpine_mix'
        : 'alpine_mix';
  root.add(createRockyMountainRing(info.worldRadius, textures, mountainBiome));

  const clearZones: Array<{ x: number; z: number; r: number }> = [
    { x: info.spawnPos[0], z: info.spawnPos[1], r: 16 },
    { x: info.garagePos[0], z: info.garagePos[1], r: 22 },
  ];

  // Place Alpine Garage Hub
  const garage = createAlpineGarage(textures);
  garage.position.set(info.garagePos[0], 0, info.garagePos[1] - 5);
  root.add(garage);
  addBoxCollider(colliders, info.garagePos[0], info.garagePos[1] - 8.5, 7.2, 5.2);
  landmarks.push({ x: info.garagePos[0], z: info.garagePos[1], label: 'Alpine Garage' });

  let waypoints: Array<[number, number]> = [];
  let patrolLoop: Array<[number, number]> = [];

  if (mapId === 'bow_valley') {
    // =========================================================================
    // MAP 1: BOW VALLEY FOOTHILLS (COZY MOUNTAIN TOWN)
    // =========================================================================
    // Glacial Bow River running East-West at z = -28
    const riverMat = new THREE.MeshStandardMaterial({
      map: textures.waterGlacial,
      roughness: 0.2,
      metalness: 0.35,
    });
    waterMesh = new THREE.Mesh(new THREE.PlaneGeometry(460, 24), riverMat);
    waterMesh.rotation.x = -Math.PI / 2;
    waterMesh.position.set(0, 0.03, -28);
    waterMesh.receiveShadow = true;
    root.add(waterMesh);
    riverBands.push({ z: -28, halfWidth: 12, bridgeXs: [0, 82, -82] });

    // Main perimeter ring & cozy village avenues
    addRoadStrip(root, roads2D, textures, 0, 26, 13, 210, Math.PI / 2); // South Main St
    addRoadStrip(root, roads2D, textures, 0, 96, 12, 180, Math.PI / 2); // Foothills South Blvd
    addRoadStrip(root, roads2D, textures, 0, -78, 12, 180, Math.PI / 2); // North Valley Drive
    addRoadStrip(root, roads2D, textures, 0, 10, 12, 186, 0); // Center Peace Bridge Spine
    addRoadStrip(root, roads2D, textures, -82, 10, 12, 186, 0); // West Sawmill Road
    addRoadStrip(root, roads2D, textures, 82, 10, 12, 186, 0); // East Lodge Trail

    for (const ix of [-82, 0, 82]) {
      for (const iz of [-78, 26, 96]) {
        addIntersectionPad(root, ix, iz, 14);
      }
    }

    // Iconic crimson Peace Bridge across the Bow River at center (x=0, z=-28)
    const peaceBridge = createPeaceBridge(32);
    peaceBridge.position.set(0, 0, -28);
    root.add(peaceBridge);
    landmarks.push({ x: 0, z: -28, label: 'Peace Bridge' });

    // Timber East & West bridges
    const deckMat = new THREE.MeshStandardMaterial({ map: textures.timberWall, roughness: 0.85 });
    for (const bx of [-82, 82]) {
      const deck = new THREE.Mesh(new THREE.BoxGeometry(12.5, 0.6, 30), deckMat);
      deck.position.set(bx, 0.2, -28);
      deck.receiveShadow = true;
      root.add(deck);
    }

    // Cozy mountain cabins clustered in village pockets
    const cabinSpecs: Array<{ x: number; z: number; rot: number; roof: number; scale: number; label?: string }> = [
      { x: -34, z: 54, rot: 0, roof: 0x6b3228, scale: 1.05, label: 'Cedar Lodge' },
      { x: -56, z: 54, rot: 0.15, roof: 0x3b4d3f, scale: 0.95 },
      { x: 34, z: 54, rot: -0.1, roof: 0x7c4529, scale: 1.1, label: 'Chinook Inn' },
      { x: 56, z: 58, rot: 0.12, roof: 0x5c3728, scale: 0.95 },
      { x: -42, z: -56, rot: Math.PI, roof: 0x394b59, scale: 1.05, label: 'Sawmill Outpost' },
      { x: 42, z: -56, rot: Math.PI, roof: 0x6b3228, scale: 1.15, label: 'North Pines Cabin' },
      { x: 24, z: 8, rot: Math.PI, roof: 0x5c3728, scale: 0.95 },
      { x: 52, z: 6, rot: Math.PI * 0.95, roof: 0x3b4d3f, scale: 1.0 },
      { x: -58, z: -4, rot: 0, roof: 0x7c4529, scale: 1.0 },
      { x: -108, z: 42, rot: Math.PI / 2, roof: 0x5c3728, scale: 1.0 },
      { x: 108, z: 46, rot: -Math.PI / 2, roof: 0x6b3228, scale: 1.05 },
      { x: 106, z: -58, rot: -Math.PI / 2, roof: 0x3b4d3f, scale: 1.0 },
      { x: -106, z: -60, rot: Math.PI / 2, roof: 0x7c4529, scale: 1.0 },
    ];

    for (const c of cabinSpecs) {
      const cabin = createCozyCabin(textures, c.roof, c.scale);
      cabin.position.set(c.x, 0, c.z);
      cabin.rotation.y = c.rot;
      root.add(cabin);
      addBoxCollider(colliders, c.x, c.z, 4.1 * c.scale, 3.6 * c.scale);
      clearZones.push({ x: c.x, z: c.z, r: 12 });
      if (c.label) landmarks.push({ x: c.x, z: c.z, label: c.label });
    }

    // Suburban Foothills Houses, Townhouse Row & Glizzys Depot
    const bowHouses: Array<[number, number, number, number, number]> = [
      [-46, 76, 0, 0xd8cfc2, 0x3b4854],
      [-22, 76, 0, 0xc7d2d9, 0x5c3728],
      [26, 76, Math.PI, 0xe0d4be, 0x354d3e],
      [54, 78, Math.PI, 0xd4c7ba, 0x4b3f39],
      [-46, -104, 0, 0xd8cfc2, 0x3b4854],
      [48, -104, 0, 0xc9d3d6, 0x61392d],
    ];
    for (const [hx, hz, rot, wall, roof] of bowHouses) {
      const house = createSuburbanHouse(textures, wall, roof, 0.96);
      house.position.set(hx, 0, hz);
      house.rotation.y = rot;
      root.add(house);
      addBoxCollider(colliders, hx, hz, 5.8, 4.2);
      clearZones.push({ x: hx, z: hz, r: 13 });
    }

    const bowTownhomes = createTownhouseRow(textures, [0xa85542, 0x5c7285, 0xc7a77b]);
    bowTownhomes.position.set(-28, 0, 6);
    bowTownhomes.rotation.y = Math.PI;
    root.add(bowTownhomes);
    addBoxCollider(colliders, -28, 6, 8.0, 4.2);
    clearZones.push({ x: -28, z: 6, r: 14 });
    landmarks.push({ x: -28, z: 6, label: 'Bow River Townhomes' });

    const bowDepot = createGasStationDepot(textures);
    bowDepot.position.set(58, 0, -96);
    root.add(bowDepot);
    addBoxCollider(colliders, 58, -100.6, 5.8, 3.2);
    clearZones.push({ x: 58, z: -96, r: 16 });
    landmarks.push({ x: 58, z: -96, label: 'Glizzys Depot' });

    waypoints = [
      [34, 42],
      [82, -4],
      [42, -78],
      [-42, -78],
      [-82, 4],
      [-34, 72],
      [62, 96],
      [-62, 96],
    ];
    patrolLoop = [
      [-82, 26],
      [82, 26],
      [82, -78],
      [-82, -78],
    ];
  } else if (mapId === 'downtown_calgary') {
    // =========================================================================
    // MAP 2: CALGARY, AB — FULL 4-QUADRANT GRID (NW · NE · SW · SE)
    // Bow River (z=0) divides North/South; Centre St (x=0) divides West/East.
    // =========================================================================
    const riverMat = new THREE.MeshStandardMaterial({
      map: textures.waterGlacial,
      roughness: 0.22,
      metalness: 0.35,
    });
    const bridgeXs = [-255, -150, -70, 0, 96, 185, 255];
    waterMesh = new THREE.Mesh(new THREE.PlaneGeometry(980, 26), riverMat);
    waterMesh.rotation.x = -Math.PI / 2;
    waterMesh.position.set(0, 0.03, 0);
    root.add(waterMesh);
    riverBands.push({ z: 0, halfWidth: 13, bridgeXs });

    // Subtle colored quadrant paving slabs on the ground to ground NW/NE/SW/SE identity
    const quadTintConfigs: Array<{ x: number; z: number; w: number; d: number; color: number }> = [
      { x: -135, z: -135, w: 250, d: 245, color: 0x4c5d4c }, // NW: Nose Hill & Huntington Hills green
      { x: 135, z: -135, w: 250, d: 245, color: 0x555d63 },  // NE: YYC Airport & Sunridge industrial/tarmac
      { x: -135, z: 135, w: 250, d: 245, color: 0x4b545d },  // SW: Downtown Core & Beltline urban stone
      { x: 135, z: 135, w: 250, d: 245, color: 0x525651 },   // SE: Stampede, Inglewood & Deerfoot
    ];
    for (const q of quadTintConfigs) {
      const qMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(q.w, q.d),
        new THREE.MeshStandardMaterial({
          color: q.color,
          roughness: 0.94,
          metalness: 0.02,
          transparent: true,
          opacity: 0.28,
          polygonOffset: true,
          polygonOffsetFactor: 1,
        }),
      );
      qMesh.rotation.x = -Math.PI / 2;
      qMesh.position.set(q.x, 0.015, q.z);
      qMesh.receiveShadow = true;
      root.add(qMesh);
    }

    // EAST-WEST CORRIDORS (Stoney N, 64 Ave NW/NE, 16 Ave/Hwy 1, 9 Ave, 17 Ave, Stoney S)
    const ewRoads: Array<{ z: number; w: number }> = [
      { z: -255, w: 14 }, // Stoney Trail N
      { z: -165, w: 14 }, // 64 Ave NW / NE (Huntington Hills <-> YYC Airport)
      { z: -78, w: 15 },  // 16 Ave NW / NE (Hwy 1 Trans-Canada)
      { z: 72, w: 14 },   // 9 Ave SW / SE (Downtown Core)
      { z: 162, w: 14 },  // 17 Ave SW / SE (Beltline / Glenmore)
      { z: 255, w: 14 },  // Stoney Trail S
    ];
    for (const r of ewRoads) {
      addRoadStrip(root, roads2D, textures, 0, r.z, r.w, 526, Math.PI / 2);
    }

    // NORTH-SOUTH CORRIDORS (Stoney W, Crowchild, 14 St, Centre St, Macleod, Deerfoot, Stoney E)
    const nsRoads: Array<{ x: number; w: number }> = [
      { x: -255, w: 14 }, // Stoney Trail W
      { x: -150, w: 14 }, // Crowchild Trail NW / SW
      { x: -70, w: 13 },  // 14 St NW / SW (Hunterview Dr / Peace Bridge spine)
      { x: 0, w: 14 },    // Centre St N / S (NW/NE & SW/SE divider)
      { x: 96, w: 14 },   // Macleod Trail / Edmonton Trail
      { x: 185, w: 16 },  // Deerfoot Trail NE / SE (Hwy 2 expressway)
      { x: 255, w: 14 },  // Stoney Trail E
    ];
    for (const r of nsRoads) {
      addRoadStrip(root, roads2D, textures, r.x, 0, r.w, 524, 0);
    }

    // NW Huntington Hills local loop connector (Huntercrest Rd / Hunterview Dr spur)
    addRoadStrip(root, roads2D, textures, -110, -210, 11, 88, Math.PI / 2, 0.052);
    addIntersectionPad(root, -150, -210, 14);
    addIntersectionPad(root, -70, -210, 14);

    // Intersection pads across all 4 quadrants
    for (const rns of nsRoads) {
      for (const rew of ewRoads) {
        addIntersectionPad(root, rns.x, rew.z, Math.max(rns.w, rew.w) + 3);
      }
    }

    // 7 Bow River Bridges connecting NW/NE <-> SW/SE cleanly
    const bridgeDeckMat = new THREE.MeshStandardMaterial({
      map: textures.concreteSidewalk,
      bumpMap: textures.concreteBump,
      bumpScale: 0.08,
      roughness: 0.8,
      metalness: 0.08,
    });
    const railMat = new THREE.MeshStandardMaterial({ color: 0x3b454e, roughness: 0.6, metalness: 0.45 });
    for (const bx of bridgeXs) {
      if (bx === -70) {
        // Iconic crimson Peace Bridge linking Kensington/14 St NW to Downtown SW
        const pb = createPeaceBridge(34);
        pb.position.set(bx, 0, 0);
        root.add(pb);
      } else if (bx === 0) {
        // Centre St Bridge (grand arch bridge linking N & S Centre St)
        const cb = createPeaceBridge(34);
        cb.position.set(bx, 0, 0);
        root.add(cb);
      } else {
        const deck = new THREE.Mesh(new THREE.BoxGeometry(15.2, 0.65, 31), bridgeDeckMat);
        deck.position.set(bx, 0.22, 0);
        deck.receiveShadow = true;
        deck.castShadow = true;
        root.add(deck);
        for (const rx of [-7.1, 7.1]) {
          const rail = new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.05, 31), railMat);
          rail.position.set(bx + rx, 0.82, 0);
          root.add(rail);
        }
      }
    }
    landmarks.push({ x: -70, z: 0, label: 'Peace Bridge' });
    landmarks.push({ x: 0, z: 0, label: 'Centre St Bridge' });
    landmarks.push({ x: 185, z: 0, label: 'Deerfoot Bridge' });

    // =========================================================================
    // QUADRANT 1: NW (Huntington Hills, Nose Hill, Kensington) — x < 0, z < 0
    // =========================================================================
    landmarks.push({ x: -48, z: -165, label: 'Huntington Hills NW' });
    landmarks.push({ x: -110, z: -210, label: 'Huntercrest Rd NW' });

    // Nose Hill Radar Ridge overlooking NW Calgary
    const radar = createRadarStation();
    radar.position.set(-202, 0, -122);
    root.add(radar);
    addBoxCollider(colliders, -202, -122, 5.2, 4.8);
    clearZones.push({ x: -202, z: -122, r: 18 });
    landmarks.push({ x: -202, z: -122, label: 'Nose Hill Radar (NW)' });

    // Huntington Hills suburban homes & townhouses
    const nwHouses: Array<[number, number, number, number, number]> = [
      [-118, -186, 0, 0xd8cfc2, 0x3b4854],
      [-94, -186, 0, 0xc7d2d9, 0x5c3728],
      [-32, -196, Math.PI, 0xe0d4be, 0x354d3e],
      [-32, -228, Math.PI, 0xd4c7ba, 0x4b3f39],
      [-118, -234, Math.PI, 0xded4c3, 0x394b59],
      [-92, -234, Math.PI, 0xc9d3d6, 0x61392d],
      [-204, -222, Math.PI / 2, 0xd8cfc2, 0x3b4854],
      [-196, -186, 0, 0xcfd6db, 0x4a3d38],
      [-34, -126, Math.PI, 0xd6cdc0, 0x3b4d3f],
      [-112, -126, Math.PI, 0xd4c7ba, 0x5c3728],
    ];
    for (const [hx, hz, rot, wall, roof] of nwHouses) {
      const h = createSuburbanHouse(textures, wall, roof, 0.96);
      h.position.set(hx, 0, hz);
      h.rotation.y = rot;
      root.add(h);
      addBoxCollider(colliders, hx, hz, 5.8, 4.2);
      clearZones.push({ x: hx, z: hz, r: 13 });
    }

    const nwTownhomes = createTownhouseRow(textures, [0xa85542, 0x5c7285, 0xc7a77b]);
    nwTownhomes.position.set(-108, 0, -40);
    nwTownhomes.rotation.y = Math.PI;
    root.add(nwTownhomes);
    addBoxCollider(colliders, -108, -40, 8.0, 4.2);
    clearZones.push({ x: -108, z: -40, r: 15 });
    landmarks.push({ x: -108, z: -40, label: 'Kensington NW' });

    const nwDepot = createGasStationDepot(textures);
    nwDepot.position.set(-206, 0, -44);
    root.add(nwDepot);
    addBoxCollider(colliders, -206, -48.6, 5.8, 3.2);
    clearZones.push({ x: -206, z: -44, r: 17 });
    landmarks.push({ x: -206, z: -44, label: 'NW Glizzys Depot' });

    // =========================================================================
    // QUADRANT 2: NE (YYC Int'l Airport, Sunridge, Deerfoot) — x > 0, z < 0
    // =========================================================================
    // YYC Runway tarmac strictly inside NE block (x=96..185, z=-255..-165)
    const runway = new THREE.Mesh(
      new THREE.PlaneGeometry(68, 18),
      new THREE.MeshStandardMaterial({ color: 0x262c32, roughness: 0.85, polygonOffset: true, polygonOffsetFactor: -1 }),
    );
    runway.rotation.x = -Math.PI / 2;
    runway.position.set(140.5, 0.048, -210);
    runway.receiveShadow = true;
    root.add(runway);
    const rwyLine = new THREE.Mesh(
      new THREE.PlaneGeometry(58, 0.9),
      new THREE.MeshBasicMaterial({ color: 0xf0ede6 }),
    );
    rwyLine.rotation.x = -Math.PI / 2;
    rwyLine.position.set(140.5, 0.056, -210);
    root.add(rwyLine);

    const jetA = createAirportJet();
    jetA.position.set(122, 0, -190);
    jetA.rotation.y = Math.PI / 2;
    root.add(jetA);
    addBoxCollider(colliders, 122, -190, 6.0, 6.0);

    const jetB = createAirportJet();
    jetB.position.set(158, 0, -230);
    jetB.rotation.y = -Math.PI / 2;
    root.add(jetB);
    addBoxCollider(colliders, 158, -230, 6.0, 6.0);

    const yycAtc = createControlTower();
    yycAtc.position.set(120, 0, -234);
    root.add(yycAtc);
    addBoxCollider(colliders, 120, -234, 3.8, 3.8);
    clearZones.push({ x: 140.5, z: -210, r: 42 });
    landmarks.push({ x: 140.5, z: -210, label: 'YYC Airport (NE)' });

    // Sunridge / Marlborough commercial & brick blocks
    const neBlocks: Array<[number, number, number, number, number, number, number, number]> = [
      [48, -122, 14, 14, 12, 0x7a5748, 0x2f6b55, 0],
      [140, -122, 16, 15, 12, 0x625a52, 0xb85233, Math.PI],
      [220, -122, 14, 13, 11, 0x8a5143, 0x3b5978, -Math.PI / 2],
      [220, -208, 13, 12, 11, 0x6a6157, 0xc96228, -Math.PI / 2],
    ];
    for (const [bx, bz, bw, bh, bd, brick, awning, rot] of neBlocks) {
      const blk = createCityCornerBlock(bw, bh, bd, brick, awning, textures);
      blk.position.set(bx, 0, bz);
      blk.rotation.y = rot;
      root.add(blk);
      addBoxCollider(colliders, bx, bz, bw * 0.54, bd * 0.54);
      clearZones.push({ x: bx, z: bz, r: Math.max(bw, bd) + 5 });
    }
    landmarks.push({ x: 140, z: -122, label: 'Sunridge Plaza (NE)' });

    const neTownhomes = createTownhouseRow(textures, [0x4b6375, 0xbfa37a, 0x9e5440]);
    neTownhomes.position.set(48, 0, -210);
    neTownhomes.rotation.y = 0;
    root.add(neTownhomes);
    addBoxCollider(colliders, 48, -210, 8.0, 4.2);
    clearZones.push({ x: 48, z: -210, r: 15 });

    const neDepot = createGasStationDepot(textures);
    neDepot.position.set(48, 0, -40);
    root.add(neDepot);
    addBoxCollider(colliders, 48, -44.6, 5.8, 3.2);
    clearZones.push({ x: 48, z: -40, r: 17 });
    landmarks.push({ x: 48, z: -40, label: 'NE Glizzys Depot' });

    // =========================================================================
    // QUADRANT 3: SW (Downtown Core, Calgary Tower, Beltline, Marda Loop)
    // =========================================================================
    const plaza = new THREE.Mesh(
      new THREE.CylinderGeometry(28, 28, 0.12, 36),
      new THREE.MeshStandardMaterial({ color: 0x3b434b, roughness: 0.84 }),
    );
    plaza.position.set(-35, 0.06, 116);
    plaza.receiveShadow = true;
    root.add(plaza);
    const tower = createCalgaryTower();
    tower.position.set(-35, 0, 116);
    root.add(tower);
    addBoxCollider(colliders, -35, 116, 9.6, 9.6);
    clearZones.push({ x: -35, z: 116, r: 34 });
    landmarks.push({ x: -35, z: 116, label: 'Calgary Tower (SW)' });

    // Downtown pseudo-3D skyline towers (14 St to Centre St, Bow River to 17 Ave)
    const swTowers: Array<[number, number, number, number, number, number]> = [
      [-110, 38, 15, 30, 14, 0x456078],
      [-36, 36, 16, 38, 15, 0x3c5870],
      [-110, 116, 14, 24, 14, 0x556c7d],
      [-18, 36, 12, 26, 12, 0x5b6b78],
      [-126, 116, 13, 20, 13, 0x4b6275],
      [-196, 38, 15, 22, 14, 0x425668],
      [26, 38, 15, 28, 14, 0x3f5669], // Adjacent Centre St skyline tower
      [56, 36, 14, 24, 14, 0x4a5e70],
    ];
    for (const [tx, tz, tw, th, td, col] of swTowers) {
      const b = createDowntownTower(tw, th, td, col);
      b.position.set(tx, 0, tz);
      root.add(b);
      addBoxCollider(colliders, tx, tz, tw * 0.54, td * 0.54);
      clearZones.push({ x: tx, z: tz, r: Math.max(tw, td) + 5 });
    }

    // Beltline low-rise brick corner blocks & rowhouses
    const swBlocks: Array<[number, number, number, number, number, number, number, number]> = [
      [-110, 208, 14, 12, 11, 0x8c4f41, 0x2f6b55, 0],
      [-36, 208, 14, 13, 11, 0x996547, 0xb85233, Math.PI],
      [-198, 116, 13, 12, 11, 0x70584b, 0x3b5978, Math.PI / 2],
    ];
    for (const [bx, bz, bw, bh, bd, brick, awning, rot] of swBlocks) {
      const blk = createCityCornerBlock(bw, bh, bd, brick, awning, textures);
      blk.position.set(bx, 0, bz);
      blk.rotation.y = rot;
      root.add(blk);
      addBoxCollider(colliders, bx, bz, bw * 0.54, bd * 0.54);
      clearZones.push({ x: bx, z: bz, r: Math.max(bw, bd) + 5 });
    }
    landmarks.push({ x: -110, z: 208, label: 'Beltline / 17 Ave (SW)' });

    const swHouses: Array<[number, number, number, number, number]> = [
      [-204, 194, Math.PI / 2, 0xd8cfc2, 0x3b4854],
      [-204, 224, Math.PI / 2, 0xc7d2d9, 0x5c3728],
      [-182, 224, Math.PI, 0xe0d4be, 0x354d3e],
    ];
    for (const [hx, hz, rot, wall, roof] of swHouses) {
      const h = createSuburbanHouse(textures, wall, roof, 0.96);
      h.position.set(hx, 0, hz);
      h.rotation.y = rot;
      root.add(h);
      addBoxCollider(colliders, hx, hz, 5.8, 4.2);
      clearZones.push({ x: hx, z: hz, r: 13 });
    }
    landmarks.push({ x: -204, z: 208, label: 'Marda Loop (SW)' });

    // =========================================================================
    // QUADRANT 4: SE (Saddledome, Stampede, East Village, Inglewood, Ogden)
    // =========================================================================
    const dome = createSaddledome();
    dome.position.set(48, 0, 116);
    root.add(dome);
    addBoxCollider(colliders, 48, 116, 16.5, 16.5);
    clearZones.push({ x: 48, z: 116, r: 24 });
    landmarks.push({ x: 48, z: 116, label: 'Saddledome (SE)' });

    const seBlocks: Array<[number, number, number, number, number, number, number, number]> = [
      [140, 38, 14, 12, 11, 0x625a52, 0x2d5e50, 0],
      [220, 38, 14, 13, 11, 0x8c4f41, 0xc96228, -Math.PI / 2],
      [48, 208, 15, 14, 12, 0x70584b, 0x3b5978, Math.PI],
    ];
    for (const [bx, bz, bw, bh, bd, brick, awning, rot] of seBlocks) {
      const blk = createCityCornerBlock(bw, bh, bd, brick, awning, textures);
      blk.position.set(bx, 0, bz);
      blk.rotation.y = rot;
      root.add(blk);
      addBoxCollider(colliders, bx, bz, bw * 0.54, bd * 0.54);
      clearZones.push({ x: bx, z: bz, r: Math.max(bw, bd) + 5 });
    }
    landmarks.push({ x: 140, z: 38, label: 'Inglewood (SE)' });

    const seTownhomes = createTownhouseRow(textures, [0x9e5440, 0x4b6375, 0xbfa37a]);
    seTownhomes.position.set(220, 0, 116);
    seTownhomes.rotation.y = -Math.PI / 2;
    root.add(seTownhomes);
    addBoxCollider(colliders, 220, 116, 4.4, 8.0);
    clearZones.push({ x: 220, z: 116, r: 15 });

    const seHouses: Array<[number, number, number, number, number]> = [
      [140, 208, Math.PI, 0xd4c7ba, 0x4b3f39],
      [218, 208, -Math.PI / 2, 0xc9d3d6, 0x3b4854],
      [218, 230, -Math.PI / 2, 0xd8cfc2, 0x61392d],
    ];
    for (const [hx, hz, rot, wall, roof] of seHouses) {
      const h = createSuburbanHouse(textures, wall, roof, 0.96);
      h.position.set(hx, 0, hz);
      h.rotation.y = rot;
      root.add(h);
      addBoxCollider(colliders, hx, hz, 5.8, 4.2);
      clearZones.push({ x: hx, z: hz, r: 13 });
    }

    const seDepot = createGasStationDepot(textures);
    seDepot.position.set(140, 0, 116);
    root.add(seDepot);
    addBoxCollider(colliders, 140, 111.4, 5.8, 3.2);
    clearZones.push({ x: 140, z: 116, r: 17 });
    landmarks.push({ x: 140, z: 116, label: 'SE Glizzys Depot' });

    // Checkpoints spanning all four Calgary quadrants (NW, NE, SW, SE)
    waypoints = [
      [-70, -165], // NW Huntington Hills
      [-150, -78], // NW Crowchild / 16 Ave
      [96, -165],  // NE YYC Airport
      [185, -78],  // NE Deerfoot / 16 Ave
      [185, 72],   // SE Deerfoot / 9 Ave
      [96, 162],   // SE Saddledome / 17 Ave
      [-70, 162],  // SW Calgary Tower / 17 Ave
      [-150, 72],  // SW Downtown / Crowchild
    ];
    // Continuous outer Stoney-style perimeter patrol loop spanning NW -> NE -> SE -> SW
    patrolLoop = [
      [-255, -255],
      [255, -255],
      [255, 255],
      [-255, 255],
    ];
  } else if (mapId === 'kananaskis_pass') {
    // =========================================================================
    // MAP 3: KANANASKIS PASS & NOSE HILL RIDGE
    // =========================================================================
    const tarnMat = new THREE.MeshStandardMaterial({
      map: textures.waterGlacial,
      roughness: 0.14,
      metalness: 0.42,
    });
    waterMesh = new THREE.Mesh(new THREE.CircleGeometry(28, 32), tarnMat);
    waterMesh.rotation.x = -Math.PI / 2;
    waterMesh.position.set(56, 0.04, -56);
    root.add(waterMesh);
    clearZones.push({ x: 56, z: -56, r: 34 });
    landmarks.push({ x: 56, z: -56, label: 'Kananaskis Tarn' });

    addRoadStrip(root, roads2D, textures, 0, 32, 13, 210, Math.PI / 2);
    addRoadStrip(root, roads2D, textures, 0, -96, 13, 210, Math.PI / 2);
    addRoadStrip(root, roads2D, textures, 0, 96, 13, 210, Math.PI / 2);
    addRoadStrip(root, roads2D, textures, -96, 0, 13, 204, 0);
    addRoadStrip(root, roads2D, textures, 96, 0, 13, 204, 0);
    addRoadStrip(root, roads2D, textures, -24, -32, 12, 132, 0);

    for (const ix of [-96, 96]) {
      for (const iz of [-96, 32, 96]) {
        addIntersectionPad(root, ix, iz, 15);
      }
    }
    addIntersectionPad(root, -24, -96, 15);
    addIntersectionPad(root, -24, 32, 15);

    const radar = createRadarStation();
    radar.position.set(-58, 0, -48);
    root.add(radar);
    addBoxCollider(colliders, -58, -48, 5, 4.5);
    clearZones.push({ x: -58, z: -48, r: 16 });
    landmarks.push({ x: -58, z: -48, label: 'Nose Hill Radar' });

    const lodges: Array<[number, number, number, string?]> = [
      [34, 62, 0, 'Summit Lodge'],
      [-58, 64, 0.2],
      [62, 6, -Math.PI / 2, 'Pass Trailhead'],
      [-62, -8, Math.PI / 2],
    ];
    for (const [lx, lz, rot, label] of lodges) {
      const c = createCozyCabin(textures, 0x455663, 1.05);
      c.position.set(lx, 0, lz);
      c.rotation.y = rot;
      root.add(c);
      addBoxCollider(colliders, lx, lz, 4.2, 3.6);
      clearZones.push({ x: lx, z: lz, r: 14 });
      if (label) landmarks.push({ x: lx, z: lz, label });
    }

    // Alpine Ridge Houses & Mountain Pass Glizzys Depot
    const passHouses: Array<[number, number, number, number, number]> = [
      [2, 64, 0, 0xd6cdc0, 0x3b4d3f],
      [64, 64, Math.PI, 0xcfd6db, 0x4a3d38],
      [-58, -120, 0, 0xded4c3, 0x394b59],
    ];
    for (const [hx, hz, rot, wall, roof] of passHouses) {
      const house = createSuburbanHouse(textures, wall, roof, 0.96);
      house.position.set(hx, 0, hz);
      house.rotation.y = rot;
      root.add(house);
      addBoxCollider(colliders, hx, hz, 5.8, 4.2);
      clearZones.push({ x: hx, z: hz, r: 13 });
    }

    const passDepot = createGasStationDepot(textures);
    passDepot.position.set(10, 0, -68);
    root.add(passDepot);
    addBoxCollider(colliders, 10, -72.6, 5.8, 3.2);
    clearZones.push({ x: 10, z: -68, r: 16 });
    landmarks.push({ x: 10, z: -68, label: 'Pass Glizzys Depot' });

    const shedMat = new THREE.MeshStandardMaterial({ map: textures.timberWall, roughness: 0.85 });
    const shedRoof = new THREE.Mesh(new THREE.BoxGeometry(16, 0.7, 36), shedMat);
    shedRoof.position.set(96, 6.2, 0);
    shedRoof.rotation.z = -0.14;
    shedRoof.castShadow = true;
    root.add(shedRoof);
    for (const sz of [-15, -5, 5, 15]) {
      const pL = new THREE.Mesh(new THREE.BoxGeometry(0.6, 6.4, 0.6), shedMat);
      pL.position.set(88.6, 3.2, sz);
      root.add(pL);
      const pR = new THREE.Mesh(new THREE.BoxGeometry(0.6, 5.4, 0.6), shedMat);
      pR.position.set(103.4, 2.7, sz);
      root.add(pR);
    }
    landmarks.push({ x: 96, z: 0, label: 'Timber Snow-Shed' });

    waypoints = [
      [96, 32],
      [96, -96],
      [-24, -96],
      [-96, -96],
      [-96, 32],
      [-96, 96],
      [96, 96],
      [24, 32],
    ];
    patrolLoop = [
      [-96, -96],
      [96, -96],
      [96, 96],
      [-96, 96],
    ];
  } else if (mapId === 'chicago_312') {
    // =========================================================================
    // MAP 4: CHICAGO 312 (WILLIS TOWER, THE LOOP, THE BEAN, NAVY PIER, MT. FUUGEE)
    // =========================================================================
    const lakeMat = new THREE.MeshStandardMaterial({
      map: textures.waterGlacial,
      color: 0x4ca2cc,
      roughness: 0.2,
      metalness: 0.35,
    });
    // Lake Michigan along the East edge
    waterMesh = new THREE.Mesh(new THREE.PlaneGeometry(180, 460), lakeMat);
    waterMesh.rotation.x = -Math.PI / 2;
    waterMesh.position.set(168, 0.03, 0);
    root.add(waterMesh);

    // Chicago River flowing east into Lake Michigan at z = -34
    const river = new THREE.Mesh(new THREE.PlaneGeometry(250, 20), lakeMat);
    river.rotation.x = -Math.PI / 2;
    river.position.set(-10, 0.035, -34);
    root.add(river);
    riverBands.push({ z: -34, halfWidth: 10, bridgeXs: [-92, 0, 72] });

    // Street grid + The Loop + The Backroads
    addRoadStrip(root, roads2D, textures, -10, 34, 14, 220, Math.PI / 2); // The Loop South / Wacker
    addRoadStrip(root, roads2D, textures, -10, -84, 13, 210, Math.PI / 2); // North Geepee Blvd
    addRoadStrip(root, roads2D, textures, -10, 102, 13, 210, Math.PI / 2); // South Backroads Link
    addRoadStrip(root, roads2D, textures, 0, 10, 14, 200, 0); // The Backroads / State St spine
    addRoadStrip(root, roads2D, textures, -92, 10, 13, 200, 0); // West Grid Ave
    addRoadStrip(root, roads2D, textures, 72, 10, 13, 200, 0); // Lake Shore Drive

    for (const ix of [-92, 0, 72]) {
      for (const iz of [-84, 34, 102]) {
        addIntersectionPad(root, ix, iz, 16);
      }
    }

    // River bridges
    const bridgeDeckMat = new THREE.MeshStandardMaterial({ color: 0x464f57, roughness: 0.8 });
    for (const bx of [-92, 0, 72]) {
      const deck = new THREE.Mesh(new THREE.BoxGeometry(13.5, 0.65, 26), bridgeDeckMat);
      deck.position.set(bx, 0.22, -34);
      root.add(deck);
    }

    // Iconic Willis Tower in The Loop
    const willis = createWillisTower();
    willis.position.set(-28, 0, -4);
    root.add(willis);
    addBoxCollider(colliders, -28, -4, 7.2, 7.2);
    clearZones.push({ x: -28, z: -4, r: 16 });
    landmarks.push({ x: -28, z: -4, label: 'Willis Tower' });

    // Millennium Park + Cloud Gate ("The Bean")
    const parkGrass = new THREE.Mesh(
      new THREE.PlaneGeometry(34, 32),
      new THREE.MeshStandardMaterial({ color: 0x5c8057, roughness: 0.92 }),
    );
    parkGrass.rotation.x = -Math.PI / 2;
    parkGrass.position.set(36, 0.04, 2);
    root.add(parkGrass);
    const bean = createCloudGateBean();
    bean.position.set(36, 0, 2);
    root.add(bean);
    addBoxCollider(colliders, 36, 2, 7.5, 5.5);
    clearZones.push({ x: 36, z: 2, r: 18 });
    landmarks.push({ x: 36, z: 2, label: 'The Bean · Millennium Park' });

    // Navy Pier jutting east into Lake Michigan
    const navyPier = createNavyPierFerrisWheel();
    navyPier.position.set(102, 0, -10);
    root.add(navyPier);
    addBoxCollider(colliders, 108, -10, 12, 8);
    clearZones.push({ x: 102, z: -10, r: 22 });
    landmarks.push({ x: 102, z: -10, label: 'Navy Pier' });

    // Mt. Fuugee dramatic snow-dusted peak in NW corner
    const fuugee = new THREE.Group();
    const peakRock = new THREE.Mesh(
      new THREE.ConeGeometry(22, 36, 7),
      new THREE.MeshStandardMaterial({ color: 0x5b6a64, roughness: 0.9 }),
    );
    peakRock.position.y = 18;
    peakRock.castShadow = true;
    fuugee.add(peakRock);
    const peakSnow = new THREE.Mesh(
      new THREE.ConeGeometry(9.5, 14, 7),
      new THREE.MeshStandardMaterial({ color: 0xeef4f8, roughness: 0.85 }),
    );
    peakSnow.position.y = 29.5;
    fuugee.add(peakSnow);
    fuugee.position.set(-126, 0, -112);
    root.add(fuugee);
    addBoxCollider(colliders, -126, -112, 20, 20);
    landmarks.push({ x: -126, z: -112, label: 'Mt. Fuugee · Geepee' });

    // Downtown 312 skyline towers
    const chicagoTowers: Array<[number, number, number, number, number, number]> = [
      [-58, -4, 13, 24, 13, 0x3b4d5e],
      [-28, 66, 14, 28, 12, 0x4b5f72],
      [34, 66, 15, 22, 14, 0x42576b],
      [-56, -58, 13, 20, 13, 0x506578],
      [36, -60, 14, 25, 12, 0x3f5469],
      [-122, 12, 13, 18, 14, 0x54636e],
    ];
    for (const [tx, tz, tw, th, td, col] of chicagoTowers) {
      const b = createDowntownTower(tw, th, td, col);
      b.position.set(tx, 0, tz);
      root.add(b);
      addBoxCollider(colliders, tx, tz, tw * 0.54, td * 0.54);
      clearZones.push({ x: tx, z: tz, r: Math.max(tw, td) + 5 });
    }

    // Chicago 312 Brick Corner Storefronts, Brownstone Townhomes, Residential Houses & Depot
    const chiBlocks: Array<[number, number, number, number, number, number, number, number]> = [
      [-60, 68, 14, 13, 11, 0x8a483a, 0x2b5e4c, 0],
      [-26, -60, 13, 12, 11, 0x7a4e42, 0x355373, Math.PI],
      [34, 126, 13, 11, 10, 0x945940, 0xb04832, Math.PI],
    ];
    for (const [bx, bz, bw, bh, bd, brick, awning, rot] of chiBlocks) {
      const blk = createCityCornerBlock(bw, bh, bd, brick, awning, textures);
      blk.position.set(bx, 0, bz);
      blk.rotation.y = rot;
      root.add(blk);
      addBoxCollider(colliders, bx, bz, bw * 0.54, bd * 0.54);
      clearZones.push({ x: bx, z: bz, r: Math.max(bw, bd) + 4 });
    }

    const chiRows = createTownhouseRow(textures, [0x994a3a, 0x5c4a42, 0xb88663]);
    chiRows.position.set(-54, 0, 126);
    chiRows.rotation.y = Math.PI;
    root.add(chiRows);
    addBoxCollider(colliders, -54, 126, 8.0, 4.2);
    clearZones.push({ x: -54, z: 126, r: 15 });
    landmarks.push({ x: -54, z: 126, label: '312 Brownstones' });

    for (const [hx, hz, rot] of [
      [-122, 66, Math.PI / 2],
      [-122, -60, Math.PI / 2],
      [-28, -112, 0],
    ] as Array<[number, number, number]>) {
      const house = createSuburbanHouse(textures, 0xd6cec2, 0x3c454e, 0.96);
      house.position.set(hx, 0, hz);
      house.rotation.y = rot;
      root.add(house);
      addBoxCollider(colliders, hx, hz, 5.8, 4.2);
      clearZones.push({ x: hx, z: hz, r: 13 });
    }

    const chiDepot = createGasStationDepot(textures);
    chiDepot.position.set(36, 0, -112);
    root.add(chiDepot);
    addBoxCollider(colliders, 36, -116.6, 5.8, 3.2);
    clearZones.push({ x: 36, z: -112, r: 16 });
    landmarks.push({ x: 36, z: -112, label: '312 Glizzys Depot' });

    waypoints = [
      [72, -10],
      [72, 34],
      [0, 34],
      [-92, 34],
      [-92, -84],
      [0, -84],
      [72, -84],
      [0, 102],
    ];
    patrolLoop = [
      [-92, -84],
      [72, -84],
      [72, 102],
      [-92, 102],
    ];
  } else if (mapId === 'atlanta_1017') {
    // =========================================================================
    // MAP 5: ATLANTA 1017 / 404 (ORANGE I-285 PERIMETER, PEACHTREE ST, CAPITOL, AIRPORT)
    // =========================================================================
    // Bold signature orange interstate highways (I-285 Perimeter, I-20 E/W, I-75/I-85)
    const orangeMat = new THREE.MeshStandardMaterial({
      color: 0xd96b27,
      roughness: 0.72,
      metalness: 0.08,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    const addOrangeHighway = (x: number, z: number, w: number, l: number, rotY = 0) => {
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, l), orangeMat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.rotation.z = rotY;
      mesh.position.set(x, 0.055, z);
      mesh.receiveShadow = true;
      root.add(mesh);
      roads2D.push({ x, z, w, l, rotY });
    };

    // I-20 East-West + I-285 North/South Perimeter highways
    addOrangeHighway(0, -18, 15, 290, Math.PI / 2); // I-20 E/W
    addOrangeHighway(0, -92, 14, 240, Math.PI / 2); // I-285 North
    addOrangeHighway(0, 74, 14, 240, Math.PI / 2); // I-285 South Perimeter
    addOrangeHighway(-96, -10, 14, 180, 0); // I-285 West
    addOrangeHighway(96, -10, 14, 180, 0); // I-285 East

    // Peachtree St central asphalt spine + Downtown Grid
    addRoadStrip(root, roads2D, textures, 0, -4, 14, 210, 0, 0.07); // Peachtree St
    addRoadStrip(root, roads2D, textures, 0, 28, 13, 198, Math.PI / 2, 0.07); // Downtown Ave

    for (const ix of [-96, 0, 96]) {
      for (const iz of [-92, -18, 74]) {
        addIntersectionPad(root, ix, iz, 17);
      }
    }

    // Gold-domed Georgia State Capitol at Downtown Peachtree
    const capitol = createStateCapitol();
    capitol.position.set(28, 0, 4);
    root.add(capitol);
    addBoxCollider(colliders, 28, 4, 10.5, 8);
    clearZones.push({ x: 28, z: 4, r: 18 });
    landmarks.push({ x: 28, z: 4, label: 'State Capitol · 404' });

    // Georgia Aquarium in NW Midtown
    const aquarium = createGeorgiaAquarium();
    aquarium.position.set(-44, 0, -54);
    root.add(aquarium);
    addBoxCollider(colliders, -44, -54, 11.5, 7.5);
    clearZones.push({ x: -44, z: -54, r: 20 });
    landmarks.push({ x: -44, z: -54, label: 'Georgia Aquarium' });

    // Hartsfield-Jackson Airport dual runways along the South strip (z = 114)
    const tarmacMat = new THREE.MeshStandardMaterial({ color: 0x454d54, roughness: 0.85 });
    const runway = new THREE.Mesh(new THREE.PlaneGeometry(220, 38), tarmacMat);
    runway.rotation.x = -Math.PI / 2;
    runway.position.set(0, 0.045, 116);
    runway.receiveShadow = true;
    root.add(runway);
    roads2D.push({ x: 0, z: 116, w: 38, l: 220, rotY: Math.PI / 2 });

    // Crisp white runway dashes
    const dashMat = new THREE.MeshBasicMaterial({ color: 0xf0f4f7 });
    for (let dx = -92; dx <= 92; dx += 18) {
      const d1 = new THREE.Mesh(new THREE.PlaneGeometry(9, 1.1), dashMat);
      d1.rotation.x = -Math.PI / 2;
      d1.position.set(dx, 0.08, 109);
      root.add(d1);
      const d2 = new THREE.Mesh(new THREE.PlaneGeometry(9, 1.1), dashMat);
      d2.rotation.x = -Math.PI / 2;
      d2.position.set(dx, 0.08, 124);
      root.add(d2);
    }

    // Parked jets & ATC Tower at Hartsfield-Jackson
    const jetPositions: Array<[number, number, number]> = [
      [-64, 98, 0.3],
      [62, 98, Math.PI - 0.25],
      [88, 118, Math.PI],
    ];
    for (const [jx, jz, jrot] of jetPositions) {
      const jet = createAirportJet();
      jet.position.set(jx, 0, jz);
      jet.rotation.y = jrot;
      root.add(jet);
      addBoxCollider(colliders, jx, jz, 6.5, 6.5);
    }
    const atc = createControlTower();
    atc.position.set(24, 0, 96);
    root.add(atc);
    addBoxCollider(colliders, 24, 96, 3.5, 3.5);
    landmarks.push({ x: 0, z: 116, label: 'Hartsfield-Jackson Airport' });

    // Midtown & Downtown 1017 Skyline Towers
    const atlTowers: Array<[number, number, number, number, number, number]> = [
      [38, -54, 14, 30, 14, 0x455c70],
      [-32, 4, 14, 26, 13, 0x526575],
      [58, 48, 13, 22, 13, 0x495b6b],
      [-58, 52, 14, 24, 14, 0x3e5263],
    ];
    for (const [tx, tz, tw, th, td, col] of atlTowers) {
      const b = createDowntownTower(tw, th, td, col);
      b.position.set(tx, 0, tz);
      root.add(b);
      addBoxCollider(colliders, tx, tz, tw * 0.54, td * 0.54);
      clearZones.push({ x: tx, z: tz, r: Math.max(tw, td) + 5 });
    }

    // Atlanta 1017 Neighborhood Houses, Peachtree Storefronts & Glizzys Depot
    for (const [hx, hz, rot, wall, roof] of [
      [-126, 46, Math.PI / 2, 0xe0d5c3, 0x4b3f39],
      [-126, -54, Math.PI / 2, 0xd4c8b8, 0x3b4d3f],
      [126, 46, -Math.PI / 2, 0xd9cfc2, 0x5c3728],
      [126, -54, -Math.PI / 2, 0xcfd6db, 0x3b4854],
      [-48, -118, 0, 0xded2be, 0x5c3a2c],
      [48, -118, 0, 0xd1cac0, 0x3e4c59],
    ] as Array<[number, number, number, number, number]>) {
      const house = createSuburbanHouse(textures, wall, roof, 0.98);
      house.position.set(hx, 0, hz);
      house.rotation.y = rot;
      root.add(house);
      addBoxCollider(colliders, hx, hz, 5.8, 4.2);
      clearZones.push({ x: hx, z: hz, r: 13 });
    }

    const atlCorner = createCityCornerBlock(14, 12, 11, 0x8f513f, 0xd96b27, textures);
    atlCorner.position.set(62, 0, 4);
    atlCorner.rotation.y = -Math.PI / 2;
    root.add(atlCorner);
    addBoxCollider(colliders, 62, 4, 6.2, 7.2);
    clearZones.push({ x: 62, z: 4, r: 16 });

    const atlRows = createTownhouseRow(textures, [0xb0583c, 0x5e707d, 0xc7a373]);
    atlRows.position.set(-64, 0, 4);
    atlRows.rotation.y = Math.PI / 2;
    root.add(atlRows);
    addBoxCollider(colliders, -64, 4, 4.4, 8.0);
    clearZones.push({ x: -64, z: 4, r: 15 });
    landmarks.push({ x: -64, z: 4, label: '1017 West Townhomes' });

    const atlDepot = createGasStationDepot(textures);
    atlDepot.position.set(28, 0, 50);
    root.add(atlDepot);
    addBoxCollider(colliders, 28, 45.4, 5.8, 3.2);
    clearZones.push({ x: 28, z: 50, r: 16 });
    landmarks.push({ x: 28, z: 50, label: '1017 Glizzys Depot' });

    waypoints = [
      [0, -18],
      [96, -18],
      [96, 74],
      [0, 116],
      [-96, 74],
      [-96, -18],
      [-96, -92],
      [96, -92],
    ];
    patrolLoop = [
      [-96, -92],
      [96, -92],
      [96, 74],
      [-96, 74],
    ];
  } else {
    // =========================================================================
    // MAP 6: 312 <-> 1017 ISLAND CORRIDOR (PORT 312, CENTRAL PEAK RING, 1017 AIRPORT)
    // =========================================================================
    // Deep coastal ocean surrounding the entire island perimeter
    const oceanMat = new THREE.MeshStandardMaterial({
      map: textures.waterGlacial,
      color: 0x2c6f91,
      roughness: 0.18,
      metalness: 0.4,
    });
    waterMesh = new THREE.Mesh(new THREE.RingGeometry(178, 390, 48), oceanMat);
    waterMesh.rotation.x = -Math.PI / 2;
    waterMesh.position.y = 0.04;
    root.add(waterMesh);

    // North Port 312 Highway, South 1017 Skyline Ave, Coastal Ring & Spine
    addRoadStrip(root, roads2D, textures, 0, -110, 14, 220, Math.PI / 2); // North Port 312 Blvd
    addRoadStrip(root, roads2D, textures, 0, 56, 14, 220, Math.PI / 2); // South 1017 Downtown Ave
    addRoadStrip(root, roads2D, textures, 0, 126, 14, 230, Math.PI / 2); // 1017 Airport Coastal Runway
    addRoadStrip(root, roads2D, textures, -104, 8, 14, 240, 0); // West Island Coastal Hwy
    addRoadStrip(root, roads2D, textures, 104, 8, 14, 240, 0); // East Island Coastal Hwy
    addRoadStrip(root, roads2D, textures, 0, 84, 14, 96, 0); // 1017 Central Bridge Spine

    // Ring road circling the iconic Central Island Mountain Peak
    const ringRoad = new THREE.Mesh(
      new THREE.RingGeometry(46, 59, 40),
      new THREE.MeshStandardMaterial({ color: 0x363e46, roughness: 0.85, polygonOffset: true, polygonOffsetFactor: -1 }),
    );
    ringRoad.rotation.x = -Math.PI / 2;
    ringRoad.position.set(0, 0.06, -24);
    ringRoad.receiveShadow = true;
    root.add(ringRoad);
    clearZones.push({ x: 0, z: -24, r: 62 });

    // Central Island Mountain Peak (as seen in the 312-1017 aerial island map)
    const centralPeak = new THREE.Group();
    const m1 = new THREE.Mesh(
      new THREE.ConeGeometry(34, 46, 8),
      new THREE.MeshStandardMaterial({ color: 0x62735c, roughness: 0.9 }),
    );
    m1.position.y = 22;
    m1.castShadow = true;
    centralPeak.add(m1);
    const m2 = new THREE.Mesh(
      new THREE.ConeGeometry(22, 34, 7),
      new THREE.MeshStandardMaterial({ color: 0x737d75, roughness: 0.88 }),
    );
    m2.position.set(14, 16, 8);
    m2.castShadow = true;
    centralPeak.add(m2);
    const mCap = new THREE.Mesh(
      new THREE.ConeGeometry(12, 16, 8),
      new THREE.MeshStandardMaterial({ color: 0xeaf0f4, roughness: 0.86 }),
    );
    mCap.position.y = 38;
    centralPeak.add(mCap);
    centralPeak.position.set(0, 0, -24);
    root.add(centralPeak);
    addBoxCollider(colliders, 0, -24, 30, 30);
    landmarks.push({ x: 0, z: -24, label: 'Central Island Peak' });

    // North Port 312 Shipping Container Cranes & Docks
    for (const cx of [-52, 0, 56]) {
      const crane = createContainerCrane();
      crane.position.set(cx, 0, -138);
      root.add(crane);
      addBoxCollider(colliders, cx, -138, 10, 6);
    }
    landmarks.push({ x: 0, z: -132, label: 'Port 312 Docks' });

    // South 1017 Downtown Skyline Towers
    const islandTowers: Array<[number, number, number, number, number, number]> = [
      [-28, 86, 13, 30, 13, 0x3b5368],
      [28, 86, 14, 34, 14, 0x455f75],
      [-62, 84, 13, 22, 12, 0x526470],
      [64, 84, 13, 24, 12, 0x495c6b],
    ];
    for (const [tx, tz, tw, th, td, col] of islandTowers) {
      const b = createDowntownTower(tw, th, td, col);
      b.position.set(tx, 0, tz);
      root.add(b);
      addBoxCollider(colliders, tx, tz, tw * 0.54, td * 0.54);
      clearZones.push({ x: tx, z: tz, r: Math.max(tw, td) + 5 });
    }
    landmarks.push({ x: 0, z: 86, label: 'District 1017 Skyline' });

    // South Coastal Airport Jets & ATC Tower
    for (const jx of [-68, 68]) {
      const jet = createAirportJet();
      jet.position.set(jx, 0, 144);
      jet.rotation.y = jx < 0 ? 0 : Math.PI;
      root.add(jet);
      addBoxCollider(colliders, jx, 144, 6.5, 6.5);
    }
    const atc = createControlTower();
    atc.position.set(34, 0, 142);
    root.add(atc);
    addBoxCollider(colliders, 34, 142, 3.5, 3.5);
    landmarks.push({ x: 0, z: 132, label: '1017 Coastal Runway' });

    // Island Residential Villages, Harbor City Storefronts & Mid-Corridor Glizzys Depot
    for (const [hx, hz, rot, wall, roof] of [
      [-76, -24, Math.PI / 2, 0xd8cfc2, 0x3b4854],
      [-76, 16, Math.PI / 2, 0xded3c1, 0x5c3728],
      [76, -24, -Math.PI / 2, 0xcfd6db, 0x354d3e],
      [76, 16, -Math.PI / 2, 0xd4c7ba, 0x4b3f39],
    ] as Array<[number, number, number, number, number]>) {
      const house = createSuburbanHouse(textures, wall, roof, 0.98);
      house.position.set(hx, 0, hz);
      house.rotation.y = rot;
      root.add(house);
      addBoxCollider(colliders, hx, hz, 5.8, 4.2);
      clearZones.push({ x: hx, z: hz, r: 13 });
    }

    const portBlockL = createCityCornerBlock(14, 11, 10, 0x7c4f42, 0x2f658a, textures);
    portBlockL.position.set(-54, 0, -86);
    root.add(portBlockL);
    addBoxCollider(colliders, -54, -86, 7.4, 5.4);
    clearZones.push({ x: -54, z: -86, r: 16 });

    const portBlockR = createCityCornerBlock(14, 12, 10, 0x625a52, 0xc96228, textures);
    portBlockR.position.set(54, 0, -86);
    root.add(portBlockR);
    addBoxCollider(colliders, 54, -86, 7.4, 5.4);
    clearZones.push({ x: 54, z: -86, r: 16 });

    const islandDepot = createGasStationDepot(textures);
    islandDepot.position.set(-134, 0, 26);
    islandDepot.rotation.y = Math.PI / 2;
    root.add(islandDepot);
    addBoxCollider(colliders, -138.6, 26, 3.2, 5.8);
    clearZones.push({ x: -134, z: 26, r: 16 });
    landmarks.push({ x: -134, z: 26, label: 'Coastal Glizzys Depot' });

    waypoints = [
      [0, -110],
      [104, -110],
      [104, 56],
      [104, 126],
      [-104, 126],
      [-104, 56],
      [-104, -110],
      [52, -24],
    ];
    patrolLoop = [
      [-104, -110],
      [104, -110],
      [104, 126],
      [-104, 126],
    ];
  }

  // Scatter instanced snow-dusted spruce pines organically across open alpine ground & perimeter
  const trees: Array<{ x: number; z: number; scale: number }> = [];
  const treeTarget = mapId === 'downtown_calgary' ? 260 : 210;
  let seed = mapId === 'bow_valley' ? 1337 : mapId === 'downtown_calgary' ? 4242 : 9001;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  let attempts = 0;
  const maxAttempts = mapId === 'downtown_calgary' ? 2600 : 1400;
  while (trees.length < treeTarget && attempts < maxAttempts) {
    attempts++;
    const angle = rand() * Math.PI * 2;
    const r = 18 + Math.sqrt(rand()) * (info.worldRadius + 16);
    const tx = Math.cos(angle) * r;
    const tz = Math.sin(angle) * r;

    // Keep trees out of Bow River bands
    let inRiver = false;
    for (const band of riverBands) {
      if (Math.abs(tz - band.z) < band.halfWidth + 5) inRiver = true;
    }
    if (inRiver) continue;
    if (isNearRoadOrCenter(tx, tz, roads2D, clearZones)) continue;

    trees.push({ x: tx, z: tz, scale: 0.78 + rand() * 0.62 });
  }
  root.add(createInstancedSpruceForest(trees));

  return {
    id: mapId,
    root,
    waterMesh,
    colliders,
    roads2D,
    riverBands,
    waypoints,
    patrolLoop,
    landmarks,
    garagePos: info.garagePos,
    spawnPos: info.spawnPos,
    worldRadius: info.worldRadius,
  };
}
