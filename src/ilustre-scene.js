import {
  AdditiveBlending, AmbientLight, BufferAttribute, BufferGeometry, CatmullRomCurve3,
  Color, Group, Mesh, MeshStandardMaterial, PerspectiveCamera, PointLight, Points,
  Scene, ShaderMaterial, TorusGeometry, TubeGeometry, Vector2, Vector3, WebGLRenderer,
} from "three";

const TAU = 2 * Math.PI;
const shades = [0xab75ff, 0xc293fc, 0xff9a59];

function brandSculpture(mark, compact) {
  const group = new Group();
  const shell = new MeshStandardMaterial({
    color: 0xe0c7ff, emissive: 0x9f64f7, emissiveIntensity: 0.32,
    roughness: 0.27, metalness: 0.26,
  });
  const filament = new MeshStandardMaterial({
    color: 0xffb57c, emissive: 0xff792d, emissiveIntensity: 0.8, roughness: 0.29,
  });
  for (const path of mark.querySelectorAll("path")) {
    const material = path.classList.contains("bulb-filament") ? filament : shell;
    const strokes = path.getAttribute("d").replace("m7 7 7-7", "M32 34l7-7").match(/M[^M]*/g);
    const sampler = path.cloneNode();
    mark.append(sampler);
    for (const stroke of strokes) {
      sampler.setAttribute("d", stroke);
      const length = sampler.getTotalLength();
      const segments = Math.max(6, Math.ceil(length * 1.3));
      const points = Array.from({ length: segments + 1 }, (_, i) => {
        const p = sampler.getPointAtLength(length * i / segments);
        return new Vector3((p.x - 32) * 0.066, (29 - p.y) * 0.066, 0);
      });
      const geometry = new TubeGeometry(new CatmullRomCurve3(points), segments, material === filament ? 0.071 : 0.051, compact ? 5 : 8, false);
      group.add(new Mesh(geometry, material));
    }
    sampler.remove();
  }
  return { group, shell, filament };
}

function sparkField(compact) {
  const count = compact ? 270 : 660;
  const positions = new Float32Array(count * 3);
  const seeds = new Float32Array(count);
  let seed = 72;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < count; i++) {
    const angle = random() * TAU;
    const radius = 1.25 + random() ** 1.6 * 2.65;
    positions.set([
      Math.cos(angle) * radius,
      Math.sin(angle) * radius,
      (random() - 0.5) * 2.65,
    ], i * 3);
    seeds[i] = random();
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(positions, 3));
  geometry.setAttribute("spark", new BufferAttribute(seeds, 1));
  const material = new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending,
    uniforms: {
      time: { value: 0 }, beat: { value: 0 }, pixel: { value: 1 },
      tint: { value: new Color(shades[0]) },
    },
    vertexShader: `
      attribute float spark;
      uniform float time, beat, pixel;
      varying float energy, warmth;
      void main() {
        vec3 point = position;
        point.xy *= 1.0 + beat * 0.075 * spark;
        point.z += sin(time * 0.6 + spark * 18.0) * 0.24;
        vec4 cameraPoint = modelViewMatrix * vec4(point, 1.0);
        gl_Position = projectionMatrix * cameraPoint;
        gl_PointSize = clamp((6.0 + spark * 21.0 + beat * 9.0) * pixel / -cameraPoint.z, 1.0, 10.0);
        energy = (0.22 + 0.50 * spark + beat * 0.20) * (0.78 + 0.22 * sin(time * 1.7 + spark * 36.0));
        warmth = step(0.86, spark);
      }
    `,
    fragmentShader: `
      uniform vec3 tint;
      varying float energy, warmth;
      void main() {
        float d = length(gl_PointCoord - vec2(0.5));
        float halo = 1.0 - smoothstep(0.06, 0.5, d);
        gl_FragColor = vec4(mix(tint, vec3(1.0, 0.48, 0.20), warmth), halo * energy);
      }
    `,
  });
  return new Points(geometry, material);
}

