import { createStreetVehicle, pickStreetVehicle } from './streetFleet';
import * as THREE from 'three';
import skyUrl from '../assets/downtown/sky-evening.webp';
import { allSurfaces } from './gear';
import { createViewModel } from './weaponModels';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { AlpineAudioSynth } from './audio';
import {
  AFTERMARKET_TIER_CAP_OVER_MAX,
  clearSaveData,
  DEFAULT_SAVE,
  effectiveUpgradeLevels,
  getAftermarketPartSpec,
  getMapInfo,
  getUpgradeCost,
  getVehicleSpec,
  getWeaponSpec,
  JOBS,
  loadSaveData,
  OPS,
  persistSaveData,
  UPGRADES,
  VEHICLES,
  WEAPONS,
} from './catalog';
import { marketCarSpec, ownsFootWeapon, ownsVehicle, settleEquipped } from './marketItems';
import {
  CityJobId,
  CityJobPlan,
  CityVendor,
  FoodItem,
  planCityJob,
  STREET_CARRY_LIMIT,
  STREET_GOODS,
  StreetGood,
  streetPrice,
  UNDERGROUND_DRACO,
  undergroundDracoPrice,
} from './cityJobs';
import { fetchCity, getCity, isCityMap, Point, pursue, StreetRider, wander } from './downtown';
import { AftermarketPartId, LuaMarketItem } from './types';
import { buildCalgaryMap, BuiltCalgaryMap } from './maps';
import {
  createBarricadeModel,
  createEnemyModel,
  createOnFootPlayerRig,
  createTrafficCarModel,
  createVehicleRig,
  EnemyMeshBundle,
  OnFootPlayerRig,
  TrafficCarRig,
  VehicleRig,
} from './models';
import {
  BETA_FREE_ON_FOOT_WEAPONS,
  getOnFootWeaponSpec,
  ON_FOOT_WEAPONS,
  TEFLON_ARMOUR_SPEC,
} from './onFootWeapons';
import { DEFAULT_PHOTO_SETTINGS, PhotoModePipeline } from './photoPostFx';
import { createProceduralTextures, ProceduralTextureSet } from './textures';
import {
  ActiveMissionSnapshot,
  CameraViewMode,
  GameMode,
  HudSnapshot,
  JobSpec,
  MapId,
  MiniMapEntity,
  OnFootWeaponId,
  OpSpec,
  PhotoSettings,
  SaveData,
  UpgradeKey,
  VehicleId,
  WeaponId,
} from './types';
import { VehicleInput, VehiclePhysicsController } from './vehiclePhysics';

interface TrafficCar {
  rig: TrafficCarRig;
  x: number;
  z: number;
  heading: number;
  speed: number;
  patrolIndex: number;
  colorHex: string;
  isPolice: boolean;
  hp: number;
  maxHp: number;
  fireCooldown: number;
  rider?: StreetRider | null;
  waited?: number;
}

interface Projectile {
  mesh: THREE.Mesh;
  x: number;
  y: number;
  z: number;
  vx: number;
  /** Climb; only aimed shots have one. */
  vy?: number;
  vz: number;
  damage: number;
  splashRadius: number;
  slowDuration: number;
  life: number;
  fromPlayer: boolean;
  color: number;
}

interface ActiveEnemy {
  id: number;
  kind: 'convoy' | 'drone' | 'jammer' | 'interceptor' | 'boss';
  bundle: EnemyMeshBundle;
  x: number;
  z: number;
  vx: number;
  vz: number;
  heading: number;
  hp: number;
  maxHp: number;
  speed: number;
  fireCooldown: number;
  telegraphTimer: number;
  slowTimer: number;
  hitFlashTimer: number;
  patrolIndex: number;
  radius: number;
  rider?: StreetRider | null;
}

interface ActiveBarricade {
  mesh: THREE.Group;
  x: number;
  z: number;
  hp: number;
}

interface Particle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  scaleStart: number;
  scaleEnd: number;
  gravity: number;
}

interface SkidMark {
  mesh: THREE.Mesh;
  life: number;
}

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onSaveUpdate: (save: SaveData) => void;
  onRequestModal: (modal: 'garage' | 'map' | 'pause' | 'photo' | 'vendor' | 'controls') => void;
  onModeChange: (mode: GameMode) => void;
}

// Reusable scratch math objects (Zero GC inside animation loop)
const _vecA = new THREE.Vector3();
const _vecB = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _tilt = new THREE.Quaternion();
const _colorTmp = new THREE.Color();

/** First-person hold per weapon: hip x, y, z; aimed y, z; aimed field of view. */
const VIEW: Record<OnFootWeaponId, [number, number, number, number, number, number]> = {
  baretta9: [0.1, -0.13, -0.42, -0.0655, -0.4, 55],
  glizzy19: [0.1, -0.13, -0.42, -0.069, -0.4, 55],
  mozzburg300: [0.12, -0.16, -0.36, -0.094, -0.3, 52],
  mini14_223: [0.12, -0.17, -0.36, -0.1065, -0.28, 45],
  black_draco_762: [0.12, -0.17, -0.36, -0.1125, -0.3, 45],
  stampede_3030: [0.12, -0.15, -0.34, -0.092, -0.3, 45],
  winchesstar300: [0.12, -0.17, -0.34, -0.19, -0.3, 20],
  rpeeg: [0.15, -0.2, -0.3, -0.17, -0.3, 45],
  carbine223: [0.12, -0.17, -0.36, -0.1065, -0.28, 45],
  mini14_wood: [0.12, -0.17, -0.36, -0.086, -0.28, 45],
};
/** Height above which a shot passes over. */
const ENEMY_TOP = { convoy: 3.4, interceptor: 2.6, drone: 4.2, jammer: 9, boss: 6 };
/** Lines up the sun in the sky picture with the downtown sunlight. */
const SUN_TURN = -Math.atan2(51, 72);

/** How long the first-person muzzle flash shows: about six frames, long enough to see and to show on a phone video. */
const FLASH_SECONDS = 0.1;

