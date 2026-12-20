import {
  ArrowUpRight,
  ArrowRight,
  Plus,
  Target,
  Palette,
  Send,
  Globe,
} from "lucide-react";
import { IlustreMark } from "./brand-mark";

export const whatsapp =
  "https://wa.me/5537999129477?text=Ol%C3%A1!%20Quero%20conversar%20sobre%20um%20projeto%20com%20a%20Ilustre.";
export function AgencyAbout() {
  return (
    <section className="il-about il-container" id="sobre">
      <h2>Marketing e design <em>para empresas.</em></h2>
      <div className="il-about-copy">
        <p>
          De Nova Serrana, a Ilustre cria identidades visuais, campanhas
          e sites para empresas que querem apresentar melhor seus produtos
          e ganhar presença.
        </p>
        <a href="#contato" className="il-text-link">
          Converse com a Ilustre <ArrowUpRight size={18} />
        </a>
      </div>
    </section>
  );
}
const services = [
  {
    n: "01",
    icon: Target,
    title: "Estratégia de marca",
    intro: "Antes de aparecer, saber por quê.",
    text: "Clareza para escolher o caminho. Diagnóstico, posicionamento e planejamento de comunicação conectados ao momento da sua empresa.",
    tags: ["Posicionamento", "Planejamento", "Voz da marca"],
    links: [["gestao-de-marketing", "Gestão de marketing"], ["marketing-industria-calcados", "Marketing para indústrias de calçados"], ["marketing-comercio-local", "Marketing para comércio local"]],
  },
  {
    n: "02",
    icon: Palette,
    title: "Identidade & design",
    intro: "Uma presença que é só sua.",
    text: "Uma linguagem visual para traduzir a essência da marca em identidades, sistemas gráficos e materiais que conversam entre si.",
    tags: ["Identidade visual", "Direção de arte", "Design"],
    links: [["branding", "Branding e design"]],
  },
  {
    n: "03",
    icon: Send,
    title: "Conteúdo & presença",
    intro: "Sua marca na conversa certa.",
    text: "Conteúdo, campanhas e planejamento editorial para aproximar sua marca das pessoas com consistência e personalidade.",
    tags: ["Redes sociais", "Conteúdo", "Campanhas"],
    links: [["publicidade", "Publicidade e campanhas"], ["redes-sociais", "Gestão de redes sociais"], ["audiovisual", "Produção audiovisual"]],
  },
  {
    n: "04",
    icon: Globe,
    title: "Experiências digitais",
    intro: "Da primeira visita à conexão.",
    text: "Sites e interfaces que apresentam sua empresa com clareza e facilitam o próximo passo do seu público.",
    tags: ["Sites", "Interfaces", "Experiência"],
    links: [["trafego-pago", "Gestão de tráfego pago"]],
  },
];
export function AgencyServices() {
  return (
    <section className="il-services" id="servicos">
      <div className="il-container">
        <div className="il-section-title">
          <div>
            <p className="il-kicker">02 / O QUE FAZEMOS</p>
            <h2>
              Uma ideia abre portas.
              <br />
              <em>Juntas, elas vão além.</em>
            </h2>
          </div>
          <p>
            Estratégia e criação trabalhando lado a lado.
            <br />
            Da essência da marca à sua presença no mundo.
          </p>
        </div>
        <div className="il-service-grid">
          {services.map((item) => (
            <article className="il-service-card" key={item.n}>
              <details>
                <summary>
                  <span className="il-service-icon"><item.icon size={22} aria-hidden="true" /></span>
                  <div>
                    <h3>{item.title}</h3>
                    <p>{item.intro}</p>
                  </div>
                  <Plus size={22} />
                </summary>
                <div className="il-service-detail">
                  <p>{item.text}</p>
                  <div className="il-service-tags">
                    {item.tags.map((tag) => (
                      <span key={tag}>{tag}</span>
                    ))}
                  </div>
                  {item.links.map(([slug, label]) => (
                    <a href={`/servicos/${slug}.html`} key={slug}>
                      {label} <ArrowUpRight size={17} aria-hidden="true" />
                    </a>
                  ))}
                  <a href="#contato">
                    Conversar sobre esta frente <ArrowUpRight size={17} />
                  </a>
                </div>
              </details>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
export function AgencyProcess() {
  return (
    <section className="il-process il-container" id="processo">
      <div className="il-section-title">
        <div>
          <p className="il-kicker">04 / NOSSO JEITO DE FAZER</p>
          <h2>
            Clareza no processo.
            <br />
            <em>Liberdade para criar.</em>
          </h2>
        </div>
        <IlustreMark size={74} />
      </div>
      <div className="il-process-grid">
        {[
          {
            n: "01",
            title: "Escutar",
            text: "Entender sua marca, seu momento e o que precisa mudar.",
          },
          {
            n: "02",
            title: "Conectar",
            text: "Transformar o diagnóstico em uma direção para a comunicação.",
          },
          {
            n: "03",
            title: "Criar",
            text: "Dar forma às ideias e construir a solução junto com você.",
          },
          {
            n: "04",
            title: "Acompanhar",
            text: "Organizar entregas, alinhar os próximos passos e manter o diálogo.",
          },
        ].map((s) => (
          <article key={s.n}>
            <span>{s.n}</span>
            <h3>{s.title}</h3>
            <p>{s.text}</p>
            <ArrowRight size={18} />
          </article>
        ))}
      </div>
    </section>
  );
}
export function AgencyCTA() {
  return (
    <section className="il-cta-strip">
      <div className="il-container">
        <IlustreMark size={74} />
        <h2>
          Tem uma ideia?
          <br />
          <em>Vamos fazer acontecer.</em>
        </h2>
        <a
          href={whatsapp}
          target="_blank"
          rel="noreferrer"
          className="il-button il-dark"
        >
          Falar pelo WhatsApp <ArrowUpRight size={19} />
        </a>
      </div>
    </section>
  );
}
