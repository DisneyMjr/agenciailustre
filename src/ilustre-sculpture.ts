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
  // Draw the wordmark in scene space. Transparent pixels leave the back half of the ring visible.
  const type = document.createElement("canvas");
  type.width=2048;
  type.height=512;
  const ink=type.getContext("2d")!;
  ink.font="900 440px Impact, Arial, sans-serif";
  ink.fillStyle="#fff9ef";
  const bounds=ink.measureText("ILUSTRE");
  ink.scale(2020/bounds.width,480/(bounds.actualBoundingBoxAscent+bounds.actualBoundingBoxDescent));
  ink.fillText("ILUSTRE",8,bounds.actualBoundingBoxAscent+6);
  const glyphs=new THREE.CanvasTexture(type);
  glyphs.colorSpace=THREE.SRGBColorSpace;
  const face = new THREE.MeshBasicMaterial({map:glyphs,alphaTest:.36});
  const edge = new THREE.MeshBasicMaterial({map:glyphs,alphaTest:.36,color:0x49200b});
  const title=new THREE.Group();
  for(let k=0;k<6;k++){
    const layer=new THREE.Mesh(plane,k===0?face:edge);
    layer.position.set(k*.001,-k*.002,-k*.003);
    title.add(layer);
  }
  scene.add(title);
  let phase=0, lastStep=0, elapsed=0;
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
      const dt=Math.min(.2,Math.max(0,time-previous));
      if(ring?.dataset.paused!=="true") phase+=dt;
      previous=time;
      const target=Number(ring?.dataset.step || 0);
      if (target!==lastStep) { elapsed=0; lastStep=target; }
      const playing=ring?.dataset.paused!=="true" && n>1;
      elapsed=playing ? Math.min(2.9,elapsed+dt) : 0;
      const desired=target+(playing ? elapsed/2.9-.42 : 0);
      position+=(desired-position)*(1-Math.exp(-dt*(playing?4:6)));
      const radius=Math.max(2.45,n*.34);
      camera.position.z=Math.max(8, (radius*1.38+1.3)*3.78/camera.aspect, radius+9.9);
      group.rotation.set(.57+scroll*.16,-.04+pointer*.14,-.14+scroll*.25);
      group.position.y=0;
      const width=Math.min(12.4,camera.aspect*camera.position.z*.51);
      title.scale.set(width,width*.217,1);
      title.position.set(.56*Math.sin(phase*.72)+pointer*.38, .29+.12*Math.cos(phase*.7), Math.sin(phase*.65)*.65);
      title.rotation.set(0,.09*Math.sin(phase*.63),-.03+.06*scroll);
      group.scale.setScalar(1+.04*pulse);
      images.forEach((img,i)=>{
        const mesh=cards.get(img)!;
        const a=(i-position)*Math.PI*2/n;
        const ratio=img.naturalWidth/img.naturalHeight;
        const width=Math.min(1.72,2.15*ratio);
        mesh.scale.set(width,width/ratio,1);
        mesh.position.set(1.38*radius*Math.sin(a),n===1 ? .3 : .08*Math.sin(2*a),radius*Math.cos(a));
        mesh.rotation.set(-.45,.64*Math.sin(a),.05*Math.sin(a));
      });
      renderer.render(scene,camera);
    },
    dispose(){
      observer.disconnect();
      for (const img of cards.keys()) release(img);
      glyphs.dispose(); face.dispose(); edge.dispose();
      plane.dispose();
      renderer.dispose();
      renderer.domElement.remove();
      host.removeAttribute("data-cards");
    }
  };
}