export class ChinookGameEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private textures: ProceduralTextureSet;
  private audio: AlpineAudioSynth;

  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private rimLight: THREE.DirectionalLight;

  private builtMap!: BuiltCalgaryMap;
  private vehicleRig!: VehicleRig;
  private onFootRig!: OnFootPlayerRig;
  private physics = new VehiclePhysicsController();

  // On-Foot Character & WEAPONS-SPECS.md State
  private isOnFoot = false;
  private footX = 0;
  private footZ = 0;
  private footHeading = 0;
  private footWalkPhase = 0;
  private onFootAmmoMap: Record<OnFootWeaponId, number> = {
    baretta9: 12,
    glizzy19: 18,
    mozzburg300: 8,
    mini14_223: 21,
    black_draco_762: 32,
    stampede_3030: 6,
    winchesstar300: 5,
    rpeeg: 1,
    carbine223: 21,
    mini14_wood: 18,
  };
  private onFootFireCooldown = 0;
  private reloadTimer = 0;
  private dodgeCooldown = 0;
  private dodgeVelX = 0;
  private dodgeVelZ = 0;

  // GTA Camera Mode & Wanted Police Chase State
  /** Each has its own view: the car starts in the chase view, a person on foot in first person. */
  private carView: CameraViewMode = 'chase';
  private footView: CameraViewMode = 'hood';
  private get cameraMode(): CameraViewMode {
    return this.isOnFoot ? this.footView : this.carView;
  }
  private set cameraMode(view: CameraViewMode) {
    if (this.isOnFoot) this.footView = view;
    else this.carView = view;
  }
  // First person
  private aimPitch = 0;
  private sizeWatch: ResizeObserver;
  private aiming = false;
  private aimBlend = 0;
  private recoil = 0;
  /** How the car leans to fit the slope it is on, eased so bumps don't jitter. */
  private readonly carTilt = new THREE.Quaternion();
  /** Ground height under the camera's target, eased. */
  private camGround = 0;
  /** Seconds left on the muzzle flash. Kept apart from recoil so the flash can stay up long enough to see without changing the kick. */
  private flashTimer = 0;
  private lookPointer: { id: number; x: number; y: number } | null = null;
  private lockRefused = false;
  private readonly viewScene = new THREE.Scene();
  private readonly viewCamera = new THREE.PerspectiveCamera(50, 1, 0.02, 6);
  private viewModel: { id: OnFootWeaponId; group: THREE.Group; muzzle: THREE.Object3D } | null = null;
  private readonly scopeView = new THREE.Group();
  /** First-person muzzle flash: one soft glow facing the shooter and two along the barrel. Texture made with the Airogel generator. */
  private readonly muzzleFlash = (() => {
    const flash = new THREE.Group();
    const map = new THREE.TextureLoader().load('/assets/fx/muzzle-flash.webp');
    map.colorSpace = THREE.SRGBColorSpace;
    const glow = new THREE.MeshBasicMaterial({ map, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    flash.add(new THREE.Mesh(new THREE.PlaneGeometry(0.12, 0.12), glow));
    for (const turn of [0, Math.PI / 2]) {
      const plume = new THREE.Mesh(new THREE.PlaneGeometry(0.07, 0.17).rotateX(-Math.PI / 2).translate(0, 0, -0.065), glow);
      plume.rotation.z = turn;
      flash.add(plume);
    }
    return flash;
  })();
  // Shared by every tracer, spark and skid mark of a colour, so firing allocates no materials
  private readonly flatMats = new Map<number, THREE.MeshBasicMaterial>();
  private readonly skidMat = new THREE.MeshBasicMaterial({ color: 0x161b20, transparent: true, opacity: 0.42, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  // Render resolution follows the frame rate
  private resolution = 1;
  private frameCount = 0;
  private frameTime = 0;
  private raiseAfter = 0;
  private aimFov = 68;
  private footSpeed = 0;
  private roomEnv!: THREE.Texture;
  private skyEnv: THREE.Texture | null = null;
  private skyMap: THREE.Texture | null = null;
  private camFollowYaw = -Math.PI / 2;
  private camLookX = 0;
  private camLookY = 1.4;
  private camLookZ = 0;
  private wantedLevel = 0;
  private wantedDecayTimer = 0;
  private policeSpawnCooldown = 0;
  private trafficCars: TrafficCar[] = [];

  // Cinematic Photo Mode Free-Orbit & Post-Processing State
  private photoPipeline!: PhotoModePipeline;
  private photoMode = false;
  private photoSettings: PhotoSettings = { ...DEFAULT_PHOTO_SETTINGS };
  private photoYaw = 0.72;
  private photoPitch = 0.28;
  private photoDist = 20;
  private photoTargetX = 0;
  private photoTargetY = 1.6;
  private photoTargetZ = 0;
  private curPhotoYaw = 0.72;
  private curPhotoPitch = 0.28;
  private curPhotoDist = 20;
  private curPhotoTargetX = 0;
  private curPhotoTargetY = 1.6;
  private curPhotoTargetZ = 0;
  private photoDragging = false;
  private photoLastPointerX = 0;
  private photoLastPointerY = 0;
  private photoActivePointers = new Map<number, { x: number; y: number }>();
  private photoPinchStartDist = 0;
  private photoPinchStartZoom = 20;
  private savedGameplayFov = 27;

  // Guidance compass arrow orbiting player + objective beacon
  private compassArrow: THREE.Group;
  private objectiveBeacon: THREE.Group;
  private snowPoints: THREE.Points;

  private save: SaveData;
  private mode: GameMode = 'title';
  private paused = false;

  private playerHp = 120;
  private playerMaxHp = 120;
  private isWrecked = false;
  private wreckTimer = 0;

  private weaponCooldown = 0;
  private hitstopTimer = 0;
  private shakeIntensity = 0;
  private titleOrbitAngle = 0.7;

  // Input tracking (held vs edge-triggered)
  private keys = new Set<string>();
  private pointerDown = false;
  // Android / mobile virtual touch inputs (arrows for driving, analog joystick for walking)
  private virtualThrottle = 0;
  private virtualSteer = 0;
  private virtualHandbrake = false;
  private virtualBoost = false;
  private virtualMoveX = 0; // -1 left .. +1 right
  private virtualMoveY = 0; // -1 back .. +1 forward
  private virtualSprint = false;
  private virtualDodgeRequested = false;
  private virtualFire = false;
  private virtualLookX = 0; // -1 left .. +1 right
  private virtualLookY = 0; // -1 down .. +1 up

  // Dynamic gameplay entities
  private projectiles: Projectile[] = [];
  private enemies: ActiveEnemy[] = [];
  private barricades: ActiveBarricade[] = [];
  private particles: Particle[] = [];
  private skidMarks: SkidMark[] = [];
  private nextEnemyId = 1;

  // Active Job or Op state
  private activeJob: {
    spec: JobSpec;
    progress: number;
    timeRemaining: number;
    targetPos: [number, number] | null;
    driftAccumulated: number;
  } | null = null;

  private activeOp: {
    spec: OpSpec;
    defeated: number;
    totalTargets: number;
  } | null = null;

  // Vendor job in downtown Calgary: a list of real places to reach
  private cityJob: { plan: CityJobPlan; index: number; time: number; load: number; done: number; vendor?: CityVendor } | null = null;
  private pursuitDist: Float64Array | null = null;
  private pursuitTimer = 0;
  private route: Point[] | null = null;
  private routeTimer = 0;

  private toastCounter = 0;
  private activeToast: { text: string; tone: 'cash' | 'warn' | 'info' | 'op'; id: number; timer: number } | null = null;

  private frameId = 0;
  private lastTimestamp = 0;
  private hudEmitAccum = 0;
  private skidSpawnAccum = 0;
  private disposed = false;

  // Shared particle & projectile geometries
  private particleGeo = new THREE.OctahedronGeometry(0.16, 0);
  private skidGeo = new THREE.PlaneGeometry(0.42, 1.35);
  private projectileGeo = new THREE.CapsuleGeometry(0.035, 0.9, 3, 8).rotateX(Math.PI / 2);
  private railGeo = new THREE.CapsuleGeometry(0.05, 2.2, 3, 8).rotateX(Math.PI / 2);

  constructor(container: HTMLElement, callbacks: EngineCallbacks) {
    this.container = container;
    this.callbacks = callbacks;
    this.save = loadSaveData();
    this.audio = new AlpineAudioSynth();

    // Detect software WebGL strictly from renderer string
    this.isSoftwareGl = (() => {
      const probeCanvas = document.createElement('canvas');
      const gl = probeCanvas.getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);

    container.innerHTML = '';
    container.appendChild(this.renderer.domElement);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';

    this.scene = new THREE.Scene();

    // Studio RoomEnvironment reflection map via PMREMGenerator on every device
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.roomEnv = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.roomEnv;
    pmrem.dispose();

    // Crisp low-FOV isometric perspective camera
    const aspect = (container.clientWidth || window.innerWidth) / Math.max(1, container.clientHeight || window.innerHeight);
    this.camera = new THREE.PerspectiveCamera(27, aspect, 1, 1200);

    // 3-Point Warm/Cool Alpine Daylight Rig
    this.hemiLight = new THREE.HemisphereLight(0x9ec5eb, 0x4c584e, 0.95);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xffdfa8, 1.85);
    this.sunLight.position.set(45, 72, 32);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.width = 2048;
    this.sunLight.shadow.mapSize.height = 2048;
    const d = 62;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 700;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.03;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.rimLight = new THREE.DirectionalLight(0x8ec4eb, 0.45);
    this.rimLight.position.set(-48, 32, -45);
    this.scene.add(this.rimLight);

    this.textures = createProceduralTextures(this.renderer);

    // The weapon in first person is drawn over the finished picture with its own camera, so it never pokes through walls
    const viewSun = new THREE.DirectionalLight(0xffe0b0, 2.2);
    viewSun.position.set(-2, 3, 1.5);
    this.muzzleFlash.visible = false;
    // Telescopic sight: black round the eyepiece, with fine cross hairs
    const black = new THREE.MeshBasicMaterial({ color: 0x000000, depthTest: false });
    const eyepiece = new THREE.Mesh(new THREE.RingGeometry(0.044, 1, 64), black);
    this.scopeView.add(eyepiece, new THREE.Mesh(new THREE.PlaneGeometry(0.09, 0.0002), black), new THREE.Mesh(new THREE.PlaneGeometry(0.0002, 0.09), black));
    this.scopeView.position.z = -0.11;
    this.scopeView.visible = false;
    this.viewCamera.add(this.scopeView);
    this.viewScene.add(viewSun, new THREE.HemisphereLight(0xbcd4ee, 0x5a4a3a, 0.7), this.viewCamera);
    this.viewScene.environment = this.roomEnv;
    this.loadSky();
    for (const m of allSurfaces()) for (const t of [m.map, m.normalMap, m.roughnessMap]) if (t) this.preload(t);

    // Build floating golden waypoint beacon & vehicle compass pointer
    this.objectiveBeacon = this.createObjectiveBeacon();
    this.objectiveBeacon.visible = false;
    this.scene.add(this.objectiveBeacon);

    this.compassArrow = this.createCompassArrow();
    this.compassArrow.visible = false;
    this.scene.add(this.compassArrow);

    // Gentle falling alpine snow flurries
    this.snowPoints = this.createSnowSystem();
    this.scene.add(this.snowPoints);

    // Load initial Calgary map, hero vehicle & on-foot character rig
    this.loadMap(this.save.currentMap, false);
    this.rebuildPlayerVehicle();
    this.rebuildOnFootRig();
    this.recomputePlayerStats(true);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Initialize Photo Mode GPU post-processing pipeline (Bokeh DOF + Color Grade)
    this.photoPipeline = new PhotoModePipeline(
      this.renderer,
      this.scene,
      this.camera,
      this.isSoftwareGl,
    );

    // Event bindings
    window.addEventListener('resize', this.handleResize);
    // In-app browsers slide their bars in and out without a window resize
    this.sizeWatch = new ResizeObserver(this.handleResize);
    this.sizeWatch.observe(container);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
    this.renderer.domElement.addEventListener('pointerdown', this.handlePointerDown);
    this.renderer.domElement.addEventListener('contextmenu', this.handleContextMenu);
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);
    window.addEventListener('pointercancel', this.handlePointerUp);
    this.renderer.domElement.addEventListener('wheel', this.handleWheel, { passive: false });
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost);

    this.callbacks.onSaveUpdate({ ...this.save });
    this.emitHud();

    this.lastTimestamp = performance.now();
    this.tick();
  }

  private createObjectiveBeacon(): THREE.Group {
    const g = new THREE.Group();
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xf4a83b,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(new THREE.RingGeometry(4.2, 5.1, 32), ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.22;
    g.add(ring);

    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xffc864,
      transparent: true,
      opacity: 0.24,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 2.2, 24, 16, 1, true), beamMat);
    beam.position.y = 12;
    g.add(beam);

    const diamond = new THREE.Mesh(
      new THREE.OctahedronGeometry(1.15, 0),
      new THREE.MeshStandardMaterial({
        color: 0xffc864,
        emissive: 0xe89b3c,
        emissiveIntensity: 1.4,
        roughness: 0.25,
      }),
    );
    diamond.position.y = 4.6;
    diamond.name = 'beaconDiamond';
    g.add(diamond);
    return g;
  }

  private createCompassArrow(): THREE.Group {
    const g = new THREE.Group();
    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(0.62, 1.5, 4),
      new THREE.MeshBasicMaterial({ color: 0xf5b041 }),
    );
    cone.rotation.x = -Math.PI / 2;
    cone.position.set(0, 0.7, -4.6);
    g.add(cone);
    return g;
  }

  private createSnowSystem(): THREE.Points {
    const count = 360;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 180;
      positions[i * 3 + 1] = Math.random() * 44;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 180;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xffffff,
      size: 0.42,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    });
    return new THREE.Points(geo, mat);
  }

  // =========================================================================
  // PUBLIC API FOR REACT SHELL & MODALS
  // =========================================================================

  public getSave(): SaveData {
    return this.save;
  }

  public startGame(): void {
    this.audio.unlock();
    this.mode = 'playing';
    this.paused = false;
    this.callbacks.onModeChange('playing');
    this.showToast('Controls: Phone menu or H', 'info');
    this.emitHud();
  }

  public isSoftwareRenderer(): boolean {
    return this.isSoftwareGl;
  }

  public enterPhotoMode(initialSettings?: PhotoSettings): void {
    if (this.photoMode) return;
    this.photoMode = true;
    this.paused = true;
    this.pointerDown = false;
    this.photoDragging = false;
    this.photoActivePointers.clear();
    if (initialSettings) {
      this.photoSettings = { ...initialSettings };
    }
    this.savedGameplayFov = this.camera.fov;
    this.resetPhotoCamera(true);
    this.photoPipeline.applySettings(this.photoSettings, performance.now() * 0.001);
    this.audio.updateContinuous(0, 0, false, false);
  }

  public exitPhotoMode(): void {
    if (!this.photoMode) return;
    this.photoMode = false;
    this.paused = false;
    this.photoDragging = false;
    this.photoActivePointers.clear();
    this.photoPipeline.setInactive();
    this.camera.fov = this.savedGameplayFov;
    this.camera.updateProjectionMatrix();
  }

  public updatePhotoSettings(settings: PhotoSettings): void {
    this.photoSettings = { ...settings };
    if (this.photoMode) {
      this.camera.fov = settings.fov;
      this.camera.updateProjectionMatrix();
      this.photoPipeline.applySettings(this.photoSettings, performance.now() * 0.001);
    }
  }

  public resetPhotoCamera(snap = false): void {
    const px = this.getActivePlayerX();
    const pz = this.getActivePlayerZ();
    const heading = this.getActivePlayerHeading();
    // Hero front-3/4 cinematic framing angled gracefully across the vehicle / character
    this.photoTargetX = px;
    this.photoTargetY = this.isOnFoot ? 1.55 : 1.35;
    this.photoTargetZ = pz;
    this.photoYaw = heading + 0.68;
    this.photoPitch = this.isOnFoot ? 0.16 : 0.24;
    this.photoDist = this.isOnFoot ? 9.5 : 16.5;

    if (snap) {
      this.curPhotoTargetX = this.photoTargetX;
      this.curPhotoTargetY = this.photoTargetY;
      this.curPhotoTargetZ = this.photoTargetZ;
      this.curPhotoYaw = this.photoYaw;
      this.curPhotoPitch = this.photoPitch;
      this.curPhotoDist = this.photoDist;
      this.applyPhotoCameraTransform();
    }
  }

  public autoFocusPhotoCamera(): number {
    const px = this.getActivePlayerX();
    const py = this.isOnFoot ? 1.5 : 1.2;
    const pz = this.getActivePlayerZ();
    const dist = Math.hypot(
      this.camera.position.x - px,
      this.camera.position.y - py,
      this.camera.position.z - pz,
    );
    const clamped = Math.max(4, Math.min(120, Number(dist.toFixed(1))));
    this.photoSettings.focusDistance = clamped;
    if (this.photoMode) {
      this.photoPipeline.applySettings(this.photoSettings, performance.now() * 0.001);
    }
    return clamped;
  }

  public adjustPhotoZoom(delta: number): void {
    this.photoDist = Math.max(4, Math.min(110, this.photoDist + delta));
  }

  public capturePhotoScreenshot(): string {
    this.audio.unlock();
    this.audio.playCameraShutter();
    this.applyPhotoCameraTransform();
    this.camera.fov = this.photoSettings.fov;
    this.camera.updateProjectionMatrix();
    return this.photoPipeline.captureScreenshot(this.photoSettings);
  }

  public setVirtualDriveInput(partial: {
    throttle?: number;
    steer?: number;
    handbrake?: boolean;
    boost?: boolean;
  }): void {
    this.audio.unlock();
    if (partial.throttle !== undefined) {
      this.virtualThrottle = Math.max(-1, Math.min(1, partial.throttle));
    }
    if (partial.steer !== undefined) {
      this.virtualSteer = Math.max(-1, Math.min(1, partial.steer));
    }
    if (partial.handbrake !== undefined) {
      this.virtualHandbrake = partial.handbrake;
    }
    if (partial.boost !== undefined) {
      this.virtualBoost = partial.boost;
    }
  }

  public setVirtualMoveVector(x: number, y: number): void {
    this.audio.unlock();
    const mag = Math.hypot(x, y);
    if (mag > 1) {
      this.virtualMoveX = x / mag;
      this.virtualMoveY = y / mag;
    } else {
      this.virtualMoveX = x;
      this.virtualMoveY = y;
    }
  }

  /** Right stick on foot: turns the player, and tilts the view in first person. */
  public setVirtualLook(x: number, y: number): void {
    this.virtualLookX = Math.max(-1, Math.min(1, x));
    this.virtualLookY = Math.max(-1, Math.min(1, y));
  }

  public setVirtualFire(active: boolean): void {
    if (active) this.audio.unlock();
    this.virtualFire = active;
  }

  public setVirtualSprint(active: boolean): void {
    this.virtualSprint = active;
  }

  public triggerVirtualDodge(): void {
    this.audio.unlock();
    this.virtualDodgeRequested = true;
  }

  private clearVirtualInputs(): void {
    this.virtualThrottle = 0;
    this.virtualSteer = 0;
    this.virtualHandbrake = false;
    this.virtualBoost = false;
    this.virtualMoveX = 0;
    this.virtualMoveY = 0;
    this.virtualSprint = false;
    this.virtualDodgeRequested = false;
    this.virtualFire = false;
    this.virtualLookX = 0;
    this.virtualLookY = 0;
  }

  public setPaused(paused: boolean): void {
    this.paused = paused;
    if (paused) {
      this.keys.clear();
      this.pointerDown = false;
      this.clearVirtualInputs();
      this.audio.updateContinuous(0, 0, false, false);
    }
  }

  public toggleMute(): void {
    this.audio.unlock();
    this.audio.setMuted(!this.audio.muted);
    this.emitHud();
  }

  /** True if a map can be built now. If not, fetches its city data and then calls `go`. */
  private ready(mapId: MapId, go: () => void): boolean {
    if (!isCityMap(mapId) || getCity(mapId)) return true;
    const name = getMapInfo(mapId).name;
    this.showToast(`Travelling to ${name}...`, 'info');
    this.emitHud();
    fetchCity(mapId).then(
      () => !this.disposed && go(),
      () => {
        if (this.disposed) return;
        this.showToast(`Could not load ${name}. Check your connection and try again.`, 'warn');
        this.emitHud();
      },
    );
    return false;
  }

  public switchMap(mapId: MapId): void {
    if (!this.ready(mapId, () => this.switchMap(mapId))) return;
    this.loadMap(mapId, true);
    this.save.currentMap = mapId;
    this.commitSave();
    const info = getMapInfo(mapId);
    this.showToast(`Arrived in ${info.name}`, 'info');
    this.emitHud();
  }

  /** Start over at a map's own start, or at a place inside it (the Spawn button). */
  public spawnAt(mapId: MapId, place: 'start' | 'mountain' = 'start'): void {
    if (!this.ready(mapId, () => this.spawnAt(mapId, place))) return;
    this.clearMissions();
    this.loadMap(mapId, true);
    this.save.currentMap = mapId;
    let name = getMapInfo(mapId).name;
    const town = place === 'mountain' ? this.builtMap.garages?.[0] : undefined;
    if (town) {
      // Out front of the mountain town's garage, facing back down the highway
      this.physics.reset(town[0] + 14, town[1], -Math.PI / 2);
      this.camFollowYaw = this.physics.heading;
      [this.camLookX, this.camLookZ] = [this.physics.x, this.physics.z];
      this.vehicleRig?.root.position.set(this.physics.x, this.groundAt(this.physics.x, this.physics.z), this.physics.z);
      name = 'the mountain town';
    }
    this.commitSave();
    this.showToast(`Spawned in ${name}`, 'info');
    this.emitHud();
  }

  public selectOrBuyVehicle(vehicleId: VehicleId): boolean {
    const spec = getVehicleSpec(vehicleId);
    const owned = ownsVehicle(this.save, vehicleId);
    if (!owned) {
      if (spec.id !== vehicleId || marketCarSpec(vehicleId)) return false; // marketplace cars are bought there
      if (this.save.cash < spec.price || this.save.rep < spec.repRequired) return false;
      this.save.cash -= spec.price;
      this.save.ownedVehicles.push(vehicleId);
      this.audio.playCashReward();
      this.showToast(`Purchased ${spec.name}`, 'cash');
    }
    this.save.equippedVehicle = vehicleId;
    this.rebuildPlayerVehicle();
    this.recomputePlayerStats(true);
    this.commitSave();
    return true;
  }

  public setVehiclePaint(hex: string): void {
    this.save.vehiclePaint[this.save.equippedVehicle] = hex;
    this.vehicleRig.setPaintColor(hex);
    this.commitSave();
  }

  public buyUpgrade(key: UpgradeKey): boolean {
    const spec = UPGRADES.find((u) => u.key === key);
    if (!spec) return false;
    const current = this.save.upgrades[key];
    if (current >= spec.maxLevel) return false;
    const cost = getUpgradeCost(spec, current);
    if (this.save.cash < cost) return false;
    this.save.cash -= cost;
    this.save.upgrades[key] = current + 1;
    this.recomputePlayerStats(true);
    this.audio.playCashReward();
    this.showToast(`${spec.name} upgraded to Lv.${current + 1}`, 'cash');
    this.commitSave();
    return true;
  }

  /** Fit a bolt-on part to the equipped vehicle. Each part fits once per vehicle. */
  public buyAftermarketPart(partId: AftermarketPartId): boolean {
    const part = getAftermarketPartSpec(partId);
    const vehicleId = this.save.equippedVehicle;
    const fitted = this.save.aftermarketParts[vehicleId] ?? [];
    if (fitted.includes(partId)) return false;
    const shopSpec = UPGRADES.find((u) => u.key === part.stat);
    if (!shopSpec) return false;
    const cap = shopSpec.maxLevel + AFTERMARKET_TIER_CAP_OVER_MAX;
    if (effectiveUpgradeLevels(this.save, vehicleId)[part.stat] >= cap) return false;
    if (this.save.cash < part.price) return false;
    this.save.cash -= part.price;
    this.save.aftermarketParts[vehicleId] = [...fitted, partId];
    this.recomputePlayerStats(false);
    this.audio.playCashReward();
    this.showToast(`Fitted ${part.name}`, 'cash');
    this.commitSave();
    return true;
  }

  public selectOrBuyWeapon(weaponId: WeaponId): boolean {
    const spec = getWeaponSpec(weaponId);
    const owned = this.save.ownedWeapons.includes(weaponId);
    if (!owned) {
      if (this.save.cash < spec.price || this.save.rep < spec.repRequired) return false;
      this.save.cash -= spec.price;
      this.save.ownedWeapons.push(weaponId);
      this.audio.playCashReward();
      this.showToast(`Mounted ${spec.name}`, 'cash');
    }
    this.save.equippedWeapon = weaponId;
    this.vehicleRig.setWeaponVisual(weaponId);
    this.commitSave();
    return true;
  }

  public repairVehicle(): void {
    this.recomputePlayerStats(true);
    this.isWrecked = false;
    this.clearWantedLevel();
    this.audio.playComboChime(3);
    this.showToast('Pay \'n\' Spray Complete — Hull 100% & Wanted Level Cleared', 'info');
    this.emitHud();
  }

  public toggleCameraMode(): void {
    const order: CameraViewMode[] = ['chase', 'hood', 'iso'];
    const nextIdx = (order.indexOf(this.cameraMode) + 1) % order.length;
    this.cameraMode = order[nextIdx];
    this.camFollowYaw = this.getActivePlayerHeading();
    const label =
      this.cameraMode === 'chase'
        ? 'Camera: Follow View (C)'
        : this.cameraMode === 'hood'
          ? this.isOnFoot
            ? 'First Person: mouse or drag to look, right-click to aim (C)'
            : 'Camera: Hood / Driver View (C)'
          : 'Camera: Classic Isometric View (C)';
    this.showToast(label, 'info');
    this.emitHud();
  }

  private findSafeExitSpot(): { x: number; z: number } {
    const h = this.physics.heading;
    const rightX = Math.cos(h);
    const rightZ = -Math.sin(h);
    const fwdX = -Math.sin(h);
    const fwdZ = -Math.cos(h);

    // Prefer driver door (left), then passenger door (right), rear bumper, front bumper
    const candidates: Array<[number, number]> = [
      [this.physics.x - rightX * 3.1, this.physics.z - rightZ * 3.1],
      [this.physics.x + rightX * 3.1, this.physics.z + rightZ * 3.1],
      [this.physics.x - fwdX * 4.2, this.physics.z - fwdZ * 4.2],
      [this.physics.x + fwdX * 4.2, this.physics.z + fwdZ * 4.2],
    ];

    const playerR = 0.95;
    for (const [cx, cz] of candidates) {
      if (this.builtMap.city ? this.builtMap.city.blocked(cx, cz, playerR) : Math.hypot(cx, cz) > this.builtMap.worldRadius - 4) continue;
      let blocked = false;
      for (const box of this.builtMap.colliders) {
        if (
          cx > box.minX - playerR &&
          cx < box.maxX + playerR &&
          cz > box.minZ - playerR &&
          cz < box.maxZ + playerR
        ) {
          blocked = true;
          break;
        }
      }
      if (!blocked) {
        return { x: cx, z: cz };
      }
    }
    return { x: candidates[0][0], z: candidates[0][1] };
  }

  public toggleExitEnterVehicle(): void {
    if (this.mode !== 'playing' || this.paused || this.isWrecked) return;
    this.audio.unlock();

    if (!this.isOnFoot) {
      // Exit vehicle to nearest clear door side
      this.isOnFoot = true;
      const spot = this.findSafeExitSpot();
      this.footX = spot.x;
      this.footZ = spot.z;
      this.footHeading = this.physics.heading;
      this.camFollowYaw = this.footHeading;
      this.footWalkPhase = 0;
      this.dodgeVelX = 0;
      this.dodgeVelZ = 0;
      this.onFootRig.root.position.set(this.footX, this.groundAt(this.footX, this.footZ), this.footZ);
      this.onFootRig.root.rotation.y = this.footHeading;
      this.onFootRig.root.visible = true;
      this.audio.updateContinuous(0, 0, false, false);

      const activeSpec = getOnFootWeaponSpec(this.save.equippedOnFootWeapon);
      this.showToast(`Exited Vehicle — Wielding ${activeSpec.name} (E/V Re-Enter · 1–7 Guns)`, 'info');
      this.emitHud();
      return;
    }

    // Attempt to re-enter parked personal vehicle
    const distToOwnCar = Math.hypot(this.footX - this.physics.x, this.footZ - this.physics.z);
    if (distToOwnCar <= 9.5) {
      this.isOnFoot = false;
      this.onFootRig.root.visible = false;
      this.reloadTimer = 0;
      this.camFollowYaw = this.physics.heading;
      this.showToast('Entered Vehicle — Ready to Drive (C Switch View · E/V Exit)', 'info');
      this.emitHud();
      return;
    }

    // GTA Carjacking: check nearby civilian traffic cars!
    let nearestIdx = -1;
    let nearestDist = 8.6;
    for (let i = 0; i < this.trafficCars.length; i++) {
      const tc = this.trafficCars[i];
      if (tc.isPolice) continue;
      const d = Math.hypot(tc.x - this.footX, tc.z - this.footZ);
      if (d < nearestDist) {
        nearestDist = d;
        nearestIdx = i;
      }
    }

    if (nearestIdx >= 0) {
      const stolen = this.trafficCars[nearestIdx];
      this.scene.remove(stolen.rig.group);
      this.trafficCars.splice(nearestIdx, 1);

      this.physics.reset(stolen.x, stolen.z, stolen.heading);
      this.vehicleRig.root.position.set(this.physics.x, this.groundAt(this.physics.x, this.physics.z), this.physics.z);
      this.vehicleRig.root.rotation.y = this.physics.heading;
      this.vehicleRig.setPaintColor(stolen.colorHex);
      if (!marketCarSpec(this.save.equippedVehicle)) this.save.vehiclePaint[this.save.equippedVehicle] = stolen.colorHex;

      this.isOnFoot = false;
      this.onFootRig.root.visible = false;
      this.reloadTimer = 0;
      this.camFollowYaw = this.physics.heading;
      this.addWantedStar(1, 'Vehicle Commandeered — Police Alerted!');
      this.commitSave();
      return;
    }

    this.showToast('Walk closer to your parked car or street traffic to enter (E / V)', 'warn');
  }

  public selectOrBuyOnFootWeapon(weaponId: OnFootWeaponId): boolean {
    const spec = getOnFootWeaponSpec(weaponId);
    const owned = ownsFootWeapon(this.save, weaponId);
    if (!owned) {
      if (spec.marketOnly || this.save.cash < spec.price) return false;
      this.save.cash -= spec.price;
      this.save.ownedOnFootWeapons.push(weaponId);
      this.onFootAmmoMap[weaponId] = spec.magSize;
      this.audio.playCashReward();
      this.showToast(
        spec.betaFree && spec.price === 0
          ? `Claimed ${spec.name} (FREE · Beta)`
          : `Purchased ${spec.name} (${spec.magSize}-rd mag)`,
        'cash',
      );
    }
    this.save.equippedOnFootWeapon = weaponId;
    this.reloadTimer = 0;
    this.onFootRig.setWeaponVisual(weaponId);
    if (this.isOnFoot) {
      this.showToast(`Equipped ${spec.name}`, 'info');
    }
    this.commitSave();
    return true;
  }

  public cycleOnFootWeapon(): void {
    const owned = ON_FOOT_WEAPONS.filter((w) => ownsFootWeapon(this.save, w.id));
    if (owned.length <= 1) return;
    const idx = owned.findIndex((w) => w.id === this.save.equippedOnFootWeapon);
    const next = owned[(idx + 1) % owned.length];
    this.selectOrBuyOnFootWeapon(next.id);
  }

  public buyTeflonArmour(): boolean {
    if (this.save.hasTeflonArmour) return false;
    if (this.save.cash < TEFLON_ARMOUR_SPEC.cashPrice) return false;
    this.save.cash -= TEFLON_ARMOUR_SPEC.cashPrice;
    this.save.hasTeflonArmour = true;
    this.onFootRig.setTeflonVisible(true);
    this.audio.playCashReward();
    this.showToast('Teflon Armour Equipped (-32% Incoming Damage)', 'cash');
    this.commitSave();
    return true;
  }

  public reloadOnFootWeapon(): void {
    if (!this.isOnFoot || this.reloadTimer > 0) return;
    const spec = getOnFootWeaponSpec(this.save.equippedOnFootWeapon);
    const cur = this.onFootAmmoMap[spec.id] ?? spec.magSize;
    if (cur >= spec.magSize) return;
    this.reloadTimer = spec.reloadTime;
    this.audio.playReload();
    this.showToast(`Reloading ${spec.name}...`, 'info');
    this.emitHud();
  }

  public startJob(jobId: string): void {
    const spec = JOBS.find((j) => j.id === jobId);
    if (!spec || !this.ready(spec.mapId, () => this.startJob(jobId))) return;
    if (this.save.currentMap !== spec.mapId) {
      this.loadMap(spec.mapId, true);
      this.save.currentMap = spec.mapId;
      this.commitSave();
    }
    this.clearMissions();
    this.recomputePlayerStats(true);

    let firstTarget: [number, number] | null = null;
    let timeLimit = spec.timeLimit;
    if (spec.kind === 'delivery' || spec.kind === 'courier') {
      firstTarget = this.pickFarWaypoint();
      // Real streets are longer: each stop earns the time it takes to drive there.
      if (this.builtMap.city) timeLimit = 15 + this.legSeconds(firstTarget);
      this.objectiveBeacon.visible = true;
      this.objectiveBeacon.position.set(firstTarget[0], 0, firstTarget[1]);
    } else if (spec.kind === 'barricade_clear') {
      this.spawnBarricades(spec.targetCount);
    }

    this.activeJob = {
      spec,
      progress: 0,
      timeRemaining: timeLimit,
      targetPos: firstTarget,
      driftAccumulated: 0,
    };
    this.audio.playComboChime(2);
    this.showToast(`Job Active: ${spec.title}`, 'info');
    this.emitHud();
  }

  public startOp(opId: string): boolean {
    const spec = OPS.find((o) => o.id === opId);
    if (!spec) return false;
    if (this.save.rep < spec.repRequired) return false;
    if (!this.ready(spec.mapId, () => this.startOp(opId))) return true;

    if (this.save.currentMap !== spec.mapId) {
      this.loadMap(spec.mapId, true);
      this.save.currentMap = spec.mapId;
      this.commitSave();
    }
    this.clearMissions();
    this.recomputePlayerStats(true);

    const pts = this.builtMap.waypoints;
    if (spec.kind === 'convoy') {
      for (let i = 0; i < spec.enemyCount; i++) {
        const pt = this.builtMap.patrolLoop[i % this.builtMap.patrolLoop.length];
        this.spawnEnemy('convoy', pt[0] + i * 8, pt[1] + i * 5, i % this.builtMap.patrolLoop.length);
      }
    } else if (spec.kind === 'jammers') {
      for (let i = 0; i < spec.enemyCount; i++) {
        const pt = pts[(i * 2) % pts.length];
        this.spawnEnemy('jammer', pt[0], pt[1], 0);
        // Escort drone for every second jammer
        if (i % 2 === 0) {
          this.spawnEnemy('drone', pt[0] + 9, pt[1] - 7, 0);
        }
      }
    } else if (spec.kind === 'siege') {
      for (let i = 0; i < spec.enemyCount; i++) {
        const pt = pts[i % pts.length];
        const kind = i % 3 === 0 ? 'drone' : 'interceptor';
        this.spawnEnemy(kind, pt[0], pt[1], i % this.builtMap.patrolLoop.length);
      }
    } else {
      // Apex Boss: Avalanche Dreadnought + 2 escort drones
      const [bx, bz] = this.builtMap.city ? this.pickFarWaypoint() : [0, -96];
      this.spawnEnemy('boss', bx, bz, 0);
      this.spawnEnemy('drone', bx - 14, bz + 6, 0);
      this.spawnEnemy('drone', bx + 14, bz + 6, 0);
    }

    this.activeOp = {
      spec,
      defeated: 0,
      totalTargets: this.enemies.length,
    };
    this.audio.playComboChime(4);
    this.showToast(`Tactical Op Active: ${spec.title}`, 'op');
    this.emitHud();
    return true;
  }

  public cancelMission(): void {
    this.clearMissions();
    this.showToast('Active contract cancelled', 'info');
    this.emitHud();
  }

  // =========================================================================
  // DOWNTOWN VENDORS & STREET JOBS
  // =========================================================================

  public getVendor(id: string): CityVendor | undefined {
    return this.builtMap.vendors?.find((v) => v.id === id);
  }

  private nearVendor(): CityVendor | null {
    const x = this.getActivePlayerX();
    const z = this.getActivePlayerZ();
    return this.builtMap.vendors?.find((v) => Math.hypot(v.stop[0] - x, v.stop[1] - z) < 8 || Math.hypot(v.x - x, v.z - z) < 7) ?? null;
  }

  public buyFood(item: FoodItem): boolean {
    if (this.save.cash < item.price) return false;
    this.save.cash -= item.price;
    this.playerHp = Math.min(this.playerMaxHp, this.playerHp + item.heal);
    this.physics.nitro = Math.min(100, this.physics.nitro + item.nitro);
    this.audio.playCashReward();
    this.showToast(`${item.name}: +${item.heal} health${item.nitro ? `, +${item.nitro}% nitro` : ''}`, 'cash');
    this.commitSave();
    return true;
  }

  public tradeStreetGood(vendorId: string, good: StreetGood, buying: boolean): boolean {
    const bag = this.save.marketInventory;
    const price = streetPrice(vendorId, good);
    if (buying) {
      const carried = STREET_GOODS.reduce((n, g) => n + (bag[g.id] ?? 0), 0);
      if (this.save.cash < price.buy || carried >= STREET_CARRY_LIMIT) return false;
      this.save.cash -= price.buy;
      bag[good.id] = (bag[good.id] ?? 0) + 1;
    } else {
      if (!bag[good.id]) return false;
      this.save.cash += price.sell;
      if (--bag[good.id] <= 0) delete bag[good.id];
    }
    this.audio.playCashReward();
    this.showToast(buying ? `Bought ${good.name} (-${price.buy} Silver)` : `Sold ${good.name} (+${price.sell} Silver)`, 'cash');
    if (Math.random() < 0.06) this.addWantedStar(1, 'Someone called in the deal!');
    this.commitSave();
    return true;
  }

  /** Buys the Black Draco from an underground market, if you don't have one already. */
  public buyUndergroundDraco(vendorId: string): boolean {
    const vendor = this.builtMap.vendors?.find((v) => v.id === vendorId);
    const id = UNDERGROUND_DRACO.weapon;
    const price = undergroundDracoPrice(vendorId);
    if (vendor?.look !== 'underground' || ownsFootWeapon(this.save, id) || this.save.cash < price) return false;
    this.save.cash -= price;
    this.save.ownedOnFootWeapons.push(id);
    this.onFootAmmoMap[id] = getOnFootWeaponSpec(id).magSize;
    this.audio.playCashReward();
    this.showToast(`Bought ${UNDERGROUND_DRACO.name} (-${price.toLocaleString()} Silver)`, 'cash');
    this.commitSave();
    return true;
  }

  public startCityJob(id: CityJobId, vendorId?: string): boolean {
    const city = this.builtMap.city;
    if (!city) return false;
    this.clearMissions();
    this.beginCityJob(id, vendorId ? this.getVendor(vendorId) : undefined, 0);
    this.audio.playComboChime(2);
    this.emitHud();
    return true;
  }

  private beginCityJob(id: CityJobId, vendor: CityVendor | undefined, done: number): void {
    const plan = planCityJob(this.builtMap.city!, id, { x: this.getActivePlayerX(), z: this.getActivePlayerZ() }, vendor);
    this.cityJob = { plan, index: 0, time: plan.seconds, load: 100, done, vendor };
    this.pointBeacon(plan.stops[0].x, plan.stops[0].z);
    this.showToast(`${plan.title}: ${plan.stops[0].label}`, 'info');
  }

  private pointBeacon(x: number, z: number): void {
    this.objectiveBeacon.visible = true;
    this.objectiveBeacon.position.set(x, this.groundAt(x, z), z);
    this.routeTimer = 0;
  }

  /** Loads that break are on board from the first pick-up, or from the start at the mill. */
  private carryingLoad(): boolean {
    return !!this.cityJob?.plan.fragile && (this.cityJob.plan.id === 'lumber' || this.cityJob.index > 0);
  }

  private legSeconds(target: [number, number]): number {
    return 12 + (Math.abs(target[0] - this.physics.x) + Math.abs(target[1] - this.physics.z)) / 12;
  }

  private updateCityJob(dt: number): void {
    const job = this.cityJob;
    if (!job) return;
    job.time -= dt;
    if (job.time <= 0) {
      this.clearMissions();
      this.showToast(`Out of time: ${job.plan.title}`, 'warn');
      return;
    }
    const stop = job.plan.stops[job.index];
    const d = Math.hypot(this.getActivePlayerX() - stop.x, this.getActivePlayerZ() - stop.z);
    if (d > (stop.rolling ? 11 : 9) || (!stop.rolling && !this.isOnFoot && this.physics.speed > 7)) return;

    job.index++;
    this.spawnBurst(stop.x, 1.5, stop.z, 0xf5b041, 10, 11, 0.5, 1.0);
    if (job.index < job.plan.stops.length) {
      const next = job.plan.stops[job.index];
      this.audio.playComboChime(job.index + 1);
      this.showToast(`${stop.done} Next: ${next.label}`, 'info');
      this.pointBeacon(next.x, next.z);
      if (job.plan.heat && job.index === 1) this.addWantedStar(job.plan.heat, stop.done);
      return;
    }
    const quick = 0.8 + 0.4 * (job.time / job.plan.seconds);
    const whole = job.plan.fragile ? 0.3 + (0.7 * job.load) / 100 : 1;
    const pay = Math.round(job.plan.pay * quick * whole);
    this.save.cash += pay;
    this.save.rep += job.plan.rep;
    this.save.jobsCompleted++;
    this.clearMissions();
    this.audio.playCashReward();
    if (job.plan.repeat) this.beginCityJob(job.plan.id, job.vendor, job.done + 1);
    this.showToast(`${stop.done}: +${pay} Silver, +${job.plan.rep} Rep${this.cityJob ? `. Next: ${this.cityJob.plan.stops[0].label}` : ''}`, 'cash');
    this.commitSave();
  }

  /** Drives a chaser along real streets, then straight at the player once nothing is in the way. */
  private chaseOnStreets(m: { x: number; z: number; heading: number; rider?: StreetRider | null }, distance: number, stopAt: number): void {
    const city = this.builtMap.city!;
    const dx = this.getActivePlayerX() - m.x;
    const dz = this.getActivePlayerZ() - m.z;
    const d = Math.hypot(dx, dz) || 0.001;
    let clear = d < 70;
    for (let s = 3; clear && s < d; s += 3) if (city.blocked(m.x + (dx / d) * s, m.z + (dz / d) * s, 1)) clear = false;
    if (clear) {
      m.rider = null;
      m.heading = Math.atan2(-dx, -dz);
      if (d > stopAt) {
        m.x += (dx / d) * distance;
        m.z += (dz / d) * distance;
      }
      return;
    }
    if (!this.pursuitDist) return;
    const choose = pursue(city, this.pursuitDist);
    if (!m.rider) {
      const first = choose(city.links[city.nearestNode(m.x, m.z)]);
      if (!first) return;
      m.rider = new StreetRider(city, first, m.x, m.z);
    }
    m.rider.advance(distance, choose);
    m.x = m.rider.x;
    m.z = m.rider.z;
    m.heading = m.rider.heading;
  }

  private updateCity(dt: number): void {
    const city = this.builtMap.city;
    if (!city) return;
    const px = this.getActivePlayerX();
    const pz = this.getActivePlayerZ();

    this.pursuitTimer -= dt;
    const chasers = this.enemies.length > 0 || this.trafficCars.some((c) => c.isPolice);
    if (chasers && (this.pursuitTimer <= 0 || !this.pursuitDist)) {
      this.pursuitTimer = 0.8;
      this.pursuitDist = city.distancesTo(city.nearestNode(px, pz));
    }

    this.routeTimer -= dt;
    if (this.routeTimer <= 0) {
      this.routeTimer = 0.7;
      const target = this.getPrimaryTargetCoords();
      this.route = target ? city.route(px, pz, target[0], target[1]) : null;
    }

    // Keep the streets around the player busy
    let civilians = 0;
    for (let i = this.trafficCars.length - 1; i >= 0; i--) {
      const c = this.trafficCars[i];
      if (Math.hypot(c.x - px, c.z - pz) > (c.isPolice ? 520 : 430)) {
        this.scene.remove(c.rig.group);
        this.trafficCars.splice(i, 1);
      } else if (!c.isPolice) civilians++;
    }
    if (civilians < (this.isSoftwareGl ? 8 : 16)) this.spawnCityCar(px, pz);
    this.updateCityJob(dt);
  }

  private spawnCityCar(px: number, pz: number): void {
    const city = this.builtMap.city!;
    for (let tries = 0; tries < 12; tries++) {
      const node = Math.floor(Math.random() * city.nodes.length);
      const [nx, nz] = city.nodes[node];
      const d = Math.hypot(nx - px, nz - pz);
      if (d < 90 || d > 380 || !city.legal[node].length) continue;
      if (this.trafficCars.some((c) => Math.hypot(c.x - nx, c.z - nz) < 14)) continue;
      const rider = new StreetRider(city, city.legal[node][Math.floor(Math.random() * city.legal[node].length)]);
      const colors = ['#c74838', '#3a648a', '#d4a442', '#46735b', '#d8dfe6', '#5c5368', '#2b343d', '#f2c230'];
      const colorHex = colors[Math.floor(Math.random() * colors.length)];
      const rig = createStreetVehicle(pickStreetVehicle(), new THREE.Color(colorHex).getHex());
      this.scene.add(rig.group);
      this.trafficCars.push({ rig, x: rider.x, z: rider.z, heading: rider.heading, speed: 10 + Math.random() * 4, patrolIndex: 0, colorHex, isPolice: false, hp: 55, maxHp: 55, fireCooldown: 2, rider, waited: 0 });
      return;
    }
  }

  private driveCityCar(car: TrafficCar, dt: number): void {
    const fx = -Math.sin(car.heading);
    const fz = -Math.cos(car.heading);
    const ahead = (x: number, z: number) => {
      const along = (x - car.x) * fx + (z - car.z) * fz;
      return along > 1 && along < 9 && Math.abs((x - car.x) * fz - (z - car.z) * fx) < 2.2;
    };
    const held = ahead(this.getActivePlayerX(), this.getActivePlayerZ()) || this.trafficCars.some((c) => c !== car && ahead(c.x, c.z));
    // Two cars can hold each other up at a corner, so nobody waits for ever.
    car.waited = held ? (car.waited ?? 0) + dt : 0;
    if (held && car.waited < 4) return;
    const rider = car.rider!;
    rider.x = car.x;
    rider.z = car.z;
    rider.advance(car.speed * dt, wander(this.builtMap.city!));
    car.x = rider.x;
    car.z = rider.z;
    car.heading = rider.heading;
  }

  /** Takes over what the marketplace says this wallet owns. No wallet means disconnect. */
  public linkMarket(wallet: string | null, items: Record<string, number>): void {
    const [car, weapon] = [this.save.equippedVehicle, this.save.equippedOnFootWeapon];
    this.save.marketWallet = wallet;
    this.save.marketItems = items;
    settleEquipped(this.save);
    if (this.save.equippedVehicle !== car) {
      this.rebuildPlayerVehicle();
      this.recomputePlayerStats(false);
    }
    if (this.save.equippedOnFootWeapon !== weapon) this.selectOrBuyOnFootWeapon(this.save.equippedOnFootWeapon);
    this.commitSave();
  }

  public resetProgress(): void {
    this.clearMissions();
    const { marketWallet, marketItems } = this.save; // paid for, so a reset keeps them
    this.save = { ...clearSaveData(), marketWallet, marketItems };
    this.loadMap(this.save.currentMap, true);
    this.rebuildPlayerVehicle();
    this.recomputePlayerStats(true);
    this.commitSave();
    this.showToast('Progress reset to starter Chinook 4x4', 'info');
  }

  public importSaveJson(rawJson: string): boolean {
    try {
      const parsed = JSON.parse(rawJson) as Partial<SaveData>;
      if (!parsed || typeof parsed !== 'object') return false;
      this.clearMissions();
      this.save = {
        ...DEFAULT_SAVE,
        ...parsed,
        upgrades: {
          ...DEFAULT_SAVE.upgrades,
          ...(parsed.upgrades ?? {}),
        },
        vehiclePaint: {
          ...DEFAULT_SAVE.vehiclePaint,
          ...(parsed.vehiclePaint ?? {}),
        },
        aftermarketParts: { ...(parsed.aftermarketParts ?? {}) },
        marketInventory: {
          ...DEFAULT_SAVE.marketInventory,
          ...(parsed.marketInventory ?? {}),
        },
        ownedVehicles: Array.isArray(parsed.ownedVehicles)
          ? parsed.ownedVehicles
          : DEFAULT_SAVE.ownedVehicles,
        ownedWeapons: Array.isArray(parsed.ownedWeapons)
          ? parsed.ownedWeapons
          : DEFAULT_SAVE.ownedWeapons,
        ownedOnFootWeapons: Array.from(
          new Set([
            ...(Array.isArray(parsed.ownedOnFootWeapons)
              ? parsed.ownedOnFootWeapons
              : DEFAULT_SAVE.ownedOnFootWeapons),
            ...BETA_FREE_ON_FOOT_WEAPONS,
          ]),
        ),
        // A backup file cannot say what a wallet owns.
        marketWallet: this.save.marketWallet,
        marketItems: this.save.marketItems,
      };
      settleEquipped(this.save);
      this.loadMap(this.save.currentMap, true);
      this.rebuildPlayerVehicle();
      this.recomputePlayerStats(true);
      this.commitSave();
      this.showToast('Standalone save file imported', 'cash');
      return true;
    } catch {
      return false;
    }
  }

  public buyLuaMarketItem(item: LuaMarketItem, buyPrice: number): boolean {
    if (this.save.cash < buyPrice) return false;
    this.save.cash -= buyPrice;
    this.save.marketInventory[item.id] = (this.save.marketInventory[item.id] ?? 0) + 1;
    this.audio.playCashReward();
    this.showToast(`Bought ${item.name} (-${buyPrice.toLocaleString()} Silver)`, 'cash');
    this.commitSave();
    return true;
  }

  public sellLuaMarketItem(item: LuaMarketItem, sellPrice: number): boolean {
    const owned = this.save.marketInventory[item.id] ?? 0;
    if (owned <= 0) return false;
    this.save.marketInventory[item.id] = owned - 1;
    if (this.save.marketInventory[item.id] <= 0) {
      delete this.save.marketInventory[item.id];
    }
    this.save.cash += sellPrice;
    this.audio.playCashReward();
    this.showToast(`Sold ${item.name} (+${sellPrice.toLocaleString()} Silver)`, 'cash');
    this.commitSave();
    return true;
  }

  public useLuaMarketItem(item: LuaMarketItem): boolean {
    const owned = this.save.marketInventory[item.id] ?? 0;
    if (owned <= 0 || item.bonusType === 'trade_good') return false;
    this.save.marketInventory[item.id] = owned - 1;
    if (this.save.marketInventory[item.id] <= 0) {
      delete this.save.marketInventory[item.id];
    }

    if (item.bonusType === 'repair_kit') {
      this.recomputePlayerStats(true);
      this.showToast(`${item.name}: Chassis restored to 100%`, 'info');
    } else if (item.bonusType === 'nitro_pack') {
      this.physics.nitro = 100;
      this.save.rep += Math.round(item.bonusValue * 0.4);
      this.showToast(`${item.name}: 100% Nitro charged`, 'info');
    } else if (item.bonusType === 'rep_boost') {
      this.save.rep += item.bonusValue;
      this.showToast(`${item.name}: +${item.bonusValue} Street Rep`, 'cash');
    } else if (item.bonusType === 'cash_boost') {
      this.save.cash += item.bonusValue;
      this.showToast(`${item.name}: Brokered for +${item.bonusValue.toLocaleString()} Silver`, 'cash');
    } else if (item.bonusType === 'weapon_overclock') {
      this.save.rep += item.bonusValue;
      this.recomputePlayerStats(true);
      this.showToast(`${item.name}: Systems overclocked (+${item.bonusValue} Rep)`, 'op');
    }
    this.audio.playComboChime(5);
    this.commitSave();
    return true;
  }

  public saveLuaScriptOverride(script: string | null): void {
    this.save.luaScriptOverride = script;
    this.commitSave();
    this.showToast(script ? 'Lua Marketplace script hot-reloaded' : 'Restored default Lua Marketplace script', 'info');
  }

  public saveCustomContentLuaOverride(script: string | null): void {
    this.save.customContentLuaOverride = script;
    this.commitSave();
    this.showToast(
      script ? 'custom_content.lua Gatekeeper executed' : 'Restored Tgood91/gat-rp-muse custom_content.lua',
      'info',
    );
  }

  public getMapRoadsAndRiver(): {
    roads2D: BuiltCalgaryMap['roads2D'];
    riverBands: BuiltCalgaryMap['riverBands'];
    landmarks: BuiltCalgaryMap['landmarks'];
    worldRadius: number;
  } {
    return {
      roads2D: this.builtMap.roads2D,
      riverBands: this.builtMap.riverBands,
      landmarks: this.builtMap.landmarks,
      worldRadius: this.builtMap.worldRadius,
    };
  }

  // =========================================================================
  // INTERNAL MAP, VEHICLE & MISSION MANAGEMENT
  // =========================================================================

  private commitSave(): void {
    persistSaveData(this.save);
    this.callbacks.onSaveUpdate({ ...this.save });
    this.emitHud();
  }

  private showToast(text: string, tone: 'cash' | 'warn' | 'info' | 'op'): void {
    this.toastCounter++;
    this.activeToast = { text, tone, id: this.toastCounter, timer: 3.4 };
  }

  private loadMap(mapId: MapId, resetCar: boolean): void {
    if (isCityMap(mapId) && !getCity(mapId)) {
      // An imported save, or a failed download at start: wait downtown until the city arrives
      this.ready(mapId, () => this.switchMap(mapId));
      mapId = this.save.currentMap = 'downtown_calgary';
    }
    this.clearMissions();
    this.clearProjectilesAndSkids();
    this.clearTrafficAndPolice();
    this.wantedLevel = 0;
    this.wantedDecayTimer = 0;
    this.isOnFoot = false;
    if (this.onFootRig) {
      this.onFootRig.root.visible = false;
    }

    if (this.builtMap) {
      this.scene.remove(this.builtMap.root);
      // Free the old map's memory. Anything shared with the next map is simply uploaded again.
      this.builtMap.root.traverse((o) => {
        if (!(o instanceof THREE.Mesh)) return;
        o.geometry.dispose();
        for (const m of ([] as THREE.Material[]).concat(o.material)) m.dispose();
        if (o instanceof THREE.InstancedMesh) o.dispose();
      });
    }

    const info = getMapInfo(mapId);
    this.scene.background = new THREE.Color(info.skyColor);
    this.scene.fog = new THREE.FogExp2(info.fogColor, info.fogDensity);
    this.sunLight.color.setHex(info.sunColor);
    this.hemiLight.color.setHex(info.hemiSky);
    this.hemiLight.groundColor.setHex(info.hemiGround);

    this.builtMap = buildCalgaryMap(mapId, this.textures);
    this.scene.add(this.builtMap.root);
    this.applySky();
    if (this.builtMap.city) {
      // Golden hour
      this.sunLight.color.setHex(0xffb870);
      this.hemiLight.color.setHex(0xffe0c4);
      this.hemiLight.groundColor.setHex(0x7a6552);
      this.scene.fog = new THREE.FogExp2(0xb9a79b, info.fogDensity);
    }
    const reach = this.builtMap.city ? 110 : 62;
    const lens = this.sunLight.shadow.camera;
    [lens.left, lens.right, lens.top, lens.bottom] = [-reach, reach, reach, -reach];
    lens.updateProjectionMatrix();
    this.sunLight.intensity = this.builtMap.city ? 5.2 : 1.85;
    this.hemiLight.intensity = this.builtMap.city ? 0.55 : 0.95;
    this.spawnAmbientTraffic();
    this.camera.far = this.builtMap.city ? 7000 : 1200;
    this.camera.updateProjectionMatrix();

    if (resetCar || !this.vehicleRig) {
      this.physics.reset(this.builtMap.spawnPos[0], this.builtMap.spawnPos[1], this.builtMap.spawnHeading ?? -Math.PI / 2);
      this.camFollowYaw = this.physics.heading;
      this.camLookX = this.physics.x;
      this.camLookY = 1.4;
      this.camLookZ = this.physics.z;
      if (this.vehicleRig) {
        this.vehicleRig.root.position.set(this.physics.x, this.groundAt(this.physics.x, this.physics.z), this.physics.z);
        this.vehicleRig.root.rotation.y = this.physics.heading;
      }
      const fx = -Math.sin(this.physics.heading);
      const fz = -Math.cos(this.physics.heading);
      this.camera.position.set(this.physics.x - fx * 11, 4, this.physics.z - fz * 11);
      this.camera.lookAt(this.physics.x + fx * 6, 1.4, this.physics.z + fz * 6);
    }
  }

  /** Uploads a texture as soon as it arrives, so nothing stalls or flashes black the first time it is seen. */
  private preload(t: THREE.Texture): void {
    const ready = () => !this.disposed && this.renderer.initTexture(t);
    const wait = () => (this.disposed ? undefined : (t.image as { width?: number } | null)?.width ? ready() : window.setTimeout(wait, 120));
    wait();
  }

  private loadSky(): void {
    new THREE.TextureLoader().load(skyUrl, (t) => {
      if (this.disposed) return t.dispose();
      t.mapping = THREE.EquirectangularReflectionMapping;
      t.colorSpace = THREE.SRGBColorSpace;
      const pmrem = new THREE.PMREMGenerator(this.renderer);
      this.skyEnv = pmrem.fromEquirectangular(t).texture;
      pmrem.dispose();
      this.skyMap = t;
      this.applySky();
    });
  }

  /** Downtown has a real evening sky, which also lights and reflects in the paintwork. */
  private applySky(): void {
    const city = !!this.builtMap?.city && !!this.skyMap;
    if (city) this.scene.background = this.skyMap;
    this.scene.environment = this.viewScene.environment = city ? this.skyEnv : this.roomEnv;
    this.scene.environmentIntensity = city ? 1.15 : 1;
    this.viewScene.environmentIntensity = city ? 1.7 : 1;
    // Turn the sky so its sun sits where the sunlight comes from
    this.scene.backgroundRotation.y = this.scene.environmentRotation.y = this.viewScene.environmentRotation.y = SUN_TURN;
  }

  private flatMat(color: number): THREE.MeshBasicMaterial {
    let m = this.flatMats.get(color);
    if (!m) this.flatMats.set(color, (m = new THREE.MeshBasicMaterial({ color })));
    return m;
  }

  private get firstPerson(): boolean {
    return this.isOnFoot && this.cameraMode === 'hood' && !this.photoMode;
  }

  private look(dx: number, dy: number, perPixel: number): void {
    const k = perPixel * (this.aiming ? 0.5 : 1);
    this.footHeading -= dx * k;
    this.aimPitch = Math.max(-1.1, Math.min(1.1, this.aimPitch - dy * k));
  }

  /** Lowers the render resolution when frames run late and raises it again once they have been on time for a while. */
  private adaptResolution(rawDt: number): void {
    if (this.isSoftwareGl || this.photoMode || rawDt > 0.25) return;
    this.frameTime += rawDt;
    if (++this.frameCount < 60) return;
    const average = this.frameTime / this.frameCount;
    this.frameCount = this.frameTime = 0;
    const now = performance.now();
    if (average > 1 / 48 && this.resolution > 0.5) {
      this.resolution = Math.max(0.5, this.resolution * 0.85);
      this.raiseAfter = now + 25000;
    } else if (average < 1 / 57 && this.resolution < 1 && now > this.raiseAfter) {
      this.resolution = Math.min(1, this.resolution / 0.85);
      this.raiseAfter = now + 25000;
    } else return;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2) * this.resolution);
  }

  private drawViewModel(dt: number): void {
    const id = this.save.equippedOnFootWeapon;
    if (this.viewModel?.id !== id) {
      if (this.viewModel) this.viewScene.remove(this.viewModel.group);
      this.viewModel = { id, ...createViewModel(id) };
      this.viewModel.group.traverse((o) => (o.frustumCulled = false));
      this.viewModel.muzzle.add(this.muzzleFlash);
      this.viewScene.add(this.viewModel.group);
    }
    const { group } = this.viewModel;
    const [hipX, hipY, hipZ, sightY, sightZ, fov] = VIEW[id];
    this.aimBlend += ((this.aiming && this.reloadTimer <= 0 ? 1 : 0) - this.aimBlend) * (1 - Math.exp(-14 * dt));
    this.recoil *= Math.exp(-13 * dt);
    const a = this.aimBlend;
    const bob = (1 - a * 0.85) * Math.min(1, this.footSpeed / 8);
    const lower = this.reloadTimer > 0 ? Math.sin(Math.min(1, this.reloadTimer * 3) * Math.PI * 0.5) : 0;
    group.position.set(
      hipX * (1 - a) + Math.cos(this.footWalkPhase) * 0.012 * bob,
      hipY * (1 - a) + sightY * a - Math.abs(Math.sin(this.footWalkPhase)) * 0.012 * bob - lower * 0.16,
      hipZ * (1 - a) + sightZ * a + this.recoil * 0.06,
    );
    group.rotation.set(this.recoil * 0.12 - lower * 0.6, (1 - a) * 0.035, lower * 0.35);
    this.scopeView.visible = id === 'winchesstar300' && a > 0.8;
    group.visible = !this.scopeView.visible;
    // Full size for the first half, then it shrinks away
    this.flashTimer = Math.max(0, this.flashTimer - dt);
    const flash = this.flashTimer / FLASH_SECONDS;
    this.muzzleFlash.visible = flash > 0;
    this.muzzleFlash.rotation.z = this.recoil * 40;
    this.muzzleFlash.scale.setScalar(0.5 + 1.2 * Math.min(1, flash * 2));
    if (this.viewCamera.aspect !== this.camera.aspect) {
      this.viewCamera.aspect = this.camera.aspect;
      this.viewCamera.updateProjectionMatrix();
    }
    this.aimFov = 68 + (fov - 68) * a;
    this.renderer.autoClear = false;
    this.renderer.clearDepth();
    this.renderer.render(this.viewScene, this.viewCamera);
    this.renderer.autoClear = true;
  }

  private rebuildPlayerVehicle(): void {
    if (this.vehicleRig) {
      this.scene.remove(this.vehicleRig.root);
      this.vehicleRig.dispose();
    }
    const spec = getVehicleSpec(this.save.equippedVehicle);
    const paint = this.save.vehiclePaint[this.save.equippedVehicle] ?? spec.defaultColor;
    this.vehicleRig = createVehicleRig(this.save.equippedVehicle, paint, this.save.equippedWeapon, this.textures);
    this.vehicleRig.root.position.set(this.physics.x, this.groundAt(this.physics.x, this.physics.z), this.physics.z);
    this.vehicleRig.root.rotation.y = this.physics.heading;
    this.scene.add(this.vehicleRig.root);
  }

  private placeSun(x: number, z: number): void {
    // Lower in the sky downtown, for long evening shadows
    if (this.builtMap.city) this.sunLight.position.set(x + 288, 184, z + 204); // far back, so tall towers still cast
    else this.sunLight.position.set(x + 45, 72, z + 32);
  }

  private rebuildOnFootRig(): void {
    if (this.onFootRig) {
      this.scene.remove(this.onFootRig.root);
    }
    this.onFootRig = createOnFootPlayerRig(
      this.save.equippedOnFootWeapon,
      this.save.hasTeflonArmour,
      this.textures,
    );
    this.onFootRig.root.visible = this.isOnFoot;
    this.scene.add(this.onFootRig.root);
  }

  private clearTrafficAndPolice(): void {
    for (const tc of this.trafficCars) {
      this.scene.remove(tc.rig.group);
    }
    this.trafficCars = [];
  }

  private clearWantedLevel(): void {
    this.wantedLevel = 0;
    this.wantedDecayTimer = 0;
    for (let i = this.trafficCars.length - 1; i >= 0; i--) {
      if (this.trafficCars[i].isPolice) {
        this.scene.remove(this.trafficCars[i].rig.group);
        this.trafficCars.splice(i, 1);
      }
    }
  }

  private addWantedStar(delta: number, reason?: string): void {
    const prev = this.wantedLevel;
    this.wantedLevel = Math.min(5, this.wantedLevel + delta);
    this.wantedDecayTimer = 24;
    if (this.wantedLevel > prev) {
      this.audio.playComboChime(6);
      if (reason) {
        this.showToast(`★`.repeat(this.wantedLevel) + ` ${reason}`, 'warn');
      }
    }
  }

  private spawnAmbientTraffic(): void {
    const loop = this.builtMap.patrolLoop;
    if (loop.length < 2 || this.builtMap.city) return;
    const palette: Array<[number, string]> = [
      [0xc74838, '#c74838'],
      [0x3a648a, '#3a648a'],
      [0xd4a442, '#d4a442'],
      [0x46735b, '#46735b'],
      [0xd8dfe6, '#d8dfe6'],
      [0x5c5368, '#5c5368'],
      [0x2b343d, '#2b343d'],
    ];
    for (let i = 0; i < 7; i++) {
      const a = loop[i % loop.length];
      const b = loop[(i + 1) % loop.length];
      const t = ((i * 0.37) % 0.85) + 0.08;
      const sx = a[0] + (b[0] - a[0]) * t;
      const sz = a[1] + (b[1] - a[1]) * t;
      const [hexNum, hexStr] = palette[i % palette.length];
      const rig = createTrafficCarModel(hexNum, false, this.textures);
      rig.group.position.set(sx, 0, sz);
      this.scene.add(rig.group);
      this.trafficCars.push({
        rig,
        x: sx,
        z: sz,
        heading: Math.atan2(-(b[0] - a[0]), -(b[1] - a[1])),
        speed: 12 + (i % 3) * 2.5,
        patrolIndex: (i + 1) % loop.length,
        colorHex: hexStr,
        isPolice: false,
        hp: 55,
        maxHp: 55,
        fireCooldown: 2,
      });
    }
  }

  private spawnPoliceInterceptor(): void {
    const px = this.getActivePlayerX();
    const pz = this.getActivePlayerZ();
    // Pick a far patrol corner to roll in from
    const loop = this.builtMap.patrolLoop;
    let bestPt = loop[0] ?? [0, 0];
    let bestD = -1;
    for (const pt of loop) {
      const d = Math.hypot(pt[0] - px, pt[1] - pz);
      if (d > bestD && d < 140) {
        bestD = d;
        bestPt = pt;
      }
    }
    const city = this.builtMap.city;
    if (city) {
      const near = city.nodes.filter((n, i) => {
        const d = Math.hypot(n[0] - px, n[1] - pz);
        return d > 90 && d < 200 && city.links[i].length > 0;
      });
      bestPt = near.length ? near[Math.floor(Math.random() * near.length)] : city.nodes[city.nearestNode(px + 150, pz)];
    }
    const rig = createTrafficCarModel(0x1a2026, true, this.textures);
    rig.group.position.set(bestPt[0], 0, bestPt[1]);
    this.scene.add(rig.group);
    this.trafficCars.push({
      rig,
      x: bestPt[0],
      z: bestPt[1],
      heading: 0,
      speed: 22 + this.wantedLevel * 2.1,
      patrolIndex: 0,
      colorHex: '#1a2026',
      isPolice: true,
      hp: 85 + this.wantedLevel * 12,
      maxHp: 85 + this.wantedLevel * 12,
      fireCooldown: 1.8,
    });
  }

  /** Height of the ground at (x, z): 0 on flat maps, the hillside out in the mountains. */
  private groundAt(x: number, z: number): number {
    return this.builtMap.groundAt?.(x, z) ?? 0;
  }

  /** Uphill direction and steepness at (x, z), as rise per metre east and south. */
  private groundSlope(x: number, z: number): [number, number] {
    if (!this.builtMap.groundAt) return [0, 0];
    const g = this.builtMap.groundAt;
    return [(g(x + 1.5, z) - g(x - 1.5, z)) / 3, (g(x, z + 1.5) - g(x, z - 1.5)) / 3];
  }

  private getActivePlayerX(): number {
    return this.isOnFoot ? this.footX : this.physics.x;
  }

  private getActivePlayerZ(): number {
    return this.isOnFoot ? this.footZ : this.physics.z;
  }

  private getActivePlayerHeading(): number {
    return this.isOnFoot ? this.footHeading : this.physics.heading;
  }

  private recomputePlayerStats(healFull: boolean): void {
    const spec = getVehicleSpec(this.save.equippedVehicle);
    const armorBonus = (effectiveUpgradeLevels(this.save, this.save.equippedVehicle).armor - 1) * 28;
    this.playerMaxHp = spec.maxHp + armorBonus;
    if (healFull) {
      this.playerHp = this.playerMaxHp;
    } else {
      this.playerHp = Math.min(this.playerHp, this.playerMaxHp);
    }
  }

  private clearMissions(): void {
    this.activeJob = null;
    this.activeOp = null;
    this.cityJob = null;
    this.route = null;
    this.objectiveBeacon.visible = false;
    this.compassArrow.visible = false;

    for (const e of this.enemies) {
      this.removeEnemy(e);
    }
    this.enemies = [];

    for (const b of this.barricades) {
      this.scene.remove(b.mesh);
    }
    this.barricades = [];
  }

  private clearProjectilesAndSkids(): void {
    for (const p of this.projectiles) this.scene.remove(p.mesh);
    this.projectiles = [];
    for (const s of this.skidMarks) this.scene.remove(s.mesh);
    this.skidMarks = [];
  }

  private pickFarWaypoint(exclude?: [number, number] | null): [number, number] {
    const candidates = this.builtMap.waypoints.filter((pt) => {
      if (exclude && Math.hypot(pt[0] - exclude[0], pt[1] - exclude[1]) < 12) return false;
      const d = Math.hypot(pt[0] - this.physics.x, pt[1] - this.physics.z);
      return this.builtMap.city ? d > 150 && d < 900 : d > 38;
    });
    const list = candidates.length > 0 ? candidates : this.builtMap.waypoints;
    return list[Math.floor(Math.random() * list.length)];
  }

  private spawnBarricades(count: number): void {
    const pts = this.builtMap.waypoints;
    for (let i = 0; i < count; i++) {
      const pt = pts[i % pts.length];
      const offsetX = i >= pts.length ? 10 : 0;
      const mesh = createBarricadeModel();
      mesh.position.set(pt[0] + offsetX, 0, pt[1]);
      mesh.rotation.y = i * 0.7;
      this.scene.add(mesh);
      this.barricades.push({
        mesh,
        x: pt[0] + offsetX,
        z: pt[1],
        hp: 36,
      });
    }
  }

  private spawnEnemy(
    kind: ActiveEnemy['kind'],
    x: number,
    z: number,
    patrolIndex: number,
  ): void {
    if (this.builtMap.city) ({ x, z } = this.builtMap.city.resolve(x, z, x, z, 2.5));
    const bundle = createEnemyModel(kind, this.textures);
    bundle.group.position.set(x, 0, z);
    this.scene.add(bundle.group);

    const maxHp =
      kind === 'boss' ? 560 : kind === 'jammer' ? 145 : kind === 'convoy' ? 130 : kind === 'interceptor' ? 95 : 75;
    const speed =
      kind === 'jammer' ? 0 : kind === 'boss' ? 13 : kind === 'convoy' ? 16 : kind === 'interceptor' ? 23 : 20;
    const radius = kind === 'boss' ? 4.4 : kind === 'jammer' ? 3.2 : 2.2;

    this.enemies.push({
      id: this.nextEnemyId++,
      kind,
      bundle,
      x,
      z,
      vx: 0,
      vz: 0,
      heading: 0,
      hp: maxHp,
      maxHp,
      speed,
      fireCooldown: 1.2 + Math.random() * 1.1,
      telegraphTimer: 0,
      slowTimer: 0,
      hitFlashTimer: 0,
      patrolIndex,
      radius,
    });
  }

  // =========================================================================
  // COMBAT, WEAPONS & PARTICLES
  // =========================================================================

  private firePlayerWeapon(): void {
    if (this.weaponCooldown > 0 || this.isWrecked) return;
    const weapon = getWeaponSpec(this.save.equippedWeapon);
    const weaponLevel = effectiveUpgradeLevels(this.save, this.save.equippedVehicle).weapon;
    const dmgMult = 1 + (weaponLevel - 1) * 0.14;
    const rateMult = 1 + (weaponLevel - 1) * 0.08;
    this.weaponCooldown = weapon.fireInterval / rateMult;

    // Determine world aim direction from turret pivot
    this.vehicleRig.muzzlePoint.getWorldPosition(_vecA);
    const worldAngle = this.physics.heading + this.vehicleRig.turretPivot.rotation.y;
    const dirX = -Math.sin(worldAngle);
    const dirZ = -Math.cos(worldAngle);

    const col = new THREE.Color(weapon.color).getHex();
    const isRail = weapon.id === 'rail_slug';
    const mat = this.flatMat(col);
    const mesh = new THREE.Mesh(isRail ? this.railGeo : this.projectileGeo, mat);
    mesh.position.copy(_vecA);
    mesh.rotation.y = worldAngle;
    this.scene.add(mesh);

    this.projectiles.push({
      mesh,
      x: _vecA.x,
      y: _vecA.y,
      z: _vecA.z,
      vx: dirX * weapon.projectileSpeed,
      vz: dirZ * weapon.projectileSpeed,
      damage: Math.round(weapon.damage * dmgMult),
      splashRadius: weapon.splashRadius,
      slowDuration: weapon.slowDuration,
      life: weapon.range / weapon.projectileSpeed,
      fromPlayer: true,
      color: col,
    });

    // Muzzle burst particles & audio
    this.spawnBurst(_vecA.x, _vecA.y, _vecA.z, col, 4, 8, 0.2);
    this.audio.playWeapon(weapon.id);
    if (weapon.id === 'rail_slug' || weapon.id === 'mortar_rockets') {
      this.shakeIntensity = Math.max(this.shakeIntensity, 0.25);
    }
  }

  private spawnBurst(
    x: number,
    y: number,
    z: number,
    colorHex: number,
    count: number,
    speed: number,
    life: number,
    scale = 1,
  ): void {
    const cap = this.isSoftwareGl ? 60 : 160;
    for (let i = 0; i < count; i++) {
      if (this.particles.length >= cap) break;
      const mat = this.flatMat(colorHex);
      const mesh = new THREE.Mesh(this.particleGeo, mat);
      mesh.position.set(x, y, z);
      mesh.scale.setScalar(scale);
      this.scene.add(mesh);

      const angle = Math.random() * Math.PI * 2;
      const spd = (0.35 + Math.random() * 0.85) * speed;
      this.particles.push({
        mesh,
        vx: Math.cos(angle) * spd,
        vy: 2.2 + Math.random() * speed * 0.55,
        vz: Math.sin(angle) * spd,
        life,
        maxLife: life,
        scaleStart: scale,
        scaleEnd: 0.05,
        gravity: 16,
      });
    }
  }

  private spawnSkidMarks(intensity: number): void {
    const cap = this.isSoftwareGl ? 36 : 90;
    const rx = Math.cos(this.physics.heading);
    const rz = -Math.sin(this.physics.heading);
    const fx = -Math.sin(this.physics.heading);
    const fz = -Math.cos(this.physics.heading);

    for (const side of [-1.05, 1.05]) {
      if (this.skidMarks.length >= cap) {
        const oldest = this.skidMarks.shift();
        if (oldest) this.scene.remove(oldest.mesh);
      }
      const mesh = new THREE.Mesh(this.skidGeo, this.skidMat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.rotation.z = this.physics.heading;
      mesh.position.set(
        this.physics.x - fx * 1.35 + rx * side,
        0.09,
        this.physics.z - fz * 1.35 + rz * side,
      );
      this.scene.add(mesh);
      this.skidMarks.push({ mesh, life: 4.5 });
    }

    // Snow/tire smoke puff
    this.spawnBurst(
      this.physics.x - fx * 1.6,
      0.35,
      this.physics.z - fz * 1.6,
      intensity > 0.65 ? 0xf5c878 : 0xdbe3ea,
      1,
      3.5,
      0.42,
      0.85,
    );
  }

  private removeEnemy(e: ActiveEnemy): void {
    this.scene.remove(e.bundle.group);
    e.bundle.bodyMat.dispose();
    for (const m of [e.bundle.telegraphRing, e.bundle.hpBarFill]) {
      m.geometry.dispose();
      (m.material as THREE.Material).dispose();
    }
  }

  private damageEnemy(enemy: ActiveEnemy, amount: number, slowSec: number): void {
    enemy.hp -= amount;
    enemy.hitFlashTimer = 0.1;
    if (slowSec > 0) enemy.slowTimer = Math.max(enemy.slowTimer, slowSec);

    enemy.bundle.bodyMat.emissive.setHex(0xffffff);
    enemy.bundle.bodyMat.emissiveIntensity = 0.9;

    const ratio = Math.max(0, enemy.hp / enemy.maxHp);
    enemy.bundle.hpBarFill.scale.x = ratio;

    if (enemy.hp <= 0) {
      this.removeEnemy(enemy);
      this.spawnBurst(enemy.x, 1.8, enemy.z, 0xff7b29, enemy.kind === 'boss' ? 24 : 14, 18, 0.72, 1.6);
      this.spawnBurst(enemy.x, 2.2, enemy.z, 0xffe094, 8, 12, 0.45, 1.1);
      this.audio.playExplosion(enemy.kind === 'boss');
      this.shakeIntensity = Math.max(this.shakeIntensity, enemy.kind === 'boss' ? 1.5 : 0.72);
      this.hitstopTimer = enemy.kind === 'boss' ? 0.075 : 0.04;

      // Instant bounty drop
      const bounty = enemy.kind === 'boss' ? 600 : enemy.kind === 'jammer' ? 140 : 110;
      this.save.cash += bounty;

      if (this.activeOp) {
        this.activeOp.defeated++;
        if (this.activeOp.defeated >= this.activeOp.totalTargets) {
          const rewardCash = this.activeOp.spec.rewardCash;
          const rewardRep = this.activeOp.spec.rewardRep;
          const title = this.activeOp.spec.title;
          this.save.cash += rewardCash;
          this.save.rep += rewardRep;
          this.save.opsCompleted++;
          this.activeOp = null;
          this.audio.playCashReward();
          this.showToast(`Op Complete: ${title} (+${rewardCash} Silver · +${rewardRep} Rep)`, 'cash');
        }
      }
      this.commitSave();
    }
  }

  /** Whether a target is close enough to the crosshair for a little aim help. */
  private nearSights(t: { x: number; z: number }, distance: number): boolean {
    let off = Math.atan2(-(t.x - this.footX), -(t.z - this.footZ)) - this.footHeading;
    off = Math.atan2(Math.sin(off), Math.cos(off));
    return Math.abs(off) * distance < 2.2;
  }

  private fireOnFootWeapon(): void {
    if (this.onFootFireCooldown > 0 || this.reloadTimer > 0 || this.isWrecked) return;
    const spec = getOnFootWeaponSpec(this.save.equippedOnFootWeapon);
    const ammo = this.onFootAmmoMap[spec.id] ?? spec.magSize;
    if (ammo <= 0) {
      this.reloadOnFootWeapon();
      return;
    }

    this.onFootAmmoMap[spec.id] = ammo - 1;
    this.onFootFireCooldown = spec.fireInterval;

    // Auto-face the nearest hostile target; in first person only help when the sights are almost on it
    const fps = this.firstPerson;
    let aimYaw = this.footHeading;
    let bestD = spec.range + 6;
    let tx: number | null = null;
    let tz: number | null = null;
    for (const e of this.enemies) {
      const d = Math.hypot(e.x - this.footX, e.z - this.footZ);
      if (d < bestD && (!fps || this.nearSights(e, d))) {
        bestD = d;
        tx = e.x;
        tz = e.z;
      }
    }
    for (const tc of this.trafficCars) {
      if (!tc.isPolice) continue;
      const d = Math.hypot(tc.x - this.footX, tc.z - this.footZ);
      if (d < bestD && (!fps || this.nearSights(tc, d))) {
        bestD = d;
        tx = tc.x;
        tz = tc.z;
      }
    }
    if (tx === null) {
      for (const b of this.barricades) {
        const d = Math.hypot(b.x - this.footX, b.z - this.footZ);
        if (d < bestD && (!fps || this.nearSights(b, d))) {
          bestD = d;
          tx = b.x;
          tz = b.z;
        }
      }
    }
    if (tx !== null && tz !== null) {
      aimYaw = Math.atan2(-(tx - this.footX), -(tz - this.footZ));
      if (!fps) this.footHeading = this.onFootRig.root.rotation.y = aimYaw;
    }

    let climb = 0;
    if (fps && this.viewModel) {
      // Start at the drawn muzzle and meet the crosshair 45 m out
      this.viewModel.muzzle.getWorldPosition(_vecA);
      _vecA.z = Math.min(_vecA.z, -0.9);
      this.camera.localToWorld(_vecA);
      const reach = Math.min(45, bestD);
      const eye = this.camera.position;
      const flat = Math.cos(this.aimPitch) * reach;
      const [tX, tY, tZ] = [eye.x - Math.sin(aimYaw) * flat, eye.y + Math.sin(this.aimPitch) * reach, eye.z - Math.cos(aimYaw) * flat];
      aimYaw = Math.atan2(-(tX - _vecA.x), -(tZ - _vecA.z));
      climb = (tY - _vecA.y) / Math.max(1, Math.hypot(tX - _vecA.x, tZ - _vecA.z));
      this.aimPitch += spec.pellets > 1 || spec.id === 'winchesstar300' ? 0.03 : 0.008;
    } else this.onFootRig.muzzlePoint.getWorldPosition(_vecA);
    this.recoil = 1;
    this.flashTimer = FLASH_SECONDS;
    const col = new THREE.Color(spec.color).getHex();
    // Scale WEAPONS-SPECS.md HP card damage (9..17) smoothly to vehicle/boss HP pool
    const dmgScale = spec.ignoresArmour ? 3.2 : 2.3;
    const dmgPerPellet = Math.round(spec.damage * dmgScale);

    for (let p = 0; p < spec.pellets; p++) {
      const spread = spec.pellets > 1 ? ((p / (spec.pellets - 1)) - 0.5) * 0.28 : 0;
      const a = aimYaw + spread;
      const dirX = -Math.sin(a);
      const dirZ = -Math.cos(a);

      const mat = this.flatMat(col);
      const geo =
        spec.id === 'rpeeg' || spec.id === 'winchesstar300' || spec.id === 'stampede_3030'
          ? this.railGeo
          : this.projectileGeo;
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.copy(_vecA);
      mesh.rotation.set(Math.atan(climb), a, 0, 'YXZ');
      if (spec.id === 'rpeeg') {
        mesh.scale.setScalar(1.35);
      }
      this.scene.add(mesh);

      this.projectiles.push({
        mesh,
        x: _vecA.x,
        y: _vecA.y,
        z: _vecA.z,
        vx: dirX * spec.projectileSpeed,
        vz: dirZ * spec.projectileSpeed,
        vy: climb * spec.projectileSpeed,
        damage: dmgPerPellet,
        splashRadius: spec.splashRadius,
        slowDuration: 0,
        life: spec.range / spec.projectileSpeed,
        fromPlayer: true,
        color: col,
      });
    }

    if (!fps) this.spawnBurst(_vecA.x, _vecA.y, _vecA.z, col, spec.id === 'rpeeg' ? 8 : 4, 8, 0.22);
    this.audio.playOnFootWeapon(spec.id);
    if (spec.id === 'rpeeg' || spec.id === 'mozzburg300' || spec.id === 'winchesstar300') {
      this.shakeIntensity = Math.max(this.shakeIntensity, (spec.id === 'rpeeg' ? 0.52 : 0.24) * (fps ? 0.3 : 1));
    }

    // Auto-reload when magazine hits 0
    if (this.onFootAmmoMap[spec.id] <= 0) {
      this.reloadOnFootWeapon();
    }
  }

  private damagePlayer(amount: number): void {
    if (this.isWrecked) return;
    const spec = getVehicleSpec(this.save.equippedVehicle);
    const vehicleMit = this.isOnFoot ? 1 : spec.armorScale;
    const teflonMult = this.save.hasTeflonArmour ? 1 - TEFLON_ARMOUR_SPEC.damageReductionPct / 100 : 1;
    const mitigated = Math.max(2, (amount / vehicleMit) * teflonMult);
    this.playerHp = Math.max(0, this.playerHp - mitigated);
    this.shakeIntensity = Math.max(this.shakeIntensity, 0.48);
    this.audio.playImpact(0.65);

    if (this.playerHp <= 0) {
      this.isWrecked = true;
      this.wreckTimer = 2.8;
      this.clearWantedLevel();
      const px = this.getActivePlayerX();
      const pz = this.getActivePlayerZ();
      this.spawnBurst(px, 1.5, pz, 0xff6b2b, 18, 16, 0.75, 1.5);
      this.audio.playExplosion(true);
      this.showToast('WASTED — Respawning at Alpine Garage...', 'warn');
    }
  }

  // =========================================================================
  // MAIN SIMULATION LOOP (60FPS GPU / afterDraw PACED ON SOFTWARE WEBGL)
  // =========================================================================

  private tick = (): void => {
    if (this.disposed) return;

    const now = performance.now();
    const rawDt = (now - this.lastTimestamp) / 1000;
    this.lastTimestamp = now;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

    this.adaptResolution(rawDt);
    if (document.pointerLockElement === this.renderer.domElement && (!this.firstPerson || this.paused || this.mode !== 'playing')) document.exitPointerLock();
    if (!this.firstPerson) this.aiming = false;
    this.updateScene(dt);
    if (this.photoMode) {
      this.photoPipeline.applySettings(this.photoSettings, performance.now() * 0.001);
      this.photoPipeline.render();
    } else {
      this.renderer.render(this.scene, this.camera);
      if (this.firstPerson && this.mode === 'playing' && !this.isWrecked) this.drawViewModel(dt);
    }

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private applyPhotoCameraTransform(): void {
    const cosP = Math.cos(this.curPhotoPitch);
    const camX = this.curPhotoTargetX + Math.sin(this.curPhotoYaw) * cosP * this.curPhotoDist;
    const camY = Math.max(0.65, this.curPhotoTargetY + Math.sin(this.curPhotoPitch) * this.curPhotoDist);
    const camZ = this.curPhotoTargetZ + Math.cos(this.curPhotoYaw) * cosP * this.curPhotoDist;
    this.camera.position.set(camX, camY, camZ);
    this.camera.lookAt(this.curPhotoTargetX, this.curPhotoTargetY, this.curPhotoTargetZ);
    // Keep shadow frustum sharp around the photo focal target
    this.placeSun(this.curPhotoTargetX, this.curPhotoTargetZ);
    this.sunLight.target.position.set(this.curPhotoTargetX, 0, this.curPhotoTargetZ);
  }

  private updatePhotoCamera(dt: number): void {
    // Free-fly camera target panning relative to current orbit yaw
    const panSpeed = (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') ? 42 : 20) * dt;
    const sinY = Math.sin(this.photoYaw);
    const cosY = Math.cos(this.photoYaw);

    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) {
      this.photoTargetX -= sinY * panSpeed;
      this.photoTargetZ -= cosY * panSpeed;
    }
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) {
      this.photoTargetX += sinY * panSpeed;
      this.photoTargetZ += cosY * panSpeed;
    }
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) {
      this.photoTargetX -= cosY * panSpeed;
      this.photoTargetZ += sinY * panSpeed;
    }
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) {
      this.photoTargetX += cosY * panSpeed;
      this.photoTargetZ -= sinY * panSpeed;
    }
    if (this.keys.has('KeyE')) {
      this.photoTargetY = Math.min(48, this.photoTargetY + panSpeed * 0.7);
    }
    if (this.keys.has('KeyQ')) {
      this.photoTargetY = Math.max(0.5, this.photoTargetY - panSpeed * 0.7);
    }

    const maxR = this.builtMap.worldRadius * 1.15;
    this.photoTargetX = Math.max(-maxR, Math.min(maxR, this.photoTargetX));
    this.photoTargetZ = Math.max(-maxR, Math.min(maxR, this.photoTargetZ));

    const damp = this.isSoftwareGl ? 1 : 1 - Math.exp(-10 * dt);
    this.curPhotoYaw += (this.photoYaw - this.curPhotoYaw) * damp;
    this.curPhotoPitch += (this.photoPitch - this.curPhotoPitch) * damp;
    this.curPhotoDist += (this.photoDist - this.curPhotoDist) * damp;
    this.curPhotoTargetX += (this.photoTargetX - this.curPhotoTargetX) * damp;
    this.curPhotoTargetY += (this.photoTargetY - this.curPhotoTargetY) * damp;
    this.curPhotoTargetZ += (this.photoTargetZ - this.curPhotoTargetZ) * damp;

    if (Math.abs(this.camera.fov - this.photoSettings.fov) > 0.05) {
      this.camera.fov += (this.photoSettings.fov - this.camera.fov) * damp;
      this.camera.updateProjectionMatrix();
    }

    this.applyPhotoCameraTransform();
  }

  private updateScene(dt: number): void {
    // Photo Mode: keep camera orbit buttery smooth while optionally freezing world motion
    if (this.photoMode) {
      if (!this.photoSettings.frozen) {
        this.updateAtmosphere(dt);
        this.updateParticles(dt);
      }
      this.updatePhotoCamera(dt);
      return;
    }

    // Animate snow flurries & water ripple drift even on title screen
    this.updateAtmosphere(dt);

    if (this.mode === 'title') {
      this.titleOrbitAngle += dt * 0.14;
      if (this.builtMap.city) {
        // A slow circle around the downtown skyline
        const a = this.titleOrbitAngle * 0.35;
        this.camera.position.set(-150 + Math.cos(a) * 620, 210, -150 + Math.sin(a) * 620);
        this.camera.lookAt(-150, 70, -150);
        this.builtMap.update?.(this.camera, -150, -150, 0);
        this.sunLight.position.set(-105, 72, -118);
        this.sunLight.target.position.set(-150, 0, -150);
        return;
      }
      const radius = 56;
      const focusX = this.builtMap.id === 'bow_valley' ? -4 : 0;
      const focusZ = this.builtMap.id === 'bow_valley' ? 8 : 0;
      this.camera.position.set(
        focusX + Math.cos(this.titleOrbitAngle) * radius,
        32,
        focusZ + Math.sin(this.titleOrbitAngle) * radius,
      );
      this.camera.lookAt(focusX, 2, focusZ);
      this.sunLight.position.set(focusX + 45, 72, focusZ + 32);
      this.sunLight.target.position.set(focusX, 0, focusZ);
      return;
    }

    if (this.paused) return;

    // Brief tactile hitstop freeze on heavy kills
    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      return;
    }

    if (this.activeToast) {
      this.activeToast.timer -= dt;
      if (this.activeToast.timer <= 0) this.activeToast = null;
    }

    if (this.isWrecked) {
      this.wreckTimer -= dt;
      this.updateParticles(dt);
      this.audio.updateContinuous(0, 0, false, false);
      if (this.wreckTimer <= 0) {
        this.isWrecked = false;
        this.isOnFoot = false;
        this.onFootRig.root.visible = false;
        this.recomputePlayerStats(true);
        if (this.builtMap.city) this.physics.reset(this.builtMap.garagePos[0], this.builtMap.garagePos[1], this.builtMap.spawnHeading ?? 0);
        else this.physics.reset(this.builtMap.garagePos[0], this.builtMap.garagePos[1] + 8, 0);
        this.showToast('Discharged at Alpine Garage — Wanted Stars Cleared', 'info');
      }
      this.emitHudThrottled(dt);
      return;
    }

    const spec = getVehicleSpec(this.save.equippedVehicle);
    let isBoosting = false;

    if (this.isOnFoot) {
      // Gently coast parked vehicle to a stop while player walks on foot (clamped against buildings)
      this.physics.vx *= Math.exp(-5.0 * dt);
      this.physics.vz *= Math.exp(-5.0 * dt);
      let nextCarX = this.physics.x + this.physics.vx * dt;
      let nextCarZ = this.physics.z + this.physics.vz * dt;
      const carR = 2.0;
      for (const box of this.builtMap.colliders) {
        const cx = Math.max(box.minX, Math.min(nextCarX, box.maxX));
        const cz = Math.max(box.minZ, Math.min(nextCarZ, box.maxZ));
        const dx = nextCarX - cx;
        const dz = nextCarZ - cz;
        const dSq = dx * dx + dz * dz;
        if (dSq < carR * carR && dSq > 1e-5) {
          const d = Math.sqrt(dSq);
          nextCarX += (dx / d) * (carR - d);
          nextCarZ += (dz / d) * (carR - d);
          this.physics.vx *= 0.2;
          this.physics.vz *= 0.2;
        }
      }
      if (this.builtMap.city) {
        const hit = this.builtMap.city.resolve(nextCarX, nextCarZ, this.physics.x, this.physics.z, carR, true);
        nextCarX = hit.x;
        nextCarZ = hit.z;
        if (hit.hit) this.physics.vx = this.physics.vz = 0;
      }
      this.physics.x = nextCarX;
      this.physics.z = nextCarZ;
      this.physics.speed = Math.hypot(this.physics.vx, this.physics.vz);
      this.vehicleRig.root.position.set(this.physics.x, this.groundAt(this.physics.x, this.physics.z), this.physics.z);
      this.vehicleRig.boostFlameLeft.visible = false;
      this.vehicleRig.boostFlameRight.visible = false;
      this.vehicleRig.brakeLights.emissiveIntensity = 0.45;
      this.audio.updateContinuous(0, 0, false, false);

      this.updateOnFootMovementAndCombat(dt);
    } else {
      // 1. Read keyboard + Android touch arrow driving inputs
      const kbThrottle =
        (this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0) -
        (this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0);
      const kbSteer =
        (this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 1 : 0) -
        (this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0);
      const throttle = Math.max(-1, Math.min(1, kbThrottle !== 0 ? kbThrottle : this.virtualThrottle));
      const steer = Math.max(-1, Math.min(1, kbSteer !== 0 ? kbSteer : this.virtualSteer));
      const handbrake = this.keys.has('Space') || this.virtualHandbrake;
      const boost = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.virtualBoost;

      const input: VehicleInput = { throttle, steer, handbrake, boost };

      // Hills pull the car downhill: you lose speed climbing and gain it coming down
      const [upX, upZ] = this.groundSlope(this.physics.x, this.physics.z);
      if (upX || upZ) {
        const pull = (9.8 * dt) / Math.sqrt(1 + upX * upX + upZ * upZ);
        this.physics.vx -= upX * pull;
        this.physics.vz -= upZ * pull;
      }

      // 2. Step core vehicle physics & drift combo calculation
      const physRes = this.physics.step(
        dt,
        input,
        spec,
        effectiveUpgradeLevels(this.save, this.save.equippedVehicle),
        this.builtMap.colliders,
        this.builtMap.riverBands,
        this.builtMap.worldRadius,
        this.builtMap.city,
      );
      isBoosting = physRes.isBoosting;

      if (physRes.collided && physRes.impactSpeed > 7) {
        if (this.cityJob && this.carryingLoad()) this.cityJob.load = Math.max(0, this.cityJob.load - physRes.impactSpeed * 1.2);
        this.audio.playImpact(Math.min(1, physRes.impactSpeed / 26));
        this.shakeIntensity = Math.max(this.shakeIntensity, Math.min(0.75, physRes.impactSpeed * 0.025));
        this.spawnBurst(this.physics.x, 0.9, this.physics.z, 0xf2c572, 6, 9, 0.35, 0.7);
        if (physRes.impactSpeed > 15) {
          this.damagePlayer((physRes.impactSpeed - 12) * 1.1);
        }
      }

      if (physRes.comboTierUp) {
        this.audio.playComboChime(physRes.comboTierUp);
      }

      if (physRes.driftLost) {
        this.showToast('Drift combo broken on impact!', 'warn');
      } else if (physRes.driftBanked) {
        const ev = physRes.driftBanked;
        this.save.cash += ev.cashEarned;
        this.save.totalDriftEarned += ev.cashEarned;
        if (ev.points > this.save.bestDriftCombo) {
          this.save.bestDriftCombo = ev.points;
        }
        if (this.activeJob && this.activeJob.spec.kind === 'drift_trial') {
          this.activeJob.driftAccumulated += ev.points;
          this.activeJob.progress = Math.min(this.activeJob.spec.targetCount, this.activeJob.driftAccumulated);
        }
        this.audio.playCashReward();
        this.showToast(
          `Drift Banked: ${ev.points.toLocaleString()} pts (${ev.peakAngleDeg}° · ${ev.durationSec}s) +${ev.cashEarned} Silver`,
          'cash',
        );
        this.commitSave();
      }

      // 3. Apply vehicle transforms, wheel rotation, steering, body roll/pitch, flames & skid marks
      this.vehicleRig.root.position.set(this.physics.x, this.groundAt(this.physics.x, this.physics.z), this.physics.z);
      this.vehicleRig.root.rotation.set(0, this.physics.heading, 0);
      // Lean the whole car to the slope under it
      const [slopeX, slopeZ] = this.groundSlope(this.physics.x, this.physics.z);
      _tilt.setFromUnitVectors(_up, _vecB.set(-slopeX, 1, -slopeZ).normalize());
      this.carTilt.slerp(_tilt, 1 - Math.exp(-10 * dt));
      this.vehicleRig.root.quaternion.premultiply(this.carTilt);
      this.vehicleRig.bodyGroup.rotation.z = this.physics.bodyRoll;
      this.vehicleRig.bodyGroup.rotation.x = this.physics.bodyPitch;

      for (const pivot of this.vehicleRig.frontWheelPivots) {
        pivot.rotation.y = this.physics.steerAngle;
      }
      for (const wheel of this.vehicleRig.wheelMeshes) {
        wheel.rotation.x = -this.physics.wheelSpin;
      }

      const isBraking = throttle < 0 || handbrake;
      this.vehicleRig.brakeLights.emissiveIntensity = isBraking ? 2.4 : 0.45;
      this.vehicleRig.boostFlameLeft.visible = physRes.isBoosting;
      this.vehicleRig.boostFlameRight.visible = physRes.isBoosting;
      if (physRes.isBoosting) {
        const flicker = 0.85 + Math.random() * 0.45;
        this.vehicleRig.boostFlameLeft.scale.set(1, 1, flicker);
        this.vehicleRig.boostFlameRight.scale.set(1, 1, flicker);
      }

      if (physRes.skidIntensity > 0.15) {
        this.skidSpawnAccum += dt;
        if (this.skidSpawnAccum >= 0.055) {
          this.skidSpawnAccum = 0;
          this.spawnSkidMarks(physRes.skidIntensity);
        }
      }

      const speedNorm = Math.min(1, this.physics.speed / (spec.topSpeed * 1.25));
      this.audio.updateContinuous(speedNorm, physRes.skidIntensity, physRes.isBoosting, true);

      // 4. Roof turret auto-aim toward closest hostile enemy, police, or barricade
      this.updateTurretAndWeapons(dt);
    }

    // 5. Update GTA ambient traffic, police chases, Op enemies, projectiles, jobs & particles
    this.updateCity(dt);
    this.updateTrafficAndPolice(dt);
    this.updateEnemies(dt);
    this.updateProjectiles(dt);
    this.updateJobsAndBarricades(dt);
    this.updateParticles(dt);
    this.updateCompassAndBeacon(dt);

    // 6. Smooth damped camera (Follow Vehicle Chase / Hood Driver / Classic Isometric)
    const activeX = this.getActivePlayerX();
    const activeZ = this.getActivePlayerZ();
    const activeHeading = this.getActivePlayerHeading();

    // Shortest-angle damped heading so Follow camera glides cleanly behind turns & drifts
    let yawDiff = activeHeading - this.camFollowYaw;
    while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
    while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
    const yawRate = this.cameraMode === 'hood' ? 16 : this.isOnFoot ? 9.5 : 6.2;
    this.camFollowYaw += yawDiff * (1 - Math.exp(-yawRate * dt));

    const speedRatio = this.isOnFoot ? 0 : Math.min(1, this.physics.speed / 38);

    let desiredCamX: number;
    let desiredCamY: number;
    let desiredCamZ: number;
    let desiredLookX = activeX;
    let desiredLookY = this.isOnFoot ? 1.55 : 1.35;
    let desiredLookZ = activeZ;
    let targetFov = 48;
    let posLambda = 7.5;

    if (this.cameraMode === 'chase') {
      // Dynamic GTA 3D behind-the-vehicle follow camera with speed pull-back & drift swing
      const backDist = this.isOnFoot ? 5.4 : 10.2 + speedRatio * 2.8 + (isBoosting ? 1.6 : 0);
      const camH = this.isOnFoot ? 2.7 : 3.7 + speedRatio * 0.7;
      const fx = -Math.sin(this.camFollowYaw);
      const fz = -Math.cos(this.camFollowYaw);
      const rightX = Math.cos(this.camFollowYaw);
      const rightZ = -Math.sin(this.camFollowYaw);
      // Slight lateral counter-sway during drifts so the car silhouette pops cinematically
      const sway = this.isOnFoot ? 0 : Math.max(-1.6, Math.min(1.6, yawDiff * 2.1));

      desiredCamX = activeX - fx * backDist + rightX * sway;
      desiredCamY = camH;
      desiredCamZ = activeZ - fz * backDist + rightZ * sway;
      desiredLookX = activeX + fx * (this.isOnFoot ? 5.2 : 8.8);
      desiredLookZ = activeZ + fz * (this.isOnFoot ? 5.2 : 8.8);
      targetFov = this.isOnFoot ? 48 : 48 + speedRatio * 7 + (isBoosting ? 7 : 0);
      posLambda = this.isOnFoot ? 9.0 : 8.2;
    } else if (this.cameraMode === 'hood') {
      // Driver hood / bumper view (tight over-the-shoulder tactical aim when on foot)
      const fx = -Math.sin(activeHeading);
      const fz = -Math.cos(activeHeading);
      if (this.isOnFoot) {
        desiredCamX = activeX;
        desiredCamY = 1.68 + Math.sin(this.footWalkPhase * 2) * 0.02 * Math.min(1, this.footSpeed / 8);
        desiredCamZ = activeZ;
        const flat = Math.cos(this.aimPitch) * 12;
        desiredLookX = activeX + fx * flat;
        desiredLookY = desiredCamY + Math.sin(this.aimPitch) * 12;
        desiredLookZ = activeZ + fz * flat;
        targetFov = this.aimFov;
      } else {
        desiredCamX = activeX + fx * this.vehicleRig.hood.ahead;
        desiredCamY = this.vehicleRig.hood.y;
        desiredCamZ = activeZ + fz * this.vehicleRig.hood.ahead;
        desiredLookX = activeX + fx * 26;
        desiredLookY = 1.55;
        desiredLookZ = activeZ + fz * 26;
        targetFov = 60 + speedRatio * 8 + (isBoosting ? 8 : 0);
      }
      // Locked to the head or the bonnet, with no lag
      posLambda = 1000;
    } else {
      // Classic overhead diagonal isometric camera
      const leadX = this.isOnFoot ? 0 : this.physics.vx * 0.34;
      const leadZ = this.isOnFoot ? 0 : this.physics.vz * 0.34;
      const isoDist = this.isOnFoot ? 17 : 32;
      const isoH = this.isOnFoot ? 17 : 30 + (isBoosting ? 1.8 : 0);
      desiredCamX = activeX + leadX + isoDist;
      desiredCamY = isoH;
      desiredCamZ = activeZ + leadZ + isoDist;
      desiredLookX = activeX + leadX * 0.45;
      desiredLookZ = activeZ + leadZ * 0.45;
      targetFov = isBoosting ? 29.8 : 27;
      posLambda = 6.5;
    }

    // A phone held upright sees very little to the sides, so open the view up and lift the player clear of the controls
    if (this.cameraMode === 'chase' && this.camera.aspect < 0.8) {
      targetFov *= 1.28;
      desiredLookY -= this.isOnFoot ? 1.1 : 2.4;
    }

    // Out in the hills, everything the camera aims for rides on the ground under the player
    this.camGround += (this.groundAt(activeX, activeZ) - this.camGround) * (1 - Math.exp(-10 * dt));
    desiredCamY += this.camGround;
    desiredLookY += this.camGround;

    const posDamp = 1 - Math.exp(-posLambda * dt);
    this.camera.position.x += (desiredCamX - this.camera.position.x) * posDamp;
    this.camera.position.y += (desiredCamY - this.camera.position.y) * posDamp;
    this.camera.position.z += (desiredCamZ - this.camera.position.z) * posDamp;
    // and never sinks into a hillside behind the car
    if (this.builtMap.groundAt && this.cameraMode !== 'hood') {
      this.camera.position.y = Math.max(this.camera.position.y, this.groundAt(this.camera.position.x, this.camera.position.z) + 1.2);
    }

    const lookDamp = this.cameraMode === 'hood' ? 1 : 1 - Math.exp(-12 * dt);
    this.onFootRig.root.visible = this.isOnFoot && !this.firstPerson;
    const near = this.cameraMode === 'hood' ? 0.25 : 1;
    if (this.camera.near !== near) {
      this.camera.near = near;
      this.camera.updateProjectionMatrix();
    }
    this.camLookX += (desiredLookX - this.camLookX) * lookDamp;
    this.camLookY += (desiredLookY - this.camLookY) * lookDamp;
    this.camLookZ += (desiredLookZ - this.camLookZ) * lookDamp;

    if (Math.abs(this.camera.fov - targetFov) > 0.04) {
      this.camera.fov += (targetFov - this.camera.fov) * (1 - Math.exp(-7 * dt));
      this.camera.updateProjectionMatrix();
    }

    let shakeX = 0;
    let shakeY = 0;
    if (this.shakeIntensity > 0.01) {
      shakeX = (Math.random() - 0.5) * this.shakeIntensity * 1.4;
      shakeY = (Math.random() - 0.5) * this.shakeIntensity * 1.0;
      this.shakeIntensity *= Math.exp(-8.5 * dt);
    } else {
      this.shakeIntensity = 0;
    }

    this.camera.lookAt(this.camLookX + shakeX, this.camLookY + shakeY, this.camLookZ);

    // Keep tight shadow frustum centered around active player
    this.placeSun(activeX, activeZ);
    this.sunLight.position.y += this.camGround;
    this.sunLight.target.position.set(activeX, this.camGround, activeZ);
    this.builtMap.update?.(this.camera, activeX, activeZ, this.cameraMode === 'hood' ? 0 : this.cameraMode === 'iso' ? 11 : 5);

    this.emitHudThrottled(dt);
  }

  private updateOnFootMovementAndCombat(dt: number): void {
    if (this.onFootFireCooldown > 0) this.onFootFireCooldown = Math.max(0, this.onFootFireCooldown - dt);
    if (this.dodgeCooldown > 0) this.dodgeCooldown = Math.max(0, this.dodgeCooldown - dt);

    if (this.reloadTimer > 0) {
      this.reloadTimer -= dt;
      if (this.reloadTimer <= 0) {
        this.reloadTimer = 0;
        const spec = getOnFootWeaponSpec(this.save.equippedOnFootWeapon);
        this.onFootAmmoMap[spec.id] = spec.magSize;
        this.audio.playComboChime(2);
      }
    }

    const kbForward =
      (this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0) -
      (this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0);
    const kbRight =
      (this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0) -
      (this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 1 : 0);
    const forwardInput = Math.abs(kbForward) > 0 ? kbForward : this.virtualMoveY;
    const rightInput = Math.abs(kbRight) > 0 ? kbRight : this.virtualMoveX;

    const lookX = this.virtualLookX;
    const lookY = this.virtualLookY;
    const looking = Math.hypot(lookX, lookY) > 0.05;
    if (looking && this.cameraMode !== 'iso') {
      const k = (this.aiming ? 0.5 : 1) * dt;
      this.footHeading -= lookX * 3 * k;
      if (this.firstPerson) this.aimPitch = Math.max(-1.1, Math.min(1.1, this.aimPitch + lookY * 1.8 * k));
    }

    let moveX = 0;
    let moveZ = 0;
    if (this.cameraMode === 'hood') {
      // First person: walk and sidestep where you look; the arrow keys turn for players without a mouse
      const turn = (this.keys.has('ArrowRight') ? 1 : 0) - (this.keys.has('ArrowLeft') ? 1 : 0);
      this.footHeading -= turn * 2.4 * dt;
      const step = turn ? 0 : rightInput;
      const [sin, cos] = [Math.sin(this.footHeading), Math.cos(this.footHeading)];
      moveX = -sin * forwardInput + cos * step;
      moveZ = -cos * forwardInput - sin * step;
    } else if (this.cameraMode !== 'iso') {
      // Turn & walk relative to character facing in Follow & Hood views
      // With a thumb on the right stick that one turns, so the left one sidesteps
      const step = looking ? rightInput : 0;
      if (!looking && Math.abs(rightInput) > 0.08) {
        this.footHeading -= rightInput * 3.1 * dt;
      }
      const [sin, cos] = [Math.sin(this.footHeading), Math.cos(this.footHeading)];
      moveX = -sin * forwardInput + cos * step;
      moveZ = -cos * forwardInput - sin * step;
    } else {
      // Screen-aligned isometric WASD / analog joystick directional movement
      moveX = (rightInput - forwardInput) * 0.7071;
      moveZ = (-rightInput - forwardInput) * 0.7071;
    }

    // Overhead view: face where the right stick points
    const isoLook = looking && this.cameraMode === 'iso';
    if (isoLook) this.footHeading = Math.atan2(-(lookX - lookY), lookX + lookY);

    const rawMag = Math.hypot(moveX, moveZ);
    const analogScale = Math.min(1, rawMag);
    const mag = rawMag;
    const isSprinting = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.virtualSprint;
    const moveSpeed = (isSprinting ? 13.8 : 8.6) * (rawMag > 0.05 ? Math.max(0.35, analogScale) : 0);

    if (mag > 0.05) {
      moveX /= mag;
      moveZ /= mag;
      if (this.cameraMode === 'iso' && !isoLook) {
        const targetYaw = Math.atan2(-moveX, -moveZ);
        let diff = targetYaw - this.footHeading;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.footHeading += diff * Math.min(1, 14 * dt);
      }
    }

    // Spacebar or mobile Roll button tactical dodge roll burst
    const wantDodge = this.keys.has('Space') || this.virtualDodgeRequested;
    this.virtualDodgeRequested = false;
    if (wantDodge && this.dodgeCooldown <= 0) {
      const rollDirX = mag > 0.05 ? moveX : -Math.sin(this.footHeading);
      const rollDirZ = mag > 0.05 ? moveZ : -Math.cos(this.footHeading);
      this.dodgeCooldown = 0.85;
      this.dodgeVelX = rollDirX * 22;
      this.dodgeVelZ = rollDirZ * 22;
      this.spawnBurst(this.footX, 0.4, this.footZ, 0xd8e3ea, 4, 5, 0.25, 0.55);
    }

    this.dodgeVelX *= Math.exp(-7.5 * dt);
    this.dodgeVelZ *= Math.exp(-7.5 * dt);

    let nextX = this.footX + (moveX * moveSpeed + this.dodgeVelX) * dt;
    let nextZ = this.footZ + (moveZ * moveSpeed + this.dodgeVelZ) * dt;

    // Collide against buildings & houses
    const playerR = 0.85;
    for (const box of this.builtMap.colliders) {
      const closestX = Math.max(box.minX, Math.min(nextX, box.maxX));
      const closestZ = Math.max(box.minZ, Math.min(nextZ, box.maxZ));
      const dx = nextX - closestX;
      const dz = nextZ - closestZ;
      const dSq = dx * dx + dz * dz;
      if (dSq < playerR * playerR && dSq > 0.00001) {
        const d = Math.sqrt(dSq);
        nextX += (dx / d) * (playerR - d);
        nextZ += (dz / d) * (playerR - d);
      }
    }

    // Keep out of deep water unless on bridge
    for (const band of this.builtMap.riverBands) {
      if (Math.abs(nextZ - band.z) < band.halfWidth - 1.2) {
        const onBridge = band.bridgeXs.some((bx) => Math.abs(nextX - bx) < 7.2);
        if (!onBridge) {
          nextZ = band.z + (nextZ >= band.z ? band.halfWidth - 1.0 : -(band.halfWidth - 1.0));
        }
      }
    }

    // World radius boundary clamp
    const distFromCenter = Math.hypot(nextX, nextZ);
    if (this.builtMap.city) {
      const hit = this.builtMap.city.resolve(nextX, nextZ, this.footX, this.footZ, playerR, true);
      nextX = hit.x;
      nextZ = hit.z;
    } else if (distFromCenter > this.builtMap.worldRadius - 4) {
      const k = (this.builtMap.worldRadius - 4) / distFromCenter;
      nextX *= k;
      nextZ *= k;
    }

    this.footX = nextX;
    this.footZ = nextZ;

    // Procedural walking animation
    if (mag > 0.05) {
      this.footWalkPhase += dt * (isSprinting ? 14 : 9.5);
      const swing = Math.sin(this.footWalkPhase) * 0.62;
      this.onFootRig.leftLeg.rotation.x = swing;
      this.onFootRig.rightLeg.rotation.x = -swing;
      this.onFootRig.bodyPivot.position.y = Math.abs(Math.sin(this.footWalkPhase)) * 0.045;
      this.footSpeed = moveSpeed;
    } else {
      this.footSpeed = 0;
      this.onFootRig.leftLeg.rotation.x *= Math.exp(-10 * dt);
      this.onFootRig.rightLeg.rotation.x *= Math.exp(-10 * dt);
      this.onFootRig.bodyPivot.position.y *= Math.exp(-10 * dt);
    }

    this.onFootRig.root.position.set(this.footX, this.groundAt(this.footX, this.footZ), this.footZ);
    this.onFootRig.root.rotation.y = this.footHeading;

    if (this.keys.has('KeyF') || this.pointerDown || this.virtualFire) {
      this.fireOnFootWeapon();
    }
  }

  private updateTrafficAndPolice(dt: number): void {
    const px = this.getActivePlayerX();
    const pz = this.getActivePlayerZ();
    const loop = this.builtMap.patrolLoop;
    const nowSec = performance.now() * 0.001;

    // Wanted level police spawn & cooldown decay
    if (this.wantedLevel > 0) {
      const activePolice = this.trafficCars.filter((c) => c.isPolice);
      const desiredPolice = Math.min(4, this.wantedLevel);
      this.policeSpawnCooldown -= dt;
      if (activePolice.length < desiredPolice && this.policeSpawnCooldown <= 0) {
        this.spawnPoliceInterceptor();
        this.policeSpawnCooldown = 4.5;
      }

      const policeNear = activePolice.some((c) => Math.hypot(c.x - px, c.z - pz) < 62);
      if (policeNear) {
        this.wantedDecayTimer = Math.min(24, this.wantedDecayTimer + dt * 0.5);
      } else {
        this.wantedDecayTimer -= dt;
        if (this.wantedDecayTimer <= 0) {
          this.wantedLevel = Math.max(0, this.wantedLevel - 1);
          this.wantedDecayTimer = this.wantedLevel > 0 ? 14 : 0;
          if (this.wantedLevel === 0) {
            this.clearWantedLevel();
            this.showToast('Police Pursuit Evaded — Wanted Stars Cleared', 'cash');
          }
        }
      }
    }

    for (let i = this.trafficCars.length - 1; i >= 0; i--) {
      const tc = this.trafficCars[i];
      if (tc.hp <= 0) {
        this.scene.remove(tc.rig.group);
        this.spawnBurst(tc.x, 1.4, tc.z, 0xff7b29, 14, 15, 0.65, 1.35);
        this.audio.playExplosion(false);
        this.shakeIntensity = Math.max(this.shakeIntensity, 0.55);
        if (tc.isPolice) {
          this.save.cash += 150;
          this.save.rep += 15;
          this.addWantedStar(1, 'Police Interceptor Wrecked!');
        } else {
          this.addWantedStar(1, 'Civilian Vehicle Destroyed!');
        }
        this.trafficCars.splice(i, 1);
        this.commitSave();
        continue;
      }

      if (tc.isPolice) {
        // Flash GTA red/blue lightbar
        const flashA = Math.sin(nowSec * 16 + i) > 0;
        if (tc.rig.sirenRed) tc.rig.sirenRed.emissiveIntensity = flashA ? 2.8 : 0.25;
        if (tc.rig.sirenBlue) tc.rig.sirenBlue.emissiveIntensity = flashA ? 0.25 : 2.8;

        const dx = px - tc.x;
        const dz = pz - tc.z;
        const dist = Math.hypot(dx, dz) || 0.001;
        if (this.builtMap.city) {
          this.chaseOnStreets(tc, tc.speed * dt, 11);
        } else if (dist > 11) {
          tc.heading = Math.atan2(-dx, -dz);
          tc.x += (dx / dist) * tc.speed * dt;
          tc.z += (dz / dist) * tc.speed * dt;
        }
        // Police fire at Wanted Level 2+
        if (this.wantedLevel >= 2 && dist < 48) {
          tc.fireCooldown -= dt;
          if (tc.fireCooldown <= 0) {
            tc.fireCooldown = Math.max(1.1, 2.3 - this.wantedLevel * 0.22);
            const mat = this.flatMat(0x5ec8f2);
            const mesh = new THREE.Mesh(this.projectileGeo, mat);
            mesh.position.set(tc.x, 1.5, tc.z);
            this.scene.add(mesh);
            this.projectiles.push({
              mesh,
              x: tc.x,
              y: 1.5,
              z: tc.z,
              vx: (dx / dist) * 44,
              vz: (dz / dist) * 44,
              damage: 7 + this.wantedLevel,
              splashRadius: 0,
              slowDuration: 0,
              life: 1.6,
              fromPlayer: false,
              color: 0x5ec8f2,
            });
          }
        }
      } else if (tc.rider) {
        this.driveCityCar(tc, dt);
      } else if (loop.length >= 2) {
        // Civilian street cruiser following avenue loop
        const wp = loop[tc.patrolIndex % loop.length];
        const dx = wp[0] - tc.x;
        const dz = wp[1] - tc.z;
        const d = Math.hypot(dx, dz);
        if (d < 7) {
          tc.patrolIndex = (tc.patrolIndex + 1) % loop.length;
        } else {
          tc.heading = Math.atan2(-dx, -dz);
          tc.x += (dx / d) * tc.speed * dt;
          tc.z += (dz / d) * tc.speed * dt;
        }
      }

      tc.rig.group.position.set(tc.x, 0, tc.z);
      tc.rig.group.rotation.y = tc.heading;

      // Player vehicle collision with street traffic / police
      if (!this.isOnFoot) {
        const dx = this.physics.x - tc.x;
        const dz = this.physics.z - tc.z;
        const d = Math.hypot(dx, dz);
        if (d < 3.6 && d > 0.01) {
          const push = (3.6 - d) * 0.65;
          const nx = dx / d;
          const nz = dz / d;
          this.physics.x += nx * push;
          this.physics.z += nz * push;
          tc.x -= nx * push * 0.6;
          tc.z -= nz * push * 0.6;
          if (this.physics.speed > 13) {
            tc.hp -= 24;
            this.audio.playImpact(0.7);
            this.spawnBurst(tc.x, 1.0, tc.z, 0xffc864, 6, 9, 0.32, 0.7);
            if (!tc.isPolice && this.wantedLevel === 0) {
              this.addWantedStar(1, 'Hit & Run — Police Dispatched!');
            }
          }
        }
      }
    }
  }

  private updateAtmosphere(dt: number): void {
    // Scroll water texture subtly
    if (this.builtMap.waterMesh) {
      const mat = this.builtMap.waterMesh.material as THREE.MeshStandardMaterial;
      if (mat.map) {
        mat.map.offset.x += dt * 0.06;
      }
    }

    // Spin Navy Pier Ferris Wheel gently when in Chicago 312
    const wheel = this.builtMap.root.getObjectByName('ferrisWheelSpinner');
    if (wheel) {
      wheel.rotation.z += dt * 0.32;
    }

    // Gentle snow flurries centered near player
    const pos = this.snowPoints.geometry.attributes.position as THREE.BufferAttribute;
    const cx = this.mode === 'title' ? 0 : this.getActivePlayerX();
    const cz = this.mode === 'title' ? 0 : this.getActivePlayerZ();
    for (let i = 0; i < pos.count; i++) {
      let x = pos.getX(i) + dt * 1.4;
      let y = pos.getY(i) - dt * 4.2;
      let z = pos.getZ(i) + dt * 0.6;
      if (y < 0) {
        y = 38 + Math.random() * 8;
        x = cx + (Math.random() - 0.5) * 160;
        z = cz + (Math.random() - 0.5) * 160;
      }
      pos.setXYZ(i, x, y, z);
    }
    pos.needsUpdate = true;
  }

  private updateTurretAndWeapons(dt: number): void {
    if (this.weaponCooldown > 0) {
      this.weaponCooldown = Math.max(0, this.weaponCooldown - dt);
    }

    // Find closest enemy or barricade within 75 units for smooth auto-assist turret tracking
    let targetX: number | null = null;
    let targetZ: number | null = null;
    let bestDist = 78;

    for (const e of this.enemies) {
      const d = Math.hypot(e.x - this.physics.x, e.z - this.physics.z);
      if (d < bestDist) {
        bestDist = d;
        targetX = e.x;
        targetZ = e.z;
      }
    }
    if (targetX === null) {
      for (const b of this.barricades) {
        const d = Math.hypot(b.x - this.physics.x, b.z - this.physics.z);
        if (d < bestDist) {
          bestDist = d;
          targetX = b.x;
          targetZ = b.z;
        }
      }
    }

    let desiredLocalYaw = 0;
    if (targetX !== null && targetZ !== null) {
      const worldYaw = Math.atan2(-(targetX - this.physics.x), -(targetZ - this.physics.z));
      desiredLocalYaw = worldYaw - this.physics.heading;
    }
    // Shortest angle wrap
    let diff = desiredLocalYaw - this.vehicleRig.turretPivot.rotation.y;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    this.vehicleRig.turretPivot.rotation.y += diff * Math.min(1, 12 * dt);

    if (this.keys.has('KeyF') || this.pointerDown || this.virtualFire) {
      this.firePlayerWeapon();
    }
  }

  private updateEnemies(dt: number): void {
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.hp <= 0) {
        this.enemies.splice(i, 1);
        continue;
      }

      // Hit flash decay
      if (e.hitFlashTimer > 0) {
        e.hitFlashTimer -= dt;
        if (e.hitFlashTimer <= 0) {
          e.bundle.bodyMat.emissive.setHex(0x000000);
          e.bundle.bodyMat.emissiveIntensity = 0;
        }
      }

      if (e.slowTimer > 0) {
        e.slowTimer -= dt;
      }
      const speedMult = e.slowTimer > 0 ? 0.42 : 1.0;

      const dxToPlayer = this.getActivePlayerX() - e.x;
      const dzToPlayer = this.getActivePlayerZ() - e.z;
      const distToPlayer = Math.hypot(dxToPlayer, dzToPlayer) || 0.001;

      // Movement AI by archetype
      if (e.kind === 'convoy') {
        const wp = this.builtMap.patrolLoop[e.patrolIndex % this.builtMap.patrolLoop.length];
        const dx = wp[0] - e.x;
        const dz = wp[1] - e.z;
        const d = Math.hypot(dx, dz);
        if (d < 8) {
          e.patrolIndex = (e.patrolIndex + 1) % this.builtMap.patrolLoop.length;
        } else {
          const desiredAngle = Math.atan2(-dx, -dz);
          e.heading = desiredAngle;
          e.x += (dx / d) * e.speed * speedMult * dt;
          e.z += (dz / d) * e.speed * speedMult * dt;
        }
      } else if (e.kind === 'interceptor' || e.kind === 'drone' || e.kind === 'boss') {
        const desiredDist = e.kind === 'boss' ? 28 : 20;
        const desiredAngle = Math.atan2(-dxToPlayer, -dzToPlayer);
        e.heading = desiredAngle;
        if (this.builtMap.city && e.kind !== 'drone') {
          this.chaseOnStreets(e, e.speed * speedMult * dt, desiredDist);
        } else if (distToPlayer > desiredDist) {
          e.x += (dxToPlayer / distToPlayer) * e.speed * speedMult * dt;
          e.z += (dzToPlayer / distToPlayer) * e.speed * speedMult * dt;
        } else if (e.kind === 'drone') {
          // Orbit strafe
          e.x += (-dzToPlayer / distToPlayer) * e.speed * 0.65 * speedMult * dt;
          e.z += (dxToPlayer / distToPlayer) * e.speed * 0.65 * speedMult * dt;
        }
      }

      e.bundle.group.position.set(e.x, e.kind === 'drone' ? Math.sin(performance.now() * 0.004 + e.id) * 0.35 : 0, e.z);
      if (e.kind !== 'jammer') {
        e.bundle.group.rotation.y = e.heading;
      }

      // Attack with clear windup telegraph ring
      const attackRange = e.kind === 'boss' ? 68 : 54;
      if (distToPlayer < attackRange) {
        e.fireCooldown -= dt * speedMult;
        const ringMat = e.bundle.telegraphRing.material as THREE.MeshBasicMaterial;
        if (e.fireCooldown <= 0.65 && e.fireCooldown > 0) {
          // Visible windup telegraph expanding glow before shot
          const charge = 1 - e.fireCooldown / 0.65;
          ringMat.opacity = 0.25 + charge * 0.65;
          e.bundle.telegraphRing.scale.setScalar(0.8 + charge * 0.45);
        } else {
          ringMat.opacity = 0;
        }

        if (e.fireCooldown <= 0) {
          e.fireCooldown = e.kind === 'boss' ? 1.55 : e.kind === 'jammer' ? 2.4 : 2.1;
          ringMat.opacity = 0;
          this.fireEnemyProjectile(e, dxToPlayer / distToPlayer, dzToPlayer / distToPlayer);
        }
      } else {
        (e.bundle.telegraphRing.material as THREE.MeshBasicMaterial).opacity = 0;
      }

      // Ram collision with player vehicle
      if (distToPlayer < e.radius + 1.8) {
        const push = (e.radius + 1.8 - distToPlayer) * 0.6;
        const nx = dxToPlayer / distToPlayer;
        const nz = dzToPlayer / distToPlayer;
        this.physics.x += nx * push;
        this.physics.z += nz * push;
        if (this.physics.speed > 14) {
          const ramDmg = this.save.equippedVehicle === 'stampede_rig' ? 32 : 16;
          this.damageEnemy(e, ramDmg, 0);
          this.damagePlayer(8);
          this.physics.vx *= 0.6;
          this.physics.vz *= 0.6;
        }
      }
    }
  }

  private fireEnemyProjectile(e: ActiveEnemy, dirX: number, dirZ: number): void {
    const isBoss = e.kind === 'boss';
    const spreadAngles = isBoss ? [-0.22, 0, 0.22] : [0];
    const baseAngle = Math.atan2(dirX, dirZ);

    for (const offset of spreadAngles) {
      const a = baseAngle + offset;
      const vx = Math.sin(a) * (isBoss ? 46 : 42);
      const vz = Math.cos(a) * (isBoss ? 46 : 42);
      const mat = this.flatMat(0xff4b3a);
      const mesh = new THREE.Mesh(this.projectileGeo, mat);
      mesh.scale.setScalar(isBoss ? 2.4 : 1.6);
      mesh.position.set(e.x, 1.8, e.z);
      mesh.rotation.y = a;
      this.scene.add(mesh);
      this.projectiles.push({
        mesh,
        x: e.x,
        y: 1.8,
        z: e.z,
        vx,
        vz,
        damage: isBoss ? 18 : 11,
        splashRadius: 0,
        slowDuration: 0,
        life: 1.85,
        fromPlayer: false,
        color: 0xff4b3a,
      });
    }
  }

  private updateProjectiles(dt: number): void {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.z += p.vz * dt;
      p.y += (p.vy ?? 0) * dt;
      p.mesh.position.set(p.x, p.y, p.z);

      let remove = p.life <= 0 || p.y < 0 || !!this.builtMap.city?.inBuilding(p.x, p.z);

      if (!remove && p.fromPlayer) {
        // Check enemy hits
        for (const e of this.enemies) {
          if (e.hp <= 0 || p.y > ENEMY_TOP[e.kind]) continue;
          if (Math.hypot(e.x - p.x, e.z - p.z) < e.radius + 0.8) {
            if (p.splashRadius > 0) {
              this.spawnBurst(p.x, 1.4, p.z, p.color, 12, 14, 0.48, 1.3);
              this.audio.playExplosion(false);
              for (const other of this.enemies) {
                if (Math.hypot(other.x - p.x, other.z - p.z) <= p.splashRadius + other.radius) {
                  this.damageEnemy(other, p.damage, p.slowDuration);
                }
              }
            } else {
              this.spawnBurst(p.x, 1.5, p.z, p.color, 5, 10, 0.25, 0.8);
              this.damageEnemy(e, p.damage, p.slowDuration);
            }
            remove = true;
            break;
          }
        }

        // Check traffic & police cruiser hits
        if (!remove) {
          for (const tc of this.trafficCars) {
            if (tc.hp <= 0 || p.y > 3) continue;
            if (Math.hypot(tc.x - p.x, tc.z - p.z) < 2.6) {
              tc.hp -= p.damage;
              this.spawnBurst(p.x, 1.3, p.z, p.color, 6, 10, 0.28, 0.85);
              if (p.splashRadius > 0) {
                this.audio.playExplosion(false);
                for (const other of this.enemies) {
                  if (Math.hypot(other.x - p.x, other.z - p.z) <= p.splashRadius + other.radius) {
                    this.damageEnemy(other, p.damage, p.slowDuration);
                  }
                }
              }
              remove = true;
              break;
            }
          }
        }

        // Check barricade hits during Avalanche Clear job
        if (!remove) {
          for (let j = this.barricades.length - 1; j >= 0; j--) {
            const b = this.barricades[j];
            if (Math.hypot(b.x - p.x, b.z - p.z) < 2.8) {
              b.hp -= p.damage;
              this.spawnBurst(p.x, 1.2, p.z, 0xaad4e6, 6, 10, 0.35, 0.9);
              remove = true;
              if (b.hp <= 0) {
                this.destroyBarricade(j);
              }
              break;
            }
          }
        }
      } else if (!remove && !p.fromPlayer) {
        const hitR = this.isOnFoot ? 1.45 : 2.2;
        if (Math.hypot(this.getActivePlayerX() - p.x, this.getActivePlayerZ() - p.z) < hitR) {
          this.damagePlayer(p.damage);
          this.spawnBurst(p.x, 1.3, p.z, 0xff5a36, 6, 9, 0.3, 0.85);
          remove = true;
        }
      }

      if (remove) {
        this.scene.remove(p.mesh);
        this.projectiles.splice(i, 1);
      }
    }
  }

  private destroyBarricade(index: number): void {
    const b = this.barricades[index];
    this.scene.remove(b.mesh);
    this.barricades.splice(index, 1);
    this.spawnBurst(b.x, 1.4, b.z, 0xcce8f5, 12, 14, 0.55, 1.2);
    this.audio.playExplosion(false);
    this.shakeIntensity = Math.max(this.shakeIntensity, 0.45);
    if (this.activeJob && this.activeJob.spec.kind === 'barricade_clear') {
      this.activeJob.progress++;
    }
  }

  private updateJobsAndBarricades(dt: number): void {
    // Allow smashing barricades by ramming them with vehicle
    for (let j = this.barricades.length - 1; j >= 0; j--) {
      const b = this.barricades[j];
      if (Math.hypot(this.physics.x - b.x, this.physics.z - b.z) < 3.4) {
        this.destroyBarricade(j);
      }
    }

    if (!this.activeJob) return;

    this.activeJob.timeRemaining -= dt;
    if (this.activeJob.timeRemaining <= 0) {
      const title = this.activeJob.spec.title;
      this.clearMissions();
      this.showToast(`Job Expired: ${title}`, 'warn');
      return;
    }

    // Check waypoint arrival for Delivery / Courier jobs
    if (
      (this.activeJob.spec.kind === 'delivery' || this.activeJob.spec.kind === 'courier') &&
      this.activeJob.targetPos
    ) {
      const d = Math.hypot(
        this.physics.x - this.activeJob.targetPos[0],
        this.physics.z - this.activeJob.targetPos[1],
      );
      if (d < 7.2) {
        this.activeJob.progress++;
        this.audio.playComboChime(this.activeJob.progress + 1);
        this.spawnBurst(this.activeJob.targetPos[0], 1.5, this.activeJob.targetPos[1], 0xf5b041, 10, 11, 0.5, 1.0);
        if (this.activeJob.progress < this.activeJob.spec.targetCount) {
          const next = this.pickFarWaypoint(this.activeJob.targetPos);
          if (this.builtMap.city) this.activeJob.timeRemaining += this.legSeconds(next);
          this.activeJob.targetPos = next;
          this.objectiveBeacon.position.set(next[0], 0, next[1]);
        }
      }
    }

    // Also include live unbanked drift score toward drift trial completion
    if (this.activeJob.spec.kind === 'drift_trial') {
      const liveTotal = this.activeJob.driftAccumulated + Math.round(this.physics.driftScore * this.physics.driftMultiplier);
      this.activeJob.progress = Math.min(this.activeJob.spec.targetCount, liveTotal);
    }

    // Complete job when target met
    if (this.activeJob.progress >= this.activeJob.spec.targetCount) {
      const rewardCash = this.activeJob.spec.rewardCash;
      const rewardRep = this.activeJob.spec.rewardRep;
      const title = this.activeJob.spec.title;
      this.save.cash += rewardCash;
      this.save.rep += rewardRep;
      this.save.jobsCompleted++;
      this.clearMissions();
      this.audio.playCashReward();
      this.showToast(`Job Complete: ${title} (+${rewardCash} Silver · +${rewardRep} Rep)`, 'cash');
      this.commitSave();
    }
  }

  private updateParticles(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= dt;
      if (pt.life <= 0) {
        this.scene.remove(pt.mesh);
        this.particles.splice(i, 1);
        continue;
      }
      pt.vy -= pt.gravity * dt;
      pt.mesh.position.x += pt.vx * dt;
      pt.mesh.position.y = Math.max(0.1, pt.mesh.position.y + pt.vy * dt);
      pt.mesh.position.z += pt.vz * dt;
      const t = 1 - pt.life / pt.maxLife;
      const s = pt.scaleStart + (pt.scaleEnd - pt.scaleStart) * t;
      pt.mesh.scale.setScalar(s);
    }

    for (let i = this.skidMarks.length - 1; i >= 0; i--) {
      const s = this.skidMarks[i];
      s.life -= dt;
      if (s.life <= 0) {
        this.scene.remove(s.mesh);
        this.skidMarks.splice(i, 1);
      } else if (s.life < 1.2) {
        s.mesh.scale.x = s.life / 1.2;
      }
    }
  }

  private updateCompassAndBeacon(dt: number): void {
    if (this.objectiveBeacon.visible) {
      const diamond = this.objectiveBeacon.getObjectByName('beaconDiamond');
      if (diamond) {
        diamond.rotation.y += dt * 2.2;
        diamond.position.y = 4.5 + Math.sin(performance.now() * 0.004) * 0.6;
      }
    }

    const navTarget = this.getPrimaryTargetCoords();
    if (navTarget) {
      const px = this.getActivePlayerX();
      const pz = this.getActivePlayerZ();
      this.compassArrow.visible = true;
      // On real streets, point along the route rather than through the buildings.
      const ahead = this.route?.find((p) => Math.hypot(p[0] - px, p[1] - pz) > 16);
      const aim = ahead ?? navTarget;
      this.compassArrow.position.set(px, 0.2, pz);
      const yaw = Math.atan2(-(aim[0] - px), -(aim[1] - pz));
      this.compassArrow.rotation.y = yaw;
      if (this.firstPerson) this.compassArrow.position.set(px - Math.sin(this.footHeading) * 5, 0.1, pz - Math.cos(this.footHeading) * 5);
    } else {
      this.compassArrow.visible = false;
    }
  }

  private getPrimaryTargetCoords(): [number, number] | null {
    if (this.cityJob) {
      const stop = this.cityJob.plan.stops[this.cityJob.index];
      return [stop.x, stop.z];
    }
    if (this.activeJob?.targetPos) return this.activeJob.targetPos;
    if (this.barricades.length > 0) {
      let best = this.barricades[0];
      let bestD = Infinity;
      for (const b of this.barricades) {
        const d = Math.hypot(b.x - this.physics.x, b.z - this.physics.z);
        if (d < bestD) {
          bestD = d;
          best = b;
        }
      }
      return [best.x, best.z];
    }
    if (this.enemies.length > 0) {
      let best = this.enemies[0];
      let bestD = Infinity;
      for (const e of this.enemies) {
        const d = Math.hypot(e.x - this.physics.x, e.z - this.physics.z);
        if (d < bestD) {
          bestD = d;
          best = e;
        }
      }
      return [best.x, best.z];
    }
    return null;
  }

  // =========================================================================
  // HUD SNAPSHOT EMITTER (THROTTLED ~16Hz SO REACT NEVER STALLS WEBGL)
  // =========================================================================

  private emitHudThrottled(dt: number): void {
    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.06) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }
  }

  private emitHud(): void {
    const weapon = getWeaponSpec(this.save.equippedWeapon);
    const rateMult = 1 + (effectiveUpgradeLevels(this.save, this.save.equippedVehicle).weapon - 1) * 0.08;
    const maxCd = weapon.fireInterval / rateMult;
    const weaponCooldownRatio = Math.max(0, Math.min(1, 1 - this.weaponCooldown / maxCd));

    const px = this.getActivePlayerX();
    const pz = this.getActivePlayerZ();
    const garageDist = this.garageDistance(px, pz);
    const nearGarage = garageDist < 12;
    const vendor = this.nearVendor();
    const nearVehicle = this.isOnFoot && Math.hypot(this.footX - this.physics.x, this.footZ - this.physics.z) <= 8.8;
    const nearStealableCar =
      this.isOnFoot &&
      !nearVehicle &&
      this.trafficCars.some((tc) => !tc.isPolice && Math.hypot(tc.x - this.footX, tc.z - this.footZ) <= 8.2);

    const activeFootSpec = getOnFootWeaponSpec(this.save.equippedOnFootWeapon);
    const onFootAmmo = this.onFootAmmoMap[activeFootSpec.id] ?? activeFootSpec.magSize;

    let activeMission: ActiveMissionSnapshot | null = null;
    const navTarget = this.getPrimaryTargetCoords();

    if (this.cityJob) {
      const { plan, index, time, load, done } = this.cityJob;
      activeMission = {
        kind: 'job',
        id: plan.id,
        title: done ? `${plan.title} · ${done} done` : plan.title,
        objective: plan.stops[index].label + (this.carryingLoad() ? ` · ${plan.fragile} ${Math.round(load)}%` : ''),
        progress: index,
        target: plan.stops.length,
        timeRemaining: Math.max(0, Math.ceil(time)),
        targetX: plan.stops[index].x,
        targetZ: plan.stops[index].z,
      };
    } else if (this.activeJob) {
      const kind = this.activeJob.spec.kind;
      const objective =
        kind === 'delivery'
          ? 'Deliver supplies to beacon'
          : kind === 'courier'
            ? 'Reach Calgary dispatch checkpoint'
            : kind === 'drift_trial'
              ? 'Score chained drift points'
              : 'Clear ice-rock barricades';
      activeMission = {
        kind: 'job',
        id: this.activeJob.spec.id,
        title: this.activeJob.spec.title,
        objective,
        progress: Math.round(this.activeJob.progress),
        target: this.activeJob.spec.targetCount,
        timeRemaining: Math.max(0, Math.ceil(this.activeJob.timeRemaining)),
        targetX: navTarget ? navTarget[0] : null,
        targetZ: navTarget ? navTarget[1] : null,
      };
    } else if (this.activeOp) {
      activeMission = {
        kind: 'op',
        id: this.activeOp.spec.id,
        title: this.activeOp.spec.title,
        objective: 'Neutralize hostile targets',
        progress: this.activeOp.defeated,
        target: this.activeOp.totalTargets,
        timeRemaining: null,
        targetX: navTarget ? navTarget[0] : null,
        targetZ: navTarget ? navTarget[1] : null,
      };
    }

    const entities: MiniMapEntity[] = [
      { x: this.builtMap.garagePos[0], z: this.builtMap.garagePos[1], kind: 'garage', label: 'Garage' },
    ];
    for (const lm of this.builtMap.landmarks) {
      if (lm.label !== 'Alpine Garage') {
        entities.push({ x: lm.x, z: lm.z, kind: 'landmark', label: lm.label });
      }
    }
    if (this.cityJob) {
      const stop = this.cityJob.plan.stops[this.cityJob.index];
      entities.push({ x: stop.x, z: stop.z, kind: 'objective', label: stop.label });
    }
    if (this.activeJob?.targetPos) {
      entities.push({ x: this.activeJob.targetPos[0], z: this.activeJob.targetPos[1], kind: 'objective' });
    }
    for (const b of this.barricades) {
      entities.push({ x: b.x, z: b.z, kind: 'objective' });
    }
    for (const e of this.enemies) {
      entities.push({ x: e.x, z: e.z, kind: e.kind === 'boss' ? 'boss' : 'enemy' });
    }
    for (const tc of this.trafficCars) {
      if (tc.isPolice) {
        entities.push({ x: tc.x, z: tc.z, kind: 'enemy' });
      }
    }

    // Use scratch color reference silently to ensure clean lint
    _colorTmp.setHex(0xffffff);
    _vecB.set(0, 0, 0);

    this.callbacks.onHudUpdate({
      speedKmh: this.isOnFoot ? 0 : Math.round(this.physics.speed * 3.8),
      hp: Math.round(this.playerHp),
      maxHp: Math.round(this.playerMaxHp),
      nitro: Math.round(this.physics.nitro),
      isDrifting: !this.isOnFoot && this.physics.isDrifting,
      driftScore: this.isOnFoot ? 0 : Math.round(this.physics.driftScore),
      driftMultiplier: this.physics.driftMultiplier,
      driftAngleDeg: Math.round(this.physics.driftAngleDeg),
      driftDurationSec: Number(this.physics.driftDuration.toFixed(1)),
      driftTimerRatio: Math.max(0, Math.min(1, this.physics.driftGraceTimer / this.physics.maxDriftGrace)),
      cash: Math.round(this.save.cash),
      rep: Math.round(this.save.rep),
      equippedWeapon: this.save.equippedWeapon,
      weaponCooldownRatio,
      isOnFoot: this.isOnFoot,
      nearVehicle,
      nearStealableCar,
      equippedOnFootWeapon: this.save.equippedOnFootWeapon,
      onFootAmmo,
      onFootMagSize: activeFootSpec.magSize,
      isReloading: this.reloadTimer > 0,
      hasTeflonArmour: this.save.hasTeflonArmour,
      wantedLevel: this.wantedLevel,
      cameraMode: this.cameraMode,
      nearGarage,
      nearVendor: vendor ? { id: vendor.id, name: vendor.name, icon: vendor.icon } : null,
      street: this.builtMap.city?.streetAt(px, pz) ?? '',
      quadrant: this.builtMap.city?.quadrant(px, pz) ?? '',
      route: this.route,
      playerX: px,
      playerZ: pz,
      playerHeading: this.getActivePlayerHeading(),
      worldRadius: this.builtMap.worldRadius,
      mapId: this.builtMap.id,
      activeMission,
      entities,
      toast: this.activeToast
        ? { text: this.activeToast.text, tone: this.activeToast.tone, id: this.activeToast.id }
        : null,
      muted: this.audio.muted,
      isWrecked: this.isWrecked,
    });
  }

  // =========================================================================
  // EVENT HANDLERS & CLEAN DISPOSAL
  // =========================================================================

  private handleResize = (): void => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2) * this.resolution);
    this.photoPipeline.setSize(w, h);
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    const activeTag = (document.activeElement as HTMLElement | null)?.tagName;
    if (activeTag === 'INPUT' || activeTag === 'TEXTAREA') {
      return;
    }

    if (
      ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code) &&
      this.mode === 'playing' &&
      !this.paused
    ) {
      e.preventDefault();
    }

    this.audio.unlock();
    this.keys.add(e.code);

    if (this.mode === 'title') {
      // A focused button, or an open box, keeps its own Enter and Space
      if (activeTag !== 'BUTTON' && !document.querySelector('[role=dialog]') && (e.code === 'Enter' || e.code === 'Space')) {
        e.preventDefault();
        this.startGame();
      }
      return;
    }

    // Photo Mode handles its own movement/orbit shortcuts exclusively
    if (this.photoMode) {
      if (!e.repeat) {
        if (e.code === 'Escape' || e.code === 'KeyP') {
          this.callbacks.onRequestModal('photo');
        } else if (e.code === 'KeyR') {
          this.resetPhotoCamera(false);
        }
      }
      return;
    }

    // Edge-triggered gameplay shortcuts
    if (!e.repeat) {
      if (e.code === 'Escape') {
        this.callbacks.onRequestModal('pause');
      } else if (e.code === 'KeyP') {
        this.callbacks.onRequestModal('photo');
      } else if (e.code === 'KeyH') {
        this.callbacks.onRequestModal('controls');
      } else if (e.code === 'KeyG') {
        this.callbacks.onRequestModal('garage');
      } else if (e.code === 'KeyE' && !this.paused) {
        if (this.nearVendor()) {
          this.callbacks.onRequestModal('vendor');
        } else if (this.isNearGarage() && !this.isOnFoot) {
          this.callbacks.onRequestModal('garage');
        } else {
          this.toggleExitEnterVehicle();
        }
      } else if (e.code === 'KeyV' && !this.paused) {
        this.toggleExitEnterVehicle();
      } else if (e.code === 'KeyC' && !this.paused) {
        this.toggleCameraMode();
      } else if (e.code === 'KeyR' && !this.paused && this.isOnFoot) {
        this.reloadOnFootWeapon();
      } else if (e.code === 'KeyM') {
        this.callbacks.onRequestModal('map');
      } else if (!this.paused) {
        const idxMap: Record<string, number> = {
          Digit1: 0,
          Digit2: 1,
          Digit3: 2,
          Digit4: 3,
          Digit5: 4,
          Digit6: 5,
          Digit7: 6,
          Digit8: 7,
        };
        if (e.code in idxMap) {
          const idx = idxMap[e.code];
          if (this.isOnFoot) {
            const footWep = ON_FOOT_WEAPONS[idx];
            if (footWep && ownsFootWeapon(this.save, footWep.id)) {
              this.selectOrBuyOnFootWeapon(footWep.id);
            }
          } else {
            const weapon = WEAPONS[idx];
            if (weapon && this.save.ownedWeapons.includes(weapon.id)) {
              this.selectOrBuyWeapon(weapon.id);
            }
          }
        }
      }
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private handleBlur = (): void => {
    this.keys.clear();
    this.pointerDown = this.aiming = false;
    this.lookPointer = null;
    this.clearVirtualInputs();
    this.photoDragging = false;
    this.photoActivePointers.clear();
  };

  private handlePointerDown = (e: PointerEvent): void => {
    if (this.photoMode) {
      this.photoActivePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (this.photoActivePointers.size === 1) {
        this.photoDragging = true;
        this.photoLastPointerX = e.clientX;
        this.photoLastPointerY = e.clientY;
      } else if (this.photoActivePointers.size === 2) {
        this.photoDragging = false;
        const pts = Array.from(this.photoActivePointers.values());
        this.photoPinchStartDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        this.photoPinchStartZoom = this.photoDist;
      }
      return;
    }

    if (this.firstPerson && this.mode === 'playing' && !this.paused) {
      this.audio.unlock();
      if (e.pointerType !== 'mouse') {
        // Touch: drag to look; the fire button shoots
        this.lookPointer ??= { id: e.pointerId, x: e.clientX, y: e.clientY };
        return;
      }
      if (e.button === 2) this.aiming = true;
      if (document.pointerLockElement !== this.renderer.domElement && !this.lockRefused) {
        // The first click takes the mouse
        Promise.resolve(this.renderer.domElement.requestPointerLock()).catch(() => (this.lockRefused = true));
        return;
      }
    }

    if (e.button === 0 && this.mode === 'playing' && !this.paused) {
      this.audio.unlock();
      this.pointerDown = true;
    }
  };

  private handlePointerMove = (e: PointerEvent): void => {
    if (this.firstPerson && !this.paused) {
      if (this.lookPointer?.id === e.pointerId) {
        this.look(e.clientX - this.lookPointer.x, e.clientY - this.lookPointer.y, 0.0052);
        this.lookPointer.x = e.clientX;
        this.lookPointer.y = e.clientY;
      } else if (e.pointerType === 'mouse' && (document.pointerLockElement === this.renderer.domElement || (this.lockRefused && e.buttons))) {
        this.look(e.movementX, e.movementY, 0.0022);
      }
      return;
    }
    if (!this.photoMode) return;
    if (this.photoActivePointers.has(e.pointerId)) {
      this.photoActivePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }
    if (this.photoActivePointers.size === 2) {
      const pts = Array.from(this.photoActivePointers.values());
      const curDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      if (this.photoPinchStartDist > 8) {
        const ratio = this.photoPinchStartDist / Math.max(8, curDist);
        this.photoDist = Math.max(4, Math.min(110, this.photoPinchStartZoom * ratio));
      }
      return;
    }
    if (this.photoDragging) {
      const dx = e.clientX - this.photoLastPointerX;
      const dy = e.clientY - this.photoLastPointerY;
      this.photoLastPointerX = e.clientX;
      this.photoLastPointerY = e.clientY;
      this.photoYaw -= dx * 0.0065;
      this.photoPitch = Math.max(-0.08, Math.min(1.42, this.photoPitch + dy * 0.0055));
    }
  };

  private handlePointerUp = (e: PointerEvent): void => {
    if (this.lookPointer?.id === e.pointerId) {
      this.lookPointer = null;
      return;
    }
    if (e.pointerType === 'mouse' && !(e.buttons & 2)) this.aiming = false;
    if (e.button !== 2) this.pointerDown = false;
    this.photoActivePointers.delete(e.pointerId);
    if (this.photoActivePointers.size === 0) {
      this.photoDragging = false;
    }
  };

  private handleWheel = (e: WheelEvent): void => {
    if (!this.photoMode) return;
    e.preventDefault();
    this.photoDist = Math.max(4, Math.min(110, this.photoDist + e.deltaY * 0.025));
  };

  private handleContextMenu = (e: Event): void => {
    if (this.isOnFoot) e.preventDefault();
  };

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
  };

  private isNearGarage(): boolean {
    return this.garageDistance(this.physics.x, this.physics.z) < 13;
  }

  /** Distance to the nearest garage door. */
  private garageDistance(x: number, z: number): number {
    return Math.min(...[this.builtMap.garagePos, ...(this.builtMap.garages ?? [])].map(([gx, gz]) => Math.hypot(x - gx, z - gz)));
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    window.removeEventListener('resize', this.handleResize);
    this.sizeWatch.disconnect();
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
    window.removeEventListener('pointercancel', this.handlePointerUp);
    this.renderer.domElement.removeEventListener('pointerdown', this.handlePointerDown);
    this.renderer.domElement.removeEventListener('contextmenu', this.handleContextMenu);
    if (document.pointerLockElement === this.renderer.domElement) document.exitPointerLock();
    this.skyMap?.dispose();
    this.skyEnv?.dispose();
    this.roomEnv.dispose();
    for (const m of this.flatMats.values()) m.dispose();
    this.renderer.domElement.removeEventListener('wheel', this.handleWheel);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);

    this.photoPipeline.dispose();
    this.particleGeo.dispose();
    this.skidGeo.dispose();
    this.projectileGeo.dispose();
    this.railGeo.dispose();
    this.textures.dispose();
    this.audio.dispose();
    this.renderer.dispose();
  }
}

export { VEHICLES, WEAPONS };
