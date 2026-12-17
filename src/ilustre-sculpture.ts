import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

export function mountSculpture(host: HTMLDivElement) {
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: "low-power" });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100);
  camera.position.set(0, 0, 9.9);
  const room = new RoomEnvironment();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const environment = pmrem.fromScene(room, 0.035);
  scene.environment = environment.texture;
  room.dispose();
  pmrem.dispose();

  const metal = new THREE.MeshPhysicalMaterial({
    color: "#ff6500", metalness: 0.98, roughness: 0.22, clearcoat: 0.7,
    clearcoatRoughness: 0.18, envMapIntensity: 1.7, side: THREE.DoubleSide,
  });
  const light = new THREE.DirectionalLight("#fff4e4", 3.1);
  light.position.set(3, 5, 4);
  scene.add(light);
  const rim = new THREE.DirectionalLight("#ffdec1", 4.2);
  rim.position.set(-4, -1, -2);
  scene.add(rim);

  // Build two interlocked, tapered bands from the geometry of the Ilustre mark.
  const group = new THREE.Group();
  const geometry = new THREE.BufferGeometry();
  const vertices: number[] = [];
  const indices: number[] = [];
  const sections = 192;
  for (let index = 0; index <= sections; index++) {
    const angle = index / sections * Math.PI * 2;
    const twist = angle * 1.5;
    const radius = 1.62 + 0.22 * Math.cos(3 * angle);
    const width = 0.42 + 0.21 * (1 + Math.cos(3 * angle + 0.7));
    for (let corner = 0; corner < 12; corner++) {
      const edge = corner / 12 * Math.PI * 2;
      const side = Math.cos(edge) * width;
      const surface = Math.sin(edge) * 0.105;
      const depth = Math.sin(twist) * side + Math.cos(twist) * surface;
      const offset = Math.cos(twist) * side - Math.sin(twist) * surface;
      vertices.push(
        Math.cos(angle) * (radius + offset),
        Math.sin(angle) * (radius + offset),
        0.37 * Math.sin(2 * angle) + depth,
      );
      if (index < sections) {
        const a = index * 12 + corner;
        const b = index * 12 + (corner + 1) % 12;
        indices.push(a, b, a + 12, b, b + 12, a + 12);
      }
    }
  }
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const primary = new THREE.Mesh(geometry, metal);
  const secondary = new THREE.Mesh(geometry, metal);
  secondary.scale.setScalar(0.72);
  secondary.rotation.set(0.78, -0.68, 1.05);
  group.add(primary, secondary);
  scene.add(group);
  host.appendChild(renderer.domElement);

  function resize() {
    const width = Math.max(host.clientWidth, 1);
    const height = Math.max(host.clientHeight, 1);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.position.z = camera.aspect < 0.9 ? 11.8 : 9.9;
    camera.updateProjectionMatrix();
  }
  const sizes = new ResizeObserver(resize);
  sizes.observe(host);
  resize();

  return {
    render: (time: number, scroll: number, pulse: number, pointer: number) => {
      group.rotation.set(-0.24 + scroll * 0.75, 0.14 + scroll * 1.7 + time * 0.18 + pointer * 0.18, -0.28 + scroll * 1.2);
      group.scale.setScalar(1 + scroll * 0.3 + pulse * 0.056);
      light.intensity = 3.1 + pulse * 1.7;
      renderer.render(scene, camera);
    },
    dispose: () => {
      sizes.disconnect();
      geometry.dispose();
      metal.dispose();
      environment.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
