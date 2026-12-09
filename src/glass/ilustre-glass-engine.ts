import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

/* ============================================================
   Ilustre — placa de vidro fumê fragmentada (WebGL)
   1 unidade de mundo = 1 px CSS no plano z=0.
   Montagem e desmontagem cinematográficas, impressão tipográfica
   sobre CanvasTexture, iluminação laranja no shader via onBeforeCompile.
   ============================================================ */

export interface GlassEngineHandles {
  openManifesto: () => void;
  closeManifesto: () => void;
  setPaused: (value: boolean) => void;
}

export interface GlassEngineOptions {
  host: HTMLElement;
  hero: HTMLElement;
  manifesto: HTMLElement;
  logoUrl: string;
}

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const damp = (a: number, b: number, tau: number, dt: number) => lerp(a, b, 1 - Math.exp(-dt / tau));
const easeInCubic = (t: number) => t * t * t;
const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);
const easeOutBack = (t: number) => { const s = 1.35, c = s + 1; return 1 + c * Math.pow(t - 1, 3) + s * Math.pow(t - 1, 2); };

const BASE_PTS: Record<string, [number, number]> = {
  TL: [0, 0], TR: [1, 0], BR: [1, 1], BL: [0, 1],
  tAB: [0.22, 0], tBC: [0.515, 0], tCE: [0.84, 0], bAD: [0.34, 1], bDE: [0.865, 1],
  J0: [0.385, 0.72], J1: [0.48, 0.62], J2: [0.716, 0.49],
};
const FRAG_DEFS: string[][] = [
  ["TL", "tAB", "J0", "bAD", "BL"],
  ["tAB", "tBC", "J1", "J0"],
  ["tBC", "tCE", "J2", "J1"],
  ["J0", "J1", "J2", "bDE", "bAD"],
  ["tCE", "TR", "BR", "bDE", "J2"],
];
const OSC: Record<string, { px: number; py: number; sx: number; sy: number }> = {};
Object.keys(BASE_PTS).forEach((k, i) => { OSC[k] = { px: i * 1.7, py: i * 2.3, sx: 10 + (i % 5) * 2.4, sy: 12 + (i % 4) * 2.1 }; });

interface Piece {
  group: THREE.Group; glass: THREE.Mesh; tex: THREE.Mesh; idx: number;
  centroid: THREE.Vector2; basePos: THREE.Vector3; isNav: boolean;
  liftZ: number; vlift: number; tx: number; ty: number; vtx: number; vty: number; hoverAmt: number;
}
interface Flight {
  piece: Piece; homePos: THREE.Vector3; startPos: THREE.Vector3;
  dirOut: THREE.Vector2; distZ: number; distXY: number;
  rotAxis: THREE.Euler; startRot: THREE.Euler; delay: number;
}

type EngineState = "idle" | "shattering" | "manifesto" | "returning";

