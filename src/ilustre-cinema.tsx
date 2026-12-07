import { useEffect, useRef, useState } from "react";
import { ArrowDownRight, ArrowUpRight, Pause, Play, Volume2, VolumeX } from "lucide-react";
import { IlustreMark } from "./brand-mark";
import { createIlustreScore, scorePulse } from "./ilustre-score";
import "./ilustre-cinema.css";

const topics = [
  { name: "Estratégia", text: "Posicionamento e planejamento para a sua marca." },
  { name: "Design", text: "Identidade visual e direção de arte com personalidade." },
  { name: "Conteúdo", text: "Conteúdo e campanhas que aproximam a sua marca das pessoas." },
];

export function IlustreCinema() {
  const root = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const mark = useRef<HTMLDivElement>(null);
  const score = useRef<ReturnType<typeof createIlustreScore> | null>(null);
  const playing = useRef(false);
  const soundRequest = useRef(0);
  const chapter = useRef(0);
  const [selected, setSelected] = useState(0);
  const [sound, setSound] = useState<"off" | "loading" | "on" | "unavailable">("off");
  const [paused, setPaused] = useState(() => matchMedia("(prefers-reduced-motion: reduce)").matches);

  useEffect(() => {
    const preference = matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setPaused(preference.matches);
    preference.addEventListener("change", sync);
    const stopWhenHidden = () => {
      if (!document.hidden) return;
      soundRequest.current++;
      playing.current = false;
      score.current?.stop();
      setSound("off");
    };
    document.addEventListener("visibilitychange", stopWhenHidden);
    return () => {
      preference.removeEventListener("change", sync);
      document.removeEventListener("visibilitychange", stopWhenHidden);
      soundRequest.current++;
      playing.current = false;
      score.current?.dispose();
      score.current = null;
    };
  }, []);

  useEffect(() => {
    const section = root.current;
    const host = stage.current;
    const symbol = mark.current?.querySelector("svg");
    if (!section || !host || !symbol) return;
    const allowIntro = !matchMedia("(prefers-reduced-motion: reduce)").matches;
    let alive = true;
    let intro: { revert: () => void } | undefined;
    let scene: Awaited<ReturnType<typeof import("./ilustre-scene")["mountIlustreScene"]>> | undefined;
    let frame = 0;
    let previous = 0;
    let elapsed = 0;
    let visible = false;
    let inProgress = false;
    let failed = false;
    let x = 0;
    let y = 0;

    if (allowIntro && section.dataset.paused === "false") {
      void import("gsap").then(({ gsap }) => {
        if (!alive || section.dataset.paused !== "false" || section.contains(document.activeElement)) return;
        intro = gsap.context(() => {
          gsap.timeline({ defaults: { ease: "power3.out" } })
            .from("[data-cinema-line]", { yPercent: 100, duration: 0.88, stagger: 0.11 })
            .from("[data-cinema-enter]", { y: 12, opacity: 0.55, duration: 0.65, stagger: 0.09 }, 0.25);
        }, section);
      }).catch(() => {});
    }

    const draw = (now: number) => {
      frame = 0;
      if (!visible || document.hidden || section.dataset.paused === "true") return;
      if (previous) elapsed += Math.min((now - previous) / 1000, 0.05);
      previous = now;
      const soundtrack = playing.current ? score.current : null;
      const time = soundtrack ? soundtrack.time() : elapsed;
      const beat = soundtrack ? scorePulse(time) : 0;
      section.style.setProperty("--cinema-pulse", beat.toFixed(3));
      const exit = Number(section.style.getPropertyValue("--cinema-exit"));
      if (!failed) scene?.draw(elapsed, beat, x, y, chapter.current, true, exit);
      frame = requestAnimationFrame(draw);
    };
    const lost = () => {
      failed = true;
      section.removeAttribute("data-webgl");
    };
    const sync = () => {
      const running = visible && !document.hidden && section.dataset.paused !== "true";
      if (!running) {
        intro?.revert();
        cancelAnimationFrame(frame);
        frame = 0;
        previous = 0;
        section.style.removeProperty("--cinema-pulse");
        if (!failed) scene?.draw(elapsed, 0, 0, 0, chapter.current, false);
        return;
      }
      if (!scene && !inProgress && !failed && "WebGL2RenderingContext" in window) {
        inProgress = true;
        void import("./ilustre-scene").then(({ mountIlustreScene }) => {
          inProgress = false;
          if (!alive || !visible || document.hidden || section.dataset.paused === "true") return;
          scene = mountIlustreScene(host, symbol, lost);
          scene.draw(elapsed, 0, 0, 0, chapter.current, false);
          section.dataset.webgl = "ready";
        }).catch(lost);
      }
      if (!frame) frame = requestAnimationFrame(draw);
    };
    const intersection = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    });
    intersection.observe(section);
    const pauseObserver = new MutationObserver(sync);
    pauseObserver.observe(section, { attributes: true, attributeFilter: ["data-paused"] });
    const onPointer = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      const box = section.getBoundingClientRect();
      x = 2 * (event.clientX - box.left) / box.width - 1;
      y = 2 * (event.clientY - box.top) / box.height - 1;
    };
    const reset = () => { x = 0; y = 0; };
    const finishIntro = () => intro?.revert();
    section.addEventListener("pointermove", onPointer);
    section.addEventListener("pointerleave", reset);
    section.addEventListener("focusin", finishIntro);
    document.addEventListener("visibilitychange", sync);
    return () => {
      alive = false;
      cancelAnimationFrame(frame);
      intersection.disconnect();
      pauseObserver.disconnect();
      intro?.revert();
      scene?.dispose();
      section.removeEventListener("pointermove", onPointer);
      section.removeEventListener("pointerleave", reset);
      section.removeEventListener("focusin", finishIntro);
      document.removeEventListener("visibilitychange", sync);
    };
  }, []);

  async function toggleSound() {
    if (playing.current) {
      playing.current = false;
      score.current?.stop();
      setSound("off");
      return;
    }
    const request = ++soundRequest.current;
    try {
      score.current ??= createIlustreScore();
      const audio = score.current;
      setSound("loading");
      await audio.play();
      if (request !== soundRequest.current) return;
      playing.current = true;
      setSound("on");
    } catch {
      if (request === soundRequest.current) setSound("unavailable");
    }
  }

  return (
    <section className="il-cinema" id="inicio-agencia" ref={root} data-paused={paused}
      data-chapter={selected} aria-labelledby="il-hero-title">
      <div className="il-cinema-art" aria-hidden="true">
        <div className="il-cinema-halo" />
        <div className="il-cinema-poster" ref={mark}>
          <i /><i /><i />
          <IlustreMark size="100%" strokeWidth={1.65} />
        </div>
        <div className="il-cinema-stage" ref={stage} />
      </div>
      <div className="il-cinema-wrap">
        <div className="il-cinema-copy">
          <h1 id="il-hero-title">
            <span><span data-cinema-line>O extraordinário</span></span>
            <span><span data-cinema-line>nasce da</span></span>
            <span><em data-cinema-line>criatividade.</em></span>
          </h1>
          <p data-cinema-enter>Gestão de marketing, design e publicidade para empresas.</p>
          <div className="il-cinema-links" data-cinema-enter>
            <a className="il-cinema-primary" href="#contato">
              Converse com a Ilustre <ArrowUpRight size={19} aria-hidden="true" />
            </a>
            <a className="il-cinema-work" href="#filme">
              Veja o filme <ArrowDownRight size={17} aria-hidden="true" />
            </a>
          </div>
        </div>
        <div className="il-cinema-foot">
          <div className="il-cinema-topics">
            <div role="group" aria-label="Frentes criativas">
              {topics.map((topic, index) => (
                <button type="button" key={topic.name} aria-pressed={selected === index}
                  onClick={() => { chapter.current = index; setSelected(index); }}>
                  {topic.name}
                </button>
              ))}
            </div>
            <p aria-live="polite">{topics[selected].text}</p>
          </div>
          <div className="il-cinema-controls" role="group" aria-label="Controles da experiência">
            <button type="button" aria-label={paused ? "Animar cena" : "Pausar animação"}
              onClick={() => setPaused((value) => !value)}>
              {paused ? <Play size={17} aria-hidden="true" /> : <Pause size={17} aria-hidden="true" />}
            </button>
            <button type="button" disabled={sound === "loading" || sound === "unavailable"}
              onClick={() => { void toggleSound(); }}>
              {sound === "on" ? <Volume2 size={17} aria-hidden="true" /> : <VolumeX size={17} aria-hidden="true" />}
              {sound === "on" ? "Desligar som" : sound === "loading" ? "Carregando som" :
                sound === "unavailable" ? "Som indisponível" : "Ativar som"}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
