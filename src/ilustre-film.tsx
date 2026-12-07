import { useEffect, useRef } from "react";
import { Check, Layers } from "lucide-react";
import type { gsap as gsapType } from "gsap";
import { IlustreMark } from "./brand-mark";
import "./ilustre-film.css";

const at = (beats: number) => beats * (60 / 128);
const tiles = Array.from({ length: 12 }, (_, index) => index);
const SCRUB_VIEWPORT = "(min-height: 480px) and (prefers-reduced-motion: no-preference)";

export function IlustreFilm() {
  const opening = useRef<HTMLElement>(null);
  const shell = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const frame = stage.current;
    const region = opening.current;
    const panel = shell.current;
    if (!frame || !region || !panel) return;

    const motion = matchMedia(SCRUB_VIEWPORT);
    let animation: ReturnType<typeof gsapType.context> | undefined;
    let movie: ReturnType<typeof gsapType.timeline> | undefined;
    let observer: IntersectionObserver | undefined;
    let ready = false;
    let revision = 0;
    let scrollFrame = 0;
    let last = 0;
    let target = 0;
    let shown = 0;

    const advance = (now: number) => {
      scrollFrame = 0;
      if (!movie || document.hidden) {
        last = 0;
        return;
      }
      const elapsed = last ? Math.min(now - last, 50) : 16;
      last = now;
      const delta = target - shown;
      shown = Math.abs(delta) < 0.0012 ? target : shown + delta * (1 - Math.exp(-elapsed / 100));
      movie.progress(shown, true);
      if (shown !== target) scrollFrame = requestAnimationFrame(advance);
      else last = 0;
    };

    const seekOnScroll = () => {
      if (!movie || document.hidden) return;
      const travel = region.offsetHeight - panel.offsetHeight;
      const offset = Math.max(0, -region.getBoundingClientRect().top);
      target = Math.min(1, offset / Math.max(1, travel));
      if (!scrollFrame && Math.abs(target - shown) > 0.0001) scrollFrame = requestAnimationFrame(advance);
    };

    const prepare = async (version: number) => {
      try {
        const { gsap } = await import("gsap");
        if (version !== revision) return;
        animation = gsap.context(() => {
          movie = gsap.timeline({ paused: true, defaults: { ease: "power3.inOut" } });
          movie
            .set(".if-cover-copy, .if-cover-mark", { autoAlpha: 1 }, 0)
            .from(".if-word", { yPercent: 16, opacity: 0.7, immediateRender: false, duration: at(1.5), stagger: at(0.65), ease: "power4.out" }, at(0.15))
            .from(".if-cover-mark", { scale: 0.65, rotate: -21, duration: at(3) }, at(0.1))
            .to(".if-cover-copy", { autoAlpha: 0, scale: 1.08, duration: at(1.45) }, at(4.5))
            .to(".if-cover-mark", { scale: 2.9, autoAlpha: 0, duration: at(1.65) }, at(4.4))
            .set(".if-board", { autoAlpha: 1 }, at(4.7))
            .from(".if-tile", { x: (i: number) => 21 * (i % 4 - 1.5), y: (i: number) => 18 * (Math.floor(i / 4) - 1), scale: 0.14, rotate: (i: number) => 11 * (i % 5 - 2), opacity: 0, stagger: at(0.12), duration: at(2.6) }, at(4.7))
            .from(".if-board-caption", { opacity: 0, y: 14, duration: at(1.2) }, at(7.3))
            .to(".if-tile", { scale: 1.05, rotate: 0, stagger: at(0.073), duration: at(1.8) }, at(8.9))
            .to(".if-board-grid", { scale: 1.28, yPercent: 12, duration: at(2.8), ease: "power2.inOut" }, at(10.8))
            .to(".if-board", { autoAlpha: 0, duration: at(1.5) }, at(12.5))
            .set(".if-device-scene", { autoAlpha: 1 }, at(12.15))
            .from(".if-device", { xPercent: -30, yPercent: 55, scale: 0.68, rotate: -22, duration: at(3.4), ease: "expo.out" }, at(12.2))
            .from(".if-tag", { opacity: 0, y: 30, scale: 0.75, stagger: at(0.48), duration: at(1.8), ease: "back.out(1.35)" }, at(13.6))
            .from(".if-device-copy", { opacity: 0, y: 25, duration: at(1.7) }, at(14.4))
            .to(".if-device-scene", { autoAlpha: 0, scale: 0.96, duration: at(1.7) }, at(21.1))
            .set(".if-signature", { autoAlpha: 1 }, at(21.2))
            .from(".if-signature .if-logo", { scale: 0.35, rotate: -32, opacity: 0, duration: at(3.2), ease: "expo.out" }, at(21.3))
            .from(".if-signature .if-spark", { scale: 0, opacity: 0, stagger: at(0.08), duration: at(2.2), ease: "back.out(1.5)" }, at(22))
            .from(".if-signature p", { opacity: 0, y: 14, duration: at(1.9) }, at(23.1))
            .to({}, { duration: at(4) }, at(28));
        }, frame);
        ready = true;
        region.setAttribute("data-scroll-film", "");
        seekOnScroll();
      } catch {
        if (version === revision) reset();
      }
    };

    const reset = () => {
      revision++;
      observer?.disconnect();
      cancelAnimationFrame(scrollFrame);
      animation?.revert();
      region.removeAttribute("data-scroll-film");
      animation = undefined;
      movie = undefined;
      ready = false;
      scrollFrame = last = target = shown = 0;
    };

    const applyMotion = () => {
      reset();
      if (!motion.matches) return;
      observer = new IntersectionObserver(([entry]) => {
        if (!entry.isIntersecting || ready) return;
        observer?.disconnect();
        void prepare(revision);
      });
      observer.observe(frame);
    };

    motion.addEventListener("change", applyMotion);
    window.addEventListener("scroll", seekOnScroll, { passive: true });
    window.addEventListener("resize", seekOnScroll, { passive: true });
    document.addEventListener("visibilitychange", seekOnScroll);
    applyMotion();
    return () => {
      reset();
      motion.removeEventListener("change", applyMotion);
      window.removeEventListener("scroll", seekOnScroll);
      window.removeEventListener("resize", seekOnScroll);
      document.removeEventListener("visibilitychange", seekOnScroll);
    };
  }, []);

  return (
    <section className="il-film" id="filme" ref={opening} aria-label="Abertura da Ilustre">
      <h2 className="sr-only">Agência Ilustre</h2>
      <div className="if-shell" ref={shell}>
        <div className="if-stage" ref={stage}>
          <div className="if-visual" aria-hidden="true">
            <div className="if-cover if-shot">
              <div className="if-cover-mark"><IlustreMark size="100%" /></div>
              <div className="if-cover-copy">
                <span><b className="if-word">Toda ideia</b></span>
                <span><b className="if-word">começa com</b></span>
                <span><b className="if-word">uma faísca.</b></span>
              </div>
            </div>
            <div className="if-board if-shot">
              <div className="if-board-grid">
                {tiles.map((index) => <i key={index} className={"if-tile tile-" + (index % 6)} />)}
              </div>
              <strong className="if-board-caption">Criatividade toma forma.</strong>
            </div>
            <div className="if-device-scene if-shot">
              <strong className="if-device-copy">Ideias que<br />ganham vida.</strong>
              <div className="if-device">
                <div className="if-device-notch" />
                <div className="if-screen-brand"><IlustreMark size={21} /> <b>ilustre.</b></div>
                <div className="if-screen-image" />
                <span>Área do cliente</span>
                <div className="if-screen-line"><Layers size={14} /> Projetos</div>
                <div className="if-screen-line"><Check size={14} /> Aprovações</div>
              </div>
              <span className="if-tag if-tag-one">Estratégia</span>
              <span className="if-tag if-tag-two">Design</span>
              <span className="if-tag if-tag-three">Conteúdo</span>
            </div>
            <div className="if-signature if-shot">
              <i className="if-spark" /><i className="if-spark" /><i className="if-spark" /><i className="if-spark" />
              <div className="if-logo"><IlustreMark size={72} /> <strong>ilustre.</strong></div>
              <p>O extraordinário nasce da criatividade.</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