export function mountGlassEngine(opts: GlassEngineOptions): GlassEngineHandles {
  const { host, hero, manifesto, logoUrl } = opts;
  const reducedMQ = matchMedia("(prefers-reduced-motion: reduce)");
  let REDUCED = reducedMQ.matches;
  let paused = REDUCED;

  let W = 0, H = 0, panelW = 0, panelH = 0, navH = 0, mainH = 0, mainTop = 0, S = 1, portrait = false;
  function computeLayout() {
    W = hero.clientWidth; H = hero.clientHeight;
    portrait = H > W * 1.05;
    const mobile = W < 640;
    const mx = mobile ? 16 : W * 0.055, my = mobile ? 16 : H * 0.085;
    panelW = W - mx * 2; panelH = H - my * 2;
    /* sem barra de navegação própria: o header global do site é o único menu */
    navH = 0;
    mainH = panelH;
    mainTop = panelH / 2;
    S = panelW / 1730;
  }
  const pt = (u: number, v: number) => {
    let a = u, b = v;
    if (portrait) { const t = a; a = b; b = t; }
    return new THREE.Vector2((a - 0.5) * panelW, mainTop - b * mainH);
  };

  const curPts: Record<string, [number, number]> = {};
  for (const k in BASE_PTS) curPts[k] = [...BASE_PTS[k]] as [number, number];

  const pointerWorld = new THREE.Vector3(0, 0, 0);
  let pointerOnPanel = false, pointerInWindow = false;
  let mouseNX = 0, mouseNY = 0;
  let glowAmt = 0;
  let hoveredPiece: number | null = null;

  /* three */
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance", alpha: false });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setClearColor(0x050505, 1);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.domElement.setAttribute("aria-hidden", "true");
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new RoomEnvironment();
  scene.environment = pmrem.fromScene(envScene, 0.04).texture;
  if ("environmentIntensity" in scene) (scene as unknown as { environmentIntensity: number }).environmentIntensity = 0.42;
  envScene.dispose(); pmrem.dispose();

  const camera = new THREE.PerspectiveCamera(30, 1, 1, 20000);
  const key = new THREE.DirectionalLight(0xfff1dd, 2.1);
  key.position.set(-900, 700, 700); scene.add(key);
  const amber = new THREE.PointLight(0xff6a00, 0.1, 0, 0);
  amber.position.set(900, -700, 1600); scene.add(amber);
  scene.add(new THREE.AmbientLight(0x141414, 0.6));

  const compGroup = new THREE.Group(); scene.add(compGroup);
  const raycaster = new THREE.Raycaster();

  const panelCanvas = document.createElement("canvas");
  const panelCtx = panelCanvas.getContext("2d")!;
  const panelTexture = new THREE.CanvasTexture(panelCanvas);
  panelTexture.colorSpace = THREE.SRGBColorSpace; panelTexture.anisotropy = 4;

  const backCanvas = document.createElement("canvas"); backCanvas.width = 640; backCanvas.height = 300;
  const backCtx = backCanvas.getContext("2d")!;
  const backTexture = new THREE.CanvasTexture(backCanvas);
  backTexture.colorSpace = THREE.SRGBColorSpace;

  let logoImg: HTMLImageElement | null = null;
  let logoCanvas: HTMLCanvasElement | null = null;
  function recolorLogo(img: HTMLImageElement) {
    const c = document.createElement("canvas");
    c.width = img.width || 416; c.height = img.height || 100;
    const cx = c.getContext("2d", { willReadFrequently: true })!;
    cx.drawImage(img, 0, 0);
    try {
      const data = cx.getImageData(0, 0, c.width, c.height);
      const px = data.data;
      for (let i = 0; i < px.length; i += 4) {
        const r = px[i], g = px[i + 1], b = px[i + 2];
        if (r < 90 && g < 90 && b < 90) { px[i] = 246; px[i + 1] = 244; px[i + 2] = 239; }
      }
      cx.putImageData(data, 0, 0);
    } catch { /* mantém original */ }
    return c;
  }
  let pieces: Piece[] = [];
  let backPiece: { group: THREE.Group; glass: THREE.Mesh; tex: THREE.Mesh; centroid: THREE.Vector2; basePos: THREE.Vector3; hoverAmt: number; scale: number } | null = null;

  function makeGlassMaterial(): THREE.MeshPhysicalMaterial {
    const m = new THREE.MeshPhysicalMaterial({
      color: 0x171717, roughness: 0.36, metalness: 0.08,
      clearcoat: 0.7, clearcoatRoughness: 0.12, specularIntensity: 0.7,
      iridescence: 0.55, iridescenceIOR: 1.3, iridescenceThicknessRange: [250, 650],
      envMapIntensity: 1.0,
    });
    const uniforms = { uCursor: { value: new THREE.Vector3(99999, 99999, 0) }, uS: { value: S }, uGlow: { value: 0 } };
    (m.userData as { uniforms: typeof uniforms }).uniforms = uniforms;
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uCursor = uniforms.uCursor; sh.uniforms.uS = uniforms.uS; sh.uniforms.uGlow = uniforms.uGlow;
      sh.vertexShader = sh.vertexShader
        .replace("#include <common>", "#include <common>\nvarying vec3 vWPos;")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\nvWPos = (modelMatrix * vec4(transformed,1.0)).xyz;");
      sh.fragmentShader = sh.fragmentShader
        .replace("#include <common>", "#include <common>\nvarying vec3 vWPos;\nuniform vec3 uCursor;\nuniform float uS;\nuniform float uGlow;")
        .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
          { float gd = distance(vWPos.xy, uCursor.xy);
            totalEmissiveRadiance += vec3(1.0, 0.416, 0.0) * 0.16 * exp(-1.6 * pow(gd / (300.0 * max(uS,0.001)), 2.0)) * uGlow; }`);
    };
    return m;
  }

  function roundedShape(pts: THREE.Vector2[], r: number): THREE.Shape {
    const shape = new THREE.Shape();
    const n = pts.length;
    for (let i = 0; i < n; i++) {
      const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n];
      const e1 = p1.clone().sub(p0), e2 = p2.clone().sub(p1);
      const l1 = e1.length(), l2 = e2.length();
      const rr = Math.max(0.5, Math.min(r, l1 * 0.42, l2 * 0.42));
      const a = p1.clone().addScaledVector(e1.normalize(), -rr);
      const b = p1.clone().addScaledVector(e2.clone().normalize(), rr);
      if (i === 0) shape.moveTo(a.x, a.y); else shape.lineTo(a.x, a.y);
      shape.quadraticCurveTo(p1.x, p1.y, b.x, b.y);
    }
    shape.closePath();
    return shape;
  }
  const centroidOf = (pts: THREE.Vector2[]) => { const c = new THREE.Vector2(); pts.forEach(p => c.add(p)); return c.multiplyScalar(1 / pts.length); };
  function shrinkToward(pts: THREE.Vector2[], c: THREE.Vector2, amount: number) {
    return pts.map(p => {
      const d = c.clone().sub(p); const len = d.length();
      if (len < 0.001) return p.clone();
      return p.add(d.normalize().multiplyScalar(Math.min(amount, len * 0.3)));
    });
  }
  function extrudeFromShape(shape: THREE.Shape, k = 1) {
    const depth = 13 * S * k, bevel = 2.6 * S * k;
    const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel * 0.92, bevelSegments: 3, steps: 1, curveSegments: 10 });
    geo.translate(0, 0, -depth / 2);
    return { geo, frontZ: depth / 2 + bevel };
  }

  /* ---------- impressão tipográfica ---------- */
  function drawPanelTexture() {
    const dpr = clamp((window.devicePixelRatio || 1) * 1.25, 1.5, 2.5);
    const cw = Math.round(panelW * dpr), ch = Math.round(panelH * dpr);
    if (panelCanvas.width !== cw || panelCanvas.height !== ch) { panelCanvas.width = cw; panelCanvas.height = ch; }
    const ctx = panelCtx;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, panelW, panelH);
    const X = (x: number) => x + panelW / 2, Y = (y: number) => panelH / 2 - y;
    const padX = panelW * 0.055;
    ctx.textBaseline = "middle";

    const narrow = panelW < 640;

    /* conteúdo principal */
    const mainTopC = Y(mainTop);
    const eyebrowY = mainTopC + (narrow ? mainH * 0.09 : mainH * 0.115);
    ctx.fillStyle = "#FF6A00";
    ctx.font = `500 ${Math.max(10, 11 * S)}px Montserrat`;
    try { (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${Math.max(10, 11 * S) * 0.2}px`; } catch { /* noop */ }
    ctx.fillText("ESTRATÉGIA. CRIATIVIDADE. RESULTADO.", X(-panelW / 2 + padX), eyebrowY);
    try { (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = "0px"; } catch { /* noop */ }

    const fs = narrow
      ? clamp(Math.min(panelW * 0.085, mainH * 0.098), 30, 58)
      : clamp(Math.min(panelW * 0.044, mainH * 0.14), 26, 104);
    ctx.font = `600 ${fs}px Montserrat`;
    try { (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${-0.045 * fs}px`; } catch { /* noop */ }
    const lh = fs * 0.97;
    let hy = eyebrowY + fs * 0.95;
    const grad = ctx.createLinearGradient(0, hy - fs, 0, hy + lh * 2);
    grad.addColorStop(0, "#F6F4EF"); grad.addColorStop(1, "#BDBDBD");
    ctx.fillStyle = grad;
    ctx.fillText("O extraordinário", X(-panelW / 2 + padX), hy); hy += lh;
    ctx.fillText("nasce da", X(-panelW / 2 + padX), hy); hy += lh;
    ctx.fillStyle = "#FF6A00";
    ctx.fillText("criatividade.", X(-panelW / 2 + padX), hy); hy += lh;
    try { (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = "0px"; } catch { /* noop */ }

    const subFs = narrow ? 15 : Math.max(13, 16 * S);
    ctx.font = `500 ${subFs}px Montserrat`;
    ctx.fillStyle = "rgba(246,244,239,0.55)";
    hy += fs * 0.28;
    const subLines = narrow
      ? ["Transformamos marcas em", "experiências, ideias em", "movimento e criatividade", "em resultados."]
      : ["Transformamos marcas em experiências, ideias em", "movimento e criatividade em resultados."];
    subLines.forEach(l => { ctx.fillText(l, X(-panelW / 2 + padX), hy); hy += subFs * 1.55; });

    const ctaH = narrow ? 44 : Math.max(36, 40 * S), ctaY = hy + 10;
    const ctaLabel = "Vamos criar juntos";
    ctx.font = `600 ${Math.max(13, 15 * S)}px Montserrat`;
    const ctaW = ctx.measureText(ctaLabel).width + 44;
    ctx.fillStyle = "#FF6A00";
    ctx.beginPath(); ctx.roundRect(X(-panelW / 2 + padX), ctaY, ctaW, ctaH, 6 * Math.max(S, 0.6)); ctx.fill();
    ctx.fillStyle = "#0B0B0B"; ctx.textAlign = "center";
    ctx.fillText(ctaLabel, X(-panelW / 2 + padX) + ctaW / 2, ctaY + ctaH / 2 + 1);
    ctx.textAlign = "left";
    ctx.font = `500 ${Math.max(13, 15 * S)}px Montserrat`;
    ctx.fillStyle = "#F6F4EF";
    const gx = X(-panelW / 2 + padX) + (narrow ? 0 : ctaW + 34);
    const gy = ctaY + (narrow ? ctaH + 34 : ctaH / 2);
    ctx.fillText("Conheça a Ilustre →", gx, gy + 1);
    const gw = ctx.measureText("Conheça a Ilustre →").width;
    ctx.strokeStyle = "rgba(246,244,239,0.5)"; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(gx, gy + 11); ctx.lineTo(gx + gw, gy + 11); ctx.stroke();

    ctx.strokeStyle = "rgba(255,106,0,0.55)"; ctx.lineWidth = 1.2;
    const gx2 = X(panelW / 2 - padX - 64), gy2 = Y(mainTop - mainH * 0.16);
    ctx.strokeRect(gx2, gy2, 26, 26);
    ctx.fillStyle = "#FF6A00"; ctx.fillRect(gx2 + 34, gy2 + 9, 8, 8);

    ctx.font = `500 ${Math.max(10, 11 * S)}px Montserrat`;
    ctx.fillStyle = "rgba(246,244,239,0.34)";
    const fy = Y(-panelH / 2) - 16;
    ctx.textAlign = "left"; ctx.fillText("© Agência Ilustre", X(-panelW / 2 + padX), fy);
    ctx.textAlign = "right"; ctx.fillText("NOVA SERRANA · MG · BRASIL", X(panelW / 2 - padX), fy);
    ctx.textAlign = "left";
    panelTexture.needsUpdate = true;
  }
  function drawBackTexture() {
    backCtx.setTransform(1, 0, 0, 1, 0, 0);
    backCtx.clearRect(0, 0, backCanvas.width, backCanvas.height);
    backCtx.font = "600 92px Montserrat"; backCtx.textAlign = "center"; backCtx.textBaseline = "middle";
    backCtx.fillStyle = "#FFFFFF";
    backCtx.fillText("← Voltar", backCanvas.width / 2, backCanvas.height / 2 + 4);
    backTexture.needsUpdate = true;
  }

  function textureGeometry(shape: THREE.Shape, centroid: THREE.Vector2, frontZ: number) {
    /* A forma já está centrada no centróide — a geometria permanece local;
       apenas os UVs são resolvidos no espaço do painel inteiro. */
    const geo = new THREE.ShapeGeometry(shape, 10);
    const pos = geo.attributes.position, uv = geo.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
      const wx = pos.getX(i) + centroid.x, wy = pos.getY(i) + centroid.y;
      uv.setXY(i, (wx + panelW / 2) / panelW, (wy + panelH / 2) / panelH);
    }
    return { geo, z: frontZ + 0.9 };
  }

  function buildPieceGeometries() {
    FRAG_DEFS.forEach((def, fi) => {
      const piece = pieces[fi + 1]; if (!piece) return;
      let pts = def.map(k => { const p = curPts[k]; return pt(p[0], p[1]); });
      if (portrait) pts = pts.slice().reverse();
      const c = centroidOf(pts);
      const shrunk = shrinkToward(pts, c, 7 * S);
      const shape = roundedShape(shrunk.map(p => p.clone().sub(c)), 20 * S);
      const { geo, frontZ } = extrudeFromShape(shape);
      const { geo: texGeo, z: texZ } = textureGeometry(shape, c, frontZ);
      piece.glass.geometry.dispose(); piece.glass.geometry = geo;
      piece.tex.geometry.dispose(); piece.tex.geometry = texGeo; piece.tex.position.set(0, 0, texZ);
      piece.centroid.copy(c);
      piece.group.position.set(c.x, c.y, piece.liftZ || 0);
    });
  }

  function buildNavAndStatic() {
    FRAG_DEFS.forEach((_, fi) => {
      const p0 = centroidOf(FRAG_DEFS[fi].map(k => { const q = BASE_PTS[k]; return pt(q[0], q[1]); }));
      const g = new THREE.Group(); g.position.set(p0.x, p0.y, 0);
      const glass2 = new THREE.Mesh(new THREE.BufferGeometry(), makeGlassMaterial());
      glass2.userData.pieceIdx = fi + 1;
      const tex2 = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ map: panelTexture, transparent: true, opacity: 0.98, toneMapped: false }));
      g.add(glass2, tex2); compGroup.add(g);
      pieces[fi + 1] = { group: g, glass: glass2, tex: tex2, idx: fi + 1, centroid: p0.clone(), basePos: new THREE.Vector3(p0.x, p0.y, 0), isNav: false, liftZ: 0, vlift: 0, tx: 0, ty: 0, vtx: 0, vty: 0, hoverAmt: 0 };
    });
    buildPieceGeometries();
    pieces.forEach(p => { if (p) p.basePos.copy(p.group.position); });
  }

  function buildBackFragment() {
    const k = W / 1918;
    const coords: [number, number][] = [[0.147, 0.243], [0.252, 0.169], [0.287, 0.277], [0.151, 0.258]];
    const pts = coords.map(([u, v]) => new THREE.Vector2((u - 0.5) * W, (0.5 - v) * H));
    const c = centroidOf(pts);
    const local = pts.map(p => p.clone().sub(c));
    const shape = roundedShape(local, 16 * k + 3);
    const depth = 11 * k, bevel = 2.2 * k;
    const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel * 0.92, bevelSegments: 3, steps: 1, curveSegments: 10 });
    geo.translate(0, 0, -depth / 2);
    const glass = new THREE.Mesh(geo, makeGlassMaterial());
    glass.userData.pieceIdx = 6;
    const tGeo = new THREE.ShapeGeometry(shape, 10);
    const pos = tGeo.attributes.position, uv = tGeo.attributes.uv;
    let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
    local.forEach(p => { minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x); minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y); });
    for (let i = 0; i < pos.count; i++) uv.setXY(i, (pos.getX(i) - minX) / (maxX - minX || 1), (pos.getY(i) - minY) / (maxY - minY || 1));
    const tex = new THREE.Mesh(tGeo, new THREE.MeshBasicMaterial({ map: backTexture, transparent: true, toneMapped: false }));
    tex.position.z = depth / 2 + bevel + 1.2;
    const g = new THREE.Group(); g.add(glass, tex);
    g.position.set(c.x, c.y, 30);
    g.rotation.set(0.08, -0.16, 0);
    g.visible = false; g.scale.setScalar(0.0001);
    scene.add(g);
    backPiece = { group: g, glass, tex, centroid: c, basePos: g.position.clone(), hoverAmt: 0, scale: 0 };
  }

  function updateCamera() {
    const d = (H / 2) / Math.tan(THREE.MathUtils.degToRad(15));
    camera.position.set(0, 0, d); camera.lookAt(0, 0, 0);
    camera.aspect = W / H; camera.updateProjectionMatrix();
  }

  /* ---------- estado / voos ---------- */
  let state: EngineState = "idle";
  let shatterStart = 0, returnStart = 0;
  let flights: Flight[] = [];
  function setupFlights(mode: "out" | "in") {
    const deterministic = [0.9, 1.15, 0.8, 1.05, 0.95, 1.2];
    flights = pieces.filter(Boolean).map((p, i) => {
      const dir = new THREE.Vector2(p.basePos.x, p.basePos.y);
      if (dir.length() < 1) dir.set(0.3, 0.4);
      dir.normalize();
      const downOut = new THREE.Vector2(dir.x * 0.7, dir.y - 0.55);
      if (downOut.length() < 0.01) downOut.set(0, -1);
      downOut.normalize();
      return {
        piece: p,
        homePos: p.basePos.clone(),
        startPos: p.group.position.clone(),
        dirOut: downOut,
        distZ: (420 + (i * 137) % 380) * S * deterministic[i % 6] + 420 * S * 0.4,
        distXY: (180 + (i * 89) % 220) * S + 120 * S,
        rotAxis: new THREE.Euler(1.6 + (i % 3) * 0.5, 1.2 + ((i + 1) % 3) * 0.6, 0.8 + (i % 2) * 0.7),
        startRot: new THREE.Euler(0, 0, 0),
        delay: mode === "out" ? i * 65 : i * 30,
      };
    });
  }

  function openManifesto() {
    if (state !== "idle") return;
    window.scrollTo({ top: 0, behavior: REDUCED ? "auto" : "smooth" });
    setupFlights("out");
    state = "shattering"; shatterStart = performance.now();
  }
  function closeManifesto() {
    if (state !== "manifesto") return;
    manifesto.classList.add("leaving");
    state = "returning"; returnStart = performance.now();
    setupFlights("in");
    flights.forEach(f => {
      f.startPos.copy(f.homePos).add(new THREE.Vector3(f.dirOut.x * f.distXY, f.dirOut.y * f.distXY - 420 * S, f.distZ));
      f.startPos.y -= 380 * S;
      f.startRot.set(f.rotAxis.x * 2.4, f.rotAxis.y * 2.4, f.rotAxis.z * 2.4);
    });
    window.setTimeout(() => { manifesto.classList.remove("active", "leaving"); manifesto.setAttribute("aria-hidden", "true"); }, 260);
  }

  /* ---------- pontos dinâmicos ---------- */
  function targetPoints(t: number) {
    const out: Record<string, [number, number]> = {};
    let cu = -10, cv = -10;
    if (pointerOnPanel) {
      cu = pointerWorld.x / panelW + 0.5;
      cv = 0.5 - (pointerWorld.y - mainTop) / mainH;
      if (portrait) { const tmp = cu; cu = cv; cv = tmp; }
    }
    for (const k in BASE_PTS) {
      const [bx, by] = BASE_PTS[k], o = OSC[k];
      const amp = REDUCED || paused ? 0 : 1;
      let x = bx + Math.sin(t * 2 * Math.PI / o.sx + o.px) * 0.03 * amp;
      let y = by + Math.sin(t * 2 * Math.PI / o.sy + o.py) * (k[0] === "J" ? 0.05 : 0.012) * amp;
      if (k === "TL" || k === "TR" || k === "BL" || k === "BR") { x = bx; y = by; }
      const dx = x - cu, dy = y - cv, d = Math.hypot(dx, dy);
      if (d < 0.6 && d > 0.0001) {
        const push = (0.6 - d) / 0.6 * 0.05;
        x += dx / d * push; y += dy / d * push;
      }
      out[k] = [clamp(x, -0.02, 1.02), clamp(y, -0.02, 1.02)];
    }
    return out;
  }

  /* ---------- pointer ---------- */
  const planeZ0 = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
  const onPointerMove = (e: PointerEvent) => {
    pointerInWindow = true;
    const rect = hero.getBoundingClientRect();
    if (e.clientY < rect.top - 40 || e.clientY > rect.bottom + 40) { pointerOnPanel = false; }
    mouseNX = (e.clientX / Math.max(window.innerWidth, 1)) * 2 - 1;
    mouseNY = (e.clientY / Math.max(window.innerHeight, 1)) * 2 - 1;
    const ndc = new THREE.Vector2(mouseNX, -mouseNY);
    raycaster.setFromCamera(ndc, camera);
    const hitP = new THREE.Vector3();
    if (raycaster.ray.intersectPlane(planeZ0, hitP)) {
      pointerWorld.copy(hitP);
      pointerOnPanel = Math.abs(hitP.x) <= panelW / 2 && hitP.y <= mainTop + 40 && hitP.y >= mainTop - mainH - 40;
    }
    if (state !== "idle") { hoveredPiece = null; return; }
    const targets: THREE.Object3D[] = [];
    pieces.forEach(p => { if (p && p.glass) targets.push(p.glass); });
    if (backPiece && backPiece.group.visible) targets.push(backPiece.glass);
    const hits = raycaster.intersectObjects(targets, false);
    hoveredPiece = hits.length ? (hits[0].object.userData.pieceIdx as number) : null;
    if (backPiece) backPiece.hoverAmt = hoveredPiece === 6 ? 1 : 0;
  };
  const onLeave = () => { pointerInWindow = false; };
  window.addEventListener("pointermove", onPointerMove, { passive: true });
  document.addEventListener("mouseleave", onLeave);
  window.addEventListener("blur", onLeave);

  const onReducedChange = () => { REDUCED = reducedMQ.matches; };
  reducedMQ.addEventListener?.("change", onReducedChange);

  /* ---------- loop ---------- */
  let lastT = performance.now(), animTime = 0, rebuildAcc = 0, rebuildInterval = 1 / 45;
  let heroVisible = true, frameEMA = 16, qualityLevel = 0, raf = 0;
  const io = new IntersectionObserver(en => { heroVisible = en[0].isIntersecting; }, { threshold: 0.02 });
  io.observe(hero);

  function stepPieceSpring(p: Piece, dt: number) {
    const isHovered = hoveredPiece === p.idx && state === "idle";
    const target = isHovered ? (p.isNav ? 32 * S : 50 * S) : 0;
    const sub = 2, h = dt / sub;
    for (let i = 0; i < sub; i++) {
      const a = 170 * (target - p.liftZ) - 19 * p.vlift;
      p.vlift += a * h; p.liftZ += p.vlift * h;
    }
    p.hoverAmt = damp(p.hoverAmt, isHovered ? 1 : 0, 0.16, dt);
    let trx = 0, try_ = 0;
    if (isHovered && pointerOnPanel) {
      const lx = clamp((pointerWorld.x - p.centroid.x) / (panelW * 0.34), -1, 1);
      const ly = clamp((pointerWorld.y - p.centroid.y) / (panelH * 0.34), -1, 1);
      trx = -ly * 0.24; try_ = lx * 0.24;
    }
    p.tx = damp(p.tx, trx, 0.14, dt); p.ty = damp(p.ty, try_, 0.14, dt);
    if (state === "idle") {
      p.group.position.set(p.centroid.x, p.centroid.y, p.liftZ);
      p.group.rotation.set(p.tx, p.ty, 0);
    }
    const u = (p.glass.material as THREE.MeshPhysicalMaterial).userData.uniforms as { uS: { value: number }; uGlow: { value: number }; uCursor: { value: THREE.Vector3 } } | undefined;
    if (u) { u.uS.value = S; u.uGlow.value = glowAmt; u.uCursor.value.copy(pointerWorld); }
    const gm = p.glass.material as THREE.MeshPhysicalMaterial;
    gm.iridescence = lerp(0.55, 1.0, p.hoverAmt);
    gm.envMapIntensity = lerp(1.0, 1.9, p.hoverAmt);
  }

  function animate(now: number) {
    raf = requestAnimationFrame(animate);
    const rawDt = Math.min((now - lastT) / 1000, 0.05); lastT = now;
    if (document.hidden || !heroVisible) return;
    frameEMA = frameEMA * 0.95 + rawDt * 1000 * 0.05;
    if (frameEMA > 26 && qualityLevel < 2) { qualityLevel++; rebuildInterval = [1 / 45, 1 / 30, 1 / 20][qualityLevel]; }
    else if (frameEMA < 17 && qualityLevel > 0) { qualityLevel--; rebuildInterval = [1 / 45, 1 / 30, 1 / 20][qualityLevel]; }

    const dt = paused ? 0 : rawDt;
    animTime += dt;
    glowAmt = damp(glowAmt, pointerOnPanel && pointerInWindow && state === "idle" ? 1 : 0, 0.22, rawDt);

    if (state === "idle" || state === "shattering") {
      const tRY = pointerInWindow ? THREE.MathUtils.degToRad(mouseNX * 7 - 1.2) : THREE.MathUtils.degToRad(-1.2);
      const tRX = pointerInWindow ? THREE.MathUtils.degToRad(-mouseNY * 5.5 + 0.8) : THREE.MathUtils.degToRad(0.8);
      const k = REDUCED || paused ? 1 : 1 - Math.exp(-rawDt / 0.3);
      compGroup.rotation.y = lerp(compGroup.rotation.y, tRY, k);
      compGroup.rotation.x = lerp(compGroup.rotation.x, tRX, k);
    }

    rebuildAcc += rawDt;
    if (rebuildAcc >= rebuildInterval && state !== "manifesto") {
      rebuildAcc = 0;
      const tp = targetPoints(animTime);
      for (const k in tp) { curPts[k][0] = lerp(curPts[k][0], tp[k][0], 0.35); curPts[k][1] = lerp(curPts[k][1], tp[k][1], 0.35); }
      buildPieceGeometries();
      pieces.filter(Boolean).forEach(p => { p.basePos.set(p.centroid.x, p.centroid.y, 0); });
    }

    pieces.filter(Boolean).forEach(p => stepPieceSpring(p, Math.max(dt, 0.0001)));

    if (backPiece && state !== "idle") {
      const it = animTime;
      const grow = state === "manifesto" ? 1 : 0;
      backPiece.scale = damp(backPiece.scale, grow, 0.18, rawDt);
      const s = Math.max(backPiece.scale, 0.0001);
      backPiece.group.visible = backPiece.scale > 0.02;
      backPiece.group.scale.setScalar(s);
      const osc = REDUCED || paused ? 0 : 1;
      backPiece.group.rotation.y = -0.16 + Math.sin(it * 2 * Math.PI) * 0.03 * osc + (backPiece.hoverAmt || 0) * 0.14;
      backPiece.group.rotation.x = 0.08 + Math.sin(it * 2 * Math.PI + 1.3) * 0.04 * osc - (backPiece.hoverAmt || 0) * 0.10;
      backPiece.group.position.y = backPiece.basePos.y + Math.sin(it * Math.PI) * 8 * osc;
      const hov = backPiece.hoverAmt || 0;
      (backPiece.tex.material as THREE.MeshBasicMaterial).color.setRGB(1, lerp(1, 0.416, hov), lerp(1, 0, hov));
      const u = (backPiece.glass.material as THREE.MeshPhysicalMaterial).userData.uniforms as { uS: { value: number }; uGlow: { value: number }; uCursor: { value: THREE.Vector3 } } | undefined;
      if (u) { u.uS.value = S; u.uGlow.value = glowAmt; u.uCursor.value.copy(pointerWorld); }
    }

    if (state === "shattering") {
      const t = (now - shatterStart) / 1000;
      let done = true;
      flights.forEach(f => {
        const lt = REDUCED ? 1 : clamp((t * 1000 - f.delay) / 720, 0, 1);
        if (lt < 1) done = false;
        const e = easeInCubic(lt);
        f.piece.group.position.set(
          f.homePos.x + f.dirOut.x * f.distXY * e,
          f.homePos.y + f.dirOut.y * f.distXY * e - 520 * S * e * e,
          f.homePos.z + f.distZ * e
        );
        f.piece.group.rotation.set(f.rotAxis.x * 2.4 * e, f.rotAxis.y * 2.4 * e, f.rotAxis.z * 2.4 * e);
      });
      if (t >= 0.28 && !manifesto.classList.contains("active")) {
        manifesto.classList.add("active"); manifesto.setAttribute("aria-hidden", "false");
        manifesto.scrollTop = 0;
      }
      if (done) {
        state = "manifesto";
        compGroup.visible = false;
        if (backPiece) backPiece.group.visible = true;
      }
    } else if (state === "returning") {
      const t = (now - returnStart) / 1000;
      let done = true;
      flights.forEach(f => {
        const lt = REDUCED ? 1 : clamp((t * 1000 - f.delay) / 720, 0, 1);
        if (lt < 1) done = false;
        const ec = easeOutCubic(lt);
        f.piece.group.position.lerpVectors(f.startPos, f.homePos, easeOutBack(lt));
        f.piece.group.rotation.set(f.startRot.x * (1 - ec), f.startRot.y * (1 - ec), f.startRot.z * (1 - ec));
      });
      if (done) {
        state = "idle"; compGroup.visible = true;
        flights.forEach(f => { f.piece.liftZ = 0; f.piece.vlift = 0; f.piece.tx = 0; f.piece.ty = 0; });
      }
    }

    renderer.render(scene, camera);
  }

  /* resize */
  let resizeTimer: number | undefined;
  function rebuildAll() {
    computeLayout();
    renderer.setSize(W, H);
    updateCamera();
    compGroup.children.slice().forEach(ch => compGroup.remove(ch));
    if (backPiece) scene.remove(backPiece.group);
    pieces = [];
    drawPanelTexture(); drawBackTexture();
    buildNavAndStatic();
    buildBackFragment();
    if (state === "manifesto") compGroup.visible = false;
  }
  const onResize = () => { window.clearTimeout(resizeTimer); resizeTimer = window.setTimeout(rebuildAll, 160); };
  window.addEventListener("resize", onResize);

  /* boot */
  computeLayout();
  renderer.setSize(W, H);
  updateCamera();
  drawPanelTexture(); drawBackTexture();
  buildNavAndStatic();
  buildBackFragment();

  (async () => {
    try {
      logoImg = await new Promise<HTMLImageElement | null>(res => {
        const im = new Image();
        im.onload = () => res(im);
        im.onerror = () => res(null);
        im.src = logoUrl;
      });
      if (logoImg) { logoCanvas = recolorLogo(logoImg); drawPanelTexture(); }
    } catch { /* wordmark tipográfico */ }
    try {
      await document.fonts.load('600 40px Montserrat');
      await document.fonts.load('500 16px Montserrat');
      await document.fonts.load('700 16px Montserrat');
      drawPanelTexture(); drawBackTexture();
    } catch { /* fallback tipográfico */ }
  })();

  raf = requestAnimationFrame(animate);

  return {
    openManifesto,
    closeManifesto,
    setPaused(value: boolean) { paused = value; },
  };
}