/** Mounts one canvas. The caller owns frame scheduling and tears it down on route changes. */
export function mountIlustreScene(host, mark, onLost) {
  const compact = matchMedia("(max-width: 730px), (pointer: coarse)").matches;
  const renderer = new WebGLRenderer({ alpha: true, antialias: !compact, powerPreference: "low-power" });
  renderer.setClearColor(0x0f0917, 0);
  const canvas = renderer.domElement;
  host.append(canvas);
  canvas.addEventListener("webglcontextlost", onLost);
  const scene = new Scene();
  const camera = new PerspectiveCamera(34, 1, 0.1, 24);
  camera.position.set(0, 0.12, 8.65);
  const body = new Group();
  const { group: sculpture, shell, filament } = brandSculpture(mark, compact);
  body.add(sculpture);
  scene.add(body);

  const light = new PointLight(0xe1a9ff, 44, 15);
  light.position.set(3, 2.5, 4);
  const warm = new PointLight(0xff8544, 27, 14);
  warm.position.set(-2.4, -2, 3);
  scene.add(light, warm, new AmbientLight(0xfff1ff, 1.1));

  const orbits = new Group();
  const orbitMaterials = [];
  for (let i = 0; i < 4; i++) {
    const material = new MeshStandardMaterial({
      color: i === 2 ? 0xf7a56d : 0xb28bf0, emissive: i === 2 ? 0xda5621 : 0x8e43ee,
      emissiveIntensity: 0.41, metalness: 0.4, roughness: 0.28, transparent: true,
      opacity: i === 2 ? 0.68 : 0.48, depthWrite: false,
    });
    orbitMaterials.push(material);
    const ring = new Mesh(new TorusGeometry(2.02 + i * 0.095, i === 2 ? 0.017 : 0.011, 5, compact ? 64 : 112, TAU * (i % 2 ? 0.74 : 0.9)), material);
    ring.rotation.set(0.78 + i * 0.44, i * 0.58 - 0.65, i * 1.93);
    orbits.add(ring);
  }
  body.add(orbits);
  const sparks = sparkField(compact);
  scene.add(sparks);
  const pointer = new Vector2();
  const pointerTarget = new Vector2();
  const targetTint = new Color();
  const resize = () => {
    const { clientWidth: width, clientHeight: height } = host;
    if (!width || !height) return;
    const ratio = Math.min(devicePixelRatio || 1, compact ? 1.3 : 1.55);
    renderer.setPixelRatio(ratio);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.position.z = camera.aspect < 1.12 ? 8.65 * 1.12 / camera.aspect : 8.65;
    camera.updateProjectionMatrix();
    sparks.material.uniforms.pixel.value = ratio;
  };
  const sizes = new ResizeObserver(resize);
  sizes.observe(host);
  resize();

  return {
    draw(time, beat, x, y, chapter, active, exit = 0) {
      pointerTarget.set(active ? x : 0, active ? y : 0);
      pointer.lerp(pointerTarget, 0.065);
      sculpture.rotation.x = -0.1 + pointer.y * 0.23 + Math.sin(time * 0.61) * 0.065;
      sculpture.rotation.y = -0.13 + pointer.x * 0.3 + Math.sin(time * 0.75) * 0.31 + chapter * 0.085 + exit * 0.88;
      sculpture.rotation.z = -0.095 + Math.sin(time * 0.57) * 0.055 - exit * 0.27;
      sculpture.position.y = Math.sin(time * 0.92) * 0.085;
      sculpture.scale.setScalar(1 + beat * 0.045);
      orbits.rotation.set(0.05 * Math.sin(time * 0.5), time * 0.12 + exit * 1.1, time * 0.16);
      orbits.scale.setScalar(1 + beat * 0.07 + exit * 0.2);
      shell.emissiveIntensity = 0.32 + beat * 0.55 + exit * 0.3;
      filament.emissiveIntensity = 0.8 + beat * 0.95;
      orbitMaterials.forEach((material, i) => { material.emissiveIntensity = (i === 2 ? 0.77 : 0.41) + beat * 0.65; });
      sparks.rotation.z = time * 0.026;
      sparks.material.uniforms.time.value = time;
      sparks.material.uniforms.beat.value = beat + exit * 0.38;
      sparks.material.uniforms.tint.value.lerp(targetTint.setHex(shades[chapter]), 0.06);
      renderer.render(scene, camera);
    },
    dispose() {
      sizes.disconnect();
      canvas.removeEventListener("webglcontextlost", onLost);
      scene.traverse((object) => {
        object.geometry?.dispose();
        object.material?.dispose();
      });
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
}
