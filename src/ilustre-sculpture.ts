import * as THREE from "three";

export function mountSculpture(host: HTMLDivElement) {
  const renderer = new THREE.WebGLRenderer({alpha:true, antialias:true, powerPreference:"low-power"});
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.6));
  // Use a small secondary buffer for the moving silhouettes.
  let shadow: THREE.WebGLRenderer | undefined;
  const shade=new THREE.MeshBasicMaterial({color:0x431800,side:THREE.DoubleSide});
  try {
    shadow=new THREE.WebGLRenderer({alpha:true,powerPreference:"low-power"});
    shadow.domElement.className="ix-shadow";
    host.appendChild(shadow.domElement);
  } catch { /* Keep the primary scene on devices with a single context. */ }
  host.appendChild(renderer.domElement);
  const camera = new THREE.PerspectiveCamera(32,1,.1,80);
  renderer.setClearColor(0x000000, 0);
  shadow?.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  const group = new THREE.Group();
  scene.add(group);
  const plane = new THREE.PlaneGeometry(1,1);
  // Draw the wordmark in scene space. Transparent pixels leave the back half of the ring visible.
  const type = document.createElement("canvas");
  type.width=2048;
  type.height=1400;
  const ink=type.getContext("2d")!;
  const letters=Array.from(host.parentElement!.querySelectorAll<SVGPathElement>(".ix-title-line path")).map(element => ({
    element, outline:new Path2D(element.getAttribute("d")!), scale:1,
  }));
  let dirty=true;
  const glyphs=new THREE.CanvasTexture(type);
  glyphs.colorSpace=THREE.SRGBColorSpace;
  const face = new THREE.MeshBasicMaterial({map:glyphs,alphaTest:.36});
  const title=new THREE.Mesh(plane,face);
  scene.add(title);
  let lastStep=0, elapsed=0;
  const depthPoint=new THREE.Vector3();
  const cards = new Map<HTMLImageElement, THREE.Mesh<THREE.PlaneGeometry,THREE.MeshBasicMaterial>>();
  function release(img: HTMLImageElement) {
    const mesh = cards.get(img)!;
    mesh.material.map?.dispose();
    mesh.material.dispose();
    group.remove(mesh);
    cards.delete(img);
  }
  function resize() {
    const w=Math.max(1,host.clientWidth), h=Math.max(1,host.clientHeight);
    renderer.setSize(w,h,false);
    shadow?.setSize(Math.ceil(w/4),Math.ceil(h/4),false);
    camera.aspect=w/h;
    camera.updateProjectionMatrix();
  }
  const observer=new ResizeObserver(resize);
  observer.observe(host);
  resize();
  let position=0, previous=0;
  let verified = false;
  let failed = false;
  return {
    render(time:number,scroll:number,pulse:number,pointer:number) {
      const ring=host.parentElement?.querySelector<HTMLElement>(".ix-ring");
      const images=Array.from(ring?.querySelectorAll("img") || []);
      for (const img of cards.keys()) if (!images.includes(img)) release(img);
      for (const img of images) {
        if (cards.has(img) || !img.complete || !img.naturalWidth) continue;
        const canvas=document.createElement("canvas");
        const scale=Math.min(1,1024/Math.max(img.naturalWidth,img.naturalHeight));
        canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));
        canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));
        const ctx=canvas.getContext("2d");
        if (!ctx) continue;
        ctx.drawImage(img,0,0,canvas.width,canvas.height);
        const map=new THREE.CanvasTexture(canvas);
        map.colorSpace=THREE.SRGBColorSpace;
        map.needsUpdate=true;
        const mesh=new THREE.Mesh(plane,new THREE.MeshBasicMaterial({map,side:THREE.DoubleSide,transparent:true,depthWrite:false}));
        group.add(mesh);
        cards.set(img,mesh);
      }
      const n=images.length;
      const ready=!!n && cards.size===n;
      if (!ready || failed) {
        host.removeAttribute("data-cards"); renderer.clear(); shadow?.clear(); return; }
      const dt=Math.min(.2,Math.max(0,time-previous));
      previous=time;
      const target=Number(ring?.dataset.step || 0);
      if (target!==lastStep) { elapsed=0; lastStep=target; }
      const playing=ring?.dataset.paused!=="true" && n>1;
      elapsed=playing ? Math.min(2.9,elapsed+dt) : 0;
      const desired=target+(playing ? elapsed/2.9-.42 : 0);
      position+=(desired-position)*(1-Math.exp(-dt*(playing?4:6)));
      const radius=Math.max(2.45,n*.34);
      camera.position.z=Math.max(8, (radius*1.38+1.3)*3.78/camera.aspect, radius+9.9);
      group.rotation.set(.32+scroll*.12,-.04+pointer*.14,.43-scroll*.16);
      const view=2*camera.position.z*Math.tan(camera.fov*Math.PI/360);
      const height=view*(camera.aspect<.85 ? .69 : .81);
      title.scale.set(view*camera.aspect*.972,height*1.25,1);
      title.position.set(0,view*(camera.aspect<.85 ? .08 : .067),0);
      for(const letter of letters) {
        const target=Number(letter.element.dataset.scale || 1);
        if(Math.abs(target-letter.scale)<.001) continue;
        letter.scale+=(target-letter.scale)*(1-Math.exp(-dt*14));
        dirty=true;
      }
      if(dirty) {
        ink.clearRect(0,0,type.width,type.height);
        ink.fillStyle="#fff";
        for(const letter of letters) {
          ink.save();
          ink.translate(0,type.height/2);
          ink.scale(type.width/798,(type.height/1.25/435)*letter.scale);
          ink.translate(0,-217.5);
          ink.fill(letter.outline,"evenodd");
          ink.restore();
        }
        glyphs.needsUpdate=true;
        dirty=false;
      }
      group.position.y=-view*.05;
      group.scale.setScalar(Math.min(1.08,view*.118)+.02*pulse);
      images.forEach((img,i)=>{
        const mesh=cards.get(img)!;
        const a=(i-position)*Math.PI*2/n;
        const ratio=img.naturalWidth/img.naturalHeight;
        const width=Math.min(1.72,2.15*ratio);
        mesh.scale.set(width,width/ratio,1);
        mesh.position.set(1.38*radius*Math.sin(a),n===1 ? .3 : .08*Math.sin(2*a),radius*Math.cos(a));
        mesh.rotation.set(-.28,.88*Math.sin(a),.04*Math.sin(a));
        // Fade by the actual depth after the orbit rotates, keeping front artwork opaque.
        const depth=depthPoint.copy(mesh.position).applyQuaternion(group.quaternion).z/radius;
        const front=THREE.MathUtils.smoothstep(depth,-.23,.24);
        mesh.material.opacity=.22+.78*front;
        mesh.material.color.setScalar(.08+.92*front);
      });
      if (shadow) {
        title.visible=false;
        scene.overrideMaterial=shade;
        shadow.render(scene,camera);
        scene.overrideMaterial=null;
        title.visible=true;
      }
      renderer.render(scene,camera);
      if (!verified) {
        // Verify that the canvas composites over the orange CSS background.
        const gl = renderer.getContext();
        failed = gl.isContextLost() || (gl.getContextAttributes()?.alpha !== true);
        if (failed) return;
        verified = true;
      }
      host.setAttribute("data-cards", "");
    },
    dispose(){
      observer.disconnect();
      for (const img of cards.keys()) release(img);
      glyphs.dispose(); face.dispose();
      plane.dispose();
      shade.dispose();
      shadow?.dispose();
      shadow?.domElement.remove();
      renderer.dispose();
      renderer.domElement.remove();
      host.removeAttribute("data-cards");
    }
  };
}
