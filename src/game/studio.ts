import * as THREE from 'three';

/** Reflections of a dark photo studio: a black room with strip lights overhead and a soft panel on each side. */
export function studio(renderer: THREE.WebGLRenderer): THREE.Texture {
  const room = new THREE.Scene();
  room.background = new THREE.Color(0x050506);
  const add = (w: number, h: number, light: number, at: [number, number, number]) => {
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(light, light, light * 1.02), side: THREE.DoubleSide }));
    panel.position.set(...at);
    panel.lookAt(0, 0, 0);
    room.add(panel);
  };
  for (const x of [-3, 0, 3]) add(1.1, 11, 4.6, [x, 6, 0]);
  for (const s of [-1, 1]) {
    add(12, 1.6, 2.6, [s * 9, 2.6, 0]);
    add(7, 2.4, 3.4, [0, 2, s * 9]);
  }
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x15120f }));
  floor.position.y = -1.5;
  room.add(floor);
  const maker = new THREE.PMREMGenerator(renderer);
  const texture = maker.fromScene(room, 0.03).texture;
  maker.dispose();
  room.traverse((o) => {
    if (o instanceof THREE.Mesh) {
      o.geometry.dispose();
      (o.material as THREE.Material).dispose();
    }
  });
  return texture;
}
