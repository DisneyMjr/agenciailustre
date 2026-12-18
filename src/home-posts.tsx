import { useEffect, useRef, useState } from "react";
import type { PortfolioEntry } from "./types";

export function HomePosts() {
  const [posts, setPosts] = useState<PortfolioEntry[]>([]);
  const [step, setStep] = useState(0);
  const [paused, setPaused] = useState(false);
  const [visible, setVisible] = useState(false);
  const host = useRef<HTMLDivElement>(null);
  const start = useRef<number | null>(null);
  const count = posts.length;
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/portfolio?home=1", {signal: controller.signal})
      .then(async response => {
        if (!response.ok) return;
        const data = await response.json() as { portfolio?: PortfolioEntry[] } | null;
        if (!controller.signal.aborted && Array.isArray(data?.portfolio)) {
          setPosts(data.portfolio.filter(post => post.published && post.featured && post.image_url).slice(0, 9));
        }
      })
      .catch(() => {});
    return () => controller.abort();
  }, []);
  useEffect(() => {
    if (!host.current || count < 2) return;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting));
    observer.observe(host.current);
    const stop = () => { if (motion.matches) setPaused(true); };
    stop();
    motion.addEventListener("change", stop);
    return () => { observer.disconnect(); motion.removeEventListener("change", stop); };
  }, [count]);
  useEffect(() => {
    if (!visible || paused || count < 2) return;
    const timer = setInterval(() => {
      if (!document.hidden) setStep(n => n + 1);
    }, 2900);
    return () => clearInterval(timer);
  }, [visible, paused, count]);
  if (!count) return null;
  const current = ((step % count) + count) % count;
  const post = posts[current];
  function move(delta: number) {
    setPaused(true);
    setStep(n => n + delta);
  }
  return <div ref={host} className="ix-posts" role="region" tabIndex={0} aria-label={"Artes da Ilustre. " + post.title + ". Setas para navegar, espaço para pausar ou retomar e Enter para abrir."}
    onKeyDown={e => {
      if (e.key === " ") { e.preventDefault(); setPaused(v => !v); }
      if (e.key === "Enter") window.open(post.project_url || post.image_url!, "_blank", "noopener,noreferrer");
      if (e.key === "ArrowLeft") move(-1);
      if (e.key === "ArrowRight") move(1);
    }}>
    <div className="ix-orbit" aria-hidden="true"
      onPointerDown={e => { start.current = e.clientX; e.currentTarget.setPointerCapture(e.pointerId); }}
      onPointerCancel={() => { start.current = null; }}
      onPointerUp={e => {
        if (start.current !== null && Math.abs(start.current - e.clientX) > 28)
          move(Math.sign(start.current - e.clientX));
        else if (start.current !== null) setPaused(v => !v);
        start.current = null;
      }}>
      <div className="ix-ring" data-step={step} data-paused={paused} style={{transform: "rotateY(" + (-360 * step / count) + "deg)"}}>
        {posts.map((item, i) => <img key={item.id} src={item.image_url!} alt="" draggable={false}
          onError={() => setPosts(list => list.filter(row => row.id !== item.id))}
          style={{opacity: .22+.78*Math.max(0,Math.cos((i-step)*2*Math.PI/count)),transform: "rotateY(" + (360 * i / count) + "deg) translateZ(" +
            (count < 2 ? "0px" : count < 5 ? "var(--depth)" : "calc(var(--depth) * 1.32)") + ") rotateY(" + (360 * (step - i) / count + 27 * Math.sin((i - step) * 2 * Math.PI / count)) + "deg)"}} />)}
      </div>
    </div>
    <a className="ix-art-link" href={post.project_url || post.image_url!} target="_blank" rel="noopener noreferrer">
      Abrir {post.title}
    </a>
  </div>;
}
