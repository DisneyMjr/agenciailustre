import { HomePosts } from "./home-posts";
import { useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowUpRight, VolumeX } from "lucide-react";
import type { UploadedTrack } from "./home-soundtrack";
import { startIlustreSound, startUploadedSound } from "./ilustre-sound";
import "./ilustre-experience.css";

type Sound = Awaited<ReturnType<typeof startIlustreSound>>;

export function IlustreExperience() {
  const hero = useRef<HTMLElement>(null);
  const rear = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const audio = useRef<Sound | null>(null);
  const silenced = useRef(false);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    const page = new AbortController();
    let track: UploadedTrack | null = null;
    let ready = false;
    let attempt: AbortController | null = null;
    let startingOnGesture = false;

    function begin(gesture: boolean) {
      if (!ready || page.signal.aborted || silenced.current || audio.current ||
          (attempt && (!gesture || startingOnGesture))) return;
      attempt?.abort();
      const request = new AbortController();
      attempt = request;
      startingOnGesture = gesture;
      const onMediaError = () => {
        audio.current?.stop();
        audio.current = null;
        track = null;
        setPlaying(false);
        begin(false);
      };
      const start = track
        ? startUploadedSound(track.url, onMediaError, request.signal)
        : startIlustreSound(request.signal);
      void start.then(sound => {
        if (request.signal.aborted || page.signal.aborted) { sound.stop(); return; }
        audio.current = sound;
        setPlaying(true);
      }).catch(error => {
        if (request.signal.aborted || page.signal.aborted || !track || error?.name === "NotAllowedError") return;
        track = null;
        attempt = null;
        begin(false);
      }).finally(() => {
        if (attempt === request) attempt = null;
      });
    }

    const onClick = () => begin(true);
    const onKey = (event: KeyboardEvent) => {
      if (!event.repeat && !event.altKey && !event.ctrlKey && !event.metaKey) begin(true);
    };
    document.addEventListener("click", onClick, { capture: true, signal: page.signal });
    document.addEventListener("keydown", onKey, { capture: true, signal: page.signal });
    fetch("/api/home-soundtrack", { signal: page.signal })
      .then(async response => { if (response.ok) track = (await response.json() as { track: UploadedTrack | null }).track; })
      .catch(() => {})
      .finally(() => {
        ready = true;
        begin(false);
      });
    return () => {
      page.abort();
      attempt?.abort();
      audio.current?.stop();
      audio.current = null;
    };
  }, []);

  useEffect(() => {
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
      try { sculpture = mountSculpture(host, rear.current!); } catch { /* The static brand artwork stays visible. */ }
      const loseContext = () => {
        sculpture?.dispose();
        sculpture = undefined;
        host.removeAttribute("data-webgl");
      };
      host.addEventListener("webglcontextlost", loseContext, true);
      if (sculpture) host.setAttribute("data-webgl", "");
      const scene = { scroll: 0 };
      const timeline = gsap.context(() => {
        gsap.from(".ix-intro", { y: 18, opacity: 0, delay: 0.27, duration: 0.65 });
        gsap.to(scene, {
          scroll: 1, ease: "none",
          scrollTrigger: { trigger: root, start: "top top", end: "bottom top", scrub: 0.6 },
        });
        gsap.to(".ix-stage", {
          yPercent: 8, ease: "none",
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
        try { sculpture?.render(time, scene.scroll, pulse, pointer); }
        catch { loseContext(); }
        root.style.setProperty("--travel", String(scene.scroll));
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
        root.style.removeProperty("--travel");
        root.removeAttribute("data-cinematic-motion");
      };
    };
    const update = () => void load().catch(() => {});
    update();
    motion.addEventListener("change", update);
    return () => {
      generation++;
      cleanup?.();
      motion.removeEventListener("change", update);
    };
  }, []);

  useEffect(() => {
    const root = hero.current;
    if (!root) return;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const letters = Array.from(root.querySelectorAll<SVGPathElement>(".ix-title-line path"));
    const update = (x: number) => {
      letters.forEach((letter, i) => {
        // The tops stay aligned. The two ends stretch in opposite directions.
        const axis = 2 * i / (letters.length - 1) - 1;
        const base = Number(letter.dataset.height);
        const scale = Math.min(1, base + .20 * axis * x) * 435 / Number(letter.dataset.bottom);
        letter.style.transform = "scaleY(" + scale.toFixed(4) + ")";
      });
    };
    const reset = () => update(0);
    const move = (event: PointerEvent) => {
      if (motion.matches) return;
      const box = root.getBoundingClientRect();
      update(Math.max(-1, Math.min(1, 2 * (event.clientX - box.left) / box.width - 1)));
    };
    const end = (event: PointerEvent) => { if (event.pointerType !== "mouse") reset(); };
    reset();
    root.addEventListener("pointermove", move, { passive: true });
    root.addEventListener("pointerdown", move, { passive: true });
    root.addEventListener("pointerup", end);
    root.addEventListener("pointercancel", reset);
    root.addEventListener("pointerleave", reset);
    motion.addEventListener("change", reset);
    return () => {
      root.removeEventListener("pointermove", move);
      root.removeEventListener("pointerleave", reset);
      root.removeEventListener("pointerdown", move);
      root.removeEventListener("pointerup", end);
      root.removeEventListener("pointercancel", reset);
      motion.removeEventListener("change", reset);
    };
  }, []);

  function silence() {
    silenced.current = true;
    audio.current?.stop();
    audio.current = null;
    setPlaying(false);
  }

  return (
    <section ref={hero} className="ix-hero" aria-labelledby="ix-title">
      <div className="ix-stage ix-rear" ref={rear} aria-hidden="true" />
      <div className="ix-stage" ref={stage} aria-hidden="true">
        <img src="/brand/ilustre-symbol.svg" alt="" className="ix-fallback" />
      </div>
      <HomePosts />
      <div className="ix-inner">
        <p className="ix-kicker">Agência Ilustre · Nova Serrana, MG</p>
        <h1 id="ix-title" aria-label="Agência Ilustre. Marketing que ganha forma.">
          <span className="ix-title-line"><span>
            <svg viewBox="0 0 798 435" preserveAspectRatio="none" aria-hidden="true">
              <path data-height="0.81" data-bottom="403" fill="white" fillRule="evenodd" d="M0 5H49V403H0Z" />
              <path data-height="0.91" data-bottom="419" fill="white" fillRule="evenodd" d="M63 5H112V371H156V419H63Z" />
              <path data-height="0.99" data-bottom="435" fill="white" fillRule="evenodd" d="M167 5H216V373Q216 387 228 387Q240 387 240 373V5H289V372Q289 435 228 435Q167 435 167 372Z" />
              <path data-height="0.88" data-bottom="411" fill="white" fillRule="evenodd" d="M301 58Q301 0 361 0Q421 0 421 58V155H372V58Q372 46 361 46Q350 46 350 58V135C350 171 421 208 421 255V348Q421 411 361 411Q301 411 301 348V249H350V350Q350 363 361 363Q372 363 372 350V269C372 232 301 198 301 146Z" />
              <path data-height="0.8" data-bottom="373" fill="white" fillRule="evenodd" d="M432 5H547V53H514V373H465V53H432Z" />
              <path data-height="0.87" data-bottom="348" fill="white" fillRule="evenodd" d="M558 5H620Q679 5 679 63V147Q679 185 643 190Q675 193 676 222L687 348H637L628 225Q627 214 617 214H607V348H558Z M607 51V169H617Q630 169 630 153V66Q630 51 617 51Z" />
              <path data-height="0.72" data-bottom="316" fill="white" fillRule="evenodd" d="M697 5H798V52H746V144H790V191H746V268H798V316H697Z" />
            </svg>
          </span></span>
        </h1>
        <div className="ix-intro">
          <p>Marketing que ganha forma.</p>
          <a href="#contato">Vamos conversar <ArrowUpRight size={19} /></a>
        </div>
        <div className="ix-bottom">
          <a href="#sobre" aria-label="Conhecer a agência"><ArrowDown size={20} /></a>
          {playing && <button type="button" onClick={silence} className="ix-silence">
            <VolumeX size={18} /> Silenciar trilha
          </button>}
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
