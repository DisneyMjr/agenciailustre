import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

export function mountSculpture(host: HTMLDivElement) {
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: "low-power" });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.55));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.18;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 50);
  const environmentScene = new RoomEnvironment();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const environment = pmrem.fromScene(environmentScene, 0.055);
  scene.environment = environment.texture;
  environmentScene.dispose();
  pmrem.dispose();

  const graphite = new THREE.MeshPhysicalMaterial({
    color: "#252322", metalness: 0.85, roughness: 0.23, clearcoat: 0.55,
  });
  const graphiteEdge = new THREE.MeshStandardMaterial({ color: "#64615e", metalness: 0.94, roughness: 0.26 });
  const orange = new THREE.MeshPhysicalMaterial({
    color: "#ff6a00", metalness: 0.6, roughness: 0.26, clearcoat: 0.45,
    emissive: "#ff4500", emissiveIntensity: 0.08,
  });
  const orangeEdge = new THREE.MeshStandardMaterial({ color: "#fa7b25", metalness: 0.76, roughness: 0.26 });
  const key = new THREE.DirectionalLight("#fff1db", 3.4);
  key.position.set(-5, 4, 4);
  const glow = new THREE.PointLight("#ff6a00", 20, 16);
  glow.position.set(1.9, -2.7, 2.5);
  const rim = new THREE.DirectionalLight("#dedfe0", 2.2);
  rim.position.set(2.6, 5, -2);
  scene.add(key, glow, rim);

  const group = new THREE.Group();
  const plates: THREE.Mesh<THREE.ExtrudeGeometry, THREE.Material[]>[] = [];
  const cuts = [
    { width: 4.6, height: 1.50, x: 0.08, y: -1.02, z: -0.22, depth: 0.28, color: true },
    { width: 5.15, height: 1.62, x: -0.1, y: -0.31, z: 0.14, depth: 0.42, color: false },
    { width: 4.70, height: 1.20, x: 0.31, y: 0.39, z: 0.49, depth: 0.23, color: true },
    { width: 4.10, height: 1.32, x: 0.55, y: 0.93, z: 0.82, depth: 0.41, color: false },
    { width: 2.30, height: 0.79, x: 0.88, y: 1.70, z: 1.03, depth: 0.25, color: true },
  ];

  for (const cut of cuts) {
    const { width, height, depth } = cut;
    const bevel = 0.046;
    const shear = height * 0.61;
    const shape = new THREE.Shape();
    shape.moveTo(-width / 2 - shear, -height / 2);
    shape.lineTo(width / 2 - shear, -height / 2);
    shape.lineTo(width / 2 + shear, height / 2);
    shape.lineTo(-width / 2 + shear, height / 2);
    shape.closePath();
    const geometry = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, steps: 1 });
    const plate = new THREE.Mesh(geometry, cut.color ? [orange, orangeEdge] : [graphite, graphiteEdge]);
    plate.position.set(cut.x, cut.y, cut.z);
    plates.push(plate);
    group.add(plate);
  }
  scene.add(group);
  renderer.domElement.setAttribute("aria-hidden", "true");
  host.appendChild(renderer.domElement);

  function resize() {
    const width = Math.max(host.clientWidth, 1);
    const height = Math.max(host.clientHeight, 1);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.position.set(0, 0, Math.max(8.5, 9.5 / camera.aspect));
    camera.updateProjectionMatrix();
  }
  const sizes = new ResizeObserver(resize);
  sizes.observe(host);
  resize();

  return {
    render: (time: number, scroll: number, pulse: number, pointer: number) => {
      group.rotation.set(0.34 - scroll * 0.32, -0.59 + pointer * 0.24 + scroll * 0.46, 0.69 - scroll * 0.31);
      group.position.set(0.28 + scroll * 0.41, -0.17 + Math.sin(time * 0.75) * 0.075, 0.1);
      group.scale.setScalar(1 + scroll * 0.21 + pulse * 0.015);
      orange.emissiveIntensity = 0.07 + pulse * 0.19;
      glow.intensity = 20 + pulse * 12;
      renderer.render(scene, camera);
    },
    dispose: () => {
      sizes.disconnect();
      plates.forEach(mesh => mesh.geometry.dispose());
      [graphite, graphiteEdge, orange, orangeEdge].forEach(material => material.dispose());
      environment.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
