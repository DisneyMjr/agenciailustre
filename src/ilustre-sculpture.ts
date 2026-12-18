import * as THREE from "three";

export function mountSculpture(host: HTMLDivElement) {
  const renderer = new THREE.WebGLRenderer({alpha:true, antialias:true, powerPreference:"low-power"});
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.6));
  host.appendChild(renderer.domElement);
  const camera = new THREE.PerspectiveCamera(32,1,.1,80);
  const scene = new THREE.Scene();
  const group = new THREE.Group();
  scene.add(group);
  const plane = new THREE.PlaneGeometry(1,1);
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
    camera.aspect=w/h;
    camera.updateProjectionMatrix();
  }
  const observer=new ResizeObserver(resize);
  observer.observe(host);
  resize();
  let position=0, previous=0;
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
        const mesh=new THREE.Mesh(plane,new THREE.MeshBasicMaterial({map,side:THREE.DoubleSide}));
        group.add(mesh);
        cards.set(img,mesh);
      }
      const n=images.length;
      const ready=!!n && cards.size===n;
      host.toggleAttribute("data-cards",ready);
      if (!ready) { renderer.clear(); return; }
      const dt=Math.min(.1,Math.max(0,time-previous));
      previous=time;
      const target=Number(ring?.dataset.step || 0);
      position+=(target-position)*(1-Math.exp(-dt*4.2));
      const radius=n===1?0:Math.max(1.45,n*.32);
      camera.position.z=Math.max(8, (radius+1.25)*3.85/camera.aspect, radius+9.4);
      group.rotation.set(.42+scroll*.25,-.04+pointer*.14,-.23+scroll*.38);
      group.position.y=camera.aspect>1?-.18:-.74;
      group.scale.setScalar(1+.04*pulse);
      images.forEach((img,i)=>{
        const mesh=cards.get(img)!;
        const a=(i-position)*Math.PI*2/n;
        const ratio=img.naturalWidth/img.naturalHeight;
        const width=Math.min(1.72,2.15*ratio);
        mesh.scale.set(width,width/ratio,1);
        mesh.position.set(radius*Math.sin(a),.08*Math.sin(2*a),radius*Math.cos(a));
        mesh.rotation.set(-.32,.58*Math.sin(a),.05*Math.sin(a));
      });
      renderer.render(scene,camera);
    },
    dispose(){
      observer.disconnect();
      for (const img of cards.keys()) release(img);
      plane.dispose();
      renderer.dispose();
      renderer.domElement.remove();
      host.removeAttribute("data-cards");
    }
  };
}
