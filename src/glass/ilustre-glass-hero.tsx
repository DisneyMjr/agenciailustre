import { useEffect, useRef, useState } from "react";
import { ArrowRight } from "lucide-react";
import type { GlassEngineHandles } from "./ilustre-glass-engine";
import "./ilustre-glass.css";

const PILLARS = [
  { n: "01.", t: "Estratégia", x: "Antes de criar, entendemos. Conhecemos o negócio, o mercado e as pessoas para transformar informação em decisões que geram resultados." },
  { n: "02.", t: "Identidade", x: "Construímos marcas que possuem personalidade, significado e uma presença impossível de ignorar." },
  { n: "03.", t: "Comunicação", x: "Criamos mensagens que despertam atenção, provocam sentimentos e aproximam empresas de pessoas." },
  { n: "04.", t: "Presença", x: "Conectamos design, publicidade, tecnologia e marketing para posicionar marcas onde realmente importa." },
  { n: "05.", t: "Resultado", x: "Criatividade precisa ter propósito. Cada ação deve contribuir para o crescimento real de quem confia no nosso trabalho." },
];

export function IlustreGlassHero() {
  const heroRef = useRef<HTMLElement>(null);
  const glRef = useRef<HTMLDivElement>(null);
  const manifestoRef = useRef<HTMLElement>(null);
  const engineRef = useRef<GlassEngineHandles | null>(null);
  const [webglOk, setWebglOk] = useState<boolean | null>(null);
  const [manifestoOpen, setManifestoOpen] = useState(false);

  useEffect(() => {
    const hero = heroRef.current!, gl = glRef.current!, manifesto = manifestoRef.current!;
    let cancelled = false;
    (async () => {
      const { mountGlassEngine: mount } = await import("./ilustre-glass-engine");
      if (cancelled) return;
      try {
        const canvasTest = document.createElement("canvas");
        if (!canvasTest.getContext("webgl2") && !canvasTest.getContext("webgl")) throw new Error("no-webgl");
      } catch {
        setWebglOk(false);
        return;
      }
      try {
        const engine = mount({ host: gl, hero, manifesto, logoUrl: "/brand/ilustre-logo.svg" });
        engineRef.current = engine;
        setWebglOk(true);
      } catch {
        setWebglOk(false);
      }
    })();
    return () => { cancelled = true; engineRef.current = null; };
  }, []);

  function openManifesto() {
    setManifestoOpen(true);
    window.scrollTo({ top: 0, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    if (engineRef.current && webglOk) {
      engineRef.current.openManifesto();
    } else {
      const el = manifestoRef.current!;
      el.classList.add("active"); el.setAttribute("aria-hidden", "false"); el.scrollTop = 0;
    }
  }
  function closeManifesto() {
    setManifestoOpen(false);
    if (engineRef.current && webglOk) {
      engineRef.current.closeManifesto();
    } else {
      const el = manifestoRef.current!;
      el.classList.add("leaving");
      window.setTimeout(() => { el.classList.remove("active", "leaving"); el.setAttribute("aria-hidden", "true"); }, 260);
    }
  }

  return (
    <>
      <section
        ref={heroRef}
        className={"ilx-hero" + (webglOk === false ? " no-webgl" : "")}
        aria-labelledby="ilx-title"
      >
        <div className="ilx-gl" ref={glRef} aria-hidden="true" />
        <div className="ilx-vignette" aria-hidden="true" />

        <div className="ilx-dom">
          <div className="ilx-main">
            <p className="ilx-eyebrow">ESTRATÉGIA. CRIATIVIDADE. RESULTADO.</p>
            <h1 id="ilx-title">
              O extraordinário<br />nasce da<br /><span>criatividade.</span>
            </h1>
            <p className="ilx-sub">Transformamos marcas em experiências, ideias em movimento e criatividade em resultados.</p>
            <div className="ilx-ctas">
              <a className="ilx-cta-main" href="#contato">Vamos criar juntos</a>
              <button className="ilx-cta-ghost" type="button" onClick={openManifesto} disabled={manifestoOpen}>
                Conheça a Ilustre →
              </button>
            </div>
          </div>

          <div className="ilx-foot">
            <span>© Agência Ilustre</span>
            <span>NOVA SERRANA · MG · BRASIL</span>
          </div>
        </div>

      </section>

      <section ref={manifestoRef} className="ilx-manifesto" id="manifesto" aria-hidden="true" aria-labelledby="ilx-manifesto-title">
        <button className="ilx-back-hit" type="button" onClick={closeManifesto} aria-label="Voltar à tela inicial">
          <span>← Voltar</span>
        </button>
        <div className="ilx-manifesto-col">
          <p className="ilx-eyebrow-m">Muito além do óbvio.</p>
          <h2 id="ilx-manifesto-title">Não criamos para passar despercebidos.</h2>
          <p className="ilx-lead">
            Acreditamos que grandes marcas não nascem de fórmulas prontas. Nascem de ideias que desafiam
            o comum, de estratégias que fazem sentido e da coragem de criar algo diferente.
          </p>
          {PILLARS.map(p => (
            <div className="ilx-pillar" key={p.n}>
              <span className="ilx-num">{p.n}</span>
              <div>
                <h3>{p.t}</h3>
                <p>{p.x}</p>
              </div>
            </div>
          ))}
          <div className="ilx-final">
            <p>Sua marca merece ser extraordinária.</p>
            <a className="ilx-btn-orange" href="#contato" onClick={closeManifesto}>
              Vamos conversar <ArrowRight size={17} aria-hidden="true" />
            </a>
          </div>
        </div>
      </section>
    </>
  );
}
