import { ArrowUpRight, Plus, Target, Palette, Send, Globe } from "lucide-react";
import { IlustreMark } from "./brand-mark";

export const whatsapp =
  "https://wa.me/5537999129477?text=Ol%C3%A1!%20Quero%20conversar%20sobre%20um%20projeto%20com%20a%20Ilustre.";
export function AgencyHero() {
  return (
    <section className="il-editorial-hero" aria-labelledby="il-hero-title" data-enter>
      <div className="il-editorial-photo" data-moment="picture-develops">
        <img
          src="/images/ilustre-editorial.jpg"
          alt="Retrato editorial em preto e branco"
          width={1536}
          height={1024}
          fetchPriority="high"
        />
      </div>
      <div className="il-editorial-wrap">
        <div className="il-editorial-intro">
          <p className="il-editorial-label">Agência criativa em Nova Serrana, MG</p>
          <h1 id="il-hero-title">Design e estratégia <em>para sua marca.</em></h1>
          <p>Da identidade visual ao site, planejamos como sua empresa se apresenta e criamos as peças para colocar isso em prática.</p>
          <div className="il-editorial-actions">
            <a className="il-button il-dark" href="#contato">
              Conversar sobre meu projeto <ArrowUpRight size={19} />
            </a>
            <a className="il-editorial-link" href="#trabalhos">
              Ver trabalhos <ArrowUpRight size={16} />
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}

export function AgencyAbout() {
  return (
    <section className="il-editorial-about" id="sobre">
      <div className="il-editorial-wrap">
        <div>
          <p className="il-editorial-label">A agência</p>
          <h2>Uma direção para a sua <em>comunicação.</em></h2>
        </div>
        <p>A gente começa entendendo o que sua empresa faz e com quem ela quer falar. A partir daí, definimos a mensagem, o visual e os canais que fazem sentido para o seu momento.</p>
        <IlustreMark className="il-editorial-signature" size={160} />
      </div>
    </section>
  );
}

const services = [
  {
    n: "01",
    icon: Target,
    title: "Estratégia de marca",
    text: "Clareza para escolher o caminho. Diagnóstico, posicionamento e planejamento de comunicação conectados ao momento da sua empresa.",
  },
  {
    n: "02",
    icon: Palette,
    title: "Identidade & design",
    text: "Uma linguagem visual para traduzir a essência da marca em identidades, sistemas gráficos e materiais que conversam entre si.",
  },
  {
    n: "03",
    icon: Send,
    title: "Conteúdo & presença",
    text: "Conteúdo, campanhas e planejamento editorial para aproximar sua marca das pessoas com consistência e personalidade.",
  },
  {
    n: "04",
    icon: Globe,
    title: "Experiências digitais",
    text: "Sites e interfaces que apresentam sua empresa com clareza e facilitam o próximo passo do seu público.",
  },
];
export function AgencyServices() {
  return (
    <section className="il-editorial-services" id="servicos">
      <div className="il-editorial-wrap">
        <h2>O que fazemos</h2>
        <div className="il-editorial-service-list">
          {services.map(({ n, icon: Icon, title, text }) => (
            <details key={n}>
              <summary>
                <Icon size={27} strokeWidth={1.5} />
                <h3>{title}</h3>
                <Plus size={22} strokeWidth={1.5} />
              </summary>
              <p>{text}</p>
              <a className="il-editorial-link" href="#contato">
                Conversar sobre este serviço <ArrowUpRight size={16} />
              </a>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

const process = [
  { title: "Escuta", text: "Entendemos o momento da empresa e o que precisa mudar." },
  { title: "Direção", text: "Definimos a mensagem e alinhamos as prioridades com você." },
  { title: "Criação", text: "Apresentamos as peças e refinamos o trabalho com seu retorno." },
  { title: "Entrega", text: "Organizamos os materiais e alinhamos como colocá-los em uso." },
];

export function AgencyProcess() {
  return (
    <section className="il-editorial-process" id="processo">
      <div className="il-editorial-wrap">
        <h2>Como o projeto acontece</h2>
        <ol className="il-editorial-steps">
          {process.map(({ title, text }) => (
            <li key={title}>
              <h3>{title}</h3>
              <p>{text}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
