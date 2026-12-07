import { useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowUpRight, Volume2, VolumeX } from "lucide-react";
import type { UploadedTrack } from "./home-soundtrack";
import { startIlustreSound, startUploadedSound } from "./ilustre-sound";
import "./ilustre-experience.css";

type Sound = Awaited<ReturnType<typeof startIlustreSound>>;

export function IlustreExperience() {
  const hero = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const audio = useRef<Sound | null>(null);
  const live = useRef(false);
  const [playing, setPlaying] = useState(false);
  const [pending, setPending] = useState(false);
  const [audioError, setAudioError] = useState(false);
  const [track, setTrack] = useState<UploadedTrack | null>(null);
  const [trackReady, setTrackReady] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/home-soundtrack", { signal: controller.signal })
      .then(async response => { if (response.ok) setTrack((await response.json() as { track: UploadedTrack | null }).track); })
      .catch(() => {})
      .finally(() => { if (!controller.signal.aborted) setTrackReady(true); });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    live.current = true;
    const root = hero.current!;
    const host = stage.current!;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    let cleanup: (() => void) | undefined;
    let generation = 0;
    let pointer = 0;
    const onPointer = (event: PointerEvent) => { pointer = event.clientX / innerWidth - 0.5; };
    const load = async () => {
      const current = ++generation;
      cleanup?.();
      cleanup = undefined;
      if (motion.matches) return;
      const [{ gsap }, { ScrollTrigger }, { default: Lenis }, { mountSculpture }] = await Promise.all([
        import("gsap"), import("gsap/ScrollTrigger"), import("lenis"), import("./ilustre-sculpture"),
      ]);
      if (current !== generation) return;
      gsap.registerPlugin(ScrollTrigger);
      const lenis = new Lenis({ autoRaf: false, smoothWheel: true });
      lenis.on("scroll", ScrollTrigger.update);
      let sculpture: ReturnType<typeof mountSculpture> | undefined;
      try { sculpture = mountSculpture(host); } catch { /* The static brand artwork stays visible. */ }
      const loseContext = () => {
        sculpture?.dispose();
        sculpture = undefined;
        host.removeAttribute("data-webgl");
      };
      host.addEventListener("webglcontextlost", loseContext, true);
      if (sculpture) host.setAttribute("data-webgl", "");
      const scene = { scroll: 0 };
      const timeline = gsap.context(() => {
        gsap.from(".ix-title-line > span", { yPercent: 70, duration: 0.95, stagger: 0.115, ease: "power4.out" });
        gsap.from(".ix-intro", { y: 18, opacity: 0, delay: 0.27, duration: 0.65 });
        gsap.to(scene, {
          scroll: 1, ease: "none",
          scrollTrigger: { trigger: root, start: "top top", end: "bottom top", scrub: 0.6 },
        });
        gsap.to(".ix-stage", {
          yPercent: 18, ease: "none",
          scrollTrigger: { trigger: root, start: "top top", end: "bottom top", scrub: 0.6 },
        });
      }, root);
      let visible = true;
      const observer = new IntersectionObserver(entries => { visible = entries[0].isIntersecting; });
      observer.observe(root);
      const tick = (time: number) => {
        lenis.raf(time * 1000);
        if (!visible || document.hidden) return;
        const pulse = audio.current?.pulse() ?? 0;
        root.style.setProperty("--ix-pulse", pulse.toFixed(3));
        sculpture?.render(time, scene.scroll, pulse, pointer);
      };
      gsap.ticker.add(tick);
      root.setAttribute("data-cinematic-motion", "");
      addEventListener("pointermove", onPointer, { passive: true });
      cleanup = () => {
        observer.disconnect();
        removeEventListener("pointermove", onPointer);
        gsap.ticker.remove(tick);
        timeline.revert();
        lenis.destroy();
        host.removeEventListener("webglcontextlost", loseContext, true);
        loseContext();
        root.style.removeProperty("--ix-pulse");
        root.removeAttribute("data-cinematic-motion");
      };
    };
    const update = () => void load().catch(() => {});
    update();
    motion.addEventListener("change", update);
    return () => {
      live.current = false;
      generation++;
      cleanup?.();
      motion.removeEventListener("change", update);
      audio.current?.stop();
      audio.current = null;
    };
  }, []);

  function fallbackAfterAudioError() {
    if (!live.current) return;
    audio.current?.stop();
    audio.current = null;
    setPlaying(false);
    setAudioError(true);
    if (track) setTrack(null);
  }

  async function toggleSound() {
    if (audio.current) {
      audio.current.stop();
      audio.current = null;
      setPlaying(false);
      return;
    }
    setPending(true);
    setAudioError(false);
    try {
      const sound = track ? await startUploadedSound(track.url, fallbackAfterAudioError) : await startIlustreSound();
      if (!live.current) { sound.stop(); return; }
      audio.current = sound;
      setPlaying(true);
    } catch {
      fallbackAfterAudioError();
    } finally {
      if (live.current) setPending(false);
    }
  }

  return (
    <section ref={hero} className="ix-hero" aria-labelledby="ix-title">
      <div className="ix-stage" ref={stage} aria-hidden="true">
        <img src="/brand/ilustre-symbol.svg" alt="" className="ix-fallback" />
      </div>
      <div className="ix-inner">
        <p className="ix-kicker">Agência Ilustre · Nova Serrana, MG</p>
        <h1 id="ix-title" aria-label="Agência Ilustre. Marketing que ganha forma.">
          <span className="ix-title-line"><span>Marketing</span></span>
          <span className="ix-title-line"><span>que ganha <em>forma.</em></span></span>
        </h1>
        <div className="ix-intro">
          <p>Gestão de marketing, design e publicidade para empresas.</p>
          <a href="#contato">Vamos conversar <ArrowUpRight size={19} /></a>
        </div>
        <div className="ix-bottom">
          <a href="#sobre" aria-label="Conhecer a agência"><ArrowDown size={20} /></a>
          <button type="button" onClick={toggleSound} disabled={pending || !trackReady} aria-pressed={playing}>
            {playing ? <Volume2 size={18} /> : <VolumeX size={18} />}
            {playing ? "Pausar trilha" : "Ouvir trilha"}
            <span className="ix-beat" aria-hidden="true" />
          </button>
          {audioError && <span role="status">O navegador não iniciou a trilha.</span>}
        </div>
      </div>
    </section>
  );
}

type Logo = { id: string; name: string; image: string; href: string | null };

export function ClientLogos() {
  const [items, setItems] = useState<Logo[]>([]);
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/client-logos", { signal: controller.signal })
      .then(response => response.ok ? response.json() as Promise<{ items: Logo[] }> : { items: [] })
      .then(data => setItems(Array.isArray(data.items) ? data.items : []))
      .catch(() => {});
    return () => controller.abort();
  }, []);
  if (!items.length) return null;
  return (
    <section className="ix-clients il-container" id="clientes" aria-labelledby="ix-clients">
      <h2 id="ix-clients">Marcas que trabalham com a <em>Ilustre.</em></h2>
      <ul>
        {items.map(item => {
          const image = <img src={item.image} alt={item.name} width={200} height={86} loading="lazy" />;
          return <li key={item.id}>{item.href
            ? <a href={item.href} target="_blank" rel="noopener noreferrer">{image}<ArrowUpRight size={16} aria-hidden="true" /></a>
            : image}</li>;
        })}
      </ul>
    </section>
  );
}
