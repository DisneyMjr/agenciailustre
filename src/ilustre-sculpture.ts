import * as THREE from "three";

export function mountSculpture(host: HTMLDivElement, rear: HTMLDivElement) {
  const renderer = new THREE.WebGLRenderer({alpha:true, antialias:true, powerPreference:"low-power"});
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.6));
  let backRenderer: THREE.WebGLRenderer;
  try {
    backRenderer=new THREE.WebGLRenderer({alpha:true,powerPreference:"low-power"});
  } catch (error) { renderer.dispose(); throw error; }
  rear.appendChild(backRenderer.domElement);
  host.appendChild(renderer.domElement);
  const camera = new THREE.PerspectiveCamera(32,1,.1,80);
  renderer.setClearColor(0x000000, 0);
  backRenderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  const group = new THREE.Group();
  scene.add(group);
  const curved = new THREE.PlaneGeometry(1,1,16,1);
  const vertices = curved.attributes.position;
  for (let i=0; i<vertices.count; i++) {
    const angle = vertices.getX(i) * .64;
    vertices.setX(i, Math.sin(angle)/.64);
    vertices.setZ(i, (Math.cos(angle)-1)/.64);
  }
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
    backRenderer.setSize(w,h,false);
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
      const images=Array.from(ring?.querySelectorAll("img") || []).filter(img => img.complete && img.naturalWidth);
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
        const mesh=new THREE.Mesh(curved,new THREE.MeshBasicMaterial({map,side:THREE.DoubleSide,transparent:true,depthWrite:false}));
        group.add(mesh);
        cards.set(img,mesh);
      }
      const n=images.length;
      const ready=!!n && cards.size===n;
      if (!ready || failed) {
        if (host.hasAttribute("data-cards")) {
          host.removeAttribute("data-cards");
          rear.removeAttribute("data-cards");
        }
        return; }
      const dt=Math.min(.2,Math.max(0,time-previous));
      previous=time;
      const target=Number(ring?.dataset.step || 0);
      if (target!==lastStep) { elapsed=0; lastStep=target; }
      const playing=ring?.dataset.paused!=="true" && n>1;
      elapsed=playing ? Math.min(2.9,elapsed+dt) : 0;
      const desired=target+(playing ? elapsed/2.9-.42 : 0);
      position+=(desired-position)*(1-Math.exp(-dt*(playing?4:6)));
      const radius=Math.max(2.45,n*.34);
      camera.position.z=Math.max(8, (radius*1.13+1.22)*3.78/camera.aspect, radius+9.9);
      const mobile=camera.aspect<.85;
      group.rotation.set((mobile ? .35:.21)+scroll*.12,-.04,(mobile ? .66:.436)+pointer*.2-scroll*.16);
      const view=2*camera.position.z*Math.tan(camera.fov*Math.PI/360);
      group.position.y=-view*.05;
      group.scale.setScalar(Math.min(1.1,view*.129)+.02*pulse);
      images.forEach((img,i)=>{
        const mesh=cards.get(img)!;
        const a=(i-position)*Math.PI*2/n;
        const ratio=img.naturalWidth/img.naturalHeight;
        const width=Math.min(2.18,2.85*ratio);
        mesh.scale.set(width,width/ratio,width);
        mesh.position.set(1.13*radius*Math.sin(a),n===1 ? .3 : .08*Math.sin(2*a),radius*Math.cos(a));
        mesh.rotation.set(0,n<5 ? .9*Math.sin(a) : a,0);
        // Fade by the actual depth after the orbit rotates, keeping front artwork opaque.
        const depth=depthPoint.copy(mesh.position).applyQuaternion(group.quaternion).z/radius;
        const front=THREE.MathUtils.smoothstep(depth,-.23,.24);
        mesh.material.opacity=.22+.78*front;
        mesh.material.color.setScalar(.08+.92*front);
      });
      if (renderer.getContext().isContextLost() || backRenderer.getContext().isContextLost()) {
        throw new Error("WebGL indisponível");
      }
      for (const mesh of cards.values()) mesh.visible=mesh.material.opacity<.61;
      backRenderer.render(scene,camera);
      for (const mesh of cards.values()) mesh.visible=!mesh.visible;
      renderer.render(scene,camera);
      if (!verified) {
        failed = [renderer,backRenderer].some(r => r.getContext().getContextAttributes()?.alpha !== true);
        if (failed) return;
        verified = true;
      }
      rear.setAttribute("data-cards", "");
      host.setAttribute("data-cards", "");
    },
    dispose(){
      observer.disconnect();
      for (const img of cards.keys()) release(img);
      curved.dispose();
      rear.removeAttribute("data-cards");
      backRenderer.dispose();
      backRenderer.domElement.remove();
      renderer.dispose();
      renderer.domElement.remove();
      host.removeAttribute("data-cards");
    }
  };
}
