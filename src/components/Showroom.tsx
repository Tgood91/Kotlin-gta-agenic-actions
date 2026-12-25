import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import skyUrl from '../assets/downtown/sky-evening.webp';
import { AFTERMARKET_CARS } from '../game/aftermarketCatalog';
import { createAftermarketCar, createGarageCar, createMarketCar, MARKET_CARS } from '../game/carModels';
import { getVehicleSpec, VEHICLES } from '../game/catalog';
import { ON_FOOT_WEAPONS } from '../game/onFootWeapons';
import { SaveData, VehicleId } from '../game/types';
import { createWeapon, WEAPON_IDS, WeaponModelId } from '../game/weaponModels';

export type ShowroomSet = 'garage' | 'weapons' | 'market' | 'aftermarket';
const UPPER = new Set(['sti', 'crx', 'gtr', 'wrx', 'rs', 'ra', 'gsx', 'se']);
const words = (id: string) => id.split('-').map((w) => (/\d/.test(w) || UPPER.has(w) ? w.toUpperCase() : w[0].toUpperCase() + w.slice(1))).join(' ');
const LISTS: Record<ShowroomSet, { id: string; name: string }[]> = {
  garage: VEHICLES.map((v) => ({ id: v.id, name: v.name })),
  weapons: WEAPON_IDS.map((id) => ({ id, name: ON_FOOT_WEAPONS.find((w) => w.id === id)?.name ?? id })),
  market: Object.keys(MARKET_CARS).map((id) => ({ id, name: words(id) })),
  aftermarket: AFTERMARKET_CARS.map((c) => ({ id: c.id, name: c.name })),
};
const build = (set: ShowroomSet, id: string, save: SaveData): THREE.Object3D =>
  (set === 'weapons' ? createWeapon(id as WeaponModelId).group : set === 'market' ? createMarketCar(id) : set === 'aftermarket' ? createAftermarketCar(id) : createGarageCar(id as VehicleId, save.vehiclePaint[id as VehicleId] ?? getVehicleSpec(id as VehicleId).defaultColor)) ?? new THREE.Group();

/** One turntable for everything on sale. It draws only while it is on screen and something is moving. */
export function Showroom({ set, save }: { set: ShowroomSet; save: SaveData }) {
  const host = useRef<HTMLDivElement>(null);
  const show = useRef<((object: THREE.Object3D) => void) | null>(null);
  const [picked, setPicked] = useState<Partial<Record<ShowroomSet, string>>>({ garage: save.equippedVehicle, weapons: save.equippedOnFootWeapon });
  const [failed, setFailed] = useState(false);
  const id = picked[set] ?? LISTS[set][0].id;
  const color = save.vehiclePaint[id as VehicleId];

  useEffect(() => {
    const box = host.current!;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      setFailed(true);
      return;
    }
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    renderer.domElement.className = 'w-full h-full block cursor-grab active:cursor-grabbing touch-pan-y';
    box.append(renderer.domElement);
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(28, 2, 0.01, 60);
    const sun = new THREE.DirectionalLight(0xffdfb4, 3);
    sun.position.set(-3, 5, 4);
    scene.add(sun, new THREE.HemisphereLight(0xffeedd, 0x44403a, 0.8));
    scene.environmentIntensity = 1.6;
    let environment: THREE.Texture | null = null;
    let closed = false;
    new THREE.TextureLoader().load(skyUrl, (t) => {
      if (!closed) {
        t.mapping = THREE.EquirectangularReflectionMapping;
        t.colorSpace = THREE.SRGBColorSpace;
        const maker = new THREE.PMREMGenerator(renderer);
        environment = maker.fromEquirectangular(t).texture;
        maker.dispose();
        scene.environment = environment;
      }
      t.dispose();
    });

    let turntable: THREE.Object3D | null = null;
    let size = 1;
    let [yaw, held, x0] = [0.7, false, 0];
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    show.current = (object) => {
      if (turntable) scene.remove(turntable);
      const bounds = new THREE.Box3().setFromObject(object);
      object.position.sub(bounds.getCenter(new THREE.Vector3()));
      size = bounds.getSize(new THREE.Vector3()).length();
      turntable = new THREE.Group().add(object);
      scene.add(turntable);
    };
    const resize = () => {
      const [w, h] = [box.clientWidth, box.clientHeight];
      if (!w || !h) return;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    const watch = new ResizeObserver(resize);
    watch.observe(box);
    let frame = 0;
    let last = 0;
    let visible = true;
    const seen = new IntersectionObserver(([e]) => (visible = e.isIntersecting));
    seen.observe(box);
    const draw = (now: number) => {
      frame = requestAnimationFrame(draw);
      if (!visible || !turntable || now - last < 30) return;
      if (!held && !still) yaw += Math.min(0.1, (now - last) / 1000) * 0.35;
      last = now;
      turntable.rotation.y = yaw;
      const far = size * 1.25 * Math.max(1, 1.9 / camera.aspect);
      camera.position.set(0, far * 0.24, far);
      camera.lookAt(0, 0, 0);
      renderer.render(scene, camera);
    };
    frame = requestAnimationFrame(draw);
    const canvas = renderer.domElement;
    canvas.onpointerdown = (e) => {
      [held, x0] = [true, e.clientX];
      canvas.setPointerCapture(e.pointerId);
    };
    canvas.onpointermove = (e) => {
      if (held) yaw += (e.clientX - x0) * 0.01;
      x0 = e.clientX;
    };
    canvas.onpointerup = canvas.onpointercancel = () => (held = false);
    return () => {
      closed = true;
      cancelAnimationFrame(frame);
      watch.disconnect();
      seen.disconnect();
      show.current = null;
      environment?.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    };
  }, []);

  useEffect(() => {
    if (!failed) show.current?.(build(set, id, save));
  }, [set, id, color, failed]);

  if (failed) return null;
  return (
    <section aria-label="Showroom" className="mb-4 rounded-xl border border-white/10 overflow-hidden bg-gradient-to-b from-[#2b3640] to-[#11181e]">
      <div ref={host} data-testid="showroom" className="h-52 sm:h-64" />
      <div className="flex gap-1.5 overflow-x-auto p-2 border-t border-white/8">
        {LISTS[set].map((item) => (
          <button
            key={item.id}
            type="button"
            aria-pressed={item.id === id}
            onClick={() => setPicked((p) => ({ ...p, [set]: item.id }))}
            className={`shrink-0 px-2.5 py-1.5 rounded-lg text-xs cursor-pointer transition-colors ${
              item.id === id ? 'bg-[#e89b3c] text-[#11171c] font-semibold' : 'bg-white/8 hover:bg-white/14 text-[#e4ecf2]'
            }`}
          >
            {item.name}
          </button>
        ))}
      </div>
    </section>
  );
}
